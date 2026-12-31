import { useProject } from '../flow/project';
import { useLocale } from '../i18n';
import './projects.css';

export function ProjectStatus() {
  return <LifecycleStatus />;
}

function LifecycleStatus() {
  const ja = useLocale() === 'ja';
  const value = useProject((s) => s.value);
  if (value === 'opening') return <div className="pj-status" role="status"><span>{ja ? '開いています…' : 'Opening…'}</span></div>;
  return null;
}
