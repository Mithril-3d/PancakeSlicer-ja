import type { Config } from './api/types';
import type { ObjectResult } from './preview/explain-record';
import { applyStyle } from './print-style';
import { beginStep, undoable } from './state/history';
import { onShellsChecked, topSlopes } from './plater/geometry';
import { effectiveConfig, getState, setOption, setState, subscribeStore, type PlateObject, type State } from './state/store';
import { styleOf } from './style-names';
import { bareName } from './engine-warnings';
import { getLocale } from './i18n';

const ja = () => getLocale() === 'ja';

function refresh() {
  const s = getState();
  const next: State['recommendedStyle'] = {};
  for (const o of [...s.objects, ...s.projectPlates.flatMap((p) => p.objects)])
    if (o.geometry.userData.printInPlaceGap != null) next[o.id] = 'standard';
  const prev = s.recommendedStyle;
  const keys = Object.keys(next);
  if (keys.length !== Object.keys(prev).length || keys.some((k) => prev[+k] !== next[+k])) setState({ recommendedStyle: next });
}
onShellsChecked(refresh);
subscribeStore(refresh);

let explain: typeof import('./preview/explain-record') | null = null;
subscribeStore(() => {
  if (explain || getState().job.state !== 'done') return;
  void import('./preview/explain-record').then((m) => { if (!explain) { explain = m; kept = null; setState({}); } });
});

export function pendingRecommendations(s: State): PlateObject[] {
  const global = effectiveConfig(s, 'process');
  return s.objects.filter((o) => s.recommendedStyle[o.id] && styleOf({ ...global, ...o.settings }) !== s.recommendedStyle[o.id]);
}

export function applyRecommended(objects: PlateObject[]) {
  if (!objects.length) return;
  const end = beginStep('Change print style to "Standard"');
  try {
    setState({ selected: { object: objects[0].id, instance: objects[0].instances[0].id } });
    for (const o of objects) applyStyle(getState().recommendedStyle[o.id], o.id);
  } finally {
    end();
  }
}

export interface PlateResult extends ObjectResult { objectId?: number; label: string; flat?: string; partial?: string }

const NONE: PlateResult[] = [];
let kept: { record: unknown; objects: unknown; rec: unknown; locale: string; out: PlateResult[] } | null = null;
function flatReason(r: ObjectResult, o: PlateObject | undefined, process: Config): { why: string; hint?: string } | null {
  if (!r.limit) return null;
  const slopes = o && topSlopes(o), whole = (v: number) => String(Math.round(v));
  const isJa = ja();
  const slope = slopes && slopes.max >= 0.5
    ? (isJa ? `上面の傾斜（${slopes.max - slopes.min > 1 ? '最大 ' : ''}${whole(slopes.max)}°）` : `Top slope ${slopes.max - slopes.min > 1 ? 'up to ' : ''}${whole(slopes.max)}°`)
    : (isJa ? '上面' : 'Top');
  const { kind, capDeg, reachableDeg } = r.limit;
  if (kind === 'access') {
    const moves = r.flatWhy?.match(/(?:met|would bump) the print head in (\d+) moves/)?.[1];
    if (isJa) {
      return {
        why: reachableDeg != null
          ? `${slope}が${r.limit.accessBy === 'nozzle' ? 'ノズル追従限界' : 'プリントヘッドのクリアランス限界'}（${whole(reachableDeg)}°）を超えています`
          : moves ? `プリントヘッドがモデルと ${Number(moves).toLocaleString('en-US')} か所で干渉する恐れがあります` : 'プリントヘッドのクリアランスが不足してこの上面に届きません',
      };
    }
    return { why: reachableDeg != null ? `${slope} is steeper than the ${r.limit.accessBy === 'nozzle' ? 'nozzle can follow' : 'print head reaches'} (${whole(reachableDeg)}°)`
      : moves ? `The print head would bump into the part in ${Number(moves).toLocaleString('en-US')} places` : 'The print head doesn\'t have enough clearance to reach this top' };
  }
  if (kind === 'head_unknown') return { why: isJa ? 'このプリンタにプリントヘッドが設定されていません' : 'No print head is set for this printer' };
  if (kind === 'angle') {
    return isJa
      ? { why: `${slope}が曲面トップの最大角度（${capDeg != null ? `${whole(capDeg)}°` : '上限'}）を超えています`, hint: '「曲面トップ最大角度」を上げてお試しください' }
      : { why: `${slope} is above your ${capDeg != null ? `${whole(capDeg)}° ` : ''}curved-top limit`, hint: 'try increasing Max curved top angle' };
  }
  if (kind === 'area') {
    const area = Number({ ...process, ...o?.settings }.nonplanar_curved_min_area);
    return { why: isJa ? `曲面トップ最小面積（${Number.isFinite(area) ? `${area} mm²` : '設定値'}）より小さい面積です` : `Smaller than your ${Number.isFinite(area) ? `${area} mm² ` : ''}Minimum curved top area setting` };
  }
  if (kind === 'base') return { why: isJa ? 'ビルドプレートに近すぎて曲面レイヤーを適用できません' : 'Too close to the print bed for curved layers' };
  if (kind === 'budget') return { why: isJa ? '曲面化による印刷時間の増加に対して品質向上が見込めません' : 'Curving this surface would add too much print time without improving quality' };
  if (kind === 'hits') {
    const moves = r.flatWhy?.match(/(\d+) moves/)?.[1];
    return {
      why: isJa
        ? (moves ? `プリントヘッドがモデルと ${Number(moves).toLocaleString('en-US')} か所で干渉する恐れがあります` : 'プリントヘッドがモデルと干渉する恐れがあります')
        : (moves ? `The print head would bump into the part in ${Number(moves).toLocaleString('en-US')} places` : 'The print head would bump into the part'),
    };
  }
  return null;
}

function topFact(r: ObjectResult, o: PlateObject, process: Config): string {
  if (r.curved || r.ledge) return r.fact;
  const f = flatReason(r, o, process);
  if (!f) return r.fact;
  return ja() ? `${f.why}（平面積層で印刷${f.hint ? `・${f.hint}` : ''}）` : `${f.why}, prints as Standard${f.hint ? `; ${f.hint}` : ''}`;
}

function flatLine(r: ObjectResult, o: PlateObject | undefined, process: Config): string {
  const f = flatReason(r, o, process);
  if (f) return ja() ? `${f.why}${f.hint ? `（${f.hint}）` : ''}` : `${f.why}${f.hint ? `; ${f.hint}` : ''}`;
  return r.flatWhy || (ja() ? '現在の曲面レイヤー設定の範囲内に収まる上面がありません' : 'No top surfaces fit within your current curved-layer settings');
}

function partialLine(r: ObjectResult): string | undefined {
  if (!r.curved || r.printedFlat || !r.tops || r.tops.kept >= r.tops.candidates || r.tops.kept < 1) return undefined;
  const whole = (v: number) => String(Math.round(v));
  const limit = r.limit;
  const isJa = ja();
  const byLimit = !limit ? undefined
    : limit.kind === 'access'
      ? (limit.reachableDeg != null
        ? (isJa ? `${limit.accessBy === 'nozzle' ? 'ノズル追従限界' : 'ヘッドのクリアランス限界'}（${whole(limit.reachableDeg)}°）超過` : `steeper than the ${limit.accessBy === 'nozzle' ? 'nozzle can follow' : 'print head reaches'} (${whole(limit.reachableDeg)}°)`)
        : (isJa ? 'プリントヘッドが届かない' : 'the print head cannot reach them'))
    : limit.kind === 'angle' ? (isJa ? `曲面トップ最大角度（${capDegText(limit.capDeg, whole)}）超過` : `above your ${limit.capDeg != null ? `${whole(limit.capDeg)}° ` : ''}curved-top limit`)
    : limit.kind === 'area' ? (isJa ? '曲面トップ最小面積未満' : 'smaller than your Minimum curved top area')
    : limit.kind === 'base' ? (isJa ? 'ベッドに近すぎる' : 'too close to the bed')
    : (isJa ? '曲面化による時間増または品質低下' : 'a curved top would cost too much time or quality');
  const budget: Record<string, string> = isJa
    ? { firmware_time_budget: '曲面化による時間増が大きすぎる', top_rms_worse_than_planar: '平面積層の方が滑らか' }
    : { firmware_time_budget: 'a curved top would cost too much time', top_rms_worse_than_planar: 'flat layers print them smoother' };
  const reasons = [...new Set([byLimit, ...r.tops.dropped.map((d) => budget[d])].filter((w): w is string => !!w))];
  if (!reasons.length) return undefined;
  const n = r.tops.candidates - r.tops.kept;
  return isJa ? `${n} か所の上面を平面積層: ${reasons.join(' / ')}` : `${n} ${n === 1 ? 'top' : 'tops'} flat: ${reasons.join('; ')}`;
}

function capDegText(capDeg: number | null | undefined, whole: (v: number) => string): string {
  return capDeg != null ? `${whole(capDeg)}°` : '上限';
}

export interface CurveFailure { objectId?: number; label: string; method: string; why: string; tryDuct: boolean;
  mode: string; kind: string }
type RecordFailure = { name?: string; method?: string; mode?: string; planar_limit?: string; reason?: string; try_ignore_duct?: boolean };
const NO_FAILURES: CurveFailure[] = [];
let keptFailures: { results: PlateResult[]; record: unknown; locale: string; out: CurveFailure[] } | null = null;
export function curveFailures(s: State): CurveFailure[] {
  const record = s.job.state === 'done' && !s.job.stale ? s.job.status?.record as { could_not_curve?: RecordFailure[] } | undefined : undefined;
  const listed = record?.could_not_curve;
  if (!listed?.length) return NO_FAILURES;
  const results = plateResults(s);
  const locale = getLocale();
  if (keptFailures && keptFailures.record === record && keptFailures.results === results && keptFailures.locale === locale) return keptFailures.out;
  const bare = bareName;
  const out = listed.map((f): CurveFailure => {
    const name = String(f.name ?? '');
    const r = results.find((p) => bare(p.name) === bare(name)) ?? (results.length === 1 && listed.length === 1 ? results[0] : undefined);
    const o = r?.objectId != null ? s.objects.find((p) => p.id === r.objectId) : s.objects.length === 1 ? s.objects[0] : s.objects.find((p) => bare(p.name) === bare(name));
    const engine = String(f.reason ?? '').replace(/;\s*printed with flat layers\.?$/, '');
    const why = r?.flat ?? (r?.limit ? flatReason(r, o, effectiveConfig(s, 'process'))?.why : undefined) ?? (engine || (ja() ? '現在の上限設定では曲面化できる上面がありません' : 'no top surface could be curved with the current limits'));
    return { objectId: o?.id, label: bare(o?.name ?? r?.label ?? name), method: String(f.method ?? r?.style ?? (ja() ? 'この方式' : 'this method')), why: ja() ? why : why[0].toLowerCase() + why.slice(1), tryDuct: f.try_ignore_duct === true,
      mode: String(f.mode ?? ''), kind: String(f.planar_limit ?? '') };
  });
  keptFailures = { results, record, locale, out };
  return out;
}

export function slicedFlatReason(s: State, objectId: number): { why: string; head: boolean; tryDuct: boolean; limit?: ObjectResult['limit'] } | null {
  const failure = curveFailures(s).find((f) => f.objectId === objectId);
  const r = plateResults(s).find((p) => p.objectId === objectId);
  const o = s.objects.find((p) => p.id === objectId);
  const why = failure?.why ?? (r ? flatReason(r, o, effectiveConfig(s, 'process'))?.why ?? r.flatWhy : undefined);
  if (!why) return null;
  return { why: ja() ? why : why[0].toUpperCase() + why.slice(1), head: (r?.limit?.kind === 'access' && r.limit.accessBy !== 'nozzle') || !!failure?.tryDuct, tryDuct: !!failure?.tryDuct, limit: r?.limit };
}

const sliceAgain = () => void import('./actions').then((m) => m.slice());

export function sliceFlatInstead(failures: CurveFailure[]) {
  const ids = failures.flatMap((f) => (f.objectId != null ? [f.objectId] : []));
  const end = beginStep('Slice flat instead');
  try {
    if (ids.length) for (const id of ids) applyStyle('standard', id);
    else applyStyle('standard');
  } finally {
    end();
  }
  sliceAgain();
}

export function trySmoothest(f: CurveFailure) {
  if (f.objectId != null) applyStyle('smooth', f.objectId);
  else applyStyle('smooth');
  sliceAgain();
}

export function tryIgnoreDuct() {
  undoable('Ignore cooling duct', () => setOption('process', 'nonplanar_ignore_duct', '1'));
  sliceAgain();
}

export function plateResults(s: State): PlateResult[] {
  const record = s.job.state === 'done' && !s.job.stale ? s.job.status?.record : undefined;
  const locale = getLocale();
  if (kept && kept.record === record && kept.objects === s.objects && kept.rec === s.recommendedStyle && kept.locale === locale) return kept.out;
  if (record && !explain) return NONE;
  const results = explain?.objectResults(record) ?? [];
  const bare = (n: string) => n.replace(/\.(stl|obj|3mf|step|stp|drc)$/i, '');
  const process = effectiveConfig(s, 'process');
  const out = results.flatMap((r) => {
    const o = s.objects.length === 1 && results.length === 1 ? s.objects[0] : s.objects.find((p) => bare(p.name) === bare(r.name));
    const partial = partialLine(r);
    return [{ ...r, fact: o ? topFact(r, o, process) : r.fact, objectId: o?.id, label: bareName(o?.name ?? r.name), ...(r.printedFlat ? { flat: flatLine(r, o, process) } : {}), ...(partial ? { partial } : {}) }];
  });
  kept = { record, objects: s.objects, rec: s.recommendedStyle, locale, out };
  return out;
}
