import type { ReactNode } from 'react';
import { useLocale } from '../i18n';
import type { PrinterStatus } from './connections';
import type { PrintOption } from './device-controls';
import { Card, SettingRow } from './DeviceRows';

const OPTIONS: [PrintOption, string, string][] = [['failure', 'Failure check', '造形失敗検知'], ['first_layer', 'First layer check', '第1層検査'], ['air_print', 'Air print check', '空打ち検知'], ['tangle', 'Tangle check', '絡まり検知'],
  ['nozzle_clump', 'Clump check', 'ノズル塊検知'], ['plate', 'Plate check', 'プレート確認'], ['auto_recovery', 'Auto recovery', '自動復旧'], ['prompt_sound', 'Sounds', '通知音'], ['record', 'Record video', '録画']];

export function PrintOptionsCard({ printer, options, offline, stale, staleTag }: { printer: string; options: NonNullable<PrinterStatus['options']>; offline: boolean; stale: boolean; staleTag?: ReactNode }) {
  const ja = useLocale() === 'ja';
  return <Card title={ja ? '造形オプション' : 'Print options'} action={staleTag} className={`device-options${stale ? ' device-stale' : ''}`}>
    {OPTIONS.map(([option, en, jp]) => <SettingRow key={option} printer={printer} command={{ control: 'option', option }} label={ja ? jp : en} on={options[option]} offline={offline} />)}
  </Card>;
}
