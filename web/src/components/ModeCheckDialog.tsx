import { useMemo } from 'react';
import type { Config } from '../api/types';
import { t, tModeLabel, tModeShort, useT } from '../i18n';
import { evaluateModes, type CheckGrade } from '../nonplanar-check';
import { MODE_LABELS } from '../nonplanar-mode';
import type { MethodAvailabilityResult } from '../profiles/capabilities';
import { effectiveConfig, useStore } from '../state/store';
import { Glyph } from './Glyph';
import { Modal, ModalBody, ModalFooter, ModalTitle } from './Modal';
import './mode-check.css';

function GradeIcon({ grade, size = 14 }: { grade: CheckGrade; size?: number }) {
  if (grade === 'ok') return <span className="mc-icon is-ok"><Glyph name="check" size={size} /></span>;
  if (grade === 'warn') return <span className="mc-icon is-warn"><Glyph name="warn" size={size} /></span>;
  if (grade === 'fail') return <span className="mc-icon is-fail"><Glyph name="close" size={size} /></span>;
  return <span className="mc-icon is-na">—</span>;
}

export function ModeCheckDialog({
  config,
  availability,
  currentMode,
  onSelectMode,
  onClose,
}: {
  config: Config;
  availability: MethodAvailabilityResult;
  currentMode: string;
  onSelectMode(mode: string): void;
  onClose(): void;
}) {
  const tr = useT();
  const objects = useStore((s) => s.objects);
  const selected = useStore((s) => s.selected);
  const machineConfig = useStore((s) => effectiveConfig(s, 'machine'));

  const targetObjects = useMemo(() => {
    if (selected && !selected.all) {
      const picked = objects.find((o) => o.id === selected.object);
      if (picked && !picked.project?.placeholder && picked.geometry) return [picked];
    }
    return objects;
  }, [objects, selected]);

  const report = useMemo(
    () => evaluateModes(targetObjects, config, machineConfig, availability),
    [targetObjects, config, machineConfig, availability],
  );

  return (
    <Modal label={tr('Non-planar mode check')} onClose={onClose} size="xl" backdropClose className="mode-check-modal">
      <ModalTitle title={tr('Non-planar mode check')} onClose={onClose} />
      <ModalBody>
        {!report ? (
          <p className="mc-empty">{tr('Place a 3D model on the plate to check non-planar mode compatibility.')}</p>
        ) : (
          <>
            <div className="mc-summary">
              <div className="mc-stat">
                <span className="mc-stat-k">{tr('Target')}</span>
                <span className="mc-stat-v">{report.metrics.objectNames.join(', ')}</span>
              </div>
              <div className="mc-stat">
                <span className="mc-stat-k">{tr('Size')}</span>
                <span className="mc-stat-v">
                  {report.metrics.sizeX.toFixed(1)} × {report.metrics.sizeY.toFixed(1)} × {report.metrics.sizeZ.toFixed(1)} mm
                </span>
              </div>
              <div className="mc-stat">
                <span className="mc-stat-k">{tr('Slope (p90 / max)')}</span>
                <span className="mc-stat-v">
                  {report.metrics.p90SlopeDeg.toFixed(1)}° / {report.metrics.maxSlopeDeg.toFixed(1)}°
                </span>
              </div>
              <div className="mc-stat">
                <span className="mc-stat-k">{tr('Top relief / concave')}</span>
                <span className="mc-stat-v">
                  {report.metrics.reliefMm.toFixed(2)} mm / {report.metrics.concaveDepthMm.toFixed(2)} mm
                </span>
              </div>
              <div className="mc-stat mc-stat-wide">
                <span className="mc-stat-k">{tr('Current limits')}</span>
                <span className="mc-stat-v">
                  {tr('Nozzle')} {report.nozzleMm.toFixed(2)} mm · {tr('Layer height')} {report.layerHeightMm.toFixed(2)} mm · {tr('Max angle')} {report.curvedMaxAngleDeg.toFixed(0)}°
                </span>
              </div>
            </div>

            <div className="mc-table-wrap">
              <table className="mc-table">
                <thead>
                  <tr>
                    <th>{tr('Mode')}</th>
                    <th className="mc-center">{tr('Status')}</th>
                    <th>{tr('Max angle (deg)')}</th>
                    <th>{tr('Max relief (mm)')}</th>
                    <th>{tr('Condition')}</th>
                    <th className="mc-center">{tr('Action')}</th>
                  </tr>
                </thead>
                <tbody>
                  {report.rows.map((row) => {
                    const isCurrent = row.mode === currentMode;
                    const modeTitle = tModeLabel(row.mode, MODE_LABELS[row.mode] ?? row.mode);
                    const modeDesc = tModeShort(row.mode);
                    const reasonText = t(row.reasonKey, row.reasonVars);
                    const formatExtra = (txt: string) =>
                      txt.startsWith('Concave ') ? `${tr('Concave')} ${txt.slice(8)}`
                        : txt.startsWith('H ') ? `${tr('Height')} ${txt.slice(2)}`
                          : tr(txt);
                    const formatRelief = (txt: string) =>
                      txt.startsWith('Concave ') ? `${tr('Concave')} ${txt.slice(8)}` : txt;
                    return (
                      <tr key={row.mode} className={isCurrent ? 'is-current' : undefined}>
                        <td className="mc-mode-cell">
                          <div className="mc-mode-name">
                            <strong>{modeTitle}</strong>
                            <code>{row.mode}</code>
                          </div>
                          {modeDesc && <div className="mc-mode-desc">{modeDesc}</div>}
                        </td>
                        <td className="mc-center mc-grade" title={reasonText}>
                          <GradeIcon grade={row.overall} size={15} />
                        </td>
                        <td className={`mc-cell is-${row.angle.grade}`}>
                          <span className="mc-cell-inner">
                            {row.angle.grade !== 'na' && <GradeIcon grade={row.angle.grade} size={13} />}
                            <span>{row.angle.text}</span>
                          </span>
                        </td>
                        <td className={`mc-cell is-${row.relief.grade}`}>
                          <span className="mc-cell-inner">
                            {row.relief.grade !== 'na' && <GradeIcon grade={row.relief.grade} size={13} />}
                            <span>{formatRelief(row.relief.text)}</span>
                          </span>
                        </td>
                        <td className={`mc-cell is-${row.extra.grade}`}>
                          <span className="mc-cell-inner">
                            {row.extra.grade !== 'na' && <GradeIcon grade={row.extra.grade} size={13} />}
                            <span>{formatExtra(row.extra.text)}</span>
                          </span>
                        </td>
                        <td className="mc-center">
                          {isCurrent ? (
                            <span className="mc-active-badge">{tr('Active')}</span>
                          ) : (
                            <button
                              type="button"
                              className="btn small"
                              disabled={!row.supported}
                              onClick={() => {
                                onSelectMode(row.mode);
                                onClose();
                              }}
                            >
                              {tr('Use')}
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <p className="mc-footnote">
              {tr('check_footnote')}
            </p>
          </>
        )}
      </ModalBody>
      <ModalFooter>
        <button type="button" className="btn-primary" onClick={onClose}>{tr('Close')}</button>
      </ModalFooter>
    </Modal>
  );
}
