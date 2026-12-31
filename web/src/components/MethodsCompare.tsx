import { getLocale, useLocale } from '../i18n';
import { cancelMethods, closeMethods, keepMethod, stiffnessOf, useMethods, viewMethod, type MethodRun } from '../methods';
import { SEP } from '../separator';
import { curvedTopPercent, objectResults, readRecord } from '../preview/explain-record';
import { spacedTime } from '../preview/format';
import { useStore } from '../state/store';
import './methods-compare.css';

function facts(run: MethodRun, stiffness: boolean): { main?: string; detail: string; warn?: boolean } {
  const ja = getLocale() === 'ja';
  if (run.state === 'waiting') return { detail: ja ? '待機中' : 'Waiting' };
  if (run.state === 'running') return { detail: run.queued ? (ja ? '順番待ち' : 'Queued') : (ja ? `スライス中 ${Math.round(run.pct)}%` : `Slicing ${Math.round(run.pct)}%`) };
  if (run.state === 'canceled') return { detail: ja ? 'キャンセル済み' : 'Canceled' };
  if (run.state === 'failed') return { detail: run.error, warn: true };
  const record = run.job.status?.record;
  const s = readRecord(record);
  const main = s ? [s.timeS != null ? spacedTime(s.timeS) : null, s.grams != null ? `${s.grams.toFixed(1)} g` : null].filter(Boolean).join(SEP) : undefined;
  if (!s) return { main, detail: '' };
  if (stiffness) {
    const share = stiffnessOf(run.job);
    return { main, detail: share == null ? (ja ? 'このパーツの剛性は不明です' : 'Stiffness not known for this part') : (ja ? `ソリッドの約 ${Math.round(100 * share)}% の剛性` : `About ${Math.round(100 * share)}% as stiff as solid`) };
  }
  const hits = s.verifier?.ran ? s.verifier.hits : 0;
  const head = hits ? (ja ? `ヘッドがパーツに ${hits} 回干渉` : `Head hits part ${hits}×`) : null;
  if (run.method !== 'off' && !s.curved) {
    const why = objectResults(record).find((o) => o.printedFlat)?.flatWhy ?? s.refusedWhy;
    return { main, detail: [ja ? '平面造形' : 'Flat', why].filter(Boolean).join(': '), warn: true };
  }
  const tilt = objectResults(record).find((o) => o.slant)?.slant?.angle, pct = curvedTopPercent(record);
  const top = run.method === 'off' ? null : tilt != null ? (ja ? `傾斜 ${Math.round(tilt)}°` : `Tilt ${Math.round(tilt)}°`) : s.wholePart ? (ja ? 'パーツ全体が曲面' : 'Whole part curved') : pct != null ? (ja ? `上面の ${pct}% が曲面` : `${pct}% of top curved`) : null;
  return { main, detail: [top, head].filter(Boolean).join(SEP), warn: !!hits };
}

export function DoneMethods() {
  const ja = useLocale() === 'ja';
  return <button type="button" className="btn sd-done" onClick={closeMethods}>{ja ? '完了' : 'Done'}</button>;
}

export function MethodsCompare() {
  const ja = useLocale() === 'ja';
  const session = useMethods();
  const shown = useStore((s) => s.job.id), stale = useStore((s) => !!s.job.stale);
  if (!session) return null;
  const pending = session.runs.some((r) => r.state === 'waiting' || r.state === 'running');
  const current = session.runs.find((r) => r.state === 'done' && r.job.id === shown);
  return (
    <section className="lg-section methods-compare" aria-label={session.title}>
      <div className="lg-section-title">{session.title}</div>
      <ul className="mc-rows">
        {session.runs.map((run) => {
          const f = facts(run, session.stiffness);
          return (
            <li key={run.method}>
              <button type="button" className="mc-row" aria-current={run === current || undefined} disabled={run.state !== 'done'}
                onClick={() => viewMethod(run.method)} title={f.detail || undefined}>
                <span className="mc-name">{run.label}</span><span className="mc-main">{f.main}</span>
                {f.detail && <span className="mc-detail" data-warn={f.warn || undefined}>{f.detail}</span>}
              </button>
            </li>
          );
        })}
      </ul>
      <div className="mc-actions">
        {current && stale && <button type="button" className="btn-primary mc-keep" onClick={() => keepMethod(current.method)}>{ja ? `${current.label} を採用` : `Keep ${current.label}`}</button>}
        {pending && <button type="button" className="lg-mode" onClick={cancelMethods}>{ja ? 'キャンセル' : 'Cancel'}</button>}
      </div>
    </section>
  );
}
