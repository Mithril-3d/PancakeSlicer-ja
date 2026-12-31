import { Check } from './Check';
import { useState } from 'react';
import { newProject, slice } from '../actions';
import { getLocale, useLocale } from '../i18n';
import { effectiveConfig, getState, setState, toast, useStore, type CalibMenu } from '../state/store';
import { calibrationRuns } from '../calibration-result';
import { Dropdown } from './Dropdown';
import { Modal, ModalBody, ModalFooter, ModalTitle } from './Modal';

type Values = Record<string, string>;
type Field =
  | { key: string; label: string; unit?: string; list?: boolean; show?: (v: Values) => boolean }
  | { key: string; label: string; check: true; show?: (v: Values) => boolean };
type Group = { legend: string; key: string; options: [string, string][]; preset?: (choice: string, v: Values) => Values };
interface Calib {
  title: string;
  groups?: Group[];
  settings: string;
  fields: Field[];
  note?: string;
  wiki: string;
  defaults(cfg: ReturnType<typeof printer>): Values;
  run(v: Values, cfg: ReturnType<typeof printer>): string | { kind: string; params: Values };
}

const num = (v: string) => v.trim() === '' ? Number.NaN : Number(v);
const first = (v: unknown) => String(Array.isArray(v) ? v[0] ?? '' : v ?? '');

function printer() {
  const s = getState();
  const m = effectiveConfig(s, 'machine'), f = effectiveConfig(s, 'filament', 0);
  const flavor = first(m.gcode_flavor);
  return {
    flavor,
    reprap: flavor === 'reprapfirmware',
    junction: flavor === 'marlin2' && Number(first(m.machine_max_junction_deviation)) > 0,
    bowden: first(m.extruder_type) === 'Bowden',
    filament: first(f.filament_type).toUpperCase(),
  };
}

const TEMPS: Record<string, [number, number]> = { PLA: [230, 190], 'ABS/ASA': [270, 230], PETG: [250, 230], PCTG: [280, 240], TPU: [240, 210], 'PA-CF': [320, 280], 'PET-CF': [320, 280] };
const tempType = (filament: string) => filament === 'ABS' || filament === 'ASA' ? 'ABS/ASA' : TEMPS[filament] ? filament : 'PLA';

const shapers = (flavor: string): [string, string][] =>
  (flavor === 'klipper' ? ['Default', 'ZV', 'MZV', 'ZVD', 'EI', '2HUMP_EI', '3HUMP_EI']
    : flavor === 'reprapfirmware' ? ['Default', 'MZV', 'ZVD', 'ZVDD', 'ZVDDD', 'EI2', 'EI3', 'DAA']
    : flavor === 'marlin2' ? ['ZV'] : ['Default']).map((t) => [t, t]);
const firmwareNote = (flavor: string, ja: boolean) =>
  flavor === 'marlin2' || flavor === 'marlin'
    ? (ja ? 'Marlin バージョン 2.1.2 以上\nFixed-Time モーションは未実装です。' : 'Marlin version => 2.1.2\nFixed-Time motion not yet implemented.')
    : flavor === 'klipper'
      ? (ja ? 'Klipper バージョン 0.9.0 以上' : 'Klipper version => 0.9.0')
      : flavor === 'reprapfirmware'
        ? (ja ? 'RepRapFirmware バージョン 3.4.0 以上\n対応しているシェーパーの種類はファームウェアのドキュメントを確認してください。' : 'RepRap firmware version => 3.4.0\nCheck your firmware documentation for supported shaper types.')
        : (ja ? '注意: お使いのプリンターのファームウェアがこのキャリブレーション項目に対応しているか確認してください。' : 'Heads up: make sure your printer\'s firmware supports the calibration option you choose here.');

const CALIB_JA: Record<string, string> = {
  'Temperature calibration': '温度キャリブレーション',
  'Max volumetric speed test': '最大体積速度テスト',
  'PA Calibration': 'PA キャリブレーション',
  'Flow Ratio Calibration': '流量比キャリブレーション',
  Retraction: 'リトラクション',
  'Cornering test': 'コーナリングテスト',
  'Input shaping Frequency test': 'インプットシェーピング周波数テスト',
  'Input shaping Damp test': 'インプットシェーピング減衰テスト',
  'VFA test': 'VFA テスト',
  'Filament type': 'フィラメント種類',
  'Extruder type': 'エクストルーダー種類',
  Method: '方式',
  'Calibration Test Type': 'キャリブレーションテスト種別',
  'Top Surface Pattern': '上面パターン',
  'Test model': 'テストモデル',
  'Input shaper type': 'インプットシェーパー種別',
  Custom: 'カスタム',
  Default: 'デフォルト',
  DDE: 'ダイレクト (DDE)',
  Bowden: 'ボーデン',
  'PA Tower': 'PA タワー',
  'PA Line': 'PA ライン',
  'PA Pattern': 'PA パターン',
  'Pass 1 (Coarse)': 'パス 1（粗調整）',
  'Pass 2 (Fine)': 'パス 2（微調整）',
  'YOLO (Recommended)': 'YOLO（推奨）',
  'YOLO (Perfectionist)': 'YOLO（高精度）',
  'Archimedean Chords': 'アルキメデス螺旋',
  Monotonic: '単調',
  'Ringing Tower': 'リンギングタワー',
  'Fast Tower': '高速タワー',
  'Start temp': '開始温度',
  'End temp': '終了温度',
  'Auto-scale for nozzle': 'ノズル径に合わせて自動スケール',
  'Start volumetric speed': '開始体積速度',
  'End volumetric speed': '終了体積速度',
  Step: 'ステップ',
  'Start PA': '開始 PA',
  'End PA': '終了 PA',
  'PA step': 'PA ステップ',
  Accelerations: '加速度',
  Speeds: '速度',
  'Print numbers': '数値をプリント',
  'Start retraction length': '開始リトラクション距離',
  'End retraction length': '終了リトラクション距離',
  Start: '開始値',
  End: '終了値',
  'X Start': 'X 開始',
  'X End': 'X 終了',
  'Y Start': 'Y 開始',
  'Y End': 'Y 終了',
  Damp: '減衰',
  'Frequency X': '周波数 X',
  'Frequency Y': '周波数 Y',
  'Damp Start': '減衰開始',
  'Damp End': '減衰終了',
  'Start speed': '開始速度',
  'End speed': '終了速度',
  'Tip: Lower values give you sharper corners, though prints will run a bit slower.': 'ヒント: 値を小さくすると角がシャープになりますが、プリント時間はやや長くなります。',
  'Tip: Leave Damp at 0 to use your printer\'s default or saved damping value.': 'ヒント: 減衰を 0 のままにすると、プリンターのデフォルト値または保存済みの減衰値が使われます。',
  'Tip: Enter the X and Y frequencies you found in the frequency test.': 'ヒント: 周波数テストで確認した X・Y の周波数を入力してください。',
};
const jaText = (ja: boolean, text: string) => (ja ? CALIB_JA[text] ?? text : text);

const MODELS: [string, string][] = [['0', 'Ringing Tower'], ['1', 'Fast Tower']];
const range = (start: string, end: string, step: string, v: Values) => num(v[start]) > 0 && num(v[step]) > 0 && num(v[end]) >= num(v[start]) + num(v[step]);

const paDefaults = (method: string, bowden: boolean): Values => ({
  start: '0', end: bowden ? '1' : method === 'pa-pattern' ? '0.08' : '0.1',
  step: method === 'pa-pattern' ? (bowden ? '0.05' : '0.005') : bowden ? '0.02' : '0.002',
  print_numbers: method === 'pa-tower' ? '0' : '1',
});

export const CALIBS: Record<Exclude<CalibMenu, 'nonplanar'>, Calib> = {
  temperature: {
    title: 'Temperature calibration', settings: 'Settings', wiki: 'temp_calib',
    groups: [{ legend: 'Filament type', key: 'type', options: [...Object.keys(TEMPS), 'Custom'].map((t) => [t, t]),
      preset: (t): Values => (TEMPS[t] ? { start: String(TEMPS[t][0]), end: String(TEMPS[t][1]) } : {}) }],
    fields: [{ key: 'start', label: 'Start temp: ', unit: '℃' }, { key: 'end', label: 'End temp: ', unit: '℃' }, { key: 'resize', label: 'Auto-scale for nozzle', check: true }],
    defaults: (p) => { const t = tempType(p.filament); return { type: t, start: String(TEMPS[t][0]), end: String(TEMPS[t][1]), resize: '1' }; },
    run: (v) => !(num(v.start) <= 500 && num(v.end) >= 155 && num(v.start) >= num(v.end) + 5)
      ? (getLocale() === 'ja' ? '温度の指定を確認してください:\n開始温度 ≤ 500 °C\n終了温度 ≥ 155 °C\n開始温度 ≥ 終了温度 + 5 °C' : 'Oops! Check those temperatures:\nStart temp ≤ 500 °C\nEnd temp ≥ 155 °C\nStart temp ≥ End temp + 5 °C')
      : { kind: 'temp-tower', params: { start: v.start, end: v.end, resize: v.resize } },
  },
  'max-flowrate': {
    title: 'Max volumetric speed test', settings: 'Settings', wiki: 'volumetric_speed_calib',
    fields: [{ key: 'start', label: 'Start volumetric speed: ', unit: 'mm³/s' }, { key: 'end', label: 'End volumetric speed: ', unit: 'mm³/s' }, { key: 'step', label: 'Step: ', unit: 'mm³/s' }],
    defaults: () => ({ start: '5', end: '20', step: '0.5' }),
    run: (v) => range('start', 'end', 'step', v) ? { kind: 'max-volumetric-speed', params: v } : (getLocale() === 'ja' ? '体積速度の指定を確認してください:\n開始 > 0\nステップ > 0\n終了 ≥ 開始 + ステップ' : 'Oops! Check those speeds:\nStart > 0\nStep > 0\nEnd ≥ Start + Step'),
  },
  'pressure-advance': {
    title: 'PA Calibration', settings: 'Settings', wiki: 'pressure_advance_calib',
    groups: [
      { legend: 'Extruder type', key: 'extruder', options: [['dde', 'DDE'], ['bowden', 'Bowden']], preset: (e, v) => paDefaults(v.method, e === 'bowden') },
      { legend: 'Method', key: 'method', options: [['pa-tower', 'PA Tower'], ['pa-line', 'PA Line'], ['pa-pattern', 'PA Pattern']], preset: (m, v) => paDefaults(m, v.extruder === 'bowden') },
    ],
    fields: [
      { key: 'start', label: 'Start PA: ' }, { key: 'end', label: 'End PA: ' }, { key: 'step', label: 'PA step: ' },
      { key: 'accelerations', label: 'Accelerations: ', list: true, show: (v) => v.method === 'pa-pattern' },
      { key: 'speeds', label: 'Speeds: ', list: true, show: (v) => v.method === 'pa-pattern' },
      { key: 'print_numbers', label: 'Print numbers', check: true, show: (v) => v.method === 'pa-line' },
    ],
    defaults: (p) => ({ extruder: p.bowden ? 'bowden' : 'dde', method: 'pa-tower', accelerations: '', speeds: '', ...paDefaults('pa-tower', p.bowden) }),
    run: (v) => {
      if (!(num(v.start) >= 0 && num(v.step) >= 0.001 && num(v.end) > num(v.start) + num(v.step)))
        return getLocale() === 'ja' ? 'PA の指定を確認してください:\n開始 PA ≥ 0\nPA ステップ ≥ 0.001\n終了 PA > 開始 PA + PA ステップ' : 'Oops! Check those PA values:\nStart PA ≥ 0\nPA step ≥ 0.001\nEnd PA > Start PA + PA step';
      const list = (s: string) => s.split(/[,\s]+/).filter(Boolean).map(Number).filter((x) => x > 0).join(';');
      const params: Values = { start: v.start, end: v.end, step: v.step };
      if (v.method === 'pa-line') params.print_numbers = v.print_numbers;
      if (v.method === 'pa-pattern') Object.assign(params, { accelerations: list(v.accelerations), speeds: list(v.speeds) });
      return { kind: v.method, params };
    },
  },
  'flow-ratio': {
    title: 'Flow Ratio Calibration', settings: 'Settings', wiki: 'flow_ratio_calib',
    groups: [{ legend: 'Calibration Test Type', key: 'test', options: [['classic-1', 'Pass 1 (Coarse)'], ['classic-2', 'Pass 2 (Fine)'], ['yolo-1', 'YOLO (Recommended)'], ['yolo-2', 'YOLO (Perfectionist)']] },
      { legend: 'Top Surface Pattern', key: 'pattern', options: [['archimedean', 'Archimedean Chords'], ['monotonic', 'Monotonic']] }],
    fields: [],
    defaults: () => ({ test: 'yolo-1', pattern: 'archimedean' }),
    run: (v) => { const [type, pass] = v.test.split('-'); return { kind: 'flow-rate', params: { type, pass, pattern: v.pattern } }; },
  },
  retraction: {
    title: 'Retraction', settings: 'Settings', wiki: 'retraction_calib',
    fields: [{ key: 'start', label: 'Start retraction length: ', unit: 'mm' }, { key: 'end', label: 'End retraction length: ', unit: 'mm' }, { key: 'step', label: 'Step: ', unit: 'mm' }],
    defaults: () => ({ start: '0', end: '2', step: '0.1' }),
    run: (v) => num(v.start) >= 0 && num(v.step) > 0 && num(v.end) >= num(v.start) + num(v.step) ? { kind: 'retraction', params: v } : (getLocale() === 'ja' ? 'リトラクションの指定を確認してください:\n開始 ≥ 0\nステップ > 0\n終了 ≥ 開始 + ステップ' : 'Oops! Check those retraction values:\nStart ≥ 0\nStep > 0\nEnd ≥ Start + Step'),
  },
  cornering: {
    title: 'Cornering test', settings: 'Cornering settings', wiki: 'cornering_calib',
    groups: [{ legend: 'Test model', key: 'model', options: [...MODELS, ['2', 'SCV-V2']] }],
    fields: [{ key: 'start', label: 'Start: ' }, { key: 'end', label: 'End: ' }],
    note: 'Tip: Lower values give you sharper corners, though prints will run a bit slower.',
    defaults: (p) => ({ model: '0', ...(p.junction ? { start: '0.000', end: '0.250' } : { start: '1.000', end: '15.000' }) }),
    run: (v, p) => {
      const max = p.junction ? 0.3 : 100;
      return !(num(v.start) >= 0 && num(v.end) <= max && num(v.end) > num(v.start))
        ? (getLocale() === 'ja' ? `コーナリングの指定を確認してください:\n0 ≤ 開始 < 終了 ≤ ${max.toFixed(3)}` : `Oops! Check those cornering values:\n0 ≤ Start < End ≤ ${max.toFixed(3)}`) : { kind: 'cornering', params: v };
    },
  },
  'input-shaping-freq': {
    title: 'Input shaping Frequency test', settings: 'Frequency settings', wiki: 'input_shaping_calib',
    groups: [{ legend: 'Test model', key: 'model', options: MODELS }],
    fields: [
      { key: 'freq_start_x', label: 'X Start: ', unit: 'Hz' }, { key: 'freq_end_x', label: 'X End: ', unit: 'Hz' },
      { key: 'freq_start_y', label: 'Y Start: ', unit: 'Hz', show: () => !printer().reprap }, { key: 'freq_end_y', label: 'Y End: ', unit: 'Hz', show: () => !printer().reprap },
      { key: 'damping', label: 'Damp: ' },
    ],
    note: 'Tip: Leave Damp at 0 to use your printer\'s default or saved damping value.',
    defaults: (p) => ({ model: '0', shaper: shapers(p.flavor)[0][0], freq_start_x: '15', freq_end_x: '110', freq_start_y: '15', freq_end_y: '110', damping: '0.150' }),
    run: (v, p) => {
      const axes = p.reprap ? ['x'] : ['x', 'y'];
      if (axes.some((a) => !(num(v[`freq_start_${a}`]) > 0 && num(v[`freq_start_${a}`]) < num(v[`freq_end_${a}`]) && num(v[`freq_end_${a}`]) < 500)))
        return getLocale() === 'ja' ? '周波数の指定を確認してください:\n0 < 開始 < 終了 < 500 Hz' : 'Oops! Check those frequencies:\n0 < Start < End < 500 Hz';
      if (!(num(v.damping) >= 0 && num(v.damping) < 1)) return getLocale() === 'ja' ? '減衰は 0 以上 1 未満（0 ≤ 減衰 < 1）にしてください。' : 'Oops! Damp needs to be between 0 and 1 (0 ≤ Damp < 1).';
      const { freq_start_y, freq_end_y, ...rest } = v;
      return { kind: 'input-shaping-freq', params: p.reprap ? rest : { ...rest, freq_start_y, freq_end_y } };
    },
  },
  'input-shaping-damp': {
    title: 'Input shaping Damp test', settings: 'Frequency settings', wiki: 'input_shaping_calib',
    groups: [{ legend: 'Test model', key: 'model', options: MODELS }],
    fields: [
      { key: 'freq_x', label: 'Frequency X: ', unit: 'Hz' }, { key: 'freq_y', label: 'Frequency Y: ', unit: 'Hz', show: () => !printer().reprap },
      { key: 'damping_start', label: 'Damp Start: ' }, { key: 'damping_end', label: 'Damp End: ' },
    ],
    note: 'Tip: Enter the X and Y frequencies you found in the frequency test.',
    defaults: (p) => ({ model: '0', shaper: shapers(p.flavor)[0][0], freq_x: '30', freq_y: '30', damping_start: '0.000', damping_end: '0.400' }),
    run: (v, p) => {
      if ([v.freq_x, ...(p.reprap ? [] : [v.freq_y])].some((f) => !(num(f) > 0 && num(f) < 500))) return getLocale() === 'ja' ? '周波数は 0 より大きく 500 Hz 未満にしてください。' : 'Oops! Frequencies need to be between 0 and 500 Hz.';
      if (!(num(v.damping_start) >= 0 && num(v.damping_start) < num(v.damping_end) && num(v.damping_end) <= 1))
        return getLocale() === 'ja' ? '減衰の範囲を確認してください: 0 ≤ 開始 < 終了 ≤ 1。' : 'Oops! Check that damping range: 0 ≤ Start < End ≤ 1.';
      const { freq_y, ...rest } = v;
      return { kind: 'input-shaping-damp', params: p.reprap ? rest : { ...rest, freq_y } };
    },
  },
  vfa: {
    title: 'VFA test', settings: 'Settings', wiki: 'vfa_calib',
    fields: [{ key: 'start', label: 'Start speed: ', unit: 'mm/s' }, { key: 'end', label: 'End speed: ', unit: 'mm/s' }, { key: 'step', label: 'Step: ', unit: 'mm/s' },
      { key: 'resize', label: 'Auto-scale for nozzle', check: true }],
    defaults: () => ({ start: '40', end: '200', step: '10', resize: '1' }),
    run: (v) => num(v.start) > 10 && num(v.step) > 0 && num(v.end) >= num(v.start) + num(v.step) ? { kind: 'vfa', params: v } : (getLocale() === 'ja' ? 'VFA 速度の指定を確認してください:\n開始 > 10\nステップ > 0\n終了 ≥ 開始 + ステップ' : 'Oops! Check those VFA speeds:\nStart > 10\nStep > 0\nEnd ≥ Start + Step'),
  },
};

const withShapers = (c: Calib, flavor: string): Calib => c.title.startsWith('Input shaping')
  ? { ...c, groups: [...(c.groups ?? []), { legend: 'Input shaper type', key: 'shaper', options: shapers(flavor) }] } : c;

export async function runCalibration(kind: string, params: string, head?: string) {
  const s = getState();
  if (s.objects.length || s.projectPlates.some((pl) => pl.objects.length)) {
    await newProject();
    const after = getState();
    if (after.objects.length || after.projectPlates.some((pl) => pl.objects.length)) return false;
  }
  setState({ calibDialog: null });
  void slice({ kind, params, head });
  return true;
}

export default function CalibDialog({ which }: { which: Exclude<CalibMenu, 'nonplanar'> }) {
  const ja = useLocale() === 'ja';
  const p = printer();
  const c = withShapers(CALIBS[which], p.flavor);
  const [v, setV] = useState<Values>(() => c.defaults(p));
  const saved = useStore((s) => calibrationRuns(s).find((run) => run.test === which)?.test);
  const close = () => setState({ calibDialog: null });
  const ok = async () => {
    const result = c.run(v, p);
    if (typeof result === 'string') return toast('calibration_values_invalid', { detail: result });
    await runCalibration(result.kind, Object.entries(result.params).map(([k, x]) => `${k}=${x}`).join(','));
  };
  const title = jaText(ja, c.title);
  return (
    <Modal size="m" label={title} onClose={close}>
      <ModalTitle title={title} onClose={close} />
      <form onSubmit={(e) => { e.preventDefault(); void ok(); }}>
        <ModalBody className="modal-fields">
          {c.groups?.map((g) => {
            const pick = (value: string) => setV({ ...v, [g.key]: value, ...g.preset?.(value, v) });
            const legend = jaText(ja, g.legend.replace(/:\s*$/, ''));
            return <div key={g.key} className="modal-fields">
              <div className="form-row"><span>{legend}</span>{<Dropdown className="combo" aria-label={legend} value={v[g.key]} onValueChange={pick} options={g.options.map(([value, label]) => ({ value, label: jaText(ja, label) }))} />}</div>
              {g.key === 'shaper' && <p className="flush-note">{firmwareNote(p.flavor, ja)}</p>}
            </div>;
          })}
          {c.fields.filter((f) => !f.show || f.show(v)).map((f) => 'check' in f ? (
            <label key={f.key} className="modal-check"><Check checked={v[f.key] === '1'} onCheckedChange={(next) => setV({ ...v, [f.key]: next ? '1' : '0' })} />{jaText(ja, f.label.replace(/:\s*$/, ''))}</label>
          ) : (
            <label key={f.key} className="form-row"><span>{jaText(ja, f.label.replace(/:\s*$/, ''))}</span>
              <span className="modal-unit"><input className={f.list ? 'text' : 'text num'} type={f.list ? 'text' : 'number'} step="any" value={v[f.key]}
                placeholder={f.list ? (ja ? 'カンマ区切り' : 'Comma-separated') : undefined} onChange={(e) => setV({ ...v, [f.key]: e.target.value })} />{f.unit && <span>{f.unit}</span>}</span>
            </label>
          ))}
          {c.note && <p className="flush-note">{jaText(ja, c.note)}</p>}
        </ModalBody>
        <ModalFooter lead={<a className="link" href={`https://www.orcaslicer.com/wiki/${c.wiki}`} target="_blank" rel="noreferrer">{ja ? 'ガイド' : 'Guide'}</a>}>
          {saved && <button type="button" className="btn" onClick={() => setState({ calibDialog: `save:${saved}` })}>{ja ? '結果を保存' : 'Save result'}</button>}
          <button type="button" className="btn" onClick={close}>{ja ? 'キャンセル' : 'Cancel'}</button>
          <button type="submit" className="btn-primary">{ja ? 'テストを作成' : 'Create test'}</button>
        </ModalFooter>
      </form>
    </Modal>
  );
}
