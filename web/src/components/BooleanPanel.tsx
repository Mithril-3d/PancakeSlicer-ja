import { Check } from './Check';
import { Dropdown } from './Dropdown';
import { useState } from 'react';
import { useLocale } from '../i18n';
import { useStore } from '../state/store';
import { meshBoolean, type BooleanOp, type PartKey } from '../plater/meshBoolean';

const OPS: [BooleanOp, string, string][] = [['union', 'Union', '結合'], ['difference', 'Difference', '差分'], ['intersection', 'Intersection', '交差']];

export default function BooleanPanel() {
  const ja = useLocale() === 'ja';
  const o = useStore((s) => s.objects.find((x) => x.id === s.selected?.object));
  const busy = useStore((s) => s.loading === 'Mesh Boolean');
  const [op, setOp] = useState<BooleanOp>('union');
  const [del, setDel] = useState<Record<BooleanOp, boolean>>({ union: true, difference: false, intersection: false });
  const parts: [PartKey, string][] = o ? [['main', o.name], ...(o.volumes ?? []).map((v) => [v.id, v.name] as [PartKey, string])] : [];
  const [a, setA] = useState<PartKey>('main');
  const [b, setB] = useState<PartKey>(parts[1]?.[0] ?? 'main');
  if (!o) return null;
  const has = (k: PartKey) => parts.some(([p]) => p === k);
  const first = has(a) ? a : 'main';
  const second = has(b) && b !== first ? b : parts.find(([k]) => k !== first)?.[0];
  const pick = (label: string, value: PartKey, set: (k: PartKey) => void) => (
    <label className="prefs-row cut-joint-row"><span>{label}</span>
      <Dropdown className="combo" value={String(value)} aria-label={label} onValueChange={(next) => set(next === 'main' ? 'main' : Number(next))} options={[...parts.map(([k, name]) => ({ value: String(k), label: name }))]} />
    </label>
  );
  const ready = second !== undefined && !busy;
  const found = OPS.find(([k]) => k === op)!;
  const label = ja ? found[2] : found[1];
  return (
    <div className="manip-panel brim-ears">
      <div className="manip-title">{ja ? 'メッシュブーリアン' : 'Mesh Boolean'}</div>
      <div className="cut-joint-buttons" role="tablist">
        {OPS.map(([k, en, jp]) => <button key={k} type="button" role="tab" aria-selected={op === k} className={`btn ${op === k ? 'primary' : ''}`} onClick={() => setOp(k)}>{ja ? jp : en}</button>)}
      </div>
      {pick(op === 'difference' ? (ja ? '差し引き元' : 'Subtract from') : (ja ? 'パーツ 1' : 'Part 1'), first, setA)}
      {second !== undefined && pick(op === 'difference' ? (ja ? '差し引くパーツ' : 'Subtract with') : (ja ? 'パーツ 2' : 'Part 2'), second, setB)}
      {op !== 'union' && (
        <label className="prefs-row cut-joint-row"><span>{ja ? '元のパーツを削除' : 'Delete input'}</span>
          <Check checked={del[op]} onCheckedChange={(next) => setDel({ ...del, [op]: next })} />
        </label>
      )}
      <div className="cut-joint-buttons"><span style={{ flex: 1 }} />
        <button type="button" className="btn primary" disabled={!ready} onClick={() => void meshBoolean(o.id, op, first, second!, del[op])}>{label}</button>
      </div>
    </div>
  );
}
