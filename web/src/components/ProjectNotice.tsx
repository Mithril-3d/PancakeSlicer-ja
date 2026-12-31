import { getLocale, useLocale } from '../i18n';
import type { SlotOfferWire } from '../boot-shape';

export interface NoticeView { choice?: boolean; adds?: string; notes?: string[]; same?: boolean }
export const listed = (names: string[]) => names.length > 1 ? (getLocale() === 'ja' ? `${names.slice(0, -1).join('、')} と ${names.at(-1)}` : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`) : names[0] ?? '';
export const noticeOfWire = (o: SlotOfferWire): NoticeView => ({ choice: o.differs || o.same, adds: o.differs || o.same ? listed(o.adds) : '', notes: o.notes, same: o.same });
export interface NoticeActions { use(): void; keep(): void; dismiss(): void }

export function ProjectNoticeRow({ notice, actions }: { notice: NoticeView; actions?: NoticeActions }) {
  const ja = useLocale() === 'ja';
  const { choice = false, adds = '', notes = [] } = notice, held = !actions;
  return <div className="rail-row rail-project-slots" role="note" aria-busy={held || undefined}>
    {choice && <><span>{notice.same ? (ja ? 'このプロジェクトのフィラメントには独自の設定が含まれています。' : "This project's filaments come with their own settings!") : (ja ? 'このプロジェクトでは別のフィラメントが使用されていました' : 'This project used different filaments')}</span>
      <button type="button" className="btn" disabled={held} onClick={actions?.use}>{adds ? (ja ? `プロジェクトの設定を使用（${adds} をライブラリに追加）` : `Use project's (adds ${adds} to your library)`) : (ja ? 'プロジェクトの設定を使用' : "Use project's")}</button>
      <button type="button" className="btn" disabled={held} onClick={actions?.keep}>{ja ? 'プリンターの設定を維持' : "Keep printer's"}</button></>}
    {notes.length > 0 && <p className="rail-project-note">{notes.join(' ')}{!choice && <button type="button" className="btn-ghost" disabled={held} onClick={actions?.dismiss}>{ja ? '閉じる' : 'Dismiss'}</button>}</p>}
  </div>;
}
