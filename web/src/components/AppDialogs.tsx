import { preloadable } from '../preloadable';
import { Suspense, useState } from 'react';
import { useLocale } from '../i18n';
import { setState, useStore } from '../state/store';
import { ownWindow } from '../keys';
import { Modal, ModalTitle } from './Modal';

const About = preloadable(() => import('./About'));
const PlateSettings = preloadable(() => import('./PlateSettings'));
const CloneDialog = preloadable(() => import('./CloneDialog'));
const StackDialog = preloadable(() => import('./StackDialog'));
const SimplifyDialog = preloadable(() => import('./SimplifyDialog'));
const ObjectTable = preloadable(() => import('./ObjectTable'));
const CreatePrinter = preloadable(() => import('./CreatePrinter'));
const SendDialog = preloadable(() => import('./SendDialog'));
const WhatYouCanDo = preloadable(() => import('./WhatYouCanDo'));
const MixedFilaments = preloadable(() => import('./MixedFilaments'));
const SetupWizard = preloadable(() => import('./FirstRun').then((m) => ({ default: m.SetupWizard })));

const close = () => setState({ appDialog: null });
const mod = /Mac|iPhone|iPad/.test(navigator.platform) ? 'Cmd' : 'Ctrl';

const SHORTCUTS: [string, [string, string][]][] = [
  ['Global', [
    [`${mod}+N`, 'New project'], [`${mod}+O`, 'Open project'], [`${mod}+S`, 'Save'], [`${mod}+Shift+S`, 'Save as'],
    [`${mod}+I`, 'Import models'], [`${mod}+Enter`, 'Slice plate'], [`${mod}+G`, 'Export'],
    [`${mod}+Z`, 'Undo'], [`${mod}+Y / ${mod}+Shift+Z`, 'Redo'], [`${mod}+F / /`, 'Search print settings'], [`${mod}+P`, 'Settings'],
    [`${mod}+\\`, 'Hide / show sidebar'], ['Tab', 'Prepare / Preview (in a 3D view)'], ...(ownWindow ? [['Ctrl+Tab', 'Prepare / Preview'] as [string, string]] : []), ['Shift+Tab / Esc', 'Leave the 3D view'], ['?', 'Shortcuts'],
    ['0 … 6', 'Views: default, top, bottom, front, rear, left, right'], ['I / O', 'Zoom in / out'],
  ]],
  ['Prepare', [
    [`${mod}+A`, 'Select all'], ['Esc', 'Deselect'], [`${mod}+C / ${mod}+X / ${mod}+V`, 'Copy / cut / paste'], [`${mod}+K`, 'Clone'],
    ['Del / Backspace', 'Delete'], [`${mod}+D / ${mod}+Del`, 'Delete all'], ['+ / -', 'Add / remove instance'],
    ['V', 'Printable on / off'], ['F2', 'Rename'], ['A / Shift+A', 'Arrange all / this plate'], ['Q / Shift+Q', 'Orient selected / all'],
    ['Arrows', 'Move 10 mm (Shift: 1 mm)'], ['PgUp / PgDn', 'Rotate 45°'],
    ['M / R / S', 'Move / rotate / scale'], ['F', 'Lay on face'], ['C', 'Cut'], ['U', 'Measure'],
    ['B', 'Boolean'], ['T', 'Text'], ['E', 'Brim ears'], ['L / P / H / N', 'Paint support / seam / fuzzy skin / color'],
    [`${mod}+E`, 'Labels'], [`${mod}+Shift+Enter`, 'Wireframe'],
    ['Left drag', 'Orbit'], ['Right drag', 'Pan'], ['Wheel', 'Zoom'],
  ]],
  ['Painting', [
    ['C / S', 'Circle / sphere'], ['F / G', 'Fill / gap fill'], ['T / H', 'Triangle / height range'], ['1 … 9', 'Filament'],
  ]],
  ['Preview', [
    ['Up / Down', 'Layer up / down (Shift: 5)'], ['PgUp / PgDn', 'Up / down 10 layers'], ['Left / Right', 'Move back / forward'], ['Home / End', 'First / last move'],
    ['P / Shift+P', 'Next / previous pause'], ['T / Shift+T', 'Next / previous filament change'],
    ['L', 'One layer'], ['Shift+G', 'Go to layer'], ['Space', 'Play / pause'], ['Double-click', 'Go to that move'], ['C', 'G-code window'],
  ]],
];

const SHORTCUTS_JA: [string, string, [string, string][]][] = [
  ['Global', '全般', [
    [`${mod}+N`, '新規プロジェクト'], [`${mod}+O`, 'プロジェクトを開く'], [`${mod}+S`, '保存'], [`${mod}+Shift+S`, '名前を付けて保存'],
    [`${mod}+I`, 'モデルをインポート'], [`${mod}+Enter`, 'プレートをスライス'], [`${mod}+G`, '書き出し'],
    [`${mod}+Z`, '元に戻す'], [`${mod}+Y / ${mod}+Shift+Z`, 'やり直し'], [`${mod}+F / /`, 'プリント設定を検索'], [`${mod}+P`, '設定'],
    [`${mod}+\\`, 'サイドバーを表示 / 非表示'], ['Tab', '準備 / プレビュー切替（3Dビュー内）'], ...(ownWindow ? [['Ctrl+Tab', '準備 / プレビュー切替'] as [string, string]] : []), ['Shift+Tab / Esc', '3Dビューから離脱'], ['?', 'ショートカット'],
    ['0 … 6', '視点: 標準・上面・底面・正面・背面・左・右'], ['I / O', '拡大 / 縮小'],
  ]],
  ['Prepare', '準備', [
    [`${mod}+A`, 'すべて選択'], ['Esc', '選択解除'], [`${mod}+C / ${mod}+X / ${mod}+V`, 'コピー / 切り取り / 貼り付け'], [`${mod}+K`, '複製'],
    ['Del / Backspace', '削除'], [`${mod}+D / ${mod}+Del`, 'すべて削除'], ['+ / -', 'インスタンスを追加 / 削除'],
    ['V', 'プリント可否を切り替え'], ['F2', '名前を変更'], ['A / Shift+A', 'すべてのプレート / 現在のプレートを自動配置'], ['Q / Shift+Q', '選択中 / すべての向きを自動最適化'],
    ['矢印キー', '10 mm 移動（Shift: 1 mm）'], ['PgUp / PgDn', '45° 回転'],
    ['M / R / S', '移動 / 回転 / スケール'], ['F', '面を底面に配置'], ['C', 'カット'], ['U', '計測'],
    ['B', 'ブーリアン'], ['T', 'テキスト'], ['E', 'ブリムイヤー'], ['L / P / H / N', 'サポート / シーム / ファジースキン / カラーペイント'],
    [`${mod}+E`, 'ラベル表示'], [`${mod}+Shift+Enter`, 'ワイヤーフレーム'],
    ['左ドラッグ', '回転'], ['右ドラッグ', 'パン'], ['ホイール', 'ズーム'],
  ]],
  ['Painting', 'ペイント', [
    ['C / S', '円 / 球'], ['F / G', '塗りつぶし / 隙間塗りつぶし'], ['T / H', '三角形 / 高さ範囲'], ['1 … 9', 'フィラメント'],
  ]],
  ['Preview', 'プレビュー', [
    ['↑ / ↓', 'レイヤーを 1 層上下（Shift: 5 層）'], ['PgUp / PgDn', '10 レイヤー上下'], ['← / →', '移動を戻る / 進む'], ['Home / End', '最初 / 最後の移動'],
    ['P / Shift+P', '次 / 前の一時停止'], ['T / Shift+T', '次 / 前のフィラメント交換'],
    ['L', '単一レイヤー表示'], ['Shift+G', '指定レイヤーへ移動'], ['Space', '再生 / 一時停止'], ['ダブルクリック', 'その移動位置へジャンプ'], ['C', 'G-code ウィンドウ'],
  ]],
];

function Keys({ keys }: { keys: string }) {
  return (
    <span className="keys">
      {keys.split(' / ').map((alt, i) => (
        <span key={i} className="keys-alt">
          {i > 0 && <span className="keys-or">/</span>}
          {(alt === '+' ? ['+'] : alt.split(/(?<=.)\+(?=.)/)).map((k) => <kbd key={k}>{k}</kbd>)}
        </span>
      ))}
    </span>
  );
}

function Shortcuts() {
  const ja = useLocale() === 'ja';
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();
  const tab = useStore((s) => s.tab);
  const source: [string, string, [string, string][]][] = ja
    ? SHORTCUTS_JA
    : SHORTCUTS.map(([page, rows]) => [page, page, rows]);
  const pages = [...source].sort(([a], [b]) => Number(b.toLowerCase() === tab) - Number(a.toLowerCase() === tab))
    .map(([, label, rows]) => [label, rows.filter(([k, what]) => !q || what.toLowerCase().includes(q) || k.toLowerCase().includes(q))] as const)
    .filter(([, rows]) => rows.length);
  return (
    <Modal size="xl" className="shortcuts-dialog" label={ja ? 'キーボードショートカット' : 'Keyboard shortcuts'} onClose={close} backdropClose>
      <ModalTitle title={ja ? 'キーボードショートカット' : 'Keyboard shortcuts'} onClose={close} />
      <div className="shortcuts-search">
        <input className="text" type="search" placeholder={ja ? '絞り込み' : 'Filter'} aria-label={ja ? 'ショートカットを絞り込み' : 'Filter shortcuts'} value={query} data-autofocus onChange={(e) => setQuery(e.target.value)} />
      </div>
      <div className="shortcuts-body" tabIndex={0}>
        {pages.map(([page, rows]) => (
          <section key={page}>
            <h3>{page}</h3>
            <table className="shortcuts-table">
              <tbody>
                {rows.map(([key, what]) => (
                  <tr key={key + what}><th scope="row"><Keys keys={key} /></th><td>{what}</td></tr>
                ))}
              </tbody>
            </table>
          </section>
        ))}
        {!pages.length && <div className="shortcuts-none">{ja ? '一致する項目がありません' : 'No match'}</div>}
      </div>
    </Modal>
  );
}

export default function AppDialog({ which }: { which: 'about' | 'shortcuts' | 'send' | 'setup' | 'what' | 'plate' | 'clone' | 'stack' | 'simplify' | 'objectTable' | 'createPrinter' | 'mixed' }) {
  if (which === 'mixed') return <Suspense fallback={null}><MixedFilaments close={close} /></Suspense>;
  if (which === 'createPrinter') return <Suspense fallback={null}><CreatePrinter close={close} /></Suspense>;
  if (which === 'objectTable') return <Suspense fallback={null}><ObjectTable close={close} /></Suspense>;
  if (which === 'simplify') return <Suspense fallback={null}><SimplifyDialog close={close} /></Suspense>;
  if (which === 'stack') return <Suspense fallback={null}><StackDialog close={close} /></Suspense>;
  if (which === 'clone') return <Suspense fallback={null}><CloneDialog close={close} /></Suspense>;
  if (which === 'plate') return <Suspense fallback={null}><PlateSettings close={close} /></Suspense>;
  if (which === 'what') return <Suspense fallback={null}><WhatYouCanDo close={close} /></Suspense>;
  if (which === 'send') return <Suspense fallback={null}><SendDialog close={close} /></Suspense>;
  if (which === 'setup') return <Suspense fallback={null}><SetupWizard close={close} /></Suspense>;
  if (which === 'shortcuts') return <Shortcuts />;
  return <Suspense fallback={null}><About close={close} /></Suspense>;
}
