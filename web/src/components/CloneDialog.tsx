import { preferenceText, savePreferences, usePreference } from '../saved-preferences';
import { Check } from './Check';
import { useState } from 'react';
import { arrangeAll, fillBed } from '../actions';
import { copySelection, pasteClipboard } from '../edit';
import { useLocale } from '../i18n';
import { beginStep } from '../state/history';
import { Modal, ModalBody, ModalFooter, ModalTitle } from './Modal';

const KEY = 'orca.web.cloneArrange';

export default function CloneDialog({ close }: { close(): void }) {
  const ja = useLocale() === 'ja';
  const [count, setCount] = useState(1);
  usePreference(KEY);
  const [choice, setArrange] = useState<boolean | null>(null);
  const arrange = choice ?? (preferenceText(KEY) === 'true');
  const ok = () => {
    savePreferences({[KEY]: String(arrange)});
    const end = beginStep('Selection-clone');
    try {
      copySelection();
      for (let i = 0; i < count; i++) pasteClipboard();
    } finally {
      end();
    }
    if (arrange) arrangeAll(false);
    close();
  };
  return (
    <Modal size="m" label={ja ? '複製' : 'Clone'} onClose={close}>
      <ModalTitle title={ja ? '複製' : 'Clone'} onClose={close} />
      <ModalBody className="modal-fields">
        <label className="form-row"><span>{ja ? '複製数' : 'Copies'}</span>
          <input className="text num" type="number" min={1} max={1000} value={count}
            onChange={(e) => setCount(Math.min(1000, Math.max(1, Math.round(Number(e.target.value) || 1))))}
            onKeyDown={(e) => e.key === 'Enter' && ok()} />
        </label>
        <label className="modal-check"><Check checked={arrange} onCheckedChange={(next) => setArrange(next)} />{ja ? '複製後にプレートを自動配置' : 'Arrange the plate afterwards'}</label>
      </ModalBody>
      <ModalFooter lead={<button type="button" className="link" onClick={() => { fillBed(); close(); }}>{ja ? 'プレートいっぱいに複製' : 'Fill the plate'}</button>}>
        <button type="button" className="btn" onClick={close}>{ja ? 'キャンセル' : 'Cancel'}</button>
        <button type="button" className="btn-primary" onClick={ok}>{ja ? '複製' : 'Clone'}</button>
      </ModalFooter>
    </Modal>
  );
}
