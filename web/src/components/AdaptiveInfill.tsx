import type { Config } from '../api/types';
import { DEMO } from '../demo/config';
import { useLocale } from '../i18n';
import { openLoads } from '../plater/loadsTool';
import { objectLoads } from '../plater/geometry';
import { heatView } from '../plater/stressHeat';
import { LOADS, loadsText, writeLoads } from '../plater/stressLoads';
import { setStressShown, stressObject, useStressShown, useStressView } from '../plater/stressOverlay';
import { useStore } from '../state/store';
import { infillRuns, stressPlan, useStressPreview, wallsRun } from '../stress-preview';
import { canPreviewStress } from '../stress';
import { Check } from './Check';
import { HeatScale } from './HeatScale';
import { StressFile } from './StressFile';
import './process-settings.css';

export function LoadsRow({ disabled = false }: { disabled?: boolean }) {
  const ja = useLocale() === 'ja';
  const marks = useStore((s) => { const o = stressObject(s); return o && !o.project ? loadsText(writeLoads(objectLoads(o))) : null; });
  const open = useStore((s) => s.gizmo === 'loads');
  return <div className="opt-line loads-row" data-opt={LOADS}>
    <span className="opt-label"><span className="opt-label-text">{ja ? '荷重' : 'Loads'}</span></span>
    <fieldset className="opt-field" disabled={disabled || marks === null || open}>
      <span className="stress-file-name">{marks ?? (ja ? 'パーツを選択' : 'Select a part')}</span>
      <button type="button" className="btn" onClick={openLoads}>{ja ? '指定' : 'Mark'}</button>
    </fieldset>
  </div>;
}

export function AdaptiveInfill({ config, onSet, live, disabled = false }: { config: Config; onSet(key: string, value: string): void; live: boolean; disabled?: boolean }) {
  const ja = useLocale() === 'ja';
  const plan = stressPlan(config), preview = useStressPreview(), shown = useStressShown(), wanted = useStressView(), infill = infillRuns(plan), walls = wallsRun(plan);
  const previews = useStore((s) => !DEMO && !s.project && !s.api?.mock) && canPreviewStress();
  const problem = plan.on && plan.low >= plan.high
    ? (ja ? '最大密度は疎インフィル密度より大きくする必要があります' : 'Max density needs to be above the sparse infill density')
    : plan.walls > 0 && plan.loops < 2
      ? (ja ? '追加ウォールには最低2本のウォールが必要です' : 'Extra walls need at least 2 walls')
      : preview.state === 'failed' ? preview.error : null;
  return <>
    {plan.source === 'file' && <StressFile config={config} onSet={onSet} disabled={disabled} />}
    {plan.source === 'loads' && live && <LoadsRow disabled={disabled} />}
    {live && previews && <>
      {plan.source !== 'file' && <div className="opt-line is-switch">
        <span className="opt-label"><span className="opt-label-text">{ja ? 'パーツに表示' : 'Show on part'}</span></span>
        <span className="opt-field"><Check checked={shown} aria-label={ja ? 'パーツに表示' : 'Show on part'} onCheckedChange={setStressShown} /></span>
      </div>}
      {shown && (infill || walls) && preview.state !== 'off' && <div className="opt-line">
        <span className="opt-label"><span className="opt-label-text">{{ stress: ja ? '応力' : 'Stress', infill: ja ? '密度' : 'Density', walls: ja ? 'ウォール' : 'Walls' }[heatView(preview.heat, wanted)]}</span></span>
        <span className="opt-field stress-summary heat-scale" role="status">{preview.state === 'ready' ? <HeatScale view={heatView(preview.heat, wanted)} plan={plan} /> : preview.state === 'busy' ? (ja ? '解析中…' : 'Solving…') : '–'}</span>
      </div>}
    </>}
    {live && problem && <div className="surface-why stress-problem" role="alert">{problem}</div>}
  </>;
}
