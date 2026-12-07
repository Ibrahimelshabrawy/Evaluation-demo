import { useState, type FormEvent } from 'react';
import { useEvaluationStore } from '../../context/EvaluationContext';
import type { CombinedEvaluationInput } from '../../types';
import {
  calculateCombinedResults,
  DEMO_COHORT_ID,
  getCombinedMaximum,
  getEvaluationMaximum,
  validateCombinedEvaluation,
} from '../../utils/combinedEvaluations';
import { formatScoreDisplay } from '../../utils/committeeCalculations';
import { Modal } from '../common/Modal';
import { ResultsSheet } from './ResultsSheet';
import { ResultsTeamSelect } from './ResultsTeamSelect';

type CombinedResult = ReturnType<typeof calculateCombinedResults>[number];

export function getCombinedResultStatus(row: CombinedResult, preview = false) {
  if (row.score === null) return row.needsReview ? 'Incomplete · Needs Review' : 'Incomplete';
  if (row.needsReview) return 'Needs Review';
  if (row.approval) return 'Approved';
  return preview ? 'Complete' : 'Awaiting Approval';
}

export function CombineEvaluationModal({
  onClose,
  onSaved,
}: {
  onClose: () => void;
  onSaved: (id: string) => void;
}) {
  const { state, createCombinedEvaluation } = useEvaluationStore();
  const [name, setName] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [teamId, setTeamId] = useState('');
  const [saveError, setSaveError] = useState<string | null>(null);

  const eligible = state.evaluations.filter((evaluation) => {
    const maximum = getEvaluationMaximum(evaluation);
    return evaluation.completedAt && Number.isFinite(maximum) && maximum > 0;
  });
  const selected = eligible.filter((evaluation) => selectedIds.includes(evaluation.id));
  const cohortId = selected.length ? selected[0].cohortId ?? DEMO_COHORT_ID : null;
  const input: CombinedEvaluationInput = { name, sourceEvaluationIds: selected.map(({ id }) => id) };
  const validation = validateCombinedEvaluation(state, input);
  const maximum = getCombinedMaximum(selected);
  const teams = state.teams.filter((team) => (team.cohortId ?? DEMO_COHORT_ID) === cohortId);
  const team = teams.find(({ id }) => id === teamId) ?? teams[0];
  const previewRows = cohortId && selected.length >= 2
    ? calculateCombinedResults(state, { ...input, cohortId }, team?.students ?? []).map((row) => ({
      ...row,
      status: getCombinedResultStatus(row, true),
    }))
    : null;

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    try {
      onSaved(createCombinedEvaluation(input).id);
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'Could not save the combined evaluation.');
    }
  };

  return (
    <Modal isOpen onClose={onClose} title="Combine Evaluations" maxWidth="960px">
      <form className="eval-form" onSubmit={handleSubmit}>
        {saveError && <div className="form-error-alert" role="alert">{saveError}</div>}
        <div className="form-group">
          <label className="form-label" htmlFor="combined-name">Combined Evaluation Name</label>
          <input id="combined-name" className="form-input" value={name} required data-dialog-initial-focus
            onChange={(event) => setName(event.target.value)} />
        </div>

        <fieldset className="combined-sources">
          <legend className="form-label">Completed Evaluations</legend>
          {eligible.length < 2 && (
            <p className="tiny-hint">Mark at least two evaluations complete to make them available here.</p>
          )}
          {eligible.map((evaluation) => {
            const checked = selectedIds.includes(evaluation.id);
            const sameCohort = cohortId === null || (evaluation.cohortId ?? DEMO_COHORT_ID) === cohortId;
            return (
              <label className="check-item-row combined-source-row" key={evaluation.id}>
                <input type="checkbox" checked={checked} disabled={!sameCohort}
                  onChange={(event) => {
                    setSaveError(null);
                    const include = event.target.checked;
                    setSelectedIds((ids) => include ? [...ids, evaluation.id] : ids.filter((id) => id !== evaluation.id));
                  }} />
                <span className="check-item-name">{evaluation.name}</span>
                <span className="tiny-hint">
                  {sameCohort ? formatScoreDisplay(getEvaluationMaximum(evaluation)) + ' pts' : 'Different cohort'}
                </span>
              </label>
            );
          })}
        </fieldset>
        <output className="combined-maximum">Combined maximum grade <strong>{formatScoreDisplay(maximum)} pts</strong></output>

        {previewRows && (
          <section aria-label="Results preview">
            <h2 className="panel-title mb-3">Results Preview</h2>
            <ResultsSheet evaluations={selected} owners={state.criterionOwners} rows={previewRows} combined
              controls={<ResultsTeamSelect teams={teams} teamId={team?.id} onSelect={setTeamId} />} />
          </section>
        )}

        <div className="modal-actions">
          <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn btn-primary" disabled={Boolean(validation.error)}>Confirm &amp; Save</button>
        </div>
      </form>
    </Modal>
  );
}
