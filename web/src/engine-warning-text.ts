import { OPTIONS } from './options';
import { bareName, type EngineWarning } from './engine-warnings';
import { getLocale, tOptionLabel } from './i18n';

const n = (v: unknown) => Number(v).toLocaleString('en-US');
const optionName = (key: unknown) => {
  if (typeof key !== 'string') return getLocale() === 'ja' ? '設定' : 'A setting';
  const raw = OPTIONS[key]?.full_label || OPTIONS[key]?.label || key;
  return tOptionLabel(key, raw);
};
const motion = (p: Record<string, unknown>, what: string) => {
  const name = optionName(p.option);
  return name.toLowerCase().includes(what) ? name : `${name} ${what}`;
};
const capped = (p: Record<string, unknown>, what: string, jaWhat: string) =>
  getLocale() === 'ja'
    ? `${optionName(p.option)}（${jaWhat}）はプリンター上限に制限されました${p.limit != null ? ` (${p.limit})` : ''}`
    : `${motion(p, what)} is capped to the printer's limit${p.limit != null ? ` (${p.limit})` : ''}`;

const WARNING_TEXTS_EN: Record<string, ((p: Record<string, unknown>) => string) | null> = {
  curved_tops_head_strike_planar: () => 'Some curved areas were kept flat so the print head stays clear',
  curved_tops_all_struck_planar: () => 'Printed with flat layers because the print head would bump into every curved top',
  curved_tops_restored_planar: () => 'Printed with flat layers because no curved top was left',
  curved_tops_zaa_flat: () => 'Tops printed flat instead of contoured so the print head stays clear',
  curved_top_unreachable: () => 'Some curved areas were kept flat so the print head stays clear',
  curved_top_flat_share: (p) => `${n(p.percent)}% of the curved top prints with flat layers`,
  curved_shells_only: () => 'Only the top shells are curved; the whole part could not be',
  conformal_flat_fallback: (p) => `Printed with flat layers so the print head doesn't bump the part (${n(p.moves)} potential collisions avoided)`,
  conformal_stepped_top: (p) => `${n(p.area_mm2)} mm² of the curved top steps between layers—a smaller layer height prints it smooth`,
  smooth_morph_flat: null,
  smooth_morph_limited: () => 'Smooth morph was limited on this part',
  stress_flat: () => 'Stress-aligned layers would hit the part, so it printed flat',
  stress_limited: () => 'Stress-aligned layers were limited on this part',
  stress_infill_skipped: () => 'Infill is even, the stress could not be worked out',
  stress_walls_skipped: () => 'No extra walls were added',
  stress_loads_missing: () => 'No load is marked, so the stress is a guess',
  auto_morph_to_curved_tops: () => 'Auto printed Curved tops so the nozzle stays clear',
  auto_printed_curved: () => 'Auto printed it curved',
  auto_switched_flat: (p) => `Switched from ${p.method === 'oneshot' ? 'One-shot' : 'Auto'} to flat layers`,
  nozzle_contacts_planar: () => 'Printed with flat layers and support so the nozzle stays clear',
  slant_flat: () => 'Slant printed it with flat layers',
  multiplanar_auto: () => 'Auto printed it in several planes',
  rotary_planar: () => 'Printed with flat layers on the rotary axis',
  filament_changes_not_reduced: () => 'Fewer filament changes had no effect',
  sublayer_walls_skipped: () => 'Half-height walls were skipped',
  loop_pile_skipped: () => 'Loop pile skipped',
  brick_walls_skipped: () => 'Brick walls were skipped',
  purge_inside_skipped: () => 'Purge inside the part had no effect—it needs one nozzle, all parts printed together and no flushing into objects',
  brick_walls_limited: () => 'Brick walls stop below the curved tops',
  base_too_small: () => 'This part will fall over even with a weighed down base',
  brace_no_room: () => 'No room for tear-off braces beside this part',
  insert_pauses_no_command: () => 'This printer has no pause command, so nut and magnet pockets close without stopping. Add one under Machine G-code.',
  insert_pauses_skipped: () => 'No pauses for nuts and magnets, they only work when printing by layer',
  part_sways: (p) => p.slowed ? `Slowed above ${n(p.height)} mm because it sways on the moving bed—turned ${n(p.turn)}° it would not`
    : `Sways on the moving bed above ${n(p.height)} mm—${p.turn ? `turn it ${n(p.turn)}° or ` : ''}${p.unset ? 'set a normal printing acceleration so it can be slowed' : 'turn on Steady tall parts'}`,
  vase_waves_skipped: () => 'Rim waves skipped',
  vase_waves_limited: (p) => `Rim height lowered to ${p.height} mm`,
  atom_toolpath_note: () => 'Note from the imported toolpath',
  head_profile_fallback: () => "This printer's head shape isn't known, so a generic one was used for clearance",
  object_path_conflict: (p) => `Toolpaths for ${p.first} and ${p.second} overlap near Z ${n(p.height)} mm—move them farther apart or merge them.`,
  clearance_hits: (p) => `${n(p.moves)} moves would hit the printed part`,
  clearance_repaired: () => 'Curved moves were adjusted so the print head stays clear',
  clearance_repair_summary: () => 'Curved moves were adjusted so the print head stays clear',
  clearance_residual_hits: (p) => `${n(p.moves)} curved moves still brush the printed part`,
  wave_hits: (p) => `${n(p.moves)} wave moves would hit the printed part`,
  mesh_repaired: () => 'Auto-repaired mesh on import',
  floating_regions: () => 'Floating overhangs detected—try rotating the model or turning on supports',
  floating_cantilever: () => 'Floating cantilever detected—try rotating the model or turning on supports',
  large_overhangs: () => 'Large overhangs detected—try rotating the model or turning on supports',
  may_need_support: () => 'This part needs support',
  support_added: (p) => `Support added so it doesn't float (${n(p.volume_mm3)} mm³)`,
  empty_layers: () => 'Some layers came out empty—part of the model is paper-thin or needs a mesh repair',
  xy_compensation_ignored_color: () => "XY size compensation isn't used on color-painted objects",
  xy_compensation_ignored_fuzzy: () => "XY size compensation isn't used on fuzzy-skin-painted objects",
  brim_clipped: () => 'Part of the brim was clipped at the bed edge—move the objects inward for a full brim',
  priming_region_close: () => 'The print is very close to the priming area—make sure nothing collides',
  precise_seam: () => 'Precise seam could not be used everywhere',
  belt_purge_overflow: () => "The belt purge tower can't absorb all the purge—widen it or reduce flushing volumes",
  imex_mode_fallback: () => 'Printing in Primary mode: the chosen tool mode has no tools assigned',
  temperature_lines_suspect: () => 'Heads up: some temperature commands in the G-code look off',
  outside_print_volume: (p) => p.part === 'prime_tower' ? 'The prime tower is partly outside the printable area' : 'Part of the print is taller than the printer can reach',
  jerk_capped: (p) => capped(p, 'jerk', 'ジャーク'),
  acceleration_capped: (p) => capped(p, 'acceleration', '加速度'),
  junction_deviation_capped: (p) => capped(p, 'junction deviation', 'ジャンクション偏差'),
  jerk_low: (p) => `${motion(p, 'jerk')} is very low, which can leave ripples or blobs on curved walls`,
  sla_drilling_failed: () => "The holes couldn't be drilled into the model",
  sla_drilling_partial: () => "Some holes couldn't be drilled into the model",
  sla_hollowing_unsuitable: () => "This model can't be hollowed",
  object_warning: null,
};

const WARNING_TEXTS_JA: Record<string, ((p: Record<string, unknown>) => string) | null> = {
  curved_tops_head_strike_planar: () => 'プリントヘッドの干渉を避けるため、一部の曲面を平面積層にしました',
  curved_tops_all_struck_planar: () => 'すべての曲面トップでヘッドが干渉するため、平面積層でスライスしました',
  curved_tops_restored_planar: () => '曲面トップとして残る領域がなかったため、平面積層でスライスしました',
  curved_tops_zaa_flat: () => 'ヘッド干渉を避けるため、上面はコンタリングせず平面積層にしました',
  curved_top_unreachable: () => 'プリントヘッドの干渉を避けるため、一部の曲面を平面積層にしました',
  curved_top_flat_share: (p) => `曲面トップの ${n(p.percent)}% は平面レイヤーで印刷されます`,
  curved_shells_only: () => 'パーツ全体の曲面化ができなかったため、上面シェルのみ曲面化しました',
  conformal_flat_fallback: (p) => `ヘッド干渉を避けるため平面積層に切り替えました（${n(p.moves)} 箇所の干渉リスクを回避）`,
  conformal_stepped_top: (p) => `曲面トップのうち ${n(p.area_mm2)} mm² に段差が残ります（積層ピッチを小さくすると滑らかになります）`,
  smooth_morph_flat: null,
  smooth_morph_limited: () => 'このパーツではスムーズモーフの適用範囲が制限されました',
  stress_flat: () => '応力配向レイヤーがパーツと干渉するため、平面積層に切り替えました',
  stress_limited: () => 'このパーツでは応力配向レイヤーの適用範囲が制限されました',
  stress_infill_skipped: () => '応力を計算できなかったため、通常の均一インフィルを使用します',
  stress_walls_skipped: () => '追加ウォールは適用されませんでした',
  stress_loads_missing: () => '荷重が指定されていないため、推定応力で計算しました',
  auto_morph_to_curved_tops: () => 'ノズルのクリアランス確保のため、自動モードが「曲面トップ」を選択しました',
  auto_printed_curved: () => '自動モードが曲面積層を選択しました',
  auto_switched_flat: (p) => `${p.method === 'oneshot' ? 'ワンショット曲面' : '自動'}から平面積層に切り替えました`,
  nozzle_contacts_planar: () => 'ノズル干渉を避けるため、平面積層とサポートでスライスしました',
  slant_flat: () => '傾斜積層が適用できなかったため、平面積層でスライスしました',
  multiplanar_auto: () => '自動モードが複数の傾斜平面でスライスしました',
  rotary_planar: () => '回転軸で平面積層を使用しました',
  filament_changes_not_reduced: () => 'フィラメント切替回数の削減は効果がありませんでした',
  sublayer_walls_skipped: () => '半層ウォールはスキップされました',
  loop_pile_skipped: () => 'ループパイルはスキップされました',
  brick_walls_skipped: () => 'レンガ積みウォールはスキップされました',
  purge_inside_skipped: () => 'パーツ内部パージは無効でした（単一ノズル・全パーツ同時印刷・オブジェクトへのフラッシュ無効が必要）',
  brick_walls_limited: () => 'レンガ積みウォールは曲面トップの下で終了します',
  base_too_small: () => '底面を重くしてもこのパーツは転倒する可能性があります',
  brace_no_room: () => 'このパーツの横に補強ブレースを配置するスペースがありません',
  insert_pauses_no_command: () => 'このプリンターには一時停止コマンドが未設定のため、ナット・磁石ポケットで停止しません。マシン G-code に追加してください。',
  insert_pauses_skipped: () => 'ナット・磁石用の一時停止はレイヤー順印刷のときのみ有効です',
  part_sways: (p) => p.slowed ? `ベッド移動による揺れを防ぐため高さ ${n(p.height)} mm 以上で減速しました（${n(p.turn)}° 回転すると揺れにくくなります）`
    : `高さ ${n(p.height)} mm 以上でベッド移動により揺れる恐れがあります（${p.turn ? `${n(p.turn)}° 回転するか、` : ''}${p.unset ? '通常印刷加速度を設定してください' : '「背の高いパーツを安定化」を有効にしてください'}）`,
  vase_waves_skipped: () => 'リムウェーブはスキップされました',
  vase_waves_limited: (p) => `リム高さを ${p.height} mm に引き下げました`,
  atom_toolpath_note: () => 'インポートされたツールパスからの注記',
  head_profile_fallback: () => 'このプリンターのヘッド形状が未登録のため、汎用ヘッドモデルでクリアランス検査を行いました',
  object_path_conflict: (p) => `Z ${n(p.height)} mm 付近で ${p.first} と ${p.second} のパスが重なっています。間隔を広げるか結合してください。`,
  clearance_hits: (p) => `${n(p.moves)} 箇所の移動パスが造形物と干渉する可能性があります`,
  clearance_repaired: () => 'プリントヘッドが干渉しないよう曲面パスを自動調整しました',
  clearance_repair_summary: () => 'プリントヘッドが干渉しないよう曲面パスを自動調整しました',
  clearance_residual_hits: (p) => `${n(p.moves)} 箇所の曲面パスが造形物にわずかに接触する可能性があります`,
  wave_hits: (p) => `${n(p.moves)} 箇所の波状パスが造形物と干渉する可能性があります`,
  mesh_repaired: () => 'インポート時にメッシュを自動修復しました',
  floating_regions: () => '空中に浮いたオーバーハングを検出しました。向きを変えるかサポートを有効にしてください',
  floating_cantilever: () => '浮いた片持ち構造を検出しました。向きを変えるかサポートを有効にしてください',
  large_overhangs: () => '大きなオーバーハングを検出しました。向きを変えるかサポートを有効にしてください',
  may_need_support: () => 'このパーツにはサポートが必要です',
  support_added: (p) => `浮き防止のためサポートを追加しました (${n(p.volume_mm3)} mm³)`,
  empty_layers: () => '空のレイヤーが発生しました。極薄形状があるかメッシュ修復が必要です',
  xy_compensation_ignored_color: () => 'カラーペイントされたオブジェクトには XY 寸法補正は適用されません',
  xy_compensation_ignored_fuzzy: () => 'ファジースキンペイントされたオブジェクトには XY 寸法補正は適用されません',
  brim_clipped: () => 'ブリムの一部がベッド端で切れました。モデルを内側へ移動してください',
  priming_region_close: () => '造形物がプライミング領域に非常に近いです。干渉がないか確認してください',
  precise_seam: () => '一部の箇所で精密シームを適用できませんでした',
  belt_purge_overflow: () => 'ベルトパージタワーでパージ量を吸収しきれません。幅を広げるかフラッシュ量を減らしてください',
  imex_mode_fallback: () => '選択したツールモードにツールが未割り当てのため、プライマリモードで印刷します',
  temperature_lines_suspect: () => 'G-code内の一部の温度コマンドに異常がある可能性があります',
  outside_print_volume: (p) => p.part === 'prime_tower' ? 'プライムタワーの一部が造形領域外にはみ出しています' : '造形物の一部がプリンターの最大高さを超えています',
  jerk_capped: (p) => capped(p, 'jerk', 'ジャーク'),
  acceleration_capped: (p) => capped(p, 'acceleration', '加速度'),
  junction_deviation_capped: (p) => capped(p, 'junction deviation', 'ジャンクション偏差'),
  jerk_low: (p) => `${optionName(p.option)}（ジャーク）が非常に低いため、曲面壁に波紋やダマが出る可能性があります`,
  sla_drilling_failed: () => 'モデルに穴を開けられませんでした',
  sla_drilling_partial: () => '一部の穴をモデルに開けられませんでした',
  sla_hollowing_unsuitable: () => 'このモデルは中空化できません',
  object_warning: null,
};

const WITH_DETAIL = new Set(['curved_top_flat_share', 'curved_shells_only', 'smooth_morph_limited', 'stress_limited', 'stress_infill_skipped', 'stress_walls_skipped', 'auto_printed_curved', 'auto_switched_flat',
  'slant_flat', 'multiplanar_auto', 'rotary_planar', 'filament_changes_not_reduced', 'sublayer_walls_skipped', 'loop_pile_skipped', 'brick_walls_skipped', 'brick_walls_limited', 'vase_waves_skipped', 'vase_waves_limited', 'atom_toolpath_note', 'may_need_support',
  'precise_seam', 'imex_mode_fallback', 'clearance_hits', 'clearance_repair_summary', 'clearance_residual_hits', 'head_profile_fallback']);

export function warningText(w: EngineWarning): string | null {
  if (w.code === 'object_warning' || w.code === 'settings_warning') return w.detail ?? null;
  const table = getLocale() === 'ja' ? WARNING_TEXTS_JA : WARNING_TEXTS_EN;
  if (!(w.code in table)) {
    return getLocale() === 'ja'
      ? `スライサーから警告が報告されました (${w.code.replace(/_/g, ' ')})`
      : `The slicer reported a warning (${w.code.replace(/_/g, ' ')})`;
  }
  return table[w.code]?.(w.params ?? {}) ?? null;
}
const keepsDetail = (w: EngineWarning) => (!(w.code in WARNING_TEXTS_EN) && w.code !== 'settings_warning') || WITH_DETAIL.has(w.code);
export interface PlainWarning {
  object?: string;
  code: string;
  text: string | null;
  detail?: string;
  setting?: string;
}

export function plainWarnings(warnings: EngineWarning[], objectNames: string[]): PlainWarning[] {
  const names = new Set(objectNames.map(bareName).filter(Boolean));
  const floating = new Set(warnings.filter((w) => w.code === 'floating_regions').map((w) => w.object));
  return warnings.filter((w) => w.code !== 'empty_layers' || !floating.has(w.object)).map((w) => {
    const named = !w.object && w.code === 'object_warning' ? /^(.+?): (.+)$/s.exec(w.detail ?? '') : null;
    if (named && names.has(bareName(named[1]))) return { object: bareName(named[1]), code: w.code, text: named[2] };
    const object = w.object && names.has(bareName(w.object)) ? bareName(w.object) : w.object;
    return { ...(object ? { object } : {}), code: w.code, text: warningText(w), ...(w.code === 'part_sways' && !w.params?.slowed ? { setting: w.params?.unset ? 'default_acceleration' : 'steady_tall_parts' } : {}), ...(keepsDetail(w) && w.detail ? { detail: w.params?.option ? `${optionName(w.params.option)}: ${w.detail}` : w.detail } : {}) };
  });
}

export const RISKS = new Set(['object_warning', 'clearance_hits', 'clearance_residual_hits']);
export const riskTexts = (warnings: EngineWarning[] | undefined, objectNames: string[]) =>
  [...new Set(plainWarnings(warnings ?? [], objectNames).flatMap((w) => w.text && RISKS.has(w.code) ? [w.text] : []))];
export const detailTexts = (warnings: EngineWarning[] | undefined, objectNames: string[]) =>
  [...new Set(plainWarnings(warnings ?? [], objectNames).flatMap((w) => [...w.text && !RISKS.has(w.code) ? [w.text] : [], ...w.detail ? [w.detail] : []]))];
