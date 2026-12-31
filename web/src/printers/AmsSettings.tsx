import { useState, type ReactNode } from 'react';
import { NumberBox } from '../components/Field';
import { useLocale } from '../i18n';
import { dryFilament, type AmsSettings, type AmsUnit } from './connections';
import { Card, ControlRow, SettingRow } from './DeviceRows';
import { feedOf } from './feeds';

type Act = (work: () => Promise<void>) => Promise<boolean>;

const minutes = (n: number, ja: boolean) => n >= 60
  ? (ja ? `${Math.floor(n / 60)}時間${n % 60}分` : `${Math.floor(n / 60)} h ${n % 60} min`)
  : (ja ? `${n}分` : `${n} min`);

function DryRow({ printer, unit, busy, act }: { printer: string; unit: AmsUnit; busy: boolean; act: Act }) {
  const ja = useLocale() === 'ja';
  const [temp, setTemp] = useState<number>(), [hours, setHours] = useState<number>();
  const dryer = unit.dryer;
  if (unit.drying) return <ControlRow label={ja ? '乾燥中' : 'Drying'}>{() => <span className="device-row-value"><span>{unit.dry_left_min ? (ja ? `残り${minutes(unit.dry_left_min, true)}` : `${minutes(unit.dry_left_min, false)} left`) : (ja ? 'オン' : 'On')}</span>
    {dryer && <button type="button" className="btn" disabled={busy} onClick={() => void act(() => dryFilament(printer, unit.id, 0, 0))}>{ja ? '停止' : 'Stop'}</button>}</span>}</ControlRow>;
  if (!dryer) return null;
  const heat = Math.min(dryer.max, Math.max(dryer.min, temp ?? dryer.temp)), time = hours ?? dryer.hours;
  return <ControlRow label={ja ? '乾燥' : 'Dry'}>{(id) => <span className="device-row-value device-dry">
    <NumberBox labelledBy={id} label={ja ? '乾燥温度' : 'Drying temperature'} value={heat} min={dryer.min} max={dryer.max} unit="°C" readOnly={busy} onCommit={setTemp} />
    <NumberBox labelledBy={id} label={ja ? '乾燥時間' : 'Drying time'} value={time} min={1} max={24} unit={ja ? '時間' : 'h'} readOnly={busy} onCommit={setHours} />
    <button type="button" className="btn" disabled={busy} onClick={() => void act(() => dryFilament(printer, unit.id, heat, time))}>{ja ? '開始' : 'Start'}</button></span>}</ControlRow>;
}

export function AmsSettingsCard({ printer, model, units, settings, offline, busy, stale, staleTag, act }: {
  printer: string; model: string; units: readonly AmsUnit[]; settings: AmsSettings; offline: boolean; busy: boolean; stale: boolean; staleTag?: ReactNode; act: Act;
}) {
  const ja = useLocale() === 'ja';
  const plain = units.filter((u) => u.kind !== 'ams-ht').length, name = feedOf(model)?.unit ?? 'AMS';
  const nameOf = (u: AmsUnit) => u.kind === 'ams-ht' ? `AMS HT ${u.id - 127}` : plain > 1 ? `${name} ${u.id + 1}` : name;
  const lite = units.length > 0 && units.every((u) => u.kind === 'ams-lite');
  return <Card title={ja ? 'AMS設定' : 'AMS settings'} action={staleTag} className={`device-ams-settings${stale ? ' device-stale' : ''}`}>
    {units.map((u) => <div key={u.id}>
      {(u.humidity != null || u.temp != null) && <ControlRow label={nameOf(u)}>{() => <span className="device-row-value">{[u.humidity != null && (ja ? `湿度 ${u.humidity}%` : `${u.humidity}% humidity`), u.temp != null && `${Math.round(u.temp)} °C`].filter(Boolean).join(', ')}</span>}</ControlRow>}
      <DryRow printer={printer} unit={u} busy={busy} act={act} />
    </div>)}
    <SettingRow printer={printer} command={{ control: 'ams_auto_refill' }} label={ja ? '自動リフィル' : 'Auto refill'} on={settings.auto_refill} offline={offline} />
    {!lite && <SettingRow printer={printer} command={{ control: 'ams_read_insert' }} label={ja ? '挿入時に読み取り' : 'Read on insert'} on={settings.read_insert} offline={offline} />}
    <SettingRow printer={printer} command={{ control: 'ams_read_startup' }} label={ja ? '起動時に読み取り' : 'Read at startup'} on={settings.read_startup} offline={offline} />
    <SettingRow printer={printer} command={{ control: 'ams_remaining' }} label={ja ? '残量を追跡' : 'Track remaining'} on={settings.remaining} offline={offline} />
  </Card>;
}
