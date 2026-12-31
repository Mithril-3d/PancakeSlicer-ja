import { Range } from './Range';
import { Dropdown } from './Dropdown';
import { useState } from 'react';
import { useLocale } from '../i18n';
import { getState } from '../state/store';
import { simplifyModel, triangleCount } from '../plater/meshOps';
import { Modal, ModalBody, ModalFooter, ModalTitle } from './Modal';

const LEVELS: [string, string, number][] = [
  ['Extra high', '最高', 0.001],
  ['High', '高', 0.01],
  ['Medium', '中', 0.1],
  ['Low', '低', 0.5],
  ['Extra low', '最低', 1],
];

export default function SimplifyDialog({ close }: { close(): void }) {
  const ja = useLocale() === 'ja';
  const s = getState(), o = s.objects.find((x) => x.id === s.selected?.object);
  const [useCount, setUseCount] = useState(false);
  const [level, setLevel] = useState(2);
  const [ratio, setRatio] = useState(50);
  if (!o) return null;
  const total = triangleCount(o), wanted = Math.max(1, Math.round(total * (1 - ratio / 100)));
  const count = useCount;
  return (
    <Modal size="m" label={ja ? `${o.name} を簡略化` : `Simplify ${o.name}`} onClose={close}>
      <ModalTitle title={ja ? `${o.name} を簡略化` : `Simplify ${o.name}`} onClose={close} />
      <ModalBody className="modal-fields">
        {<div className="form-row"><span>{ja ? '方式' : 'Method'}</span><Dropdown className="combo" aria-label={ja ? '方式' : 'Method'} value={count ? 'count' : 'level'} onValueChange={(next) => setUseCount(next === 'count')} options={[{ value: 'level', label: ja ? '精細度' : 'Detail level' }, { value: 'count', label: ja ? '削減率' : 'Reduce by' }]} /></div>}
        {!count ? <label className="form-row"><span>{ja ? '精細度' : 'Detail level'}</span>
          <Dropdown className="combo" value={level} aria-label={ja ? '精細度' : 'Detail level'} onValueChange={(next) => setLevel(Number(next))} options={[...LEVELS.map(([en, jp], i) => ({ value: i, label: ja ? jp : en }))]} /></label>
          : <label className="form-row"><span>{ja ? '削減率' : 'Reduce by'}</span><span className="modal-unit simplify-ratio">
            <Range min={0} max={99} step={1} value={ratio} aria-label={ja ? '削減率' : 'Reduce by'} onValueChange={(next) => setRatio(next)} />
            <input className="text num" type="number" min={0} max={99} step={0.5} value={ratio} aria-label={ja ? '削減率（%）' : 'Reduce by, percent'} onChange={(e) => setRatio(Math.min(99, Math.max(0, Number(e.target.value) || 0)))} /><span>%</span></span></label>}
        <div className="form-row"><span>{ja ? '三角形数' : 'Triangles'}</span><span>{total.toLocaleString()}{count && <> → {wanted.toLocaleString()}</>}</span></div>
      </ModalBody>
      <ModalFooter>
        <button type="button" className="btn" onClick={close}>{ja ? 'キャンセル' : 'Cancel'}</button>
        <button type="button" className="btn-primary" disabled={count && ratio === 0} onClick={() => { close(); void simplifyModel(o.id, wanted, count ? undefined : LEVELS[level][2]); }}>{ja ? '簡略化' : 'Simplify'}</button>
      </ModalFooter>
    </Modal>
  );
}
