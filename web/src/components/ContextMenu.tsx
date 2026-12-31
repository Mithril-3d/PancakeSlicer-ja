import { openUrlImport } from '../url-import';
import { addInstance, arrangeAll, fillBed, openFileDialog, removeInstance, setInstanceCount, toolbarOperation } from '../actions';
import { canDrop, canPaste, centreSelection, copySelection, dropSelection, mirrorSelection, pasteClipboard, selectAll, setFilaments, startRename } from '../edit';
import { useLocale } from '../i18n';
import { changeVolumeType, deleteAll, deleteVolume, effectiveConfig, getState, removeSelected, selectedObjectIds, setState, togglePrintable, updateObject, updateVolume, useStore, VOLUME_ORDER, type PlateObject, type State } from '../state/store';
import { addPrimitive, addPrimitiveObject, loadVolume, SEAM_MODES, SHAPES, TYPE_LABEL, VOLUME_MENU } from '../plater/volumes';
import { ActionMenu, type MenuEntry as Item } from './Menu';
import { canAddPlate, deletePlate, editPlateName } from '../plater/plates';
import { supportFinsEligibility } from '../plater/supportFins';
import { SlotChip, slotsOf } from './SlotChip';
import { setKeepOriginal } from '../simplify/ui';

const HANDY = [['Orca Cube'], ['OrcaSliced Combo'], ['Orca Badge'], ['Orca Tolerance Test'], ['3DBenchy'], ['Cali Cat'], ['Autodesk FDM Test'], ['Voron Cube'],
  ['Stanford Bunny'], ['Orca String Hell']] as const;

const SHAPE_JA: Record<string, string> = {
  Cube: '立方体',
  Cylinder: '円柱',
  Sphere: '球',
  Disc: '円板',
  Slab: '板',
  Cone: '円錐',
  Torus: 'トーラス',
  Pyramid: '角錐',
};

const VOL_LABEL_JA: Record<string, string> = {
  'Add Part': 'パーツを追加',
  'Add Negative Part': 'ネガティブパーツを追加',
  'Add Modifier': 'モディファイアを追加',
  'Add Support Blocker': 'サポートブロッカーを追加',
  'Add Support Enforcer': 'サポートエンフォーサーを追加',
  'Add Seam Blocker': 'シームブロッカーを追加',
  'Add Seam Enforcer': 'シームエンフォーサーを追加',
  'Add Precise Seam': '精密シームを追加',
  Part: 'パーツ',
  'Negative Part': 'ネガティブパーツ',
  Modifier: 'モディファイア',
  'Support Blocker': 'サポートブロッカー',
  'Support Enforcer': 'サポートエンフォーサー',
  'Precise Seam': '精密シーム',
  Center: '中央',
  Edge: 'エッジ',
  Corner: '角',
  Nearest: '最近接',
};

const ops = () => import('../plater/objectOps');
const exportStl = (selection: boolean, multi = false) => import('../exportStl').then((m) => m.exportStl(selection, multi));

export default function ContextMenu() {
  const ja = useLocale() === 'ja';
  const menu = useStore((s) => s.contextMenu);
  const s = useStore((st) => st);
  const close = () => setState({ contextMenu: null });
  if (!menu) return null;
  const trVol = (s: string) => (ja ? VOL_LABEL_JA[s] ?? s : s);
  const trShape = (s: string) => (ja ? SHAPE_JA[s] ?? s : s);
  const o = s.objects.find((ob) => ob.id === menu.object);
  const all = !!s.selected?.all;
  const ids = all ? selectedObjectIds(s) : [];
  const editable = !!o && !o.project?.placeholder;
  const filamentTargets = all ? s.objects.filter((x) => ids.includes(x.id)) : o ? [o] : [];
  const finsReason = o && !all ? supportFinsEligibility(s, o) : null;
  const hasFins = !!o?.volumes?.some((v) => v.supportFins);
  const printable = (o?.instances.find((i) => menu.instance === undefined || i.id === menu.instance) ?? o?.instances[0])?.printable !== false;
  const volume = o?.volumes?.find((v) => v.id === menu.volume);
  const heightRanges: Item[] = o && !all && !s.project && editable ? [{ label: ja ? '高さ範囲モディファイア' : 'Height Range Modifier',
    action: () => void import('../plater/ranges').then((m) => { m.addHeightRanges(o.id); }) }] : [];
  const addVolumes: Item[] = o && !all && editable ? [...VOLUME_MENU.map(([type, label]) => ({ label: trVol(label), sub: [
    { label: ja ? '読み込み...' : 'Load...', action: () => loadVolume(o.id, type) },
    'sep' as const,
    ...SHAPES.map((shape) => ({ label: trShape(shape), action: () => addPrimitive(o.id, type, shape) })),
    ...((type === 'part' || type === 'negative' || type === 'modifier')
      ? [{ label: ja ? 'テキスト' : 'Text', action: () => void import('../plater/text').then((m) => m.addText(o.id, type)) }] : []),
    ...((type === 'part' || type === 'negative' || type === 'modifier')
      ? [{ label: 'SVG', action: () => void import('../plater/svg').then((m) => m.addSvg(o.id, type)) }] : []),
  ] })), ...heightRanges, 'sep' as const] : heightRanges.length ? [...heightRanges, 'sep'] : [];
  const items: Item[] = o && volume ? [
    { label: ja ? '設定' : 'Settings', disabled: !!o.project || (volume.type !== 'part' && volume.type !== 'modifier'),
      action: () => setState({ selected: { object: o.id, instance: o.instances[0].id, allInstances: true, volume: volume.id } }) },
    ...(volume.text ? [{ label: ja ? 'テキストを編集' : 'Edit text', action: () => setState({ gizmo: 'text' }) }] : []),
    ...(volume.svg ? [{ label: ja ? 'SVGを編集' : 'Edit SVG', action: () => setState({ gizmo: 'svg' }) }] : []),
    { label: ja ? '名前を変更' : 'Rename', action: () => setState({ renaming: volume.id }) },
    { label: ja ? 'プロセス設定をコピー' : 'Copy Process Settings', action: () => void ops().then((m) => m.copySettings(o.id, volume.id)), tip: ja ? 'プロセス設定をコピー' : 'Copy Process Settings' },
    { label: ja ? 'プロセス設定を貼り付け' : 'Paste Process Settings', action: () => void ops().then((m) => m.pasteSettings([{ object: o.id, volume: volume.id }])), disabled: s.settingsClipboard?.kind !== 'volume', tip: ja ? 'プロセス設定を貼り付け' : 'Paste Process Settings' },
    { label: ja ? '削除' : 'Delete', shortcut: 'Del', action: () => deleteVolume(o.id, volume.id), tip: ja ? '選択したパーツを削除' : 'Delete the selected part' },
    { label: ja ? 'ミラー反転' : 'Mirror', tip: ja ? 'パーツをミラー反転' : 'Mirror the part', sub: ([0, 1, 2] as const).map((a) => (
      { label: ja ? `${'XYZ'[a]}軸に沿って反転` : `Along ${'XYZ'[a]} Axis`, action: () => void ops().then((m) => m.mirrorVolume(o.id, volume.id, a)), tip: ja ? `${'XYZ'[a]}軸に沿ってミラー反転` : `Mirror along the ${'XYZ'[a]} Axis` })) },
    { label: ja ? 'STLとしてエクスポート...' : 'Export as STL...', output: true, action: () => void ops().then((m) => m.exportVolumeStl(o.id, volume.id)), tip: ja ? 'パーツをSTLとしてエクスポート' : 'Export the part as an STL' },
    ...(volume.type === 'part' || volume.type === 'modifier' ? ['sep' as const, { label: ja ? 'フィラメントを変更' : 'Change Filament', sub: [{ label: ja ? 'オブジェクトのフィラメント' : 'Object’s filament', checked: !volume.extruder, action: () => updateVolume(o.id, volume.id, { extruder: 0 }) },
      ...slotsOf(s).map((slot) => ({ label: slot.name, icon: <SlotChip n={slot.n} colour={slot.colour} />, role: 'menuitemradio' as const, checked: volume.extruder === slot.n, action: () => updateVolume(o.id, volume.id, { extruder: slot.n }) }))] }] : []),
    'sep',
    { label: ja ? '種類を変更' : 'Change Type', tip: ja ? 'パーツの種類を変更' : 'Change part type', sub: VOLUME_ORDER.map((type) => (
      { label: trVol(TYPE_LABEL[type]), checked: volume.type === type, action: () => volume.type !== type && changeVolumeType(o.id, volume.id, type) })) },
    ...(volume.type === 'seam' ? [{ label: ja ? '精密シームの種類' : 'Precise Seam Type', sub: SEAM_MODES.map(([mode, label]) => (
      { label: trVol(label), checked: (volume.seamMode ?? 'center') === mode, action: () => updateVolume(o.id, volume.id, { seamMode: mode }) })) }] : []),
  ] : o ? [
    ...(all ? [] : [
      { label: ja ? 'インスタンスを追加' : 'Add instance', shortcut: '+', action: addInstance, disabled: !editable, tip: ja ? '選択したオブジェクトのインスタンスを1つ追加' : 'Add one more instance of the selected object' },
      { label: ja ? 'インスタンスを削除' : 'Remove instance', shortcut: '-', action: removeInstance, disabled: o.instances.length < 2, tip: ja ? '選択したオブジェクトのインスタンスを1つ削除' : 'Remove one instance of the selected object' },
      { label: ja ? 'インスタンス数を設定...' : 'Set number of instances...', action: () => void setInstanceCount(), disabled: !editable, tip: ja ? '選択したオブジェクトのインスタンス数を変更' : 'Change the number of instances of the selected object' },
      { label: ja ? 'インスタンスでベッドを埋める...' : 'Fill bed with instances...', action: fillBed, disabled: !editable, tip: ja ? '選択したオブジェクトのコピーでベッドの空きスペースを埋める' : 'Fill the remaining space on the bed with copies of the selected object' },
      { label: ja ? 'コピーを積み重ね...' : 'Stack copies...', action: () => void import('../plater/stack').then((m) => m.openStack(o.id)), disabled: !editable || !!o.project, tip: ja ? '分離しやすい薄い隙間を空けてコピーを上下に重ねて造形' : 'Print copies on top of each other, with a thin gap so they come apart' },
      'sep' as const,
    ]),
    ...(all && !s.project ? [{ label: ja ? 'アセンブル' : 'Assemble', tip: ja ? '選択したオブジェクトを1つのマルチパーツオブジェクトに結合' : 'Combine the selected objects into a single multi-part object', disabled: ids.length < 2,
      action: () => void import('../plater/assemble').then((m) => m.assemble(ids)) }, 'sep' as const] : []),
    { label: ja ? 'コピー' : 'Copy', shortcut: 'Ctrl+C', action: copySelection, disabled: !editable || !!o.project },
    { label: ja ? '貼り付け' : 'Paste', shortcut: 'Ctrl+V', action: pasteClipboard, disabled: !canPaste(s) },
    { label: ja ? '複製' : 'Clone', shortcut: 'Ctrl+K', action: () => setState({ appDialog: 'clone' }), disabled: !editable || !!o.project, tip: ja ? '選択したオブジェクトを複製' : 'Make copies of the selected objects' },
    ...(!all ? [{ label: ja ? 'モデルを修復' : 'Fix Model', action: () => void import('../plater/meshOps').then((m) => m.fixModel(o.id)), disabled: !editable || !!o.project || !!o.volumes?.length }] : []),
    ...(!all ? [{ label: ja ? 'モデルを簡略化' : 'Simplify Model', action: () => setState({ appDialog: 'simplify' }), disabled: !editable || !!o.project || !!o.volumes?.length }] : []),
    ...(!all && o.simplification && o.simplification.trianglesAfter < o.simplification.trianglesBefore ? [{
      label: o.simplification.kept === 'original' ? (ja ? '簡略化メッシュを使用' : 'Use Simplified Mesh') : (ja ? '元のメッシュを使用' : 'Use Original Mesh'),
      action: () => void setKeepOriginal(o.id, o.simplification?.kept !== 'original'),
      disabled: !editable || !!o.project || !!o.native || !!o.volumes?.length }] : []),
    ...(!all ? [{ label: hasFins ? (ja ? 'サポートフィンを再生成' : 'Regenerate Support Fins') : (ja ? 'サポートフィンを生成' : 'Generate Support Fins'),
      action: () => void import('../plater/supportFins').then((m) => m.generateSupportFins(o.id)),
      disabled: !editable || !!finsReason || !s.api || !!s.api.mock,
      tip: finsReason ?? (ja ? '元のモデル姿勢をベイクし、分離可能なフィン形状を別パーツとして生成' : 'Bake the original model pose and generate separate breakaway fin geometry') }] : []),
    { label: ja ? '中央に配置' : 'Center', action: centreSelection, disabled: !editable },
    { label: ja ? 'ベッドに接地' : 'Drop', action: dropSelection, disabled: !editable || !canDrop(s), tip: ja ? '選択項目をビルドプレートに接地' : 'Drop the selection to the bed' },
    ...(all ? [] : [{ label: ja ? '分割' : 'Split', disabled: !editable || !!s.project, sub: [
      { label: ja ? 'オブジェクトに分割' : 'To Objects', action: () => void toolbarOperation('split'), tip: ja ? '選択したオブジェクトを複数のオブジェクトに分割' : 'Split the selected object into multiple objects' },
      { label: ja ? 'パーツに分割' : 'To Parts', action: () => void toolbarOperation('split-parts'), disabled: !!o?.volumes?.length, tip: ja ? '選択したオブジェクトを複数のパーツに分割' : 'Split the selected object into multiple parts' },
    ] }]),
    ...(all ? [{ label: ja ? '自動配向' : 'Auto orient', action: () => void toolbarOperation('orient'), disabled: !editable || !!s.project }, { label: ja ? 'マージ' : 'Merge', action: () => void ops().then((m) => m.mergeObjects(ids)), disabled: !!s.project || ids.length < 2,
      tip: ja ? '選択したオブジェクトを1つのマルチパーツオブジェクトに統合' : 'Merge the selected objects into a single multi-part object' },
      { label: ja ? 'プロセス設定を貼り付け' : 'Paste Process Settings', action: () => void ops().then((m) => m.pasteSettings(ids.map((id) => ({ object: id })))), disabled: s.settingsClipboard?.kind !== 'object' || !!s.project, tip: ja ? 'プロセス設定を貼り付け' : 'Paste Process Settings' }] : [
      { label: ja ? '自動配向' : 'Auto orient', action: () => void toolbarOperation('orient'), disabled: !editable, tip: ja ? '造形品質が向上するようオブジェクトの向きを自動調整' : 'Automatically orient the object for better print quality' },
      ...(menu.spot && !o.project && !o.native ? [{ label: ja ? 'この箇所のテストピースを造形' : 'Print a test piece of this spot', action: () => void import('../plater/testPiece').then((m) => m.addTestPiece(o, menu.spot!.instance, menu.spot!)),
        disabled: !canAddPlate(s), tip: ja ? '全体を造形する前にフィット感を確認するため、クリックした箇所の小さなブロックを新しいプレートに配置' : 'Put a small block around the spot you clicked on a new plate, to check the fit before printing the whole part' }] : []),
      { label: ja ? '造形領域に合わせて拡大縮小' : 'Scale to build volume', action: () => void ops().then((m) => m.scaleToBuildVolume(o.id)), disabled: !editable || !!o.project, tip: ja ? '選択したオブジェクトを造形領域に収まるよう拡大縮小' : 'Scale the selected object to fit the build volume' },
      ...(o.units ? [{ label: ja ? `${o.units} に戻す` : `Restore to ${o.units}`, action: () => void ops().then((m) => m.convertUnits(o.id, null)), disabled: !editable || !!o.project }]
        : [{ label: ja ? 'インチから変換' : 'Convert from inch', action: () => void ops().then((m) => m.convertUnits(o.id, 'inch')), disabled: !editable || !!o.project },
          { label: ja ? 'メートルから変換' : 'Convert from meter', action: () => void ops().then((m) => m.convertUnits(o.id, 'meter')), disabled: !editable || !!o.project }]),
      ...(o.volumes?.some((v) => v.type === 'part') ? [{ label: ja ? '個別オブジェクトに設定' : 'Set as individual objects', action: () => void ops().then((m) => m.partsToObjects(o.id)), disabled: !editable || !!o.project,
        tip: ja ? '各パーツを独立したオブジェクトに変換' : 'Turn each part into its own separate object' }] : []),
      { label: ja ? '設定' : 'Settings', action: () => setState({ selected: { object: o.id, instance: o.instances[0].id, allInstances: true } }), disabled: !!o.project },
      { label: ja ? 'プロセス設定をコピー' : 'Copy Process Settings', action: () => void ops().then((m) => m.copySettings(o.id)), disabled: !!o.project, tip: ja ? 'プロセス設定をコピー' : 'Copy Process Settings' },
      { label: ja ? 'プロセス設定を貼り付け' : 'Paste Process Settings', action: () => void ops().then((m) => m.pasteSettings([{ object: o.id }])), disabled: s.settingsClipboard?.kind !== 'object' || !!o.project, tip: ja ? 'プロセス設定を貼り付け' : 'Paste Process Settings' },
      { label: ja ? '3Dファイルを置換...' : 'Replace 3D file...', action: () => void ops().then((m) => m.replaceFile(o.id)), disabled: !editable || !!o.project, tip: ja ? 'オブジェクトのメッシュを別ファイルで置換' : 'Replace the object\'s mesh with another file' },
    ]),
    { label: ja ? 'ミラー反転' : 'Mirror', disabled: !editable, tip: ja ? 'オブジェクトをミラー反転' : 'Mirror object', sub: ([0, 1, 2] as const).map((a) => (
      { label: ja ? `${'XYZ'[a]}軸に沿って反転` : `Along ${'XYZ'[a]} Axis`, action: () => void mirrorSelection(a), tip: ja ? `${'XYZ'[a]}軸に沿ってミラー反転` : `Mirror along the ${'XYZ'[a]} Axis` })) },
    ...(all ? [] : [{ label: ja ? '名前を変更' : 'Rename', action: () => startRename(o.id), disabled: !!o.project }]),
    { label: all ? (ja ? '底面に名前を刻印（複数）' : 'Write names underneath') : (ja ? '底面に名前を刻印' : 'Write name underneath'), disabled: !editable || !s.api || !!s.api.mock, tip: ja ? '造形後にパーツを見分けられるよう第1層に名前を彫り込む' : 'Cut the name into the first layer so you can tell printed parts apart',
      action: () => void import('../plater/nameBelow').then((m) => m.writeNames(all ? ids : [o.id])) },
    { label: ja ? '削除' : 'Delete', shortcut: 'Del', action: removeSelected, tip: ja ? '選択したオブジェクトを削除' : 'Delete the selected object' },
    'sep',
    ...addVolumes,
    { label: ja ? 'フィラメントを変更' : 'Change Filament', sub: slotsOf(s).map((slot) => (
      { label: slot.name, icon: <SlotChip n={slot.n} colour={slot.colour} />, role: 'menuitemradio' as const,
        checked: filamentTargets.every((x) => (x.extruder || 1) === slot.n), action: () => setFilaments(filamentTargets.map((x) => x.id), slot.n) })) },
    ...(all ? [] : flushOptions(s, o, ja)),
    { label: ja ? '造形可能' : 'Printable', shortcut: 'V', checked: printable, action: () => togglePrintable(o.id, menu.instance) },
    { label: ja ? 'パラメータテーブルで編集' : 'Edit in Parameter Table', action: () => setState({ appDialog: 'objectTable' }), tip: ja ? '単一オブジェクトの造形パラメータを編集' : 'Edit print parameters for a single object' },
    'sep',
    { label: ja ? '1つのSTLとしてエクスポート...' : 'Export as one STL...', output: true, action: () => void exportStl(true), disabled: !editable },
    ...(all ? [{ label: ja ? '複数のSTLとしてエクスポート...' : 'Export as STLs...', output: true, action: () => void exportStl(true, true), disabled: !editable }] : []),
  ] : [
    { label: ja ? 'プリミティブを追加' : 'Add Primitive', disabled: !!s.project, sub: SHAPES.map((shape) => ({ label: trShape(shape), action: () => void addPrimitiveObject(shape) })) },
    { label: ja ? 'サンプルモデルを追加' : 'Add Handy models', disabled: !!s.project, sub: HANDY.map(([label], i) => ({ label, action: () => void import('../plater/handy').then((m) => m.addHandyModel(i)) })) },
    { label: ja ? 'SVGを追加' : 'Add SVG', disabled: !!s.project, action: () => void import('../plater/svg').then((m) => m.addSvg(null)) },
    { label: ja ? 'モデルを追加' : 'Add Models', shortcut: 'Ctrl+I', action: openFileDialog },
    { label: ja ? 'URLからインポート…' : 'Import from URL…', action: () => openUrlImport() },
    { label: ja ? '貼り付け' : 'Paste', shortcut: 'Ctrl+V', action: pasteClipboard, disabled: !canPaste(s) },
    'sep',
    { label: ja ? 'すべて選択' : 'Select All', shortcut: 'Ctrl+A', action: selectAll, disabled: !s.objects.length, tip: ja ? '現在のプレート上のすべてのオブジェクトを選択' : 'Select all objects on the current plate' },
    { label: ja ? 'すべて削除' : 'Delete All', shortcut: 'Ctrl+Del', action: deleteAll, disabled: !s.objects.length && !getState().projectPlates.length, tip: ja ? '現在のプレート上のすべてのオブジェクトを削除' : 'Delete all objects on the current plate' },
    { label: ja ? '自動配置' : 'Arrange', action: () => arrangeAll(false), disabled: !s.objects.length, tip: ja ? '現在のプレートを自動配置' : 'Arrange current plate' },
    ...(canAddPlate(s) && s.projectPlates.length > 1 ? [
      { label: ja ? 'プレートを削除' : 'Delete Plate', action: () => deletePlate(), tip: ja ? '選択したプレートを削除' : 'Remove the selected plate' },
      { label: ja ? 'プレート名を編集' : 'Edit Plate Name', action: () => void editPlateName() },
    ] : []),
    ...(canAddPlate(s) ? [{ label: ja ? 'プレート設定...' : 'Plate Settings...', action: () => setState({ appDialog: 'plate' }), tip: ja ? '現在のプレートをカスタマイズ' : 'Customize current plate' }] : []),
  ];
  return <ActionMenu items={items} label={ja ? 'コンテキストメニュー' : 'Context menu'} at={{ x: menu.x, y: menu.y }} onClose={close} />;
}

const FLUSH: [string, string, string][] = [
  ['flush_into_infill', "Flush into objects' infill", 'インフィル内にフラッシュ'],
  ['flush_into_objects', 'Flush into this object', 'このオブジェクト内にフラッシュ'],
  ['flush_into_support', "Flush into objects' support", 'サポート内にフラッシュ'],
  ['purge_inside_part', 'Purge inside the part', 'パーツ内部でパージ'],
];
const on = (v: unknown) => v === true || v === 1 || v === '1' || v === 'true';

function flushOptions(s: State, o: PlateObject, ja: boolean): Item[] {
  const used = new Set(s.objects.flatMap((x) => [x.extruder || 1, ...(x.volumes ?? []).map((v) => v.extruder || x.extruder || 1)]));
  if (used.size < 2) return [];
  const global = effectiveConfig(s, 'process');
  const tower = on(global.enable_prime_tower);
  return [{ label: ja ? 'フラッシュ設定' : 'Flush Options', sub: FLUSH.map(([key, en, jp]) => {
    const label = ja ? jp : en;
    const value = on(key in o.settings ? o.settings[key] : global[key]);
    return { label, checked: value, disabled: !tower && key !== 'purge_inside_part', action: () => updateObject(o.id, { settings: { ...o.settings, [key]: !value } }, en) };
  }) }];
}
