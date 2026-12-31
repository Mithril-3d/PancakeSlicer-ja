import { MenuButton, type MenuEntry } from '../components/Menu';
import { Caret } from '../components/Caret';
import { useLocale } from '../i18n';

export interface SaveTargets { profile?: () => void; forPrinter?: { model: string; run: () => void }; asNew: () => void }

export function SaveMenu({ name, targets, busy = false, disabled = false }: { name: string; targets: SaveTargets; busy?: boolean; disabled?: boolean }) {
  const ja = useLocale() === 'ja';
  const items: MenuEntry[] = [
    ...(targets.profile ? [{ label: ja ? `${name} に保存` : `To ${name}`, action: targets.profile }] : []),
    ...(targets.forPrinter ? [{ label: ja ? `${targets.forPrinter.model} 用に ${name} へ保存` : `To ${name} for ${targets.forPrinter.model}`, action: targets.forPrinter.run }] : []),
    { label: ja ? '新規保存…' : 'As new…', action: targets.asNew },
  ];
  return <MenuButton className="btn primary pf-save-menu" label={ja ? '保存' : 'Save'} disabled={disabled} aria-busy={busy || undefined} items={items}>
    {busy && <span className="pf-spin" aria-hidden/>}{busy ? (ja ? '保存中…' : 'Saving…') : (ja ? '保存' : 'Save')}<Caret dir="down"/>
  </MenuButton>;
}
