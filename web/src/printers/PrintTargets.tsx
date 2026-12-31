import { useRef } from 'react';
import { useLocale } from '../i18n';
import { Check } from '../components/Check';
import { Dropdown } from '../components/Dropdown';
import { Skeleton } from '../components/Skeleton';
import { SlotChip } from '../components/SlotChip';
import { appUrl } from '../app-url';
import { ANY_PRINTER, duration, materialText, ready, targetState, type PrintMatch, type PrintSummary } from './print-queue';
import './print-queue.css';

export function PrintThumb({ summary }: { summary?: PrintSummary }) {
  return <span className="print-thumb">{summary?.thumbnail && <img key={summary.thumbnail} src={appUrl(summary.thumbnail)} alt="" loading="lazy" onError={(e) => { e.currentTarget.hidden = true; }} />}</span>;
}

export function PrintFacts({ summary }: { summary?: PrintSummary }) {
  return <span className="print-facts">{summary && <><span>{materialText(summary.materials)}</span>{!!summary.time_s && <span>{duration(summary.time_s)}</span>}</>}</span>;
}

export function PrinterTargets({ matches, value, onChange, any = false, apart, disabled = false }: {
  matches: readonly PrintMatch[]; value: string; onChange(printer: string): void; any?: boolean; apart?: { printer: string; name: string; state: string }; disabled?: boolean }) {
  const ja = useLocale() === 'ja';
  const order = useRef<string[]>([]);
  order.current = [...order.current, ...matches.map((m) => m.printer).filter((p) => !order.current.includes(p))];
  const rows = order.current.flatMap((p) => matches.find((m) => m.printer === p) ?? []);
  const idle = matches.filter(ready).length;
  const row = (id: string, name: string, state: { label: string; tone: string }, muted = false) => <button key={id} type="button" role="radio" className="print-target" aria-checked={id === value} data-muted={muted || undefined} disabled={disabled} onClick={() => onChange(id)}>
    <span className="print-target-name" title={name}>{name}</span><span className="status-text" data-tone={state.tone}>{state.label}</span></button>;
  return <div className="print-targets" role="radiogroup" aria-label={ja ? 'プリンター' : 'Printer'}>
    {rows.map((m) => row(m.printer, m.name, targetState(m), !m.compatible))}
    {apart && row(apart.printer, apart.name, { label: apart.state, tone: 'offline' }, true)}
    {any && row(ANY_PRINTER, ja ? '対応する任意のプリンター' : 'Any matching printer', idle ? { label: ja ? `${idle}台待機中` : `${idle} ready`, tone: 'online' } : { label: ja ? '待機中なし' : 'None ready', tone: 'offline' })}
  </div>;
}

export const TargetSkeleton = ({ rows }: { rows: number }) => {
  const ja = useLocale() === 'ja';
  return <div className="print-targets" role="status" aria-busy="true" aria-label={ja ? 'プリンターを確認中…' : 'Checking your printers…'}>{Array.from({ length: rows }, (_, i) => <span key={i} className="print-target"><Skeleton width={140} height={12}/><Skeleton width={56} height={12}/></span>)}</div>;
};

export interface Fault { text: string; block?: boolean }
export function FaultNote({ fault, accepted, disabled = false, onAccept }: { fault: Fault; accepted: string; disabled?: boolean; onAccept(text: string): void }) {
  const ja = useLocale() === 'ja';
  return <><div className="warning-text" role="alert">{fault.text}</div>
    {!fault.block && <label className="modal-check"><Check checked={accepted === fault.text} disabled={disabled} onCheckedChange={(on) => onAccept(on ? fault.text : '')} />{ja ? 'このまま送信' : 'Send anyway'}</label>}</>;
}

export function FilamentMap({ match, names = [], disabled = false, onPick }: { match: PrintMatch; names?: readonly (string | undefined)[]; disabled?: boolean; onPick(filament: number, tray: string): void }) {
  const ja = useLocale() === 'ja';
  const options = match.trays.map((t) => ({ value: t.key, label: t.type ? `${t.label} ${t.type}` : (ja ? `${t.label} 空` : `${t.label} empty`), disabled: !t.type }));
  return <ul className="print-map">{match.slots.map((slot) => {
    const name = names[slot.filament - 1] || slot.type;
    return <li key={slot.filament}><SlotChip n={slot.filament} colour={slot.color || '#808080'} /><span className="send-filament-name" title={name}>{name}</span>
      <span className="ams-swatch" style={slot.tray?.color ? { background: slot.tray.color } : { visibility: 'hidden' }} aria-hidden />
      <Dropdown className="combo" aria-label={ja ? `フィラメント ${slot.filament} のスロット` : `Slot for filament ${slot.filament}`} disabled={disabled || match.fixed_slots} value={slot.tray?.key ?? ''} placeholder={ja ? '一致なし' : 'No match'} options={options} onValueChange={(tray) => onPick(slot.filament, tray)} /></li>;
  })}</ul>;
}
