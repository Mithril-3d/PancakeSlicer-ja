import { getLocale, useLocale } from '../i18n';
import { useEffect, useMemo, useReducer, useRef, useState } from 'react';
import * as THREE from 'three';
import { forgetCompare, setStandardData, showPrevious, startCompare, stopCompare, useCompare, useStandardData, type CompareSource } from '../compare';
import { drawMasks, NONPLANAR_PLANAR_COLOR, type Visibility } from '../preview/colors';
import { loadMoves, supportGrams, type PreviewData } from '../preview/data';
import { area, curvedTopPercent, wholePartLayers, grams, microns, nativeSurfaceSummary, readRecord, stressResults, supportText, type RecordSummary, type StressResult } from '../preview/explain-record';
import { MoveType, spacedTime } from '../preview/format';
import { PreviewScene } from '../preview/PreviewScene';
import { ERROR_BINS, useSurfaceGrid } from '../preview/surface-grid';
import { plateResults, type PlateResult } from '../recommend';
import { getState, printerPreset, useStore } from '../state/store';
import { colorContext, jobColours, sharedRanges, type PreviewUi } from './PreviewView';
import { joinParts } from '../separator';
import { Check } from './Check';

const TWO_SCENE_VERTICES = 8e6;
const NOT_PART = new Set([12, 17, 18]);

function partBox(d: PreviewData): [THREE.Vector3, THREE.Vector3] | null {
  const min = new THREE.Vector3(Infinity, Infinity, Infinity), max = new THREE.Vector3(-Infinity, -Infinity, -Infinity);
  const p = new THREE.Vector3();
  for (let i = 1; i < d.loaded; ++i) {
    if ((d.type[i] & 0x7f) !== MoveType.Extrude || NOT_PART.has(d.role[i])) continue;
    p.set(d.pos[i * 3], d.pos[i * 3 + 1], d.pos[i * 3 + 2]);
    min.min(p);
    max.max(p);
  }
  return min.x <= max.x ? [min, max] : null;
}

function curvedShare(s: RecordSummary): number | null {
  const total = s.topCurved + s.topFlat;
  return total > 0 ? Math.min(s.topFlat > 0 ? 99 : 100, Math.max(s.topCurved > 0 ? 1 : 0, Math.round((100 * s.topCurved) / total))) : null;
}

function flatLines(results: PlateResult[]): string[] {
  const ja = getLocale() === 'ja';
  const flat = results.filter((r) => r.flat);
  const partial = results.filter((r) => r.partial).map((r) => `${results.length > 1 ? `${r.label}: ` : ''}${r.partial![0].toUpperCase()}${r.partial!.slice(1)}`);
  if (!flat.length) return partial;
  const byReason = new Map<string, string[]>();
  for (const r of flat) byReason.set(r.flat!, [...(byReason.get(r.flat!) ?? []), r.label]);
  const named = byReason.size > 1 || flat.length < results.length;
  return [...[...byReason].map(([why, labels]) => `${ja ? 'フラット印刷: ' : 'Printed flat: '}${named ? `${labels.join(', ')}: ` : ''}${why}`), ...partial];
}

const time = (s: number | null) => (s == null ? '–' : spacedTime(s));

const share = (v: number | null) => (v == null ? '–' : `${Math.round(v * 100)}%`);
const degrees = (v: number | null) => (v == null ? '–' : `${v.toFixed(1)}°`);

function StressTable({ result, named }: { result: StressResult; named: boolean }) {
  const ja = useLocale() === 'ja';
  const rows: [string, string, string, boolean][] = [
    [ja ? '配向一致度' : 'Alignment', share(result.flatScore), share(result.score), (result.score ?? 0) > (result.flatScore ?? 1)],
    [ja ? 'ビード角度' : 'Bead angle', degrees(result.flatBead), degrees(result.bead), (result.bead ?? 90) < (result.flatBead ?? 0)],
    [ja ? '層間せん断角度' : 'Layer shear angle', degrees(result.flatLayer), degrees(result.layer), (result.layer ?? 90) < (result.flatLayer ?? 0)],
  ];
  return <table className="lg-table np-table" aria-label={named ? (ja ? `${result.name} 応力` : `${result.name} stress`) : (ja ? '応力' : 'Stress')}>
    <thead><tr><th>{named ? result.name : (ja ? '応力' : 'Stress')}</th><th>{ja ? 'フラット' : 'Flat'}</th><th>{ja ? '配向最適化' : 'Aligned'}</th></tr></thead>
    <tbody>
      {rows.map(([label, flat, aligned, good]) => <tr key={label}><td>{label}</td><td>{flat}</td><td className={good ? 'np-good' : undefined}>{aligned}</td></tr>)}
      <tr><td>{ja ? '荷重領域' : 'Loaded zone'}</td><td colSpan={2}>{joinParts([result.loaded != null && `${Math.round(result.loaded)}%`, result.peak != null && (ja ? `ピーク ${result.peak.toFixed(1)} MPa` : `${result.peak.toFixed(1)} MPa peak`)])}</td></tr>
    </tbody>
  </table>;
}

export function ViewSwitches({ ui, setUi, hasSurfaceGrid }: { ui: PreviewUi; setUi(f: (u: PreviewUi) => PreviewUi): void; hasSurfaceGrid: boolean }) {
  const ja = useLocale() === 'ja';
  const previous = useRef<Pick<PreviewUi, 'view' | 'nonplanar'>>({ view: 'feature', nonplanar: 'shell' });
  const highlight = ui.view === 'nonplanar' && ui.nonplanar === 'curved';
  return <>
    <label className="lg-switch">
      <Check checked={highlight} onCheckedChange={(next) => { const on = next === true;
        if (on) previous.current = { view: ui.view, nonplanar: ui.nonplanar };
        setUi((u) => ({ ...u, ...(on ? { view: 'nonplanar', nonplanar: 'curved' } : previous.current) }));
      }} />{ja ? '曲面を強調表示' : 'Highlight curved'}
    </label>
    {hasSurfaceGrid && (
      <label className="lg-switch">
        <Check checked={ui.surface} onCheckedChange={(next) => setUi((u) => ({ ...u, surface: next === true }))} />{ja ? '表面誤差' : 'Surface error'}
      </label>
    )}
  </>;
}

export function ExplainLegend(props: {
  data: PreviewData;
  record: Record<string, unknown>;
  hasSurfaceGrid: boolean;
  ui: PreviewUi;
  setUi(f: (u: PreviewUi) => PreviewUi): void;
  compare: boolean;
  setCompare(on: boolean): void;
}) {
  const ja = useLocale() === 'ja';
  const { data, record, hasSurfaceGrid, ui, setUi, compare, setCompare } = props;
  const s = useMemo(() => readRecord(record), [record]);
  const results = useStore(plateResults);
  const cmp = useCompare();
  const stdData = useStandardData();
  if (!s || (!s.curved && s.mode === 'off')) return null;
  const std = compare && cmp.state === 'done' ? readRecord(cmp.status.record) : null;
  const curvedPct = curvedShare(s) ?? curvedTopPercent(record);
  const better = (a: number | null | undefined, b: number | null | undefined) => a != null && b != null && b < a / 1.15;
  const timeDelta = std?.timeS && s.timeS ? (s.timeS - std.timeS) / std.timeS : null;
  const v = s.verifier;
  const closest = v?.closest != null && Number.isFinite(v.closest) && v.closest > 0 ? (ja ? `最近接パス ${v.closest.toFixed(2)} mm` : `Closest pass ${v.closest.toFixed(2)} mm`) : undefined;
  const pending = !compare ? null : cmp.state === 'running' ? (cmp.queued ? (ja ? '待機中' : 'waiting') : `${Math.round(cmp.pct)}%`) : cmp.state === 'failed' ? (cmp.busy ? (ja ? 'ビジー' : 'busy') : (ja ? '失敗' : 'failed')) : null;

  type Row = [string, string, string, boolean?, string?];
  const rows: Row[] = [];
  if (s.wholePart) rows.push([ja ? '曲面レイヤー' : 'Curved layers', '', ja ? 'パーツ全体' : 'whole part', false, s.wholePart.source]);
  else if (s.refusedWhy) rows.push([ja ? '曲面レイヤー' : 'Curved layers', '', ja ? '未使用' : 'not used', false, s.refusedWhy]);
  rows.push([ja ? '上面誤差' : 'Top error', std ? microns(std.topErrorMm) : pending ?? '', microns(s.topErrorMm), better(std?.topErrorMm, s.topErrorMm),
    better(std?.topErrorMm, s.topErrorMm) ? (ja ? `標準より ${(std!.topErrorMm! / s.topErrorMm!).toFixed(1)}倍滑らか` : `${(std!.topErrorMm! / s.topErrorMm!).toFixed(1)}× smoother than Standard`) : undefined]);
  const stdPct = std ? curvedShare(std) ?? 0 : null;
  if (s.mode !== 'off' && !s.wholePart) rows.push([ja ? '曲面トップ' : 'Curved top', stdPct != null ? `${stdPct}%` : '', `${curvedPct ?? 0}%`, stdPct != null && (curvedPct ?? 0) > stdPct]);
  if (s.shells) rows.push([ja ? '曲面シェル' : 'Curved shells', std ? String(std.shells) : '', String(s.shells)]);
  if (s.overhangs + s.bridges) rows.push([ja ? '曲面オーバーハング' : 'Curved overhangs', std ? String(std.overhangs + std.bridges) : '', String(s.overhangs + s.bridges), false, ja ? `オーバーハング ${s.overhangs}、ブリッジ ${s.bridges}` : `${s.overhangs} overhangs, ${s.bridges} bridges`]);
  rows.push([ja ? '時間' : 'Time', std ? time(std.timeS) : '', time(s.timeS) + (timeDelta != null ? ` (${timeDelta >= 0 ? '+' : ''}${Math.round(timeDelta * 100)}%)` : '')]);
  if (s.grams != null) rows.push([ja ? 'フィラメント' : 'Filament', std ? grams(std.grams) : '', grams(s.grams)]);
  rows.push([ja ? 'サポート' : 'Support', std ? supportText(supportGrams(stdData, std.grams)) : '', supportText(supportGrams(data, s.grams))]);
  if (v) rows.push([ja ? 'ヘッド干渉' : 'Head hits', '', String(v.hits), false, closest]);
  if (std?.curved) rows.push([ja ? '結果' : 'Result', ja ? 'フラットなし' : 'not flat', '', false, ja ? '標準モードでもここでは曲面パスが使用されました' : 'Standard mode still used curved passes here']);
  else if (std && !better(std.topErrorMm, s.topErrorMm)) {
    const faster = timeDelta != null && timeDelta > 0.01;
    rows.push([ja ? '結果' : 'Result', '', faster ? (ja ? '標準の方が高速' : 'Standard faster') : (ja ? '同等' : 'same'), false,
      faster ? (ja ? 'ここでは標準のフラットレイヤーの方が高速で、同等の滑らかさです' : 'Standard flat layers are faster here and look just as smooth') : (ja ? 'このパーツでは両モードで同じ印刷結果になります' : 'Prints identically in both modes on this part')]);
  }

  (window as unknown as { __compare: unknown }).__compare = { state: cmp, summary: s, standard: std, stdData, rows };

  const summary = nativeSurfaceSummary(record);
  const flat = flatLines(results), stress = stressResults(record);
  return (
    <section className="lg-section np-legend" aria-label={ja ? '曲面' : 'Curved'}>
      <div className="np-head">
      <div className="lg-section-title">{ja ? '曲面' : 'Curved'}</div>
      {summary && <div className="np-summary-line" role="status">{summary}</div>}
      <div className="np-toggles">
        <label className="lg-switch"><Check checked={compare} onCheckedChange={(next) => setCompare(next === true)} />{ja ? '標準と比較' : 'Compare with Standard'}</label>
        <ViewSwitches ui={ui} setUi={setUi} hasSurfaceGrid={hasSurfaceGrid} />
      </div>
      </div>
      {flat.map((line) => <div className="lg-row np-flat" role="status" key={line}>{line}</div>)}
      {stress.map((result, i) => <StressTable key={i} result={result} named={stress.length > 1} />)}
      {ui.surface && hasSurfaceGrid ? (
        <>
          <div className="lg-sec label-caps">{ja ? '上面誤差 (µm)' : 'Top error (µm)'}</div>
          {[...ERROR_BINS].reverse().map((b) => (
            <div className="lg-row" key={b.label}><span className="lg-swatch" style={{ background: `rgb(${b.color.join(',')})` }} />{b.label}</div>
          ))}
        </>
      ) : <>
      {compare && <table className="lg-table np-table">
        <thead>
          <tr>
            <th><span className="lg-hidden">{ja ? '項目' : 'Measure'}</span></th>
            {compare && <th>{ja ? '標準' : 'Standard'}</th>}
            <th>{s.style}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([label, a, b, teal]) => (
            <tr key={label}>
              <td>{label}</td>
              {compare && <td>{a}</td>}
              <td className={teal ? 'np-good' : undefined}>{b}</td>
            </tr>
          ))}
        </tbody>
      </table>}
      {compare && cmp.state === 'running' && (
        <button className="lg-mode" onClick={() => setCompare(false)}>{ja ? '標準比較をキャンセル' : 'Cancel Standard'}</button>
      )}
      {compare && cmp.state === 'failed' && (
        <button className="lg-mode" onClick={() => void startCompare()}>
          {cmp.busy ? (ja ? 'サーバーがビジー状態です — 再試行' : 'Server busy — retry') : (ja ? 'フラット比較に失敗しました — 再試行' : 'Flat comparison failed — retry')}
        </button>
      )}
      {compare && v?.uncalibrated && (
        <div className="lg-row np-warn">{ja ? 'プリントヘッドがまだキャリブレーションされていません' : 'Print head not calibrated yet'}</div>
      )}
      {compare && s.flat.length > 0 && (
        <>
          <div className="lg-sec label-caps">{ja ? 'フラット領域' : 'Flat areas'}</div>
          {s.flat.map((f) => (
            <div className="lg-row" key={f.name}>
              <span className="lg-swatch" style={{ background: `rgb(${NONPLANAR_PLANAR_COLOR.join(',')})` }} />
              {f.name} {area(f.area)}
            </div>
          ))}
        </>
      )}
      </>}
    </section>
  );
}

export function CompareView(props: {
  source: CompareSource;
  data: PreviewData;
  record: Record<string, unknown>;
  scene: PreviewScene | null;
  ui: PreviewUi;
  span: [number, number];
}) {
  const ja = useLocale() === 'ja';
  const { source, data, record, scene, ui } = props;
  const cmp = useCompare();
  const style = useMemo(() => readRecord(record)?.style ?? '', [record]);
  useEffect(() => {
    if (source === 'previous') showPrevious();
    else void startCompare();
  }, [record, source]);
  useEffect(() => () => stopCompare(), []);
  useEffect(() => {
    if (!scene || !data.done) return;
    const box = partBox(data);
    if (box) scene.fit(...box);
  }, [scene, data, data.done]);
  return (
    <>
      <StandardPane main={scene} mainData={data} cmp={cmp} ui={ui} vis={ui.vis} span={props.span} />
      <div className="cmp-label cmp-left label-caps">{source === 'previous' ? (ja ? '変更前' : 'Before') : (ja ? '標準' : 'Standard')}</div>
      <div className="cmp-label cmp-right label-caps">{source === 'previous' ? (ja ? '変更後' : 'After') : style}</div>
    </>
  );
}

function StandardPane(props: {
  main: PreviewScene | null;
  cmp: ReturnType<typeof useCompare>;
  mainData: PreviewData;
  ui: PreviewUi;
  vis: Visibility;
  span: [number, number];
}) {
  const ja = useLocale() === 'ja';
  const { main, mainData, cmp, ui, vis, span } = props;
  const host = useRef<HTMLDivElement>(null);
  const [scene, setScene] = useState<PreviewScene | null>(null);
  const [data, setData] = useState<PreviewData | null>(null);
  const [tooLarge, setTooLarge] = useState(false);
  const [gone, setGone] = useState(false);
  const [tip, setTip] = useState<{ text: string; x: number; y: number } | null>(null);
  const grid = useSurfaceGrid(cmp.state === 'done' ? cmp.status : undefined, ui.surface);
  useEffect(() => scene?.setSurface(grid), [scene, grid]);
  const [, bump] = useReducer((x: number) => x + 1, 0);
  const id = cmp.state === 'done' ? cmp.id : null;

  useEffect(() => {
    if (!main) return;
    const sc = new PreviewScene(host.current!);
    sc.setBed(printerPreset(getState()));
    sc.copyCamera(main);
    (window as unknown as { __compareScene: unknown }).__compareScene = sc;
    let syncing = false;
    const follow = (to: PreviewScene, from: PreviewScene) => () => {
      if (syncing) return;
      syncing = true;
      to.copyCamera(from);
      syncing = false;
    };
    const a = follow(sc, main), b = follow(main, sc);
    main.controls.addEventListener('change', a);
    sc.controls.addEventListener('change', b);
    setScene(sc);
    return () => {
      main.controls.removeEventListener('change', a);
      sc.controls.removeEventListener('change', b);
      sc.dispose();
      setScene(null);
    };
  }, [main]);

  useEffect(() => {
    if (!scene || !id || cmp.state !== 'done') return;
    const api = getState().api!;
    let skip = false;
    const h = loadMoves({ url: api.movesUrl(id), shellLayers: wholePartLayers(cmp.status.record) }, {
      header: (d) => {
        skip = d.n + mainData.n > TWO_SCENE_VERTICES;
        setTooLarge(skip);
        if (skip) return;
        scene.setData(d);
        setData(d);
      },
      chunk: () => !skip && scene.sync(),
      done: (d) => {
        setStandardData(d);
        if (skip) return;
        scene.setColors(colorContext(d, ui, sharedRanges(d, mainData, ui)));
        scene.sync();
        bump();
      },
      error: (d) => {
        if (/^404 /.test(d.error ?? '')) {
          if (cmp.source === 'previous') return setGone(true);
          forgetCompare(cmp.key);
          void startCompare();
        }
      },
    }, jobColours());
    return () => {
      h.cancel();
      setStandardData(null);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scene, id]);

  useEffect(() => {
    if (scene && data?.done) scene.setColors(colorContext(data, ui, sharedRanges(data, mainData, ui)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ui.view, ui.nonplanar, vis, mainData, mainData.done]);

  useEffect(() => {
    if (!scene || !data?.layers.length) return;
    const L = data.layers, z0 = L[0].z, z1 = L[L.length - 1].z;
    const at = (f: number) => z0 + f * (z1 - z0);
    const lo = span[0] <= 0 ? 0 : Math.max(0, L.findIndex((l) => l.z >= at(span[0]) - 1e-3));
    let hi = L.length - 1;
    if (span[1] < 1) while (hi > lo && L[hi].z > at(span[1]) + 1e-3) --hi;
    scene.setDrawState({ range: data.layerSpan(lo, hi), ...drawMasks(vis, !!grid) }, null);
  }, [scene, data, data?.loaded, data?.done, span[0], span[1], vis, grid]);

  return (
    <div ref={host} className="preview-canvas cmp-std" onPointerLeave={() => setTip(null)} onPointerMove={(e) => {
      if (!grid || !scene || e.buttons) return tip && setTip(null);
      const r = host.current!.getBoundingClientRect();
      const x = e.clientX - r.left, y = e.clientY - r.top, cell = scene.pickSurface(x, y);
      setTip(cell < 0 ? null : { text: ja ? `上面誤差 ${Math.round(grid.rms[cell] * 1000)} µm` : `Top error ${Math.round(grid.rms[cell] * 1000)} µm`, x, y });
    }}>
      {tooLarge && <div className="preview-status">{ja ? '並列表示には大きすぎます' : 'Too large for side-by-side view'}</div>}
      {gone && <div className="preview-status">{ja ? '前回のスライス結果はサーバーにキャッシュされていません' : 'The previous slice is no longer cached on the server'}</div>}
      {tip && <div className="preview-tip" style={{ left: tip.x + 16, top: tip.y + 16 }}><b>{tip.text}</b></div>}
    </div>
  );
}
