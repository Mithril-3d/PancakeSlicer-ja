import { useSyncExternalStore } from 'react';
import { JA_MESSAGES } from './ja';
import { JA_ENUMS, JA_GROUPS, JA_MODE_HELP, JA_MODE_LABELS, JA_MODE_SHORT, JA_OPTION_LABELS, JA_OPTION_TOOLTIPS, JA_PAGES, JA_SIDETEXT } from './options.ja';
import generatedOptions from './options-generated.ja.json';

const GEN = generatedOptions as {
  labels: Record<string, string>;
  tooltips: Record<string, string>;
  enums: Record<string, Record<string, string>>;
};

export type Locale = 'en' | 'ja';

const STORAGE_KEY = 'pancake.locale';

function detectInitialLocale(): Locale {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'en' || saved === 'ja') return saved;
  } catch {}
  try {
    if (typeof navigator !== 'undefined' && navigator.language?.toLowerCase().startsWith('ja')) return 'ja';
  } catch {}
  return 'en';
}

let currentLocale: Locale = detectInitialLocale();
const listeners = new Set<() => void>();

function applyDocumentLang(locale: Locale) {
  if (typeof document !== 'undefined') document.documentElement.lang = locale;
}

applyDocumentLang(currentLocale);

if (typeof window !== 'undefined') {
  const desktop = (window as Window & { orcaDesktop?: { settings?: () => Promise<{ language?: string }>; setSettings?: (patch: object) => Promise<unknown> } }).orcaDesktop;
  void desktop?.settings?.().then((s) => {
    if (s && (s.language === 'en' || s.language === 'ja') && s.language !== currentLocale) {
      currentLocale = s.language;
      try { localStorage.setItem(STORAGE_KEY, currentLocale); } catch {}
      applyDocumentLang(currentLocale);
      listeners.forEach((l) => l());
    } else if (s && !s.language) {
      void desktop.setSettings?.({ language: currentLocale }).catch(() => {});
    }
  }).catch(() => {});
}

export function getLocale(): Locale {
  return currentLocale;
}

export function subscribeLocale(listener: () => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function setLocale(next: Locale) {
  if (next !== 'en' && next !== 'ja') return;
  if (next === currentLocale) return;
  currentLocale = next;
  try { localStorage.setItem(STORAGE_KEY, next); } catch {}
  applyDocumentLang(next);
  listeners.forEach((l) => l());
  const desktop = (window as Window & { orcaDesktop?: { setSettings?: (patch: object) => Promise<unknown> } }).orcaDesktop;
  void desktop?.setSettings?.({ language: next }).catch(() => {});
}

export function useLocale(): Locale {
  return useSyncExternalStore(subscribeLocale, getLocale, getLocale);
}

const EN_MESSAGES: Record<string, string> = {
  check_reason_off: 'Always printable with standard horizontal layers.',
  check_reason_unsupported: 'Not supported by the current printer or engine build.',
  check_reason_no_curve: 'Top surface is mostly flat; curved slicing has little effect.',
  check_reason_auto_ok: 'Good candidate for Auto to pick the cleanest curved method.',
  check_reason_auto_fallback: 'Steep slopes or deep concavities exist; Auto may flatten parts of the top.',
  check_reason_good: 'Slopes and clearance are within typical limits.',
  check_reason_partial_curve: 'Some areas exceed angle or clearance limits and may fall back to flat layers.',
  check_reason_too_steep: 'Most curved faces exceed the angle limit ({limit}°). Reduce slope or increase limit.',
  check_reason_morph_steep: 'Exceeds Smooth morph slope limit ({limit}° at current layer height / nozzle). Increase layer height or reduce slope.',
  check_reason_concave_collision: 'Deep concave cavity exceeds typical head clearance (~{clear} mm); hotend/duct collision likely.',
  check_reason_conformal_fail: 'Steep slopes or deep concave features may break continuous conformal shells.',
  check_reason_slant_concave: 'Concave/bowl shapes are hard to cover with a single tilt plane.',
  check_reason_slant_ok: 'Can be tilted gradually within head clearance.',
  check_reason_stress_ok: 'CalculiX .frd stress file is configured.',
  check_reason_stress_missing: 'Requires a CalculiX .frd stress analysis file.',
  check_footnote: 'Geometric pre-check based on current model orientation, layer height, nozzle diameter, and typical hotend clearance. Always verify the final G-code preview.',
  cube_Top: 'Top',
  cube_Bottom: 'Bottom',
  cube_Front: 'Front',
  cube_Back: 'Back',
  cube_Left: 'Left',
  cube_Right: 'Right',
};

export function t(text: string, vars?: Record<string, string | number>): string {
  const raw = currentLocale === 'ja' ? (JA_MESSAGES[text] ?? EN_MESSAGES[text] ?? text) : (EN_MESSAGES[text] ?? text);
  if (!vars) return raw;
  return raw.replace(/\{(\w+)\}/g, (_, k: string) => (k in vars ? String(vars[k]) : `{${k}}`));
}

export function useT() {
  useLocale();
  return t;
}

export function tModeLabel(mode: string, fallback: string): string {
  return currentLocale === 'ja' ? (JA_MODE_LABELS[mode] ?? fallback) : fallback;
}

const EN_MODE_SHORT: Record<string, string> = {
  off: 'Standard horizontal layers, fastest',
  auto: 'Auto-picks cleanest method per part',
  nonplanar_top: 'Curved top layers only (default 3)',
  smooth_morph: 'Gradual blend from flat to curved',
  conformal_layers: 'Even-thickness curved shells (exp.)',
  slant: 'Gradually tilted layers (exp.)',
  stress: 'Layers aligned to .frd stress field',
  multiplanar: 'Tilted planar sections',
  field: 'Full-part rotary curved layers',
};

export function tModeShort(mode: string): string {
  return currentLocale === 'ja' ? (JA_MODE_SHORT[mode] ?? EN_MODE_SHORT[mode] ?? '') : (EN_MODE_SHORT[mode] ?? '');
}

export function tModeHelp(mode: string, fallback: string): string {
  return currentLocale === 'ja' ? (JA_MODE_HELP[mode] ?? fallback) : fallback;
}

export function tOptionLabel(key: string, fallback: string): string {
  return currentLocale === 'ja' ? (JA_OPTION_LABELS[key] ?? GEN.labels[key] ?? JA_MESSAGES[fallback] ?? fallback) : fallback;
}

export function tOptionTooltip(key: string, fallback?: string): string | undefined {
  if (!fallback && currentLocale !== 'ja') return fallback;
  if (currentLocale === 'ja') return JA_OPTION_TOOLTIPS[key] ?? GEN.tooltips[key] ?? (fallback ? (JA_MESSAGES[fallback] ?? fallback) : undefined);
  return fallback;
}

export function tOptionEnum(key: string, value: string, fallback: string): string {
  if (currentLocale !== 'ja') return fallback;
  if (key === 'nonplanar_mode') return JA_MODE_LABELS[value] ?? fallback;
  return JA_ENUMS[key]?.[value] ?? GEN.enums[key]?.[value] ?? JA_MESSAGES[fallback] ?? fallback;
}

export function tPageTitle(title: string): string {
  return currentLocale === 'ja' ? (JA_PAGES[title] ?? JA_MESSAGES[title] ?? title) : title;
}

export function tSideText(side: string): string {
  return currentLocale === 'ja' ? (JA_SIDETEXT[side] ?? side) : side;
}

export function tGroupTitle(title: string): string {
  return currentLocale === 'ja' ? (JA_GROUPS[title] ?? JA_MESSAGES[title] ?? title) : title;
}
