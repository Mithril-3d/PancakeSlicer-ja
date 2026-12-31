import { getLocale } from './index';

const EXACT: Record<string, string> = {
  'Conformal layers need a fixed 3-axis printer (no spiral vase or belt printing, please!).':
    '曲面沿い積層は固定式3軸プリンタが必要です（スパイラル花瓶モード・ベルトプリンタとは併用できません）。',
  'Conformal layers need just one material and one set of part settings.':
    '曲面沿い積層は単一素材・単一のパーツ設定のみ対応しています。',
  "Conformal layers can't be printed on a raft.":
    '曲面沿い積層はラフト上には造形できません。',
  'Stress-aligned layers need a stress result file (CalculiX .frd).':
    '応力配向には応力解析結果ファイル（CalculiX .frd）が必要です。',
  'Stress-aligned layers need a fixed 3-axis printer (no spiral vase or belt printing).':
    '応力配向は固定式3軸プリンタが必要です（スパイラル花瓶モード・ベルトプリンタとは併用できません）。',
  'Stress-aligned layers need just one material and one set of part settings.':
    '応力配向は単一素材・単一のパーツ設定のみ対応しています。',
  'Smooth morph requires a fixed 3-axis printer without spiral vase or belt printing.':
    'スムーズモーフは固定式3軸プリンタが必要です（スパイラル花瓶モード・ベルトプリンタとは併用できません）。',
  'Smooth morph requires one material and one set of part settings.':
    'スムーズモーフは単一素材・単一のパーツ設定のみ対応しています。',
  'Slant needs a fixed 3-axis printer (no spiral vase or belt printing).':
    '傾斜積層は固定式3軸プリンタが必要です（スパイラル花瓶モード・ベルトプリンタとは併用できません）。',
  'Slant needs just one material and one set of part settings.':
    '傾斜積層は単一素材・単一のパーツ設定のみ対応しています。',
  "Slant can't be printed on a raft.":
    '傾斜積層はラフト上には造形できません。',
  'Multiplanar chunks cannot be combined with spiral vase mode.':
    'マルチプラナー分割はスパイラル花瓶モードと併用できません。',
  'Multiplanar chunks cannot be combined with a belt printer.':
    'マルチプラナー分割はベルトプリンタと併用できません。',
  'Multiplanar and rotary curved layers print one part with one set of settings. Remove negative volumes, modifiers, painting and parts with their own settings, or use another non-planar mode.':
    'マルチプラナーおよび回転曲面積層は単一パーツ・単一設定のみ対応しています。ネガティブボリューム・モディファイア・ペイント・個別設定パーツを外すか、別のノンプレナー方式を選んでください。',
  'Rotary curved layers cannot be printed on a raft.':
    '回転曲面積層はラフト上には造形できません。',
  'Curved thin parts cannot be combined with spiral vase mode.':
    '薄肉曲面パーツはスパイラル花瓶モードと併用できません。',
  "Curved shells cannot use a modifier with a different layer height. Use the object's variable layer height instead.":
    '曲面シェルには積層ピッチが異なるモディファイアを使用できません。代わりにオブジェクトの可変積層ピッチを使用してください。',
  'Curved shells need one physical filament per curved area. Select a non-mixed surface filament.':
    '曲面シェルには1領域につき1つの物理フィラメントが必要です。混色ではない表面フィラメントを選択してください。',
  'Curved shell layer height must not exceed 75% of the nozzle diameter.':
    '曲面シェルの積層ピッチはノズル径の75%以下にする必要があります。',
  'Maximum curved band height must be at least the layer height and the curved shell layer height.':
    '曲面帯の最大高さは積層ピッチおよび曲面シェル積層ピッチ以上にする必要があります。',
  'Multiplanar objects can only be printed with other objects in "By object" sequence.':
    'マルチプラナー対象オブジェクトを他のオブジェクトと一緒に印刷するには、印刷順序を「オブジェクト順」にする必要があります。',
  'Rotary axes need two ordered pairs of finite axis limits.':
    '回転軸には大小順に並んだ有限の可動範囲ペアが2組必要です。',
  'Rotary axes need three finite pivot coordinates.':
    '回転軸には3つの有限なピボット座標が必要です。',
  'Rotary axes need two non-negative maximum speeds.':
    '回転軸には2つの0以上の最大速度が必要です。',
  'Rotary axes need a continuous-rotation setting for each axis.':
    '回転軸には各軸の連続回転設定が必要です。',
  'Rotary axes need three finite tool mount coordinates.':
    '回転軸には3つの有限なツールマウント座標が必要です。',
  'Rotary axes need two finite home angles.':
    '回転軸には2つの有限なホーム角度が必要です。',
  'Rotary axes need a direction setting for each axis.':
    '回転軸には各軸の回転方向設定が必要です。',
  'Rotary axes need a table-motion setting for each linear axis.':
    '回転軸には各直動軸のテーブル移動設定が必要です。',
  'Rotary axes cannot be combined with a belt printer or G-code axis remapping.':
    '回転軸はベルトプリンタまたはG-code軸リマップと併用できません。',
  'With rotary axes, several objects can only be printed in "By object" sequence.':
    '回転軸使用時に複数オブジェクトを印刷するには、印刷順序を「オブジェクト順」にする必要があります。',
  'Rotary axes need the tool length, or tool center point control in the firmware.':
    '回転軸にはツール長の設定、またはファームウェアのRTCP（ツール先端点制御）が必要です。',
  "Select a print head on the printer's Non-planar page before enabling curved shells, curved ironing or Block export.":
    '曲面シェル・曲面アイロニング・干渉時出力ブロックを有効にする前に、プリンタ設定のノンプレナーページでプリントヘッドを選択してください。',
};

const PATTERNS: Array<[RegExp, (...m: string[]) => string]> = [
  [
    /^Can't open the stress result file (.+)\.$/,
    (_, file) => `応力解析結果ファイル「${file}」を開けません。`,
  ],
  [
    /^Max curved top angle has to be between 0° and ([^°]+)° — steeper angles are out of reach\.$/,
    (_, max) => `曲面トップの最大角度は 0°〜${max}° の範囲で指定してください。これより急な角度は造形できません。`,
  ],
  [
    /^Oops! Couldn't find or load print head profile "(.+)"\. Pick a valid print head in your printer settings\.$/,
    (_, name) => `プリントヘッドプロファイル「${name}」が見つからないか読み込めませんでした。プリンタ設定で有効なプリントヘッドを選択してください。`,
  ],
  [
    /^Native supports don't work with (.+) \(on (.+)\)\. (.+)$/,
    (_, setting, obj, fix) => `ネイティブサポートは ${setting} と併用できません（対象: ${obj}）。${translateNativeFix(fix)}`,
  ],
  [
    /^Heads up: the pause or custom G-code at ([\d.]+) mm lands inside the curved top shells of (.+), which dip below that height later in the print\. Move it above ([\d.]+) mm or below ([\d.]+) mm\.$/,
    (_, z, obj, hi, lo) => `${z} mm の一時停止またはカスタムG-codeが「${obj}」の曲面トップシェル内部と重なっています。${hi} mm より上、または ${lo} mm より下に移動してください。`,
  ],
];

const NATIVE_FIXES: Record<string, string> = {
  'Turn it off or choose another support style.': '設定をオフにするか、別のサポートスタイルを選択してください。',
  'Try switching the slicing method to Flat layers, or pick another support style.': 'スライス方式を平面積層にするか、別のサポートスタイルを選択してください。',
  'Turn off steep-face skin, or pick another support style.': '急斜面スキンをオフにするか、別のサポートスタイルを選択してください。',
  "Switch support type to 'Normal (auto)' or 'Tree (auto)', or pick another support style.": 'サポート種類を「通常（自動）」または「ツリー（自動）」にするか、別のサポートスタイルを選択してください。',
  'Set raft layers to 0, or pick another support style.': 'ラフト層数を0にするか、別のサポートスタイルを選択してください。',
  'Match the top and bottom support Z distances, or pick another support style.': 'サポートの上下Z距離を同じ値にするか、別のサポートスタイルを選択してください。',
  'Remove them, or pick another support style.': 'それらを削除するか、別のサポートスタイルを選択してください。',
  'Clear your painted supports, or pick another support style.': 'ペイントサポートをクリアするか、別のサポートスタイルを選択してください。',
  'Reset variable layer height to uniform layers, or pick another support style.': '可変積層ピッチを均一レイヤーに戻すか、別のサポートスタイルを選択してください。',
};

function translateNativeFix(fix: string): string {
  return NATIVE_FIXES[fix] ?? fix;
}

export function translateEngineError(raw: string): string {
  if (getLocale() !== 'ja' || !raw) return raw;
  const trimmed = raw.trim();
  const exact = EXACT[trimmed];
  if (exact) return exact;
  for (const [re, fn] of PATTERNS) {
    const m = re.exec(trimmed);
    if (m) return fn(...m);
  }
  const lines = trimmed.split('\n');
  if (lines.length > 1) {
    let changed = false;
    const translated = lines.map((line) => {
      const t = line.trim();
      if (EXACT[t]) { changed = true; return EXACT[t]; }
      for (const [re, fn] of PATTERNS) {
        const m = re.exec(t);
        if (m) { changed = true; return fn(...m); }
      }
      return line;
    });
    if (changed) return translated.join('\n');
  }
  return raw;
}
