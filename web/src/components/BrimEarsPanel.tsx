import { Range } from './Range';
import { More } from './kit';
import { useEffect, useSyncExternalStore } from 'react';
import { useLocale } from '../i18n';
import { getState, setState, updateObject, useStore } from '../state/store';
import { autoGenerate, brimPainted, defaultEarRadius, earsUi, setEars, setEarsUi, subscribeEarsUi } from '../plater/brimEars';

export default function BrimEarsPanel() {
  const ja = useLocale() === 'ja';
  const ui = useSyncExternalStore(subscribeEarsUi, earsUi);
  const o = useStore((s) => s.objects.find((x) => x.id === s.selected?.object));
  const painted = useStore((s) => !!o && brimPainted(s, o));
  useEffect(() => { if (!earsUi().radius) setEarsUi({ radius: +defaultEarRadius().toFixed(2) }); }, []);
  if (!o) return null;
  const ears = o.brimEars ?? [];
  const row = (label: string, value: number, min: number, max: number, step: number, set: (v: number) => void) => (
    <label className="prefs-row brim-row"><span>{label}</span>
      <Range min={min} max={max} step={step} value={value} aria-label={label} onValueChange={(next) => set(next)} />
      <input className="text num" type="number" min={min} max={max} step={step} value={value} onChange={(e) => set(Math.min(max, Math.max(min, Number(e.target.value) || min)))} />
    </label>
  );
  const hints = ja
    ? ['左クリック: 追加 / 選択', '右クリック: 削除', 'Ctrl+ホイール: ブリムイヤー半径']
    : ['Left mouse button: Add or Select', 'Right mouse button: Remove', 'Ctrl+Mouse wheel: Brim ear radius'];
  return (
    <div className="manip-panel brim-ears">
      <div className="manip-title">{ja ? 'ブリムイヤー' : 'Brim Ears'}</div>
      <div className="cut-joint-hint">{hints.map((t) => <span key={t}>{t}</span>)}</div>
      {row(ja ? 'ブリムイヤー半径' : 'Brim ear radius', ui.radius, 0.1, 20, 0.1, (radius) => {
        setEarsUi({ radius });
        if (ui.selected.length) setEars(o.id, ears.map((e, i) => (ui.selected.includes(i) ? { ...e, r: radius } : e)), 'Change brim ear radius');
      })}
      <div className="cut-joint-buttons">
        <button type="button" className="btn" onClick={() => autoGenerate(o, ui.maxAngle, ui.detection, ui.radius)}>{ja ? '自動生成' : 'Auto-generate'}</button>
        <button type="button" className="btn" disabled={!ui.selected.length} onClick={() => { setEars(o.id, ears.filter((_, i) => !ui.selected.includes(i)), 'Delete brim ear'); setEarsUi({ selected: [] }); }}>{ja ? '選択を削除' : 'Remove selected'}</button>
        <button type="button" className="btn" disabled={!ears.length} onClick={() => { setEars(o.id, [], 'Delete all brim ears'); setEarsUi({ selected: [] }); }}>{ja ? 'すべて削除' : 'Remove all'}</button>
      </div>
      <More id="brim-ears">
        {row(ja ? '最大角度' : 'Max angle', ui.maxAngle, 0, 180, 0.5, (maxAngle) => setEarsUi({ maxAngle }))}
        {row(ja ? '検出半径' : 'Detection radius', ui.detection, 0, 100, 0.1, (detection) => setEarsUi({ detection }))}
      </More>
      {!painted && ears.length > 0 && (
        <div className="brim-warning">
          {ja
            ? '注意: ブリムの種類がまだ「ペイント」になっていないため、切り替えるまでペイントしたブリムイヤーは適用されません。'
            : 'Heads up: Brim type isn\'t set to "Painted" yet, so your painted brim ears won\'t show up until you switch it!'}
          <button type="button" className="btn small" onClick={() => updateObject(o.id, { settings: { ...getState().objects.find((x) => x.id === o.id)!.settings, brim_type: 'painted' } }, 'Set brim type to painted')}>
            {ja ? 'このオブジェクトのブリムを「ペイント」に変更' : 'Switch this object\'s brim type to "Painted"'}
          </button>
        </div>
      )}
      <div className="cut-joint-buttons"><span style={{ flex: 1 }} /><button type="button" className="btn primary" onClick={() => setState({ gizmo: 'none' })}>{ja ? '完了' : 'Done'}</button></div>
    </div>
  );
}
