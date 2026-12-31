import { appUrl } from '../app-url';
import { useEffect, useRef, useState } from 'react';
import { getLocale, useLocale } from '../i18n';
import { SEP } from '../separator';
import { openLibrary } from '../navigation';
import { useStore } from '../state/store';
import { printerCover } from '../profiles/metadata';
import { confirmDialog } from '../components/Ask';
import { Check } from '../components/Check';
import { NumberBox } from '../components/Field';
import { Range } from '../components/Range';
import { Segmented } from '../components/kit';
import { responseError } from '../api/access';
import { controlPrinter, deviceWebUi, presenceStatus, statusLine, type PrinterConnection, type PrinterStatus, type StatusTone } from './connections';
import { printerCapabilities } from './capabilities';
import { DeviceCamera } from './DeviceCamera';
import { Card, ControlError, ControlRow } from './DeviceRows';
import { Dropdown } from '../components/Dropdown';
import { Skeleton } from '../components/Skeleton';
import { outcomeLabel, outcomeTone } from './sendOutcome';
import type { Transfer } from '../flow/transfer';
import { useDeviceControl, type DeviceCommand } from './device-controls';
import { PrintFacts, PrintThumb } from './PrintTargets';
import { QueuePanel, UpNext } from './PrintQueue';
import { StartPrint, type PrintToStart } from './StartPrint';
import { HISTORY_VIEW, QUEUE_VIEW, usePrintQueue, type PrintQueue, type PrintSummary } from './print-queue';
import { openDevice } from '../navigation';
import './printers.css';
import './device.css';
import { SlotsCard } from './DeviceSlots';
import { SkipObjects } from './SkipObjects';
import { MacrosCard, PercentRow, ZOffsetRow } from './Tuning';
import { canPrintRest, printRest } from './print-rest';
import { AmsCard, AmsSkeleton } from './DeviceAmsStrip';
import { AmsSettingsCard } from './AmsSettings';
import { PrintOptionsCard } from './PrintOptions';
import { RecordProblem } from '../profiles/RecordProblem';

function TemperatureRow({ printer, command, label, actual, target, min = 0, max, editable, offline }: { printer: string; command: DeviceCommand; label: string; actual: number; target?: number; min?: number; max: number; editable: boolean; offline: boolean }) {
  const ja = useLocale() === 'ja';
  const ctl = useDeviceControl(printer, command, target);
  return <ControlRow label={label}>{(id) => <><span className="device-row-value"><span className="device-row-actual">{Math.round(actual)} °C</span>
    <span className="device-row-to">{ja ? '目標' : 'Target'}</span>
    {editable ? <NumberBox labelledBy={id} label={ja ? `${label} 目標` : `${label} target`} value={ctl.value ?? 0} min={min} max={max} unit="°C" readOnly={offline} onCommit={ctl.commit} />
      : <span>{target != null ? Math.round(target) : '–'} °C</span>}</span><ControlError error={ctl.error} /></>}</ControlRow>;
}

function FanRow({ printer, fan, label, reported, min, max, offline }: { printer: string; fan: string; label: string; reported: number; min: number; max: number; offline: boolean }) {
  const ja = useLocale() === 'ja';
  const ctl = useDeviceControl(printer, { control: 'fan', fan }, reported), value = ctl.value ?? reported, apply = ctl.commit;
  const [shown, show] = useState(value), timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => { if (!timer.current) show(value); }, [value]);
  useEffect(() => () => clearTimeout(timer.current), []);
  const send = (raw: number) => { const v = Math.min(max, Math.max(min, Math.round(raw / 10) * 10)); show(v); clearTimeout(timer.current); timer.current = setTimeout(() => { timer.current = undefined; apply(v); }, 300); };
  return <ControlRow label={label}>{(id) => <><span className="device-row-value device-fan">
    <Range aria-label={ja ? `${label} 速度` : `${label} speed`} value={shown} min={min} max={max} step={10} disabled={offline} onValueChange={show} onValueCommit={send} />
    <NumberBox labelledBy={id} label={label} value={shown} min={min} max={max} unit="%" readOnly={offline} onCommit={send} /></span><ControlError error={ctl.error} /></>}</ControlRow>;
}

const fanLabel = (name: string, ja: boolean) => {
  if (name === 'part') return ja ? 'パーツファン' : 'Part fan';
  if (name.toLowerCase() === 'fan') return ja ? 'ファン' : 'Fan';
  if (ja && name === 'auxiliary') return '補助ファン';
  if (ja && name === 'chamber') return 'チャンバーファン';
  const words = name.toLowerCase().split(/[_\s]+/).filter((w) => w && w !== 'fan').map((w) => w === 'auxiliary' ? 'aux' : w);
  const label = (words[0] === 'aux' ? words.filter((w) => w !== 'cooling') : words).join(' ') || name;
  return ja ? `${label[0].toUpperCase()}${label.slice(1)} ファン` : `${label[0].toUpperCase()}${label.slice(1)} fan`;
};
const duration = (seconds: number, ja: boolean) => { const n = Math.max(0, Math.round(seconds / 60)); return n >= 60 ? (ja ? `${Math.floor(n / 60)}時間${n % 60}分` : `${Math.floor(n / 60)} h ${n % 60} min`) : (ja ? `${n}分` : `${n} min`); };
const preciseDuration = (seconds: number, ja: boolean) => { const n = Math.max(0, Math.floor(seconds)); return ja ? `${n >= 3600 ? `${Math.floor(n / 3600)}時間` : ''}${Math.floor(n / 60) % 60}分${n % 60}秒` : `${n >= 3600 ? `${Math.floor(n / 3600)}h ` : ''}${Math.floor(n / 60) % 60}m ${n % 60}s`; };
const clock = (date: string | number) => new Date(date).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
const when = (date: string, ja: boolean) => {
  const d = new Date(date), days = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(date).setHours(0, 0, 0, 0)) / 864e5);
  return `${days === 0 ? (ja ? '今日' : 'Today') : days === 1 ? (ja ? '昨日' : 'Yesterday') : d.toLocaleDateString([], { month: 'short', day: 'numeric' })} ${clock(date)}`;
};
const jobName = (file: string) => file.replace(/\.gcode(\.3mf)?$/i, '').replace(/\.3mf$/i, '');
const SPEEDS_EN = [{ id: '1', label: 'Silent' }, { id: '2', label: 'Standard' }, { id: '3', label: 'Sport' }, { id: '4', label: 'Ludicrous' }] as const;
const SPEEDS_JA = [{ id: '1', label: '静音' }, { id: '2', label: '標準' }, { id: '3', label: 'スポーツ' }, { id: '4', label: 'ルーディクラス' }] as const;
type History = Transfer & { summary?: PrintSummary };
const sameJob = (a: string, b: string) => jobName(a.split('/').pop()!) === jobName(b.split('/').pop()!);
const historyKey = (transfers: readonly Transfer[]) => transfers.map((t) => `${t.id}:${t.state}:${t.outcome}:${t.job_end}`).join(',');

function jobEnd(st: PrinterStatus | undefined, ja: boolean): { label: string; tone?: StatusTone; reason?: string } {
  if (!st?.online) return { label: statusLine(st) || (ja ? '接続中…' : 'Connecting…'), tone: 'offline' };
  const reason = st.messages?.length ? undefined : st.detail?.match(/error ([0-9A-F]{8})/i)?.[1];
  switch (st.state) {
    case 'failed': return { label: ja ? '造形に失敗しました' : 'Print failed', tone: 'error', reason: reason && (ja ? `エラー ${reason}` : `Error ${reason}`) };
    case 'error': return { label: ja ? 'プリンターエラー' : 'Printer error', tone: 'error', reason: reason && (ja ? `エラー ${reason}` : `Error ${reason}`) };
    case 'finished': return { label: ja ? '造形が完了しました' : 'Print finished' };
    case 'busy': return { label: ja ? 'プリンター使用中' : 'Printer busy' };
    case 'unknown': return { label: statusLine(st) };
    default: return { label: st.detail === 'cancelled' ? (ja ? '造形がキャンセルされました' : 'Print cancelled') : (ja ? '造形可能' : 'Ready to print') };
  }
}

function PrinterRender({ cover }: { cover?: string }) {
  const [failed, fail] = useState<string>();
  return cover && failed !== cover ? <img src={cover} alt="" onError={() => fail(cover)} /> : null;
}

const HISTORY_PAGE = 20;
const jobReason = (job: History, ja: boolean) => job.job_end === 'failed' ? (job.job_errors ?? []).map((e) => e.message ? `${e.message} (${e.code})` : (ja ? `エラー ${e.code}` : `Error ${e.code}`)).join(SEP) : '';

function HistoryRow({ job, running, printer, reprint }: { job: History; running: boolean; printer?: boolean; reprint(print: PrintToStart): void }) {
  const ja = useLocale() === 'ja';
  const reason = jobReason(job, ja), summary = job.summary, name = useStore((s) => s.records.printers.find((p) => p.id === job.printer)?.name) ?? job.name;
  return <li>
    <PrintThumb summary={summary} />
    <div className="print-what"><strong title={job.filename}>{jobName(job.filename)}</strong><PrintFacts summary={summary} /></div>{printer && <span className="device-history-printer" title={name}>{name}</span>}<time dateTime={job.started}>{when(job.started, ja)}</time>
    <span className="status-text" data-tone={outcomeTone(job, running)} title={reason || undefined}>{outcomeLabel(job, running)}</span>
    <span className="device-history-again">{canPrintRest(job) && <button type="button" className="link" onClick={() => void printRest(job)}>{ja ? '残りを造形' : 'Print the rest'}</button>}{summary?.reprintable && <button type="button" className="link" onClick={() => reprint({ summary })}>{ja ? '再造形' : 'Reprint'}</button>}</span>
    {(job.error || reason) && <p className="device-error">{reason || [job.error, job.recovery].filter(Boolean).join('. ')}</p>}
  </li>;
}

function AllJobs({ version, collapse, reprint }: { version: string; collapse?(): void; reprint(print: PrintToStart): void }) {
  const ja = useLocale() === 'ja';
  const status = useStore((s) => s.printerConnections.status), first = new Set<string>();
  const running = (job: History) => { if (!job.start || first.has(job.printer)) return false; first.add(job.printer); return job.outcome === 'printing' && !job.job_end && ['printing', 'paused', 'busy'].includes(status[job.printer]?.state ?? ''); };
  const [pages, setPages] = useState<{ sends: History[]; total: number }>({ sends: [], total: 0 }), [count, setCount] = useState(HISTORY_PAGE), [error, setError] = useState(''), [loaded, setLoaded] = useState(false);
  useEffect(() => {
    const abort = new AbortController();
    void fetch(appUrl(`/api/printer-sends?limit=${count}`), { signal: abort.signal }).then(async (r) => {
      if (!r.ok) throw await responseError(r);
      const body = await r.json() as { sends: History[]; total: number }; if (!abort.signal.aborted) { setPages(body); setError(''); setLoaded(true); }
    }).catch((e: unknown) => { if (!abort.signal.aborted) setError(e instanceof Error ? e.message : (getLocale() === 'ja' ? '造形履歴を読み込めませんでした' : 'Couldn\'t load print history')); });
    return () => abort.abort();
  }, [count, version]);
  return <>{error && <p role="status" className="device-error">{error}</p>}
    {!collapse && !error && loaded && !pages.sends.length && <p className="device-muted print-empty">{ja ? '造形履歴はまだありません' : 'Nothing printed yet'}</p>}
    <ol className="device-history" data-printers="true">{pages.sends.map((job) => <HistoryRow key={job.id} job={job} running={running(job)} printer reprint={reprint} />)}</ol>
    {pages.total > 0 && <div className="device-history-more">{pages.sends.length < pages.total && <button type="button" className="link" onClick={() => setCount((n) => n + HISTORY_PAGE)}>{ja ? 'もっと表示' : 'Show more'}</button>}
      {collapse && <button type="button" className="link" onClick={collapse}>{ja ? '折りたたむ' : 'Show less'}</button>}<span>{ja ? `${pages.sends.length} / ${pages.total} 件` : `${pages.sends.length} of ${pages.total}`}</span></div>}</>;
}

function HistoryPanel() {
  const ja = useLocale() === 'ja';
  const transfers = useStore((s) => s.printerConnections.transfers), [reprinting, reprint] = useState<PrintToStart>();
  return <article className="device-panel" aria-label={ja ? '造形履歴' : 'Print history'}><div className="print-page"><h1>{ja ? '造形履歴' : 'Print history'}</h1><AllJobs version={historyKey(transfers)} reprint={reprint} />
    {reprinting && <StartPrint {...reprinting} close={() => reprint(undefined)} />}</div></article>;
}

function DeviceWebUi({ url, api, name, hidden }: { url: string; api?: string; name: string; hidden: boolean }) {
  const ja = useLocale() === 'ja';
  const showDeviceUi = window.orcaDesktop?.showDeviceUi;
  const mixedContent = location.protocol === 'https:' && url.startsWith('http:');
  const [ready, setReady] = useState(!showDeviceUi);
  const [error, setError] = useState(false);
  useEffect(() => {
    if (!showDeviceUi || mixedContent) return;
    let active = true;
    void showDeviceUi(url, api).then(() => { if (active) setReady(true); }, () => { if (active) setError(true); });
    return () => {
      active = false;
      void showDeviceUi(null).catch(console.error);
    };
  }, [showDeviceUi, mixedContent, url, api]);
  return <div className="device-webui" hidden={hidden}>
    <div className="device-webui-bar"><span className="device-webui-url" title={url}>{url}</span><a className="btn slant device-action" href={url} target="_blank" rel="noreferrer noopener">{ja ? 'ブラウザーで開く' : 'Open in browser'}</a></div>
    {(mixedContent || error) && <p role="status" className="device-webui-blocked">{mixedContent ? (ja ? 'このHTTPアドレスは別タブでのみ開くことができます。' : 'This HTTP address can only be opened in a separate tab.') : (ja ? 'デバイスのWeb UIを埋め込めませんでした。' : 'The device web UI could not be embedded.')}</p>}
    {!mixedContent && ready && <iframe className="device-webui-frame" src={url} title={ja ? `${name} Web UI` : `${name} web UI`} referrerPolicy="no-referrer"
      sandbox="allow-same-origin allow-scripts allow-forms allow-downloads" />}
  </div>;
}

function DevicePanel({ connection, model, cover, status, live, hidden, queue, web, keepWeb, showWeb }: { connection: PrinterConnection; model: string; cover?: string; status?: PrinterStatus; live: boolean; hidden: boolean; queue?: PrintQueue; web: boolean; keepWeb: boolean; showWeb(on: boolean): void }) {
  const ja = useLocale() === 'ja';
  const [reprinting, reprint] = useState<PrintToStart>();
  const [thumbnailFailed, failThumbnail] = useState(false);
  const [error, setError] = useState(''), [pending, setPending] = useState(false), [history, setHistory] = useState<History[]>([]), [historyError, setHistoryError] = useState(''), [historyLoaded, setHistoryLoaded] = useState(false);
  const transfers = useStore((s) => s.printerConnections.transfers), [allJobs, showAllJobs] = useState(false);
  const historyVersion = historyKey(transfers.filter((t) => t.printer === connection.printer));
  useEffect(() => {
    const abort = new AbortController();
    void fetch(appUrl(`/api/printer-sends?printer=${encodeURIComponent(connection.printer)}`), { signal: abort.signal }).then(async (r) => {
      if (!r.ok) throw await responseError(r);
      const body = await r.json() as { sends: History[] }; if (!abort.signal.aborted) { setHistory(body.sends); setHistoryError(''); setHistoryLoaded(true); }
    }).catch((e: unknown) => { if (!abort.signal.aborted) { setHistoryError(e instanceof Error ? e.message : (getLocale() === 'ja' ? '最近の造形を読み込めませんでした' : 'Couldn\'t load recent prints')); setHistoryLoaded(true); } });
    return () => abort.abort();
  }, [connection.printer, historyVersion]);
  useEffect(() => failThumbnail(false), [status?.job?.id]);
  const act = async (work: () => Promise<void>) => {
    setPending(true); setError('');
    try { await work(); return true; } catch (e) { setError(e instanceof Error ? e.message : (ja ? 'プリンターがコマンドを受け付けませんでした' : 'Oops! The printer didn\'t accept that command')); return false; } finally { setPending(false); }
  };
  const offline = !live || !status?.online, busy = offline || pending;
  const held = useRef(status);
  if (status?.online) held.current = status;
  const readings = status?.online ? status : held.current;
  const stale = !status?.online && !!readings && readings !== status;
  const staleTag = stale ? <span className="status-text" data-tone="offline">{ja ? '最終取得値' : 'Last known'}</span> : undefined;
  const bambu = connection.kind === 'bambu-lan', elegoo = connection.kind === 'elegoolink' && !connection.limited_controls, creality = connection.kind === 'creality', moonraker = connection.kind === 'moonraker';
  const temperaturesEditable = bambu || elegoo || creality || ['moonraker', 'octoprint', 'duet'].includes(connection.kind);
  const capabilities = printerCapabilities(model);
  const { lightLabel } = capabilities;
  const dual = (readings?.nozzle_temps?.length ?? 0) > 1;
  const active = status?.state === 'printing' || status?.state === 'paused', canStop = active || status?.state === 'busy';
  const canSkip = active && (status?.objects?.length ?? 0) > 1 && !!status?.objects?.some((o) => !status.skipped_objects?.includes(o.id)), [skipping, setSkipping] = useState<string>();
  const run = (action: 'pause' | 'resume' | 'stop' | 'restart_firmware') => void act(async () => {
    if (action === 'stop' && !await confirmDialog(ja ? '造形を停止' : 'Stop print', ja ? `${connection.name} の造形を停止しますか？一度停止すると再開できません。` : `Stop the print on ${connection.name}? Once stopped, it can't be resumed.`, ja ? ['造形を停止', 'キャンセル'] : ['Stop print', 'Cancel'], true)) return;
    await controlPrinter(connection.printer, action);
  });
  const fans = bambu ? Object.entries(readings?.fans ?? {}).filter(([name]) => readings?.controls?.fans?.[name] && capabilities.fans.includes(name)).sort(([a], [b]) => ['part', 'auxiliary', 'chamber'].indexOf(a) - ['part', 'auxiliary', 'chamber'].indexOf(b))
    : moonraker || creality || elegoo ? Object.entries(readings?.fans ?? {}).filter(([name]) => readings?.controls?.fans?.[name]).sort(([a], [b]) => Number(b === 'part') - Number(a === 'part') || a.localeCompare(b)) : [];
  const lightCtl = useDeviceControl(connection.printer, { control: 'light' }, (bambu || elegoo || creality) && readings?.light != null ? Number(readings.light) : undefined);
  const speedCtl = useDeviceControl(connection.printer, { control: 'speed' }, bambu ? readings?.speed_mode : undefined);
  const light = lightCtl.value === undefined ? undefined : lightCtl.value === 1, speed = speedCtl.value;
  const trays = readings?.trays ?? [];
  const lastJob = history.find((job) => job.state === 'done' && job.start);
  const runningId = canStop && status?.file ? history.find((job) => job.start && job.outcome === 'printing' && !job.job_end && sameJob(job.filename, status.file!))?.id : undefined;
  const filename = status?.file || (!canStop ? lastJob?.filename : undefined);
  const end = jobEnd(status, ja);
  const eta = canStop && status?.remaining_s != null ? clock(new Date(status.at).getTime() + status.remaining_s * 1000) : undefined;
  const temperatureRows = <>{readings?.nozzle_temps?.length ? readings.nozzle_temps.map((t) => <TemperatureRow key={t.id} label={dual ? (ja ? (t.id === 0 ? '右ノズル' : '左ノズル') : `${t.id === 0 ? 'Right' : 'Left'} nozzle`) : (ja ? 'ノズル' : 'Nozzle')} actual={t.actual} target={t.target} max={350} editable={bambu} offline={offline} printer={connection.printer} command={{ control: 'nozzle', extruder: t.id }} />)
    : readings?.nozzle && <TemperatureRow label={ja ? 'ノズル' : 'Nozzle'} actual={readings.nozzle.actual} target={readings.nozzle.target} max={300} editable={temperaturesEditable && (readings.nozzles?.length ?? 0) <= 1} offline={offline} printer={connection.printer} command={{ control: 'nozzle' }} />}
    {readings?.bed && <TemperatureRow label={ja ? 'ベッド' : 'Bed'} actual={readings.bed.actual} target={readings.bed.target} max={120} editable={temperaturesEditable} offline={offline} printer={connection.printer} command={{ control: 'bed' }} />}
    {capabilities.chamber && readings?.chamber && <TemperatureRow label={ja ? 'チャンバー' : 'Chamber'} actual={readings.chamber.actual} target={readings.controls?.chamber ? readings.chamber.target : undefined} min={readings.controls?.chamber?.min} max={readings.controls?.chamber?.max ?? 60} editable={(bambu || moonraker) && !!readings.controls?.chamber} offline={offline} printer={connection.printer} command={{ control: 'chamber' }} />}</>;
  const phrase = !live ? (ja ? '再接続中…' : 'Reconnecting…') : canStop ? status?.state === 'paused' ? (ja ? '一時停止中' : 'Paused') : status?.state === 'busy' ? (ja ? 'プリンター使用中' : 'Printer busy') : (ja ? '造形中' : 'Printing') : end.label;
  const tone = !live ? 'offline' : canStop ? status?.state === 'busy' ? undefined : 'printing' : end.tone;
  const jobDuration = (s: number) => moonraker ? preciseDuration(s, ja) : duration(s, ja);
  const progress = canStop ? status?.progress : status?.state === 'finished' && filename ? 1 : undefined;
  const ams = bambu && trays.length > 0 && <AmsCard printer={connection.printer} model={model} trays={trays} busy={busy} idle={!canStop} act={act} />;
  const temperatures = !!(readings?.nozzle || readings?.nozzle_temps?.length || readings?.bed || (capabilities.chamber && readings?.chamber));
  const webUi = deviceWebUi(connection);
  const switcher = webUi && <div className="device-mode"><Segmented label={ja ? 'デバイス表示' : 'Device view'} value={web ? 'web' : 'overview'} options={[{ id: 'overview', label: ja ? '概要' : 'Overview' }, { id: 'web', label: 'Web UI' }]}
    onChange={(next) => showWeb(next === 'web')} /></div>;
  const webApi = connection.kind === 'moonraker' ? connection.url : undefined;
  const webPanel = webUi && keepWeb && <DeviceWebUi key={JSON.stringify([webUi, webApi])} url={webUi} api={webApi} name={connection.name} hidden={!web} />;
  if (web || hidden) return webPanel ? <article className="device-panel" data-mode="web" aria-label={connection.name} hidden={hidden}>{switcher}{webPanel}</article> : null;
  const waiting = status === undefined;
  const skelRows = (labels: string[]) => labels.map((label) => <div key={label} className="device-row"><span className="device-row-label">{label}</span><span className="device-row-value"><Skeleton width={150} height={12}/></span></div>);
  const amsSkeleton = bambu && waiting && <AmsSkeleton printer={connection.printer} />;
  const historySkeleton = !historyLoaded && <Card title={ja ? '最近のジョブ' : 'Recent jobs'} className="device-recent"><ol className="device-history" role="status" aria-busy="true" aria-label={ja ? '最近のジョブを取得中…' : 'Fetching recent jobs…'}>
    {[0, 1, 2].map((i) => <li key={i}><PrintThumb/><div className="print-what"><strong><Skeleton width="40%" height={12}/></strong></div><time><Skeleton width={90} height={10}/></time><span><Skeleton width={56} height={10}/></span></li>)}</ol></Card>;
  return <article className="device-panel" aria-label={connection.name}>
    {switcher}{webPanel}
    <RecordProblem kind="machine" id={connection.printer} className="device-problem"/>
    {error && <p role="alert" className="device-command-error">{error}</p>}
    <div className="device-layout">
      <div className="device-left"><DeviceCamera printer={connection.printer} cover={cover} light={light} lightLabel={lightLabel} cameraLabel={capabilities.cameraLabel} busy={offline} onLight={() => lightCtl.commit(light ? 0 : 1)} />
        {ams || amsSkeleton || <SlotsCard printer={connection.printer} live={live}/>}
      </div>
      <div className="device-status">
        <section className="device-job" aria-label={ja ? '造形ジョブ' : 'Print job'}>
          {status?.job?.thumbnail && !thumbnailFailed && <div className="device-job-art"><img src={appUrl(status.job.thumbnail)} alt={ja ? `プレート ${status.job.plate}` : `Plate ${status.job.plate}`} onError={() => failThumbnail(true)} /></div>}
          <div className="device-job-content">
            <strong className="device-job-name">{waiting ? <Skeleton width={'45%'} height={16} style={{ margin: '3px 0' }}/> : filename ? jobName(filename) : (ja ? '実行中の造形はありません' : 'No active print')}</strong>
            <span className="device-job-state">{status?.job && filename && <span>{ja ? `プレート ${status.job.plate}` : `Plate ${status.job.plate}`}</span>}<span className="status-text" data-tone={tone}>{phrase}</span>{!canStop && live && end.reason && <span>{end.reason}</span>}</span>
            {progress != null && <div className="device-job-progress"><progress max="1" value={progress} aria-label={ja ? '造形進捗' : 'Print progress'} /><strong>{moonraker ? Math.floor(progress * 100) : Math.round(progress * 100)}<small>%</small></strong></div>}
            {canStop && moonraker && <div className="device-job-meta">
              {status?.elapsed_s != null && <span>{ja ? `経過 ${preciseDuration(status.elapsed_s, true)}` : `Elapsed ${preciseDuration(status.elapsed_s, false)}`}</span>}
              <span>{ja ? `ファイル予測 ${status?.file_estimate_s != null ? preciseDuration(status.file_estimate_s, true) : '–'}` : `File estimate ${status?.file_estimate_s != null ? preciseDuration(status.file_estimate_s, false) : '–'}`}</span>
              <span>{ja ? `スライサー予測 ${status?.slicer_estimate_s != null ? preciseDuration(status.slicer_estimate_s, true) : '–'}` : `Slicer estimate ${status?.slicer_estimate_s != null ? preciseDuration(status.slicer_estimate_s, false) : '–'}`}</span>
            </div>}
            {canStop && <div className="device-job-meta">{status?.layer != null && status.layer > 0 && <span>{ja ? `レイヤー ${status.layer}${status.layers != null ? ` / ${status.layers}` : ''}` : `Layer ${status.layer}${status.layers != null ? ` / ${status.layers}` : ''}`}</span>}{status?.remaining_s != null && <span>{ja ? `残り ${jobDuration(status.remaining_s)}` : `${jobDuration(status.remaining_s)} left`}</span>}{eta && <span>{ja ? `完了予定 ${eta}` : `ETA ${eta}`}</span>}</div>}
          </div>
          {moonraker && status?.state === 'error' && <div className="device-job-actions"><button className="btn" type="button" disabled={busy} onClick={() => run('restart_firmware')}>{ja ? 'ファームウェアを再起動' : 'Restart firmware'}</button></div>}
          {canStop && <div className="device-job-actions">{canSkip && <button className="btn" type="button" disabled={busy} onClick={() => setSkipping(status?.file)}>{ja ? 'オブジェクトをスキップ' : 'Skip objects'}</button>}{active && !(status?.state === 'paused' && connection.limited_controls) && <button className="btn" type="button" disabled={busy} onClick={() => run(status?.state === 'paused' ? 'resume' : 'pause')}>{status?.state === 'paused' ? (ja ? '再開' : 'Resume') : (ja ? '一時停止' : 'Pause')}</button>}<button className="btn btn-danger" type="button" disabled={busy} onClick={() => run('stop')}>{ja ? '停止' : 'Stop'}</button></div>}
        </section>
        {queue?.next[connection.printer] && <Card title={ja ? '次のジョブ' : 'Up next'} className="device-next" action={<button type="button" className="link" onClick={() => openDevice(QUEUE_VIEW)}>{ja ? '造形キュー' : 'Print queue'}</button>}><UpNext queue={queue} printer={connection.printer} /></Card>}
        {canSkip && skipping !== undefined && skipping === status?.file && <SkipObjects printer={connection.printer} name={connection.name} status={status} offline={offline} onClose={() => setSkipping(undefined)} />}
        {temperatures ? <Card title={ja ? '温度' : 'Temperatures'} action={staleTag} className={`device-temperatures${stale ? ' device-stale' : ''}`}>{temperatureRows}</Card>
          : waiting && <Card title={ja ? '温度' : 'Temperatures'} className="device-temperatures"><div role="status" aria-busy="true" aria-label={ja ? '温度を確認中…' : 'Checking temperatures…'}>{skelRows(ja ? ['ノズル', 'ベッド'] : ['Nozzle', 'Bed'])}</div></Card>}
        {(fans.length > 0 || speed != null || light != null || readings?.speed_percent != null || readings?.flow_percent != null || readings?.z_offset != null) && <Card title={ja ? '操作' : 'Controls'} action={staleTag} className={`device-controls${stale ? ' device-stale' : ''}`}>
          {fans.map(([name, value]) => { const capability = readings!.controls!.fans![name]; return <FanRow key={name} printer={connection.printer} fan={name} label={fanLabel(name, ja)} reported={value} min={capability.min} max={capability.max} offline={offline} />; })}
          <PercentRow printer={connection.printer} control="speed_percent" label={ja ? '速度' : 'Speed'} reported={readings?.speed_percent} range={readings?.controls?.speed_percent} offline={offline} />
          <PercentRow printer={connection.printer} control="flow_percent" label={ja ? '流量' : 'Flow'} reported={readings?.flow_percent} range={readings?.controls?.flow_percent} offline={offline} />
          <ZOffsetRow printer={connection.printer} reported={readings?.z_offset} range={readings?.controls?.z_offset} offline={offline} />
          {speed != null && <ControlRow label={ja ? '速度' : 'Speed'}>{() => <><Dropdown aria-label={ja ? '造形速度' : 'Print speed'} value={String(speed)} disabled={offline} options={(ja ? SPEEDS_JA : SPEEDS_EN).map((o) => ({ value: o.id, label: o.label }))} onValueChange={(value) => speedCtl.commit(Number(value))} /><ControlError error={speedCtl.error} /></>}</ControlRow>}
          {light != null && <ControlRow label={lightLabel}>{(id) => <><Check aria-labelledby={id} checked={light} disabled={offline} onCheckedChange={(on) => lightCtl.commit(on ? 1 : 0)} /><ControlError error={lightCtl.error} /></>}</ControlRow>}
        </Card>}
        {bambu && readings?.ams_settings && <AmsSettingsCard printer={connection.printer} model={model} units={readings.ams_units ?? []} settings={readings.ams_settings} offline={offline} busy={busy} stale={stale} staleTag={staleTag} act={act} />}
        {bambu && readings?.options && <PrintOptionsCard printer={connection.printer} options={readings.options} offline={offline} stale={stale} staleTag={staleTag} />}
        {moonraker && !!readings?.macros?.length && <MacrosCard printer={connection.printer} name={connection.name} macros={readings.macros} active={canStop} busy={busy} act={act} />}
        {!!status?.messages?.length && <Card title={ja ? `プリンターメッセージ (${status.messages.length})` : `Printer messages (${status.messages.length})`} className="device-messages"
          action={bambu && status.error_code ? <button type="button" className="btn" disabled={busy} onClick={() => void act(() => controlPrinter(connection.printer, 'clear_error'))}>{ja ? 'エラーをクリア' : 'Clear error'}</button> : undefined}><ul>{status.messages.map((message, i) => <li key={`${message.code}:${i}`}><p>{message.message || message.code}</p>{message.message && <span>{message.code}</span>}</li>)}</ul></Card>}
      </div>
      {historySkeleton}
      {historyLoaded && (history.length > 0 || historyError) && <Card title={allJobs ? (ja ? 'すべてのジョブ' : 'All jobs') : (ja ? '最近のジョブ' : 'Recent jobs')} className="device-recent">{historyError && <p role="status" className="device-error">{historyError}</p>}
        {allJobs ? <AllJobs reprint={reprint} version={historyKey(transfers)} collapse={() => showAllJobs(false)} /> : <>
          <ol className="device-history">{history.slice(0, 5).map((job) => <HistoryRow key={job.id} job={job} running={job.id === runningId} reprint={reprint} />)}</ol>
          <div className="device-history-more"><button type="button" className="link" onClick={() => showAllJobs(true)}>{ja ? 'すべて表示' : 'Show all'}</button></div></>}</Card>}
      {reprinting && <StartPrint {...reprinting} printer={connection.printer} close={() => reprint(undefined)} />}
    </div>
  </article>;
}

const openConnection = (printer: string) => openLibrary('machine', { name: printer, aux: 'Connection' });

function OfflinePanel({ printer, name, cover }: { printer: string; name: string; cover?: string }) {
  const ja = useLocale() === 'ja';
  const enabled = useStore((s) => s.printerConnections.enabled);
  return <div className="device-panel device-offline">
    <header className="device-head"><PrinterRender cover={cover} /><div><h1>{name}</h1>
      <RecordProblem kind="machine" id={printer}/>
      <p className="device-offline-line"><span className="status-text" data-tone="offline">{ja ? '未接続' : 'Not connected'}</span>{enabled ? <button type="button" className="btn-ghost device-connect" onClick={() => openConnection(printer)}>{ja ? '接続' : 'Connect'}</button>
        : <span className="device-network-off">{ja ? 'このPancakeSlicerサービスでは現在プリンター接続が無効になっています。' : 'Printer connections are switched off on this PancakeSlicer service right now.'}</span>}</p></div></header>
    <SlotsCard printer={printer} live={false}/>
  </div>;
}

export function DeviceView({ hidden = false }: { hidden?: boolean }) {
  const ja = useLocale() === 'ja';
  const connections = useStore((s) => s.printerConnections);
  const records = useStore((s) => s.records.printers);
  const platePrinter = useStore((s) => s.printer), [selected, select] = useState(platePrinter);
  const setups = records.filter((r) => !r.archived).map((r) => ({ key: r.id, name: r.name, vendor: r.vendor, model: r.model })).sort((a, b) => a.name.localeCompare(b.name));
  const printers = setups.map((setup) => ({ setup, connection: connections.connections.find((c) => c.printer === setup.key) }));
  const connected = connections.connections.some((c) => c.printer), { queue, error: queueError } = usePrintQueue(!hidden && connected);
  const view = connected && (selected === QUEUE_VIEW || selected === HISTORY_VIEW) ? selected : undefined;
  const current = printers.find((p) => p.setup.key === selected) ?? printers[0];
  const [webModes, setWebModes] = useState<Record<string, boolean>>({}), webPrinter = useRef<string>(undefined);
  const web = !!current?.connection && !!webModes[current.setup.key] && !!deviceWebUi(current.connection);
  if (web && !view) webPrinter.current = current.setup.key;
  const asked = useStore((s) => s.device);
  useEffect(() => { if (asked.at && asked.printer) select(asked.printer); }, [asked.at]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!hidden) document.querySelector('.device-printer[aria-pressed=true]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }, [current?.setup.key, hidden]);
  return <main className="device-view" aria-label={ja ? 'デバイス' : 'Device'} hidden={hidden}>
    <aside className="device-list" aria-label={ja ? 'プリンター' : 'Printers'}>
      {connected && <div className="device-views"><button type="button" aria-pressed={view === QUEUE_VIEW} onClick={() => select(QUEUE_VIEW)}>{ja ? '造形キュー' : 'Print queue'}<span>{queue?.items.length || ''}</span></button>
        <button type="button" aria-pressed={view === HISTORY_VIEW} onClick={() => select(HISTORY_VIEW)}>{ja ? '造形履歴' : 'Print history'}</button></div>}
      <h2>{ja ? 'プリンター' : 'Printers'}</h2><div className="device-printer-rows">{printers.map(({ setup, connection }) => {
      const own = connection?.name && connection.name !== setup.name ? connection.name : connection?.serial ? (ja ? `シリアル ${connection.serial.slice(-4)}` : `Serial ${connection.serial.slice(-4)}`) : undefined;
      const cover = printerCover(setup.vendor, {}, setup.model);
      const state = connection ? presenceStatus(connections.live, connection, connections.status[connection.printer], true) : { label: ja ? '未接続' : 'Not connected', tone: 'offline' as const };
      return <button type="button" className="device-printer" aria-pressed={!view && setup.key === current?.setup.key} key={setup.key} onClick={() => select(setup.key)}>
        <PrinterRender cover={cover} /><span><strong>{setup.name}</strong>{own && <span className="device-printer-own">{own}</span>}<span className="status-text" data-tone={state.tone}>{state.label}</span></span>
      </button>;
    })}{!printers.length && <p className="device-muted">{ja ? 'プリンターがありません' : 'No printers yet'}</p>}</div>
      <div className="device-list-actions">{current && !view && connections.enabled && <button type="button" className="btn" onClick={() => openConnection(current.setup.key)}>{ja ? '接続設定' : 'Connection'}</button>}
        <button type="button" className="btn device-manage" onClick={() => openLibrary('machine')}>{ja ? 'プリンターを管理' : 'Manage printers'}</button></div></aside>
    {printers.map(({ setup, connection }) => connection && (setup.key === current?.setup.key && !view || setup.key === webPrinter.current)
      && <DevicePanel key={setup.key} connection={{ ...connection, name: setup.name }} model={setup.model || connection.model || ''} cover={printerCover(setup.vendor, {}, setup.model)} status={connections.status[setup.key]} live={connections.live} queue={queue}
        hidden={hidden || !!view || setup.key !== current?.setup.key} web={setup.key === current?.setup.key && web} keepWeb={setup.key === webPrinter.current} showWeb={(on) => setWebModes((m) => ({ ...m, [setup.key]: on }))} />)}
    {view ? !hidden && (view === QUEUE_VIEW ? <QueuePanel queue={queue} error={queueError} /> : <HistoryPanel />)
      : current?.connection ? null : current ? <OfflinePanel key={current.setup.key} printer={current.setup.key} name={current.setup.name} cover={printerCover(current.setup.vendor, {}, current.setup.model)}/>
      : <div className="device-empty"><h1>{ja ? 'プリンターを追加' : 'Add a printer'}</h1><p>{ja ? 'プリンターを追加してスライスを開始し、フィラメントをここでまとめて管理できます。' : 'Add your printer to start slicing for it and keep all its filaments handy here.'}</p></div>}
  </main>;
}
