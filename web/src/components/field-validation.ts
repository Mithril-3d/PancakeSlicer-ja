import type { OptionDef } from '../options';
import { getLocale } from '../i18n';

const ja = () => getLocale() === 'ja';

export function fieldNumber(value: string | number, def: OptionDef): string {
  const text = String(value).trim();
  if (!text) return ja() ? '空の値' : 'Empty value';
  const side = def.sidetext?.trim();
  const unit = text.endsWith('%') ? '' : side?.replace(/ or %$/, '');
  return `${text}${unit ? `${/^[°%]/.test(unit) ? '' : ' '}${unit}` : ''}`;
}

const unbounded = (v: number | undefined) => v === undefined || !Number.isFinite(Number(v)) || Math.abs(Number(v)) >= 3.4e38;

export function fieldRange(def: OptionDef): string | undefined {
  if (!/^(?:float|int|percent)/.test(def.type)) return undefined;
  def = { ...def, min: unbounded(def.min) ? undefined : def.min, max: unbounded(def.max) ? undefined : def.max };
  const alternative = def.type.includes('_or_percent') ? (ja() ? '（または %）' : ' (or %)') : '';
  if (def.min !== undefined && def.max !== undefined) {
    return ja()
      ? `有効範囲: ${fieldNumber(def.min, def)} 〜 ${fieldNumber(def.max, def)}${alternative}`
      : `Allowed range: ${fieldNumber(def.min, def)} to ${fieldNumber(def.max, def)}${alternative}`;
  }
  if (def.min !== undefined) return ja() ? `最小値: ${fieldNumber(def.min, def)}${alternative}` : `Minimum: ${fieldNumber(def.min, def)}${alternative}`;
  if (def.max !== undefined) return ja() ? `最大値: ${fieldNumber(def.max, def)}${alternative}` : `Maximum: ${fieldNumber(def.max, def)}${alternative}`;
  return undefined;
}

export function fieldIssue(text: string, def: OptionDef): { inline: string; detail: string } | undefined {
  const raw = text.trim(), percent = raw.endsWith('%'), number = percent ? raw.slice(0, -1).trim() : raw;
  const n = Number(number);
  if (!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(number) || !Number.isFinite(n)) {
    return ja()
      ? { inline: '数値を入力', detail: '有効な数値ではありません' }
      : { inline: 'Enter a number', detail: 'isn\'t a valid number' };
  }
  if (def.type.startsWith('int') && !percent && !/^[+-]?\d+$/.test(number)) {
    return ja()
      ? { inline: '整数を入力', detail: '整数で入力してください' }
      : { inline: 'Enter a whole number', detail: 'needs to be a whole number' };
  }
  if (percent && !def.type.includes('percent')) {
    return ja()
      ? { inline: '% なしの数値', detail: 'パーセント（%）ではなく通常の数値を入力してください' }
      : { inline: 'Use a number without %', detail: 'takes a plain number, not a percentage (%)' };
  }
  const limit = (value: number) => fieldNumber(`${value}${percent ? '%' : ''}`, def);
  if (def.min !== undefined && n < def.min) {
    return ja()
      ? { inline: `最小 ${limit(def.min)}`, detail: `最小値（${limit(def.min)}）を下回っています` }
      : { inline: `Min ${limit(def.min)}`, detail: `is below the minimum (${limit(def.min)})` };
  }
  if (def.max !== undefined && n > def.max) {
    return ja()
      ? { inline: `最大 ${limit(def.max)}`, detail: `最大値（${limit(def.max)}）を上回っています` }
      : { inline: `Max ${limit(def.max)}`, detail: `is above the maximum (${limit(def.max)})` };
  }
  if (def.type.startsWith('int') && !Number.isInteger(n)) {
    return ja()
      ? { inline: '整数を入力', detail: '整数で入力してください' }
      : { inline: 'Enter a whole number', detail: 'needs to be a whole number' };
  }
  return undefined;
}
