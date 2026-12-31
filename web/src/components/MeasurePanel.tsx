import { useSyncExternalStore } from 'react';
import { getLocale, useLocale } from '../i18n';
import { distanceComponents, featureText, fmt, measure, measureRows, transformFeature } from '../plater/measure';
import { measureState, setMeasure, subscribeMeasure } from '../plater/measureState';
import { instanceMatrix } from '../plater/geometry';
import { getState, updateObject } from '../state/store';
import { promptDialog } from '../actions';
import { IconButton } from './Icon';
import { copyToClipboard } from '../clipboard';
import { lengthDigits, useUnits } from '../units';

const ROW_JA: Record<string, string> = {
  Distance: '距離',
  'Perpendicular distance': '垂直距離',
  'Direct distance': '直線距離',
  'Center distance': '中心間距離',
  'Min distance': '最小距離',
  Angle: '角度',
  Radius: '半径',
  Diameter: '直径',
  Area: '面積',
  Length: '長さ',
};

async function editToScale(current: number) {
  const ja = getLocale() === 'ja';
  const text = await promptDialog(ja ? '寸法から拡大縮小' : 'Edit to scale', fmt(current));
  const value = Number(text);
  const s = getState(), sel = s.selected, o = s.objects.find((x) => x.id === sel?.object);
  const inst = o?.instances.find((i) => i.id === sel?.instance);
  if (!o || !inst || sel?.all || !(value > 0) || Math.abs(value - current) < 1e-9 || current <= 0) return;
  const { first, second } = measureState();
  const ratio = value / current, before = instanceMatrix(o, inst);
  updateObject(o.id, { scale: o.scale.map((k) => k * ratio) as [number, number, number] }, 'Scale');
  const after = getState().objects.find((x) => x.id === o.id)!;
  const m = instanceMatrix(after, after.instances.find((i) => i.id === inst.id)!).multiply(before.invert());
  setMeasure({ first: transformFeature(first, m, ratio), second: transformFeature(second, m, ratio) });
}

const FIRST = '#40bfbf', SECOND = '#bf40bf', ORCA = '#009688', AXES = ['#ff3c5b', '#64c818', '#2f88e9'];

export default function MeasurePanel() {
  const ja = useLocale() === 'ja';
  useUnits();
  const { first, second } = useSyncExternalStore(subscribeMeasure, measureState);
  const m = first && second ? measure(first, second) : null;
  const xyz = m && distanceComponents(m);
  const copy = (label: string, value: string) => void copyToClipboard(`${label}: ${value}`);
  return (
    <div className="manip-panel">
      <div className="manip-title">{ja ? '計測' : 'Measure'}</div>
      <div className="manip-grid" style={{ gridTemplateColumns: 'auto 1fr auto' }}>
        <span style={{ color: FIRST }}>{ja ? '選択 1' : 'Selection 1'}</span>
        <span style={{ color: FIRST }}>{featureText(first)}</span>
        {first ? <IconButton icon="revert_btn" size={14} title={ja ? 'リセット' : 'Reset'} onClick={() => setMeasure({ ...measureState(), first: second, second: undefined })} /> : <span />}
        <span style={{ color: SECOND }}>{ja ? '選択 2' : 'Selection 2'}</span>
        <span style={{ color: SECOND }}>{featureText(second)}</span>
        {first && second ? <IconButton icon="revert_btn" size={14} title={ja ? 'リセット' : 'Reset'} onClick={() => setMeasure({ ...measureState(), second: undefined })} /> : <span />}
        {m && measureRows(m).map(([label, value]) => {
          const shown = ja ? ROW_JA[label] ?? label : label;
          return [
            <span key={`${label}l`} style={{ color: ORCA }}>{shown}</span>,
            <span key={`${label}v`}>{value}</span>,
            <span key={`${label}c`} style={{ display: 'flex', gap: 2 }}>
              {/^(Distance|Perpendicular distance|Direct distance)$/.test(label) && getState().selected && !getState().selected?.all && (
                <IconButton icon="edit" size={14} title={ja ? '寸法から拡大縮小' : 'Edit to scale'} onClick={() => void editToScale(parseFloat(value))} />
              )}
              <IconButton icon="copy_menu" size={14} title={ja ? 'クリップボードにコピー' : 'Copy to clipboard'} onClick={() => copy(shown, value)} />
            </span>,
          ];
        })}
        {xyz && (['X', 'Y', 'Z'] as const).map((a, k) => [
          <span key={`${a}l`} style={{ color: AXES[k] }}>{a}:</span>,
          <input key={`${a}v`} className="text num manip-num" aria-label={ja ? `${a} 距離` : `Distance ${a}`} value={lengthDigits(xyz.getComponent(k), 2)} disabled readOnly />,
          <span key={`${a}c`} />,
        ])}
      </div>
    </div>
  );
}
