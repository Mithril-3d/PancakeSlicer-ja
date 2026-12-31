import { useSyncExternalStore, type ReactNode } from 'react';
import * as THREE from 'three';
import { useLocale } from '../i18n';
import { applyLoadCase, clearMarks, loadsOf, loadsTarget, loadsUi, marksUsed, removePicked, setForce, setLoadsUi, setObjectValues, subscribeLoadsUi, worldForce } from '../plater/loadsTool';
import { heatView } from '../plater/stressHeat';
import { ADAPTIVE, ADAPTIVE_MAX, WALLS } from '../plater/stressLoads';
import { setStressShown, setStressView, useStressShown, useStressView, type StressView } from '../plater/stressOverlay';
import { getState, setState, useStore } from '../state/store';
import { canPreviewStress } from '../stress';
import { infillRuns, stressPlan, stressValues, useStressPreview, wallsRun } from '../stress-preview';
import { Check } from './Check';
import { HeatScale } from './HeatScale';
import { Choice } from './kit';
import { Num } from './Num';

const AXES = ['X', 'Y', 'Z'] as const;

function Row({ label, children }: { label: string; children: ReactNode }) {
  return <div className="strength-row"><span>{label}</span><div className="strength-field">{children}</div></div>;
}

export default function StrengthPanel() {
  const ja = useLocale() === 'ja';
  const ui = useSyncExternalStore(subscribeLoadsUi, loadsUi), preview = useStressPreview(), shown = useStressShown(), wanted = useStressView();
  useStore((s) => s.objects);
  useStore((s) => s.selected);
  useStore((s) => s.dirty);
  useStore((s) => s.resolved);
  const target = loadsTarget();
  if (!target) return null;
  const { o, inst } = target, plan = stressPlan(stressValues(getState(), o)), used = marksUsed(o), all = loadsOf(o);
  const index = used && ui.picked?.kind === 'loads' ? ui.picked.index : -1, load = all.loads[index];
  const force = load && (ui.turning ? new THREE.Vector3(...ui.turning) : worldForce(o, inst, load.force!));
  const picked = used && !!ui.picked && !!all[ui.picked.kind][ui.picked.index], marks = used && all.anchors.length + all.loads.length > 0;
  const set = (values: Record<string, string>, name: string) => setObjectValues(o, values, name);
  const infill = infillRuns(plan), walls = wallsRun(plan), view = wanted === 'stress' || wanted === 'infill' && infill || wanted === 'walls' && walls ? wanted : heatView(preview.heat, null), strength = preview.state === 'ready' ? preview.heat?.strength : undefined;
  const kinds = [{ id: 'anchors' as const, label: ja ? '固定' : 'Fixed' }, { id: 'loads' as const, label: ja ? '荷重' : 'Load' }] as const;
  const extra = [{ id: '0' as const, label: ja ? 'オフ' : 'Off' }, { id: '2' as const, label: '+2' }, { id: '4' as const, label: '+4' }, { id: '6' as const, label: '+6' }] as const;
  const cases = [{ id: 'auto' as const, label: ja ? '自動' : 'Auto' }, { id: 'cantilever' as const, label: ja ? '片持ち' : 'Cantilever' }, { id: 'top' as const, label: ja ? '上面' : 'On top' }, { id: 'custom' as const, label: ja ? 'カスタム' : 'Custom' }] as const;
  const views: { id: StressView | 'off'; label: string; disabled?: boolean }[] = [
    { id: 'off', label: ja ? 'オフ' : 'Off' },
    { id: 'stress', label: ja ? '応力' : 'Stress' },
    { id: 'infill', label: ja ? 'インフィル' : 'Infill', disabled: !infill },
    { id: 'walls', label: ja ? 'ウォール' : 'Walls', disabled: !walls },
  ];
  const problem = plan.on && plan.low >= plan.high
    ? (ja ? '最大インフィル密度は疎インフィル密度より大きくする必要があります' : 'Densest infill needs to be above the sparse infill density')
    : plan.walls > 0 && plan.loops < 2
      ? (ja ? '追加ウォールには最低2本のウォールが必要です' : 'Extra walls need at least 2 walls')
      : preview.state === 'failed' ? preview.error
        : walls && preview.state === 'ready' && preview.heat?.noWalls
          ? (ja ? `追加ウォールなし: ${preview.heat.noWalls}` : `No extra walls: ${preview.heat.noWalls}`)
          : null;
  return (
    <div className="manip-panel strength-panel">
      <div className="manip-title">{ja ? '強度' : 'Strength'}</div>
      <Row label={ja ? '高密度インフィル' : 'Denser infill'}>
        <Check checked={plan.on} disabled={plan.low <= 0 || plan.low >= 100} aria-label={ja ? '高密度インフィル' : 'Denser infill'} onCheckedChange={(on) => { set({ [ADAPTIVE]: on ? '1' : '0' }, 'Change denser infill'); setStressView(on ? 'infill' : 'stress'); }} />
        <span className="strength-range">{ja ? `${plan.low}% 〜` : `${plan.low}% to`}</span>
        <Num value={plan.high} digits={0} label={ja ? '最大インフィル密度' : 'Densest infill'} onCommit={(v) => set({ [ADAPTIVE_MAX]: `${Math.min(100, Math.max(1, Math.round(v)))}%` }, 'Change densest infill')} />
        <span>%</span>
      </Row>
      <Row label={ja ? '追加ウォール' : 'Extra walls'}>
        <Choice label={ja ? '追加ウォール' : 'Extra walls'} value={String(plan.walls)} options={extra} onChange={(n) => { set({ [WALLS]: n }, 'Change extra walls'); setStressView(n === '0' ? 'stress' : 'walls'); }} />
      </Row>
      <Row label={ja ? '荷重' : 'Load'}>
        <Choice label={ja ? '荷重' : 'Load'} value={plan.source === 'file' ? undefined : used ? all.preset ?? 'custom' : 'auto'} options={cases} onChange={(kind) => applyLoadCase(o, inst, kind)} />
      </Row>
      <Row label={ja ? 'クリックで指定' : 'Click to mark'}>
        <Choice label={ja ? 'クリックで指定' : 'Click to mark'} value={ui.kind} options={kinds} onChange={(kind) => setLoadsUi({ kind, picked: null })} />
      </Row>
      <Row label={ja ? '力 (N)' : 'Force N'}>
        {AXES.map((axis, k) => <Num key={axis} axis={axis} label={ja ? `力 ${axis}` : `Force ${axis}`} value={force?.getComponent(k)}
          check={(v) => force && force.clone().setComponent(k, v).length() < 1e-3 ? { inline: ja ? '0より大' : 'Above 0', detail: ja ? '0より大きい力が必要です' : 'needs to leave some force' } : undefined}
          onCommit={(v) => { if (force && Math.abs(v - force.getComponent(k)) > 0.004) setForce(o, inst, index, force.clone().setComponent(k, v)); }} />)}
      </Row>
      <Row label="">
        <button type="button" className="btn" disabled={!picked} onClick={removePicked}>{ja ? '削除' : 'Remove'}</button>
        <button type="button" className="btn" disabled={!marks} onClick={() => clearMarks(o)}>{ja ? 'すべて削除' : 'Remove all'}</button>
      </Row>
      {canPreviewStress() && <>
        <Row label={ja ? '表示' : 'Show'}>
          <Choice label={ja ? '表示' : 'Show'} value={shown ? view : 'off'} options={views} onChange={(id) => (id === 'off' ? setStressShown(false) : setStressView(id))} />
        </Row>
        <Row label="">
          <span className="heat-scale" role="status">{problem ? <span className="strength-problem">{problem}</span> : preview.state === 'busy' && !preview.heat ? (ja ? '解析中…' : 'Solving…') : shown && preview.heat ? <HeatScale view={view} plan={plan} /> : null}</span>
        </Row>
        <Row label={ja ? '層間強度' : 'Layer strength'}>
          <span className="strength-share">{strength === undefined ? '–' : `${Math.round(100 * strength)}%`}</span>
        </Row>
      </>}
      <div className="cut-joint-buttons">
        <button type="button" className="btn" disabled={!!o.project} onClick={() => void import('../plater/strengthOrient').then((m) => m.orientForStrength())}>{ja ? '強度優先で配向' : 'Orient for strength'}</button>
        <span style={{ flex: 1 }} />
        <button type="button" className="btn primary" onClick={() => setState({ gizmo: 'none' })}>{ja ? '完了' : 'Done'}</button>
      </div>
    </div>
  );
}
