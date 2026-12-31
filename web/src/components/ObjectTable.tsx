import { Check } from './Check';
import { Dropdown } from './Dropdown';
import { useLocale } from '../i18n';
import { effectiveConfig, getState, setState, useStore, type PlateObject, type State } from '../state/store';
import { undoable } from '../state/history';
import { listedPlates } from '../plater/plates';
import { Modal, ModalFooter, ModalTitle } from './Modal';
import { slotFilaments } from '../profiles/slots';

type Col = { key: string; label: string; labelJa: string; kind: 'float' | 'int' | 'percent' | 'bool' | 'enum'; choices?: [string, string, string][] };
const COLS: Col[] = [
  { key: 'layer_height', label: 'Layer height', labelJa: '積層ピッチ', kind: 'float' },
  { key: 'wall_loops', label: 'Wall loops', labelJa: 'ウォール数', kind: 'int' },
  { key: 'sparse_infill_density', label: 'Infill density(%)', labelJa: 'インフィル密度(%)', kind: 'percent' },
  { key: 'enable_support', label: 'Support', labelJa: 'サポート', kind: 'bool' },
  { key: 'brim_type', label: 'Brim', labelJa: 'ブリム', kind: 'enum', choices: [
    ['auto_brim', 'Auto', '自動'],
    ['brim_ears', 'Mouse ear', 'マウスイヤー'],
    ['painted', 'Painted', 'ペイント'],
    ['outer_only', 'Outer brim only', '外側ブリムのみ'],
    ['inner_only', 'Inner brim only', '内側ブリムのみ'],
    ['outer_and_inner', 'Outer and inner brim', '外側と内側のブリム'],
    ['no_brim', 'No-brim', 'ブリムなし'],
    ['lifting_edges', 'Lifting edges', '反りやすいエッジ'],
  ] },
  { key: 'outer_wall_speed', label: 'Outer wall speed', labelJa: '外壁速度', kind: 'float' },
];

function editObject(id: number, name: string, f: (o: PlateObject) => PlateObject) {
  undoable(name, () => setState((s) => ({
    objects: s.objects.map((o) => (o.id === id ? f(o) : o)),
    projectPlates: s.projectPlates.map((p) => (p.index === s.plateIndex ? p : { ...p, objects: p.objects.map((o) => (o.id === id ? f(o) : o)) })),
  })));
}

const setting = (id: number, key: string, value: string | null) => editObject(id, value === null ? 'Reset object setting' : 'Change object setting', (o) => {
  const settings = { ...o.settings };
  if (value === null) delete settings[key];
  else settings[key] = value;
  return { ...o, settings };
});

function Cell({ s, o, col }: { s: State; o: PlateObject; col: Col }) {
  const ja = useLocale() === 'ja';
  const label = ja ? col.labelJa : col.label;
  const own = o.settings[col.key];
  const value = String(own ?? effectiveConfig(s, 'process')[col.key] ?? '');
  const set = (v: string) => setting(o.id, col.key, v);
  const input = col.kind === 'bool'
    ? <Check checked={value === '1' || value === 'true'} aria-label={label} onCheckedChange={(next) => set(next ? '1' : '0')} />
    : col.kind === 'enum'
      ? <Dropdown className="combo" value={value} aria-label={label} onValueChange={set} options={[...col.choices!.map(([k, en, jp]) => ({ value: k, label: ja ? jp : en }))]} />
      : <input className="text num" type="number" step={col.kind === 'float' ? 0.01 : 1} defaultValue={parseFloat(value) || 0} key={value} aria-label={label}
        onBlur={(e) => { const n = Number(e.target.value); if (Number.isFinite(n) && String(n) !== String(parseFloat(value))) set(col.kind === 'percent' ? `${n}%` : String(n)); }}
        onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }} />;
  return (
    <td className={own === undefined ? 'global' : ''}>
      {input}
      {own !== undefined && <button type="button" className="icon-reset" title={ja ? 'グローバル値にリセット' : 'Reset to the global value'} onClick={() => setting(o.id, col.key, null)}>↺</button>}
    </td>
  );
}

export default function ObjectTable({ close }: { close(): void }) {
  const ja = useLocale() === 'ja';
  useStore((s) => s.objects);
  useStore((s) => s.projectPlates);
  const s = getState();
  const rows = listedPlates(s).flatMap((p) => p.objects.map((o) => ({ plate: p.index, o })));
  return (
    <Modal size="xl" label={ja ? 'オブジェクト' : 'Objects'} onClose={close}>
      <ModalTitle title={ja ? 'オブジェクト' : 'Objects'} onClose={close} />
      <div className="object-table-body">
        <table className="object-table">
          <thead><tr><th>{ja ? '造形可能' : 'Printable'}</th><th>{ja ? 'プレート' : 'Plate'}</th><th>{ja ? '名前' : 'Name'}</th><th>{ja ? 'フィラメント' : 'Filament'}</th>{COLS.map((c) => <th key={c.key}>{ja ? c.labelJa : c.label}</th>)}</tr></thead>
          <tbody>
            {rows.map(({ plate, o }) => (
              <tr key={o.id}>
                <td><Check aria-label={ja ? '造形可能' : 'Printable'} checked={o.instances.every((i) => i.printable !== false)}
                  onCheckedChange={(next) => editObject(o.id, 'Change printable', (x) => ({ ...x, instances: x.instances.map((i) => ({ ...i, printable: next })) }))} /></td>
                <td>{plate}</td>
                <td className="name" data-full-text={o.name}>{o.name}</td>
                <td><Dropdown className="combo" value={o.extruder} aria-label={ja ? 'フィラメント' : 'Filament'} onValueChange={(next) => editObject(o.id, 'Change filament', (x) => ({ ...x, extruder: Number(next) }))} options={[...slotFilaments(s).map((_, i) => ({ value: i + 1, label: i + 1 }))]} /></td>
                {COLS.map((c) => <Cell key={c.key} s={s} o={o} col={c} />)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ModalFooter><button type="button" className="btn-primary" onClick={close}>{ja ? '閉じる' : 'Close'}</button></ModalFooter>
    </Modal>
  );
}
