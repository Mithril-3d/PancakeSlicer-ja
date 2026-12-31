import { Range } from './Range';
import { useLocale } from '../i18n';
import { setAssembly, useAssembly } from '../plater/assembly';

export default function AssemblyBar() {
  const ja = useLocale() === 'ja';
  const { ratio } = useAssembly();
  return (
    <div className="assembly-bar">
      <span>{ja ? '分解率' : 'Explosion Ratio'}</span>
      <Range min={1} max={3} step={0.01} value={ratio} aria-label={ja ? '分解率' : 'Explosion Ratio'} onValueChange={(next) => setAssembly({ ratio: next })} />
      <span className="num">{ratio.toFixed(2)}</span>
      <button type="button" className="btn small" onClick={() => setAssembly({ on: false })}>{ja ? '戻る' : 'Return'}</button>
    </div>
  );
}
