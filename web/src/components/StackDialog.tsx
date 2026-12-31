import { useState } from 'react';
import { useLocale } from '../i18n';
import { stackCopies, stackRoom } from '../plater/stack';
import { getState } from '../state/store';
import { Check } from './Check';
import { Modal, ModalBody, ModalFooter, ModalTitle } from './Modal';

export default function StackDialog({ close }: { close(): void }) {
  const ja = useLocale() === 'ja';
  const [id] = useState(() => getState().selected?.object ?? -1);
  const [most] = useState(() => stackRoom(id));
  const [count, setCount] = useState(Math.min(5, most));
  const [iron, setIron] = useState(true);
  const ok = () => {
    close();
    stackCopies(id, count, iron);
  };
  return (
    <Modal size="m" label={ja ? 'コピーを積み重ねる' : 'Stack copies'} onClose={close}>
      <ModalTitle title={ja ? 'コピーを積み重ねる' : 'Stack copies'} onClose={close} />
      <ModalBody className="modal-fields">
        <label className="form-row"><span>{ja ? `積み重ねる個数（最大 ${most} 個）` : `Copies on top of each other (up to ${most})`}</span>
          <input className="text num" type="number" min={2} max={most} value={count}
            onChange={(e) => setCount(Math.min(most, Math.max(2, Math.round(Number(e.target.value) || 2))))}
            onKeyDown={(e) => e.key === 'Enter' && ok()} />
        </label>
        <label className="modal-check"><Check checked={iron} onCheckedChange={(next) => setIron(next)} />{ja ? '上面にアイロニングを適用（時間は増えますが分離しやすくなります）' : 'Iron the tops: slower, but copies come apart easier'}</label>
      </ModalBody>
      <ModalFooter>
        <button type="button" className="btn" onClick={close}>{ja ? 'キャンセル' : 'Cancel'}</button>
        <button type="button" className="btn-primary" onClick={ok}>{ja ? '積み重ね' : 'Stack'}</button>
      </ModalFooter>
    </Modal>
  );
}
