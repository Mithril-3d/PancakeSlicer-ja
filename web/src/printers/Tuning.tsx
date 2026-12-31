import { useState } from 'react';
import { useLocale } from '../i18n';
import { confirmDialog } from '../components/Ask';
import { Dropdown } from '../components/Dropdown';
import { NumberBox } from '../components/Field';
import { runMacro, type TuningRange } from './connections';
import { useDeviceControl } from './device-controls';
import { Card, ControlError, ControlRow } from './DeviceRows';

const Z_STEPS = [-50, -10, 10, 50];
const signed = (um: number) => `${um > 0 ? '+' : um < 0 ? '\u2212' : ''}${(Math.abs(um) / 1000).toFixed(2)}`;

export function PercentRow({ printer, control, label, reported, range, offline }: { printer: string; control: 'speed_percent' | 'flow_percent'; label: string; reported?: number; range?: TuningRange; offline: boolean }) {
  const ctl = useDeviceControl(printer, { control }, reported), value = ctl.value;
  if (value === undefined) return null;
  const choices = range?.choices && [...new Set([...range.choices, value])].sort((a, b) => a - b);
  return <ControlRow label={label}>{(id) => <>{!range ? <span className="device-row-value">{value}%</span>
    : choices ? <Dropdown aria-label={label} value={String(value)} disabled={offline} options={choices.map((n) => ({ value: String(n), label: `${n}%` }))} onValueChange={(next) => ctl.commit(Number(next))} />
      : <NumberBox labelledBy={id} label={label} value={value} min={range.min} max={range.max} unit="%" readOnly={offline} onCommit={ctl.commit} />}<ControlError error={ctl.error} /></>}</ControlRow>;
}

export function ZOffsetRow({ printer, reported, range, offline }: { printer: string; reported?: number; range?: TuningRange; offline: boolean }) {
  const ja = useLocale() === 'ja';
  const ctl = useDeviceControl(printer, { control: 'z_offset' }, reported), value = ctl.value;
  if (value === undefined) return null;
  return <ControlRow label={ja ? 'Zオフセット' : 'Z offset'}>{() => <><span className="device-row-value device-z-offset"><span className="device-z-offset-value">{signed(value)} mm</span>
    {range && Z_STEPS.map((step) => <button key={step} type="button" className="btn" aria-label={ja ? `Zオフセット ${signed(step)} mm` : `Z offset ${signed(step)} mm`} disabled={offline || value + step < range.min || value + step > range.max} onClick={() => ctl.commit(value + step)}>{signed(step)}</button>)}</span><ControlError error={ctl.error} /></>}</ControlRow>;
}

export function MacrosCard({ printer, name, macros, active, busy, act }: { printer: string; name: string; macros: readonly string[]; active: boolean; busy: boolean; act(work: () => Promise<void>): Promise<boolean> }) {
  const ja = useLocale() === 'ja';
  const [picked, pick] = useState(''), chosen = macros.includes(picked) ? picked : '';
  const run = () => void act(async () => {
    if (active && !await confirmDialog(ja ? 'マクロを実行' : 'Run macro', ja ? `${name} の造形中に ${chosen} を実行しますか？` : `Run ${chosen} while ${name} is printing?`, ja ? ['実行', 'キャンセル'] : ['Run', 'Cancel'])) return;
    await runMacro(printer, chosen);
  });
  return <Card title={ja ? 'マクロ' : 'Macros'}><div className="device-macros">
    <Dropdown aria-label={ja ? 'マクロ' : 'Macro'} value={chosen} placeholder={ja ? 'マクロを選択…' : 'Pick a macro…'} disabled={busy} options={macros.map((m) => ({ value: m, label: m }))} onValueChange={pick} />
    <button type="button" className="btn" disabled={busy || !chosen} onClick={run}>{ja ? '実行' : 'Run'}</button></div></Card>;
}
