import { useState } from 'react';
import { useLocale } from '../i18n';
import { confirmDialog } from '../components/Ask';
import { Check } from '../components/Check';
import { Modal, ModalBody, ModalFooter, ModalTitle } from '../components/Modal';
import { controlPrinter, skipObjects, type PrinterStatus } from './connections';

export function SkipObjects({ printer, name, status, offline, onClose }: { printer: string; name: string; status: PrinterStatus; offline: boolean; onClose(): void }) {
  const ja = useLocale() === 'ja';
  const [chosen, choose] = useState<string[]>([]), [pending, setPending] = useState(false), [error, setError] = useState('');
  const objects = status.objects ?? [], skipped = status.skipped_objects ?? [];
  const left = objects.filter((o) => !skipped.includes(o.id)), picked = left.filter((o) => chosen.includes(o.id)).map((o) => o.id);
  const label = (o: { id: string; name?: string }) => !o.name ? (ja ? `オブジェクト ${o.id}` : `Object ${o.id}`) : objects.filter((x) => x.name === o.name).length > 1 ? `${o.name} (${o.id})` : o.name;
  const submit = async () => {
    const all = picked.length === left.length;
    if (all && !await confirmDialog(ja ? '造形を停止' : 'Stop print', ja ? `すべてスキップすると ${name} の造形が停止し、再開できません。` : `Skipping everything stops the print on ${name} and can't be resumed.`, ja ? ['造形を停止', 'キャンセル'] : ['Stop print', 'Cancel'], true)) return;
    setPending(true); setError('');
    try {
      await (all ? controlPrinter(printer, 'stop') : skipObjects(printer, picked));
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : (ja ? 'プリンターに拒否されました。' : 'The printer rejected that.'));
      setPending(false);
    }
  };
  return <Modal size="s" label={ja ? 'オブジェクトをスキップ' : 'Skip objects'} onClose={onClose}>
    <ModalTitle title={ja ? 'オブジェクトをスキップ' : 'Skip objects'} onClose={onClose} />
    <ModalBody>
      <div className="skip-objects" role="group" aria-label={ja ? 'オブジェクト' : 'Objects'}>{objects.map((o) => {
        const done = skipped.includes(o.id), text = label(o);
        return <label key={o.id} className="select-row" data-skipped={done || undefined}>
          <Check checked={done || chosen.includes(o.id)} disabled={done || pending} onCheckedChange={(on) => choose((ids) => on ? [...ids, o.id] : ids.filter((id) => id !== o.id))} />
          <span className="skip-object-name">{text}</span>
          <span className="status-text" data-tone={done ? undefined : 'printing'}>{done ? (ja ? 'スキップ済み' : 'Skipped') : o.id === status.current_object ? (ja ? '造形中' : 'Printing') : ''}</span>
        </label>;
      })}</div>
      {error && <p className="modal-error" role="alert">{error}</p>}
    </ModalBody>
    <ModalFooter>
      <button type="button" className="btn" onClick={onClose}>{ja ? 'キャンセル' : 'Cancel'}</button>
      <button type="button" className="btn-primary" disabled={!picked.length || pending || offline} onClick={() => void submit()}>{ja ? 'スキップ' : 'Skip'}</button>
    </ModalFooter>
  </Modal>;
}
