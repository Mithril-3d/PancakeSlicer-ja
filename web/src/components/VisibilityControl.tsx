import { savePreferences } from '../saved-preferences';
import { RadioGroup } from 'radix-ui';
import { MenuButton } from './Menu';
import { Caret } from './Caret';
import type { OptionMode } from '../options';
import { effectiveMode, setState, useStore } from '../state/store';
import { useLocale } from '../i18n';
const choices=[{id:'simple',label:'Simple',ja:'シンプル'},{id:'advanced',label:'Advanced',ja:'詳細'},{id:'develop',label:'Expert',ja:'エキスパート'}] as const;
export function VisibilityControl({value,onChange,disabled=false}: {value:OptionMode;onChange(value:'simple'|'advanced'|'develop'):void;disabled?:boolean}) {
  const ja = useLocale() === 'ja';
  return <div className="visibility-control"><RadioGroup.Root className="seg slant-seg detail-options" aria-label={ja ? '設定の詳細度' : 'Settings detail'} value={value === 'developer' ? 'develop' : value} onValueChange={v=>onChange(v as 'simple'|'advanced'|'develop')} disabled={disabled}>{choices.map(o=><RadioGroup.Item key={o.id} value={o.id} className="detail-option" data-detail={o.id}>{ja ? o.ja : o.label}</RadioGroup.Item>)}</RadioGroup.Root></div>;
}
export function SettingsDetail({compact = false}: {compact?: boolean}) {
  const ja = useLocale() === 'ja';
  const value=useStore(effectiveMode);
  const pick=(mode:'simple'|'advanced'|'develop')=>{
    savePreferences({'orca.settings_detail':mode,'orca.developer_mode':'0'});
    setState({uiMode:mode,developerMode:false});
  };
  if(compact){
    const current=choices.find(o=>o.id===(value === 'developer' ? 'develop' : value)) ?? choices[0];
    const currentLabel = ja ? current.ja : current.label;
    return <MenuButton className="btn-ghost detail-menu" label={ja ? `設定の詳細度: ${currentLabel}` : `Settings detail: ${currentLabel}`} items={choices.map(o=>({label:ja ? o.ja : o.label,role:'menuitemradio',checked:o.id===current.id,action:()=>pick(o.id)}))}>{currentLabel}<Caret/></MenuButton>;
  }
  return <VisibilityControl value={value} onChange={pick}/>;
}
