import { Dropdown } from './Dropdown';
import { useState } from 'react';
import { useLocale } from '../i18n';
import { getState, useStore, type CutConnector, type CutConnectorAttribs, type CutGroove } from '../state/store';
import { setCut } from '../plater/cut';
import { CONNECTOR, flipped, GROOVE } from '../plater/cutJoints';
import './CutJoints.css';

const TYPES = [['plug', 'Plug', 'プラグ'], ['dowel', 'Dowel', 'ダボ'], ['snap', 'Snap', 'スナップ']] as const;
const SHAPES = [['triangle', 'Triangle', '三角形'], ['square', 'Square', '四角形'], ['hexagon', 'Hexagon', '六角形'], ['circle', 'Circle', '円形']] as const;

function Field({ label, value, onChange, min, max, step = 0.1, disabled, unit = 'mm' }: {
  label: string; value: number; onChange(v: number): void; min: number; max: number; step?: number; disabled?: boolean; unit?: string;
}) {
  return (
    <label className="prefs-row cut-joint-row"><span>{label}</span>
      <input className="text num" type="number" value={value} min={min} max={max} step={step} disabled={disabled}
        onChange={(e) => { const v = Number(e.target.value); if (Number.isFinite(v)) onChange(Math.min(max, Math.max(min, v))); }} />
      <span>{unit}</span>
    </label>
  );
}

function Pair({ label, value, tolerance, onValue, onTolerance, min, max }: {
  label: string; value: number; tolerance: number; onValue(v: number): void; onTolerance(v: number): void; min: number; max: number;
}) {
  const ja = useLocale() === 'ja';
  const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
  return (
    <label className="prefs-row cut-joint-row"><span>{label}</span>
      <input className="text num" type="number" value={value} min={min} max={max} step={0.1} aria-label={label}
        onChange={(e) => Number.isFinite(+e.target.value) && onValue(clamp(+e.target.value, min, max))} />
      <input className="text num" type="number" value={tolerance} min={0} max={1} step={0.05} aria-label={ja ? `${label} 公差` : `${label} tolerance`} title={ja ? '公差' : 'Tolerance'}
        onChange={(e) => Number.isFinite(+e.target.value) && onTolerance(clamp(+e.target.value, 0, 1))} />
      <span>mm</span>
    </label>
  );
}

export default function CutJoints() {
  const ja = useLocale() === 'ja';
  const cut = useStore((s) => s.cut);
  const [before, setBefore] = useState<CutConnector[] | null>(null);
  if (!cut) return null;
  const mode = cut.mode ?? 'planar';
  const a = { ...CONNECTOR, ...cut.connector };
  const g = { ...GROOVE, ...cut.groove };
  const setA = (p: Partial<CutConnectorAttribs>) => setCut({ connector: { ...a, ...p },
    connectors: cut.connectors?.map((k, i) => (cut.selectedConnectors?.includes(i) ? { ...k, a: { ...k.a, ...p } } : k)) });
  const flip = () => setCut(flipped(getState(), cut));
  const setG = (p: Partial<CutGroove>) => setCut({ groove: { ...g, ...p } });
  const count = cut.connectors?.length ?? 0;

  if (cut.editing) {
    const hints = ja
      ? ['左クリック: コネクタを追加', '右クリック: コネクタを削除', 'ドラッグ: コネクタを移動', 'Shift+左クリック: 選択に追加', 'Ctrl+A: すべてのコネクタを選択']
      : ['Left click: Add connector', 'Right click: Remove connector', 'Drag: Move connector', 'Shift+Left click: Add connector to selection', 'Ctrl+A: Select all connectors'];
    return (
      <div className="cut-joints">
        <div className="manip-title">{ja ? 'コネクタ' : 'Connectors'}{count ? ` (${count})` : ''}</div>
        <div className="cut-joint-hint">{hints.map((t) => <span key={t}>{t}</span>)}</div>
        <div className="prefs-row cut-joint-row"><span>{ja ? '種類' : 'Type'}</span>
          <span className="cut-joint-radios">
            {TYPES.map(([t, en, jp]) => (
              <label key={t} className="select-row"><input type="radio" name="cut-connector-type" checked={a.type === t}
                onChange={() => setA({ type: t, ...(t === 'dowel' ? { style: 'prism' as const } : t === 'snap' ? { shape: 'circle' as const } : {}) })} />{ja ? jp : en}</label>
            ))}
          </span>
        </div>
        <label className="prefs-row cut-joint-row"><span>{ja ? 'スタイル' : 'Style'}</span>
          <Dropdown className="combo" value={a.type === 'plug' ? a.style : 'prism'} disabled={a.type !== 'plug'} onValueChange={(next) => setA({ style: next as CutConnectorAttribs['style'] })} options={[{ value: "prism", label: ja ? '角柱' : 'Prism' }, { value: "frustum", label: ja ? '角錐台' : 'Frustum' }]} />
        </label>
        <label className="prefs-row cut-joint-row"><span>{ja ? '形状' : 'Shape'}</span>
          <Dropdown className="combo" value={a.type === 'snap' ? 'circle' : a.shape} disabled={a.type === 'snap'} onValueChange={(next) => setA({ shape: next as CutConnectorAttribs['shape'] })} options={[...SHAPES.map(([v, en, jp]) => ({ value: v, label: ja ? jp : en }))]} />
        </label>
        <Pair label={ja ? '深さ' : 'Depth'} value={a.depth} tolerance={a.depthTolerance} min={a.type === 'snap' ? a.size : 0.1} max={100}
          onValue={(depth) => setA({ depth })} onTolerance={(depthTolerance) => setA({ depthTolerance })} />
        <Pair label={ja ? 'サイズ' : 'Size'} value={a.size} tolerance={a.sizeTolerance} min={0.5} max={100}
          onValue={(size) => setA({ size, ...(a.type === 'snap' && a.depth < size ? { depth: size } : {}) })} onTolerance={(sizeTolerance) => setA({ sizeTolerance })} />
        <Field label={ja ? '回転' : 'Rotation'} value={a.angle} min={0} max={180} step={1} unit="°" onChange={(angle) => setA({ angle })} />
        {a.type === 'snap' && <>
          <Field label={ja ? '膨らみ' : 'Bulge'} value={Math.round(a.bulge * 100)} min={5} max={Math.round(a.space * 100)} step={1} unit="%" onChange={(v) => setA({ bulge: v / 100 })} />
          <Field label={ja ? '隙間' : 'Space'} value={Math.round(a.space * 100)} min={10} max={50} step={1} unit="%" onChange={(v) => setA({ space: v / 100, bulge: Math.min(a.bulge, v / 100) })} />
        </>}
        <div className="cut-joint-buttons">
          <button className="btn" disabled={!count} onClick={() => setCut({ connectors: [], selectedConnectors: [] })}>{ja ? 'コネクタを削除' : 'Remove connectors'}</button>
          <button className="btn" disabled={count > 0} title={ja ? '切断面を反転' : 'Flip cut plane'} onClick={flip}>{ja ? '切断面を反転' : 'Flip cut plane'}</button>
          <span style={{ flex: 1 }} />
          <button className="btn primary" onClick={() => { setBefore(null); setCut({ editing: false, selectedConnectors: [] }); }}>{ja ? 'コネクタを確定' : 'Confirm connectors'}</button>
          <button className="btn" onClick={() => { setCut({ editing: false, selectedConnectors: [], connectors: before ?? cut.connectors }); setBefore(null); }}>{ja ? 'キャンセル' : 'Cancel'}</button>
        </div>
      </div>
    );
  }

  const both = cut.keepUpper && cut.keepLower && !cut.toParts;
  return (
    <div className="cut-joints">
      <label className="prefs-row cut-joint-row"><span>{ja ? 'モード' : 'Mode'}</span>
        <Dropdown className="combo" value={mode} onValueChange={(next) => setCut({ mode: next as 'planar' | 'dovetail', ...(next === 'dovetail' ? { keepUpper: true, keepLower: true, toParts: false } : {}) })} options={[{ value: "planar", label: ja ? '平面' : 'Planar' }, { value: "dovetail", label: ja ? 'あり継ぎ' : 'Dovetail' }]} />
      </label>
      {mode === 'planar' ? (
        <button className="btn" disabled={!both} title={both ? undefined : (ja ? 'コネクタを使用するには、切断した両方のパーツを別々のオブジェクトとして保持してください。' : 'To use connectors, keep both cut halves as separate objects.')}
          onClick={() => { setBefore(cut.connectors ?? []); setCut({ editing: true }); }}>
          {count ? (ja ? `コネクタを編集 (${count})` : `Edit connectors (${count})`) : (ja ? 'コネクタを追加' : 'Add connectors')}
        </button>
      ) : (
        <>
          <div className="cut-joint-section">{ja ? '溝:' : 'Groove:'}</div>
          <Pair label={ja ? '深さ' : 'Depth'} value={g.depth} tolerance={g.depthTolerance} min={0.1} max={100} onValue={(depth) => setG({ depth })} onTolerance={(depthTolerance) => setG({ depthTolerance })} />
          <Pair label={ja ? '幅' : 'Width'} value={g.width} tolerance={g.widthTolerance} min={0.1} max={200} onValue={(width) => setG({ width })} onTolerance={(widthTolerance) => setG({ widthTolerance })} />
          <Field label={ja ? 'フラップ角度' : 'Flap Angle'} value={g.flapsAngle} min={30} max={120} step={1} unit="°" onChange={(flapsAngle) => setG({ flapsAngle })} />
          <Field label={ja ? '溝角度' : 'Groove Angle'} value={g.angle} min={0} max={15} step={1} unit="°" onChange={(angle) => setG({ angle })} />
          <div className="cut-joint-section">{ja ? '複数:' : 'Multiple:'}</div>
          <Field label={ja ? '個数' : 'Count'} value={g.count} min={1} max={100} step={1} unit="" onChange={(count) => setG({ count: Math.round(count) })} />
          <Field label={ja ? '間隔' : 'Gap'} value={g.gap} min={0} max={100} disabled={g.count === 1} onChange={(gap) => setG({ gap })} />
        </>
      )}
    </div>
  );
}
