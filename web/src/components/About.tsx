import { appUrl } from '../app-url';
import { APP_VERSION, GITHUB_URL, reloadBuildInfo, shortSha, useBuildInfo, type BuildInfo } from '../build-info';
import { useLocale } from '../i18n';
import { Modal, ModalBody, ModalFooter, ModalTitle } from './Modal';
import { Sep } from '../separator';

const link = (href: string, text: string) => <a className="link" href={href} target="_blank" rel="noreferrer">{text}</a>;

export function AboutContent({ info }: { info: BuildInfo }) {
  const ja = useLocale() === 'ja';
  const { about } = info;
  const source = (about?.source_configured && about.source_url) || GITHUB_URL;
  return <dl className="modal-grid">
    {about && <><dt>{ja ? 'ビルド' : 'Build'}</dt><dd data-truncated="true" data-full-text={about.revision}>{shortSha(about.revision)}</dd></>}
    {info.engine && <><dt>{ja ? 'エンジン' : 'Engine'}</dt><dd data-truncated="true" data-full-text={info.engineSha}>{info.engineSha ? shortSha(info.engineSha) : info.engine}</dd></>}
    {about?.image && <><dt>{ja ? 'イメージ' : 'Image'}</dt><dd>{about.image}</dd></>}
    <dt>{ja ? 'リンク' : 'Links'}</dt><dd className="about-links">{link(GITHUB_URL, 'GitHub')}</dd>
    <dt>{ja ? 'ライセンス' : 'Licence'}</dt><dd>{link('https://www.gnu.org/licenses/agpl-3.0.html', about?.license || 'AGPL-3.0')}<Sep/>{link(appUrl('/third-party-licences.txt'), ja ? 'サードパーティライセンス' : 'Third-party licences')}</dd>
    {source && <><dt>{ja ? 'ソース' : 'Source'}</dt><dd>{link(appUrl(source), source.startsWith('/') ? (ja ? 'ダウンロード' : 'Download') : source.replace(/^https?:\/\//, '').replace(/[0-9a-f]{40}/, (sha) => sha.slice(0, 7)))}</dd></>}
  </dl>;
}

export default function About({ close }: { close: () => void }) {
  const ja = useLocale() === 'ja';
  const info = useBuildInfo();
  return <Modal size="m" label={ja ? 'PancakeSlicer について' : 'About PancakeSlicer'} onClose={close}>
    <ModalTitle title={ja ? 'PancakeSlicer について' : 'About PancakeSlicer'} onClose={close} />
    <ModalBody>
      <div className="about-head"><img src={appUrl('/logo.svg')} width={56} height={56} alt="" /><div><strong>PancakeSlicer</strong><span>v{APP_VERSION}</span></div></div>
      <AboutContent info={info} />
      {info.state === 'loading' && <p role="status">{ja ? '読み込み中…' : 'Loading…'}</p>}
      {info.state === 'failed' && <p role="alert">{ja ? 'スライスサービスからビルド情報を読み込めませんでした。' : "Oops! Couldn't load build info from the slicing service."}</p>}
    </ModalBody>
    <ModalFooter>
      {info.state === 'failed' && <button type="button" className="btn" onClick={reloadBuildInfo}>{ja ? '再試行' : 'Retry'}</button>}
      <button type="button" className="btn-primary" onClick={close}>{ja ? '閉じる' : 'Close'}</button>
    </ModalFooter>
  </Modal>;
}
