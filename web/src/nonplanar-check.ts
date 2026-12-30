import * as THREE from 'three';
import type { Config } from './api/types';
import { instanceMatrix } from './plater/geometry';
import type { MethodAvailabilityResult } from './profiles/capabilities';
import type { PlateObject } from './state/store';

export type CheckGrade = 'ok' | 'warn' | 'fail' | 'na';

export interface ModelMetrics {
  objectNames: string[];
  triangleCount: number;
  sizeX: number;
  sizeY: number;
  sizeZ: number;
  upwardAreaMm2: number;
  curvedAreaMm2: number;
  curvedSharePct: number;
  medianSlopeDeg: number;
  p90SlopeDeg: number;
  maxSlopeDeg: number;
  topMinZ: number;
  topMaxZ: number;
  reliefMm: number;
  concaveDepthMm: number;
}

export interface CellCheck {
  grade: CheckGrade;
  text: string;
}

export interface ModeCheckRow {
  mode: string;
  overall: CheckGrade;
  angle: CellCheck;
  relief: CellCheck;
  extra: CellCheck;
  reasonKey: string;
  reasonVars?: Record<string, string | number>;
  supported: boolean;
}

export interface ModeCheckReport {
  metrics: ModelMetrics;
  nozzleMm: number;
  layerHeightMm: number;
  curvedMaxAngleDeg: number;
  smoothMorphLimitDeg: number;
  headClearanceMm: number;
  ignoreDuct: boolean;
  hasStressFile: boolean;
  rows: ModeCheckRow[];
}

function numVal(v: unknown, fallback: number): number {
  const raw = Array.isArray(v) ? v[0] : v;
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

export function analyzePlateObjects(objects: PlateObject[]): ModelMetrics | null {
  const valid = objects.filter((o) => !o.project?.placeholder && o.geometry && o.instances.some((i) => i.printable !== false));
  if (!valid.length) return null;

  const vA = new THREE.Vector3();
  const vB = new THREE.Vector3();
  const vC = new THREE.Vector3();
  const e1 = new THREE.Vector3();
  const e2 = new THREE.Vector3();
  const nrm = new THREE.Vector3();

  let minX = Infinity, maxX = -Infinity;
  let minY = Infinity, maxY = -Infinity;
  let minZ = Infinity, maxZ = -Infinity;
  let topMinZ = Infinity, topMaxZ = -Infinity;
  let upwardArea = 0;
  let curvedArea = 0;
  let triangleCount = 0;

  const slopeSamples: { deg: number; area: number }[] = [];
  const topCentroids: { x: number; y: number; z: number }[] = [];

  for (const o of valid) {
    const pos = o.geometry.attributes.position;
    if (!pos) continue;
    const idx = o.geometry.index;
    const triTotal = Math.floor((idx ? idx.count : pos.count) / 3);
    const inst = o.instances.find((i) => i.printable !== false) ?? o.instances[0];
    if (!inst) continue;
    const mat = instanceMatrix(o, inst);

    const step = triTotal > 60000 ? Math.ceil(triTotal / 60000) : 1;
    triangleCount += triTotal;

    for (let t = 0; t < triTotal; t += step) {
      const i0 = idx ? idx.getX(t * 3) : t * 3;
      const i1 = idx ? idx.getX(t * 3 + 1) : t * 3 + 1;
      const i2 = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;

      vA.fromBufferAttribute(pos, i0).applyMatrix4(mat);
      vB.fromBufferAttribute(pos, i1).applyMatrix4(mat);
      vC.fromBufferAttribute(pos, i2).applyMatrix4(mat);

      for (const p of [vA, vB, vC]) {
        if (p.x < minX) minX = p.x;
        if (p.x > maxX) maxX = p.x;
        if (p.y < minY) minY = p.y;
        if (p.y > maxY) maxY = p.y;
        if (p.z < minZ) minZ = p.z;
        if (p.z > maxZ) maxZ = p.z;
      }

      e1.subVectors(vB, vA);
      e2.subVectors(vC, vA);
      nrm.crossVectors(e1, e2);
      const dblArea = nrm.length();
      if (dblArea < 1e-9) continue;
      const area = 0.5 * dblArea * step;
      const nz = nrm.z / dblArea;

      if (nz > 0.1736) {
        const slopeDeg = Math.acos(Math.min(1, Math.max(-1, nz))) * (180 / Math.PI);
        const cz = (vA.z + vB.z + vC.z) / 3;
        const cx = (vA.x + vB.x + vC.x) / 3;
        const cy = (vA.y + vB.y + vC.y) / 3;

        upwardArea += area;
        if (cz > minZ + 0.4) {
          if (cz < topMinZ) topMinZ = cz;
          if (cz > topMaxZ) topMaxZ = cz;
          if (topCentroids.length < 8000) topCentroids.push({ x: cx, y: cy, z: cz });
        }

        if (slopeDeg >= 1.5 && slopeDeg <= 80) {
          curvedArea += area;
          slopeSamples.push({ deg: slopeDeg, area });
        }
      }
    }
  }

  if (!Number.isFinite(minX)) return null;

  slopeSamples.sort((a, b) => a.deg - b.deg);
  const totalCurvedWeight = slopeSamples.reduce((acc, s) => acc + s.area, 0);
  const weightedPercentile = (p: number): number => {
    if (!slopeSamples.length || totalCurvedWeight <= 0) return 0;
    const target = totalCurvedWeight * p;
    let acc = 0;
    for (const s of slopeSamples) {
      acc += s.area;
      if (acc >= target) return s.deg;
    }
    return slopeSamples[slopeSamples.length - 1].deg;
  };

  const medianSlopeDeg = weightedPercentile(0.5);
  const p90SlopeDeg = weightedPercentile(0.9);
  const maxSlopeDeg = slopeSamples.length ? slopeSamples[slopeSamples.length - 1].deg : 0;

  const reliefMm = Number.isFinite(topMinZ) && Number.isFinite(topMaxZ) ? Math.max(0, topMaxZ - topMinZ) : 0;

  let concaveDepthMm = 0;
  if (topCentroids.length >= 20) {
    const cxMid = (minX + maxX) / 2;
    const cyMid = (minY + maxY) / 2;
    const rx = Math.max(1e-3, (maxX - minX) / 2);
    const ry = Math.max(1e-3, (maxY - minY) / 2);
    const rimZs: number[] = [];
    const innerZs: number[] = [];
    for (const p of topCentroids) {
      const dist = Math.max(Math.abs(p.x - cxMid) / rx, Math.abs(p.y - cyMid) / ry);
      if (dist >= 0.78) rimZs.push(p.z);
      else if (dist <= 0.55) innerZs.push(p.z);
    }
    if (rimZs.length >= 5 && innerZs.length >= 5) {
      rimZs.sort((a, b) => a - b);
      innerZs.sort((a, b) => a - b);
      const rimHigh = rimZs[Math.floor(rimZs.length * 0.8)];
      const innerLow = innerZs[Math.floor(innerZs.length * 0.1)];
      concaveDepthMm = Math.max(0, rimHigh - innerLow);
    }
  }

  return {
    objectNames: valid.map((o) => o.name),
    triangleCount,
    sizeX: Math.max(0, maxX - minX),
    sizeY: Math.max(0, maxY - minY),
    sizeZ: Math.max(0, maxZ - minZ),
    upwardAreaMm2: upwardArea,
    curvedAreaMm2: curvedArea,
    curvedSharePct: upwardArea > 0 ? Math.min(100, (curvedArea / upwardArea) * 100) : 0,
    medianSlopeDeg,
    p90SlopeDeg,
    maxSlopeDeg,
    topMinZ: Number.isFinite(topMinZ) ? topMinZ : minZ,
    topMaxZ: Number.isFinite(topMaxZ) ? topMaxZ : maxZ,
    reliefMm,
    concaveDepthMm,
  };
}

function worst(...grades: CheckGrade[]): CheckGrade {
  if (grades.includes('fail')) return 'fail';
  if (grades.includes('warn')) return 'warn';
  if (grades.includes('ok')) return 'ok';
  return 'na';
}

export function evaluateModes(
  objects: PlateObject[],
  processConfig: Config,
  machineConfig: Config,
  availability: MethodAvailabilityResult,
): ModeCheckReport | null {
  const metrics = analyzePlateObjects(objects);
  if (!metrics) return null;

  const nozzleMm = numVal(machineConfig.nozzle_diameter, 0.4);
  const layerHeightMm = numVal(processConfig.layer_height, 0.2);
  const curvedMaxAngleDeg = Math.min(45, Math.max(1, numVal(processConfig.nonplanar_curved_max_angle, 30)));
  const smoothMorphLimitDeg = Math.atan(layerHeightMm / (0.75 * nozzleMm)) * (180 / Math.PI);
  const ignoreDuct = ['1', 'true'].includes(String(processConfig.nonplanar_ignore_duct ?? '0'));
  const headClearanceMm = ignoreDuct ? 4.0 : 2.35;
  const hasStressFile = Boolean(String(processConfig.nonplanar_stress_file ?? '').trim());
  const morphLayers = Math.max(2, numVal(processConfig.nonplanar_morph_layers, 5));

  const isSupported = (id: string) => {
    if (id === 'off') return true;
    const m = availability.methods.find((x) => x.target === 'mode' && x.id === id);
    return m ? m.supported : availability.allowedModes.includes(id);
  };

  const hasCurve = metrics.curvedSharePct >= 1.0 && metrics.reliefMm >= 0.05;
  const p90 = metrics.p90SlopeDeg;
  const maxS = metrics.maxSlopeDeg;
  const relief = metrics.reliefMm;
  const concave = metrics.concaveDepthMm;

  const deg = (v: number) => v.toFixed(1);
  const mm = (v: number) => v.toFixed(2);

  const angleGrade = (limit: number, hardMax = 45): CheckGrade => {
    if (!hasCurve) return 'ok';
    if (p90 <= limit && maxS <= Math.min(hardMax, limit + 8)) return 'ok';
    if (metrics.medianSlopeDeg <= limit) return 'warn';
    return 'fail';
  };

  const clearanceGrade = (limitMm: number): CheckGrade => {
    if (!hasCurve) return 'ok';
    const critical = concave > 0.3 ? concave : relief * 0.5;
    if (critical <= limitMm) return 'ok';
    if (critical <= limitMm * 1.45) return 'warn';
    return 'fail';
  };

  const rows: ModeCheckRow[] = [];

  rows.push({
    mode: 'off',
    overall: 'ok',
    angle: { grade: 'ok', text: '—' },
    relief: { grade: 'ok', text: '—' },
    extra: { grade: 'ok', text: 'All models' },
    reasonKey: 'check_reason_off',
    supported: true,
  });

  {
    const sup = isSupported('auto');
    const aG = angleGrade(curvedMaxAngleDeg, 45);
    const rG = clearanceGrade(headClearanceMm);
    const ov = !sup ? 'fail' : !hasCurve ? 'ok' : worst(aG === 'fail' ? 'warn' : aG, rG === 'fail' ? 'warn' : rG);
    rows.push({
      mode: 'auto',
      overall: ov,
      angle: { grade: aG, text: `${deg(p90)} / ≤ ${deg(curvedMaxAngleDeg)}` },
      relief: { grade: rG, text: `${mm(concave > 0.3 ? concave : relief)} / ≤ ${mm(headClearanceMm)}` },
      extra: { grade: hasCurve ? 'ok' : 'warn', text: hasCurve ? `${metrics.curvedSharePct.toFixed(0)}%` : 'Flat top' },
      reasonKey: !sup ? 'check_reason_unsupported' : !hasCurve ? 'check_reason_no_curve' : ov === 'ok' ? 'check_reason_auto_ok' : 'check_reason_auto_fallback',
      supported: sup,
    });
  }

  {
    const sup = isSupported('nonplanar_top');
    const aG = angleGrade(curvedMaxAngleDeg, 45);
    const rG = clearanceGrade(headClearanceMm);
    const ov = !sup ? 'fail' : !hasCurve ? 'warn' : worst(aG, rG);
    rows.push({
      mode: 'nonplanar_top',
      overall: ov,
      angle: { grade: aG, text: `${deg(p90)} / ≤ ${deg(curvedMaxAngleDeg)}` },
      relief: { grade: rG, text: `${mm(concave > 0.3 ? concave : relief)} / ≤ ${mm(headClearanceMm)}` },
      extra: { grade: concave > headClearanceMm ? 'fail' : 'ok', text: concave > 0.3 ? `Concave ${mm(concave)}` : `${metrics.curvedSharePct.toFixed(0)}%` },
      reasonKey: !sup ? 'check_reason_unsupported' : !hasCurve ? 'check_reason_no_curve' : rG === 'fail' ? 'check_reason_concave_collision' : aG === 'fail' ? 'check_reason_too_steep' : ov === 'warn' ? 'check_reason_partial_curve' : 'check_reason_good',
      reasonVars: { limit: curvedMaxAngleDeg.toFixed(0), clear: headClearanceMm.toFixed(1) },
      supported: sup,
    });
  }

  {
    const sup = isSupported('smooth_morph');
    const effLimit = Math.min(curvedMaxAngleDeg, smoothMorphLimitDeg);
    const aG = angleGrade(effLimit, 45);
    const rG = clearanceGrade(headClearanceMm);
    const minHeight = morphLayers * layerHeightMm;
    const hG: CheckGrade = metrics.sizeZ >= minHeight ? 'ok' : 'warn';
    const ov = !sup ? 'fail' : !hasCurve ? 'warn' : worst(aG, rG, hG);
    rows.push({
      mode: 'smooth_morph',
      overall: ov,
      angle: { grade: aG, text: `${deg(p90)} / ≤ ${deg(effLimit)}` },
      relief: { grade: rG, text: `${mm(concave > 0.3 ? concave : relief)} / ≤ ${mm(headClearanceMm)}` },
      extra: { grade: hG, text: `H ${mm(metrics.sizeZ)} / ≥ ${mm(minHeight)}` },
      reasonKey: !sup ? 'check_reason_unsupported' : !hasCurve ? 'check_reason_no_curve' : aG === 'fail' ? 'check_reason_morph_steep' : rG === 'fail' ? 'check_reason_concave_collision' : ov === 'warn' ? 'check_reason_partial_curve' : 'check_reason_good',
      reasonVars: { limit: effLimit.toFixed(1), clear: headClearanceMm.toFixed(1) },
      supported: sup,
    });
  }

  {
    const sup = isSupported('conformal_layers');
    const limit = Math.min(curvedMaxAngleDeg, 45);
    const aG = angleGrade(limit, 45);
    const rG = clearanceGrade(headClearanceMm * 0.9);
    const ov = !sup ? 'fail' : !hasCurve ? 'warn' : worst(aG, rG);
    rows.push({
      mode: 'conformal_layers',
      overall: ov,
      angle: { grade: aG, text: `${deg(p90)} / ≤ ${deg(limit)}` },
      relief: { grade: rG, text: `${mm(concave > 0.3 ? concave : relief)} / ≤ ${mm(headClearanceMm * 0.9)}` },
      extra: { grade: 'warn', text: 'Experimental' },
      reasonKey: !sup ? 'check_reason_unsupported' : !hasCurve ? 'check_reason_no_curve' : ov === 'fail' ? 'check_reason_conformal_fail' : ov === 'warn' ? 'check_reason_partial_curve' : 'check_reason_good',
      supported: sup,
    });
  }

  {
    const sup = isSupported('slant');
    const slantLimit = Math.min(30, curvedMaxAngleDeg);
    const aG = angleGrade(slantLimit, 35);
    const symWarn: CheckGrade = concave > 0.8 ? 'warn' : 'ok';
    const ov = !sup ? 'fail' : worst(aG, symWarn);
    rows.push({
      mode: 'slant',
      overall: ov,
      angle: { grade: aG, text: `${deg(p90)} / ≤ ${deg(slantLimit)}` },
      relief: { grade: symWarn, text: concave > 0.8 ? `Concave ${mm(concave)}` : mm(relief) },
      extra: { grade: 'warn', text: 'Experimental' },
      reasonKey: !sup ? 'check_reason_unsupported' : concave > 0.8 ? 'check_reason_slant_concave' : ov === 'fail' ? 'check_reason_too_steep' : 'check_reason_slant_ok',
      supported: sup,
    });
  }

  {
    const sup = isSupported('stress');
    const ov: CheckGrade = !sup ? 'fail' : !hasStressFile ? 'fail' : 'ok';
    rows.push({
      mode: 'stress',
      overall: ov,
      angle: { grade: hasStressFile ? 'ok' : 'na', text: '—' },
      relief: { grade: hasStressFile ? 'ok' : 'na', text: '—' },
      extra: { grade: hasStressFile ? 'ok' : 'fail', text: hasStressFile ? '.frd loaded' : 'No .frd file' },
      reasonKey: !sup ? 'check_reason_unsupported' : hasStressFile ? 'check_reason_stress_ok' : 'check_reason_stress_missing',
      supported: sup,
    });
  }

  return {
    metrics,
    nozzleMm,
    layerHeightMm,
    curvedMaxAngleDeg,
    smoothMorphLimitDeg,
    headClearanceMm,
    ignoreDuct,
    hasStressFile,
    rows,
  };
}
