import { useMemo, useState } from 'react';
import { useLocale } from '../i18n';
import { groupFindings, type PreflightFinding, type PreflightReport } from '../preview/preflight';

const SHOWN = 4;
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

export function PreflightPanel({ report, selected, onSelect }: { report: PreflightReport; selected: PreflightFinding | null; onSelect(f: PreflightFinding | null): void }) {
  const ja = useLocale() === 'ja';
  const groups = useMemo(() => groupFindings(report), [report]);
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set());
  return (
    <section className="flight" aria-label={ja ? '造形前チェック' : 'Pre-flight'}>
      <div className="flight-head">
        <span>{ja ? '造形前チェック' : 'Pre-flight'}</span>
        {report.clean ? <span className="flight-clean">{ja ? '問題なし' : 'Clean'}</span> : (
          <span>
            {report.errors > 0 && <span className="flight-error">{ja ? `${report.errors} 件のエラー` : plural(report.errors, 'error')}</span>}
            {report.errors > 0 && report.warnings > 0 && (ja ? '、' : ', ')}
            {report.warnings > 0 && <span className="flight-warning">{ja ? `${report.warnings} 件の警告` : plural(report.warnings, 'warning')}</span>}
          </span>
        )}
      </div>
      {groups.map((g) => {
        const all = open.has(g.code), rows = all ? g.findings : g.findings.slice(0, SHOWN);
        return (
          <div className="flight-group" key={g.code} role="group" aria-label={g.title}>
            <div className={g.error ? 'flight-error' : 'flight-warning'}>{g.title}</div>
            {rows.map((f, i) => (
              <button type="button" key={i} className="flight-row" aria-pressed={selected === f} onClick={() => onSelect(selected === f ? null : f)}>
                <span className="flight-layer">{ja ? `レイヤー ${Math.max(1, f.layer)}` : `Layer ${Math.max(1, f.layer)}`}</span><span>{f.message}</span>
              </button>
            ))}
            {g.findings.length > SHOWN && (
              <button type="button" className="lg-mode flight-more" onClick={() => setOpen((s) => { const next = new Set(s); if (!next.delete(g.code)) next.add(g.code); return next; })}>
                {all ? (ja ? '折りたたむ' : 'Show fewer') : (ja ? `他 ${g.findings.length - SHOWN} 件を表示` : `Show ${g.findings.length - SHOWN} more`)}
              </button>
            )}
          </div>
        );
      })}
    </section>
  );
}
