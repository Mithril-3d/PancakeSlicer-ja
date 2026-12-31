import { useState } from 'react';
import type { PreviewData } from '../preview/data';
import type { ViewType } from '../preview/colors';
import { MoveType, ROLE_NAMES } from '../preview/format';
import { Caret } from './Caret';
import { useLocale } from '../i18n';

const TYPE_NAMES = ['Noop', 'Retract', 'Unretract', 'Seam', 'Tool change', 'Color change', 'Pause print', 'Custom G-code', 'Travel', 'Wipe', 'Extrude'];
const TYPE_NAMES_JA = ['なし', 'リトラクト', 'アンリトラクト', 'シーム', 'ツール変更', '色変更', '一時停止', 'カスタムG-code', '移動', 'ワイプ', '押し出し'];
const NA = 'N/A';
let shownDefault = false;

function dhms(t: number) {
  const s = Math.round(t), d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60);
  return d ? `${d}d ${h}h ${m}m ${s % 60}s` : h ? `${h}h ${m}m ${s % 60}s` : m ? `${m}m ${s % 60}s` : `${s % 60}s`;
}

export default function ToolPosition({ data, at, view }: { data: PreviewData; at: number; view: ViewType }) {
  const ja = useLocale() === 'ja';
  const typeNames = ja ? TYPE_NAMES_JA : TYPE_NAMES;
  const [shown, setShown] = useState(shownDefault);
  let i = at;
  if (view !== 'feature' && (data.type[i] & 0x7f) === MoveType.Seam && i > 1) i -= 1;
  const type = data.type[i] & 0x7f, st = data.states!, s = data.state[i];
  const extrusion = type === MoveType.Extrude;
  const p = [data.pos[i * 3], data.pos[i * 3 + 1], data.pos[i * 3 + 2]];
  const max = Math.round(Math.max(...p));
  const digits = max > 9999 ? 1 : max > 999 ? 2 : 3;
  const flow = data.mm3[i] * data.feed[i];
  const ifExtrusion = (v: number, unit: string, f = 2) => (extrusion ? `${v.toFixed(f)}${unit}` : NA);
  const detail = (() => {
    switch (view) {
      case 'feature': return extrusion ? ROLE_NAMES[data.role[i]] : type !== MoveType.Noop ? typeNames[type] : NA;
      case 'height': return `${ja ? '高さ' : 'Height'}: ${ifExtrusion(data.height[i], '')}`;
      case 'width': return `${ja ? '幅' : 'Width'}: ${ifExtrusion(data.width[i], '')}`;
      case 'flow': return `${ja ? '流量' : 'Flow'}: ${ifExtrusion(flow, '')}`;
      case 'fan': return `${ja ? 'ファン' : 'Fan'}: ${st.fan[s].toFixed(0)}`;
      case 'temperature': return `${ja ? '温度' : 'Temperature'}: ${st.temp[s].toFixed(0)}`;
      case 'layer_time': case 'layer_time_log': return `${ja ? 'レイヤー時間' : 'Layer Time'}: ${(data.layerTimes[data.layerAt(i)] ?? 0).toFixed(1)}`;
      case 'filament': return `${ja ? 'ツール' : 'Tool'}: ${(data.extruder.length ? data.extruder[i] : 0) + 1}`;
      case 'acceleration': return `${ja ? '加速度' : 'Acceleration'}: ${st.accel[s].toFixed(0)}`;
      case 'jerk': return `${ja ? 'ジャーク' : 'Jerk'}: ${st.jerk[s].toFixed(1)}`;
      case 'pressure_advance': return `PA: ${st.pa[s].toFixed(4)}`;
      case 'nonplanar': return extrusion ? (st.shell[s] !== 0xff ? (ja ? `パッチ ${st.patch[s]}、シェル ${st.shell[s] + 1}` : `Patch ${st.patch[s]}, shell ${st.shell[s] + 1}`) : (ja ? '平面' : 'Planar')) : NA;
      case 'visible_lines': {
        const change = data.visibleLines?.change[i] ?? NaN;
        return Number.isNaN(change) ? NA : `${ja ? '変化' : 'Change'}: ${(change * 100).toFixed(0)}%`;
      }
      case 'clearance': {
        const c = data.clearance[i];
        return c === undefined || Number.isNaN(c) ? (ja ? '未チェック' : 'Not checked') : Number.isFinite(c) ? `${ja ? 'クリアランス' : 'Clearance'}: ${c.toFixed(3)} mm` : (ja ? '範囲内に干渉なし' : 'Nothing within reach');
      }
      default: return '';
    }
  })();
  let length = NA;
  if (i > 0 && (extrusion || type === MoveType.Travel || type === MoveType.Wipe)) {
    let a = i, b = i, sum = 0;
    while (a > 1 && data.gcode[a - 1] === data.gcode[i]) --a;
    while (b + 1 < data.loaded && data.gcode[b + 1] === data.gcode[i]) ++b;
    for (let k = Math.max(a, 1); k <= b; ++k) sum += Math.hypot(data.pos[k * 3] - data.pos[k * 3 - 3], data.pos[k * 3 + 1] - data.pos[k * 3 - 2], data.pos[k * 3 + 2] - data.pos[k * 3 - 1]);
    length = `${sum.toFixed(3)} mm`;
  }
  const rows: [string, string][] = shown ? [
    [ja ? 'タイプ' : 'Type', typeNames[type] ?? NA],
    [ja ? 'ラインタイプ' : 'Line type', extrusion ? ROLE_NAMES[data.role[i]] : NA],
    [ja ? '幅' : 'Width', ifExtrusion(data.width[i], ' mm', 3)],
    [ja ? '高さ' : 'Height', ifExtrusion(data.height[i], ' mm', 3)],
    [ja ? '長さ' : 'Length', length],
    [ja ? 'レイヤー' : 'Layer', String(data.layerAt(i) + 1)],
    [ja ? '速度' : 'Speed', `${data.feed[i].toFixed(1)} mm/s`],
    [ja ? '加速度' : 'Acceleration', `${st.accel[s].toFixed(0)} mm/s²`],
    [ja ? 'ジャーク' : 'Jerk', `${st.jerk[s].toFixed(1)} mm/s`],
    [ja ? '流量' : 'Flow rate', ifExtrusion(flow, ' mm³/s', 3)],
    [ja ? 'ファン速度' : 'Fan speed', `${st.fan[s].toFixed(0)} %`],
    [ja ? '温度' : 'Temperature', `${st.temp[s].toFixed(0)} ℃`],
    ['Pressure Advance', st.pa[s].toFixed(4)],
    [ja ? '時間' : 'Time', `${dhms(data.elapsedAt(i))} (${data.time[i].toFixed(3)}s)`],
  ] : [];
  return (
    <div className="tool-position" aria-label={ja ? 'ツール位置' : 'Tool position'}>
      {shown && (
        <table className="tool-properties">
          <tbody>{rows.map(([k, v]) => <tr key={k}><th>{k}</th><td>{v}</td></tr>)}</tbody>
        </table>
      )}
      <div className="tool-position-row">
        <button type="button" className="tool-fold" title={shown ? (ja ? 'プロパティを隠す' : 'Hide properties') : (ja ? 'プロパティを表示' : 'Show properties')} aria-expanded={shown}
          onClick={() => { shownDefault = !shown; setShown(!shown); }}><Caret dir={shown ? 'down' : 'up'}/></button>
        <div>
          <div className="tool-axes">
            {(['x', 'y', 'z'] as const).map((a, k) => <span key={a}><span className={`axis ${a}`}>{a.toUpperCase()} </span>{p[k].toFixed(digits)}</span>)}
          </div>
          <div className="tool-detail"><span>{ja ? '速度' : 'Speed'}: {data.feed[i].toFixed(0)}</span>{detail && <span>{detail}</span>}</div>
        </div>
      </div>
    </div>
  );
}
