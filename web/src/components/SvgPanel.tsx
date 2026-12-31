import { Check } from './Check';
import { Dropdown } from './Dropdown';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { changeVolumeType, setState, useStore, type SvgSpec } from '../state/store';
import { editedSvg, updateSvg } from '../plater/svg';
import { setTextPlacing, subscribeTextPlacing, textPlacing } from '../plater/textPlacing';
import { useLocale } from '../i18n';

const OPERATIONS = [['part', 'Join'], ['negative', 'Cut'], ['modifier', 'Modifier']] as const;
const OPERATIONS_JA = [['part', '結合'], ['negative', '切り抜き'], ['modifier', 'モディファイアー']] as const;

export default function SvgPanel() {
  const ja = useLocale() === 'ja';
  const operations = ja ? OPERATIONS_JA : OPERATIONS;
  const objectId = useStore((s) => editedSvg(s)?.object.id);
  const v = useStore((s) => editedSvg(s)?.volume);
  const current = useStore((s) => editedSvg(s)?.spec);
  const placing = useSyncExternalStore(subscribeTextPlacing, textPlacing);
  const [spec, setSpec] = useState<SvgSpec | null>(current ?? null);
  const key = objectId !== undefined ? `${objectId}:${v?.id ?? ''}` : '';
  const timer = useRef(0);
  useEffect(() => () => setTextPlacing(false), []);
  useEffect(() => setSpec(current ?? null), [key]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => setSpec((sp) => (sp && current ? { ...sp, surface: current.surface } : sp)), [current?.surface]); // eslint-disable-line react-hooks/exhaustive-deps
  if (objectId === undefined || !spec) return null;
  const edit = (patch: Partial<SvgSpec>) => {
    const next = { ...spec, ...patch };
    setSpec(next);
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => void updateSvg(next), 400);
  };
  const num = (label: string, k: 'depth' | 'size', min: number, max: number) => (
    <label className="prefs-row cut-joint-row"><span>{label}</span>
      <input className="text num" type="number" min={min} max={max} step={0.1} value={spec[k] ?? ''} aria-label={label}
        onChange={(e) => { const n = Number(e.target.value); if (Number.isFinite(n) && n > 0) edit({ [k]: Math.min(max, Math.max(min, n)) }); }} />
      <span>mm</span>
    </label>
  );
  return (
    <div className="manip-panel brim-ears text-panel">
      <div className="manip-title">SVG</div>
      <div className="prefs-row cut-joint-row"><span>{ja ? 'ファイル' : 'File'}</span><span title={spec.name}>{spec.name}.svg</span></div>
      {num(ja ? '深さ' : 'Depth', 'depth', 0.01, 1000)}
      {num(ja ? 'サイズ' : 'Size', 'size', 0.1, 1000)}
      {v && (
        <label className="prefs-row cut-joint-row">
          <span>{ja ? '表面に配置' : 'Use surface'}</span>
          <Check checked={!!spec.surface || placing}
            onCheckedChange={(next) => { if (next) setTextPlacing(true); else { setTextPlacing(false); if (spec.surface) edit({ surface: undefined }); } }} />
        </label>
      )}
      {placing && <div className="cut-joint-hint">{ja ? 'モデル表面の任意の場所をクリックしてSVGを配置します。' : "Click anywhere on the model's surface to place your SVG."}</div>}
      {v && (
        <label className="prefs-row cut-joint-row"><span>{ja ? '操作' : 'Operation'}</span>
          <Dropdown className="combo" value={v.type} aria-label={ja ? '操作' : 'Operation'}
            onValueChange={(next) => { changeVolumeType(objectId, v.id, next as typeof v.type); if (spec.surface) void updateSvg(spec); }} options={[...operations.map(([t, label]) => ({ value: t, label, disabled: false }))]} />
        </label>
      )}
      <div className="cut-joint-buttons"><span style={{ flex: 1 }} /><button type="button" className="btn primary" onClick={() => setState({ gizmo: 'none' })}>{ja ? '完了' : 'Done'}</button></div>
    </div>
  );
}
