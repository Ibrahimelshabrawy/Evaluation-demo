import { useState } from 'react';
import { ArrowLeft, ArrowRight, Pencil, Plus } from 'lucide-react';
import { Badge } from '../components/common/Badge';
import { CreateEvaluationModal } from '../components/evaluation/CreateEvaluationModal';
import { useEvaluationStore } from '../context/EvaluationContext';
import type { Evaluation } from '../types';
import { formatScoreDisplay, resolveCriterionOwner } from '../utils/committeeCalculations';
import { getEvaluationMaximum } from '../utils/combinedEvaluations';

export function EvaluationsListPage({ evaluationId }: { evaluationId: string }) {
  const { state, completeEvaluation, canManageCombinedEvaluations } = useEvaluationStore();
  const [editor, setEditor] = useState<Evaluation | null | undefined>();
  const [completionError, setCompletionError] = useState('');
  const evaluation = state.evaluations.find(({ id }) => id === evaluationId);

  const complete = () => {
    if (!evaluation) return;
    try {
      completeEvaluation(evaluation.id);
      setCompletionError('');
    } catch (error) {
      setCompletionError(error instanceof Error ? error.message : 'Could not complete this evaluation.');
    }
  };

  return (
    <div className="page-container">
      {evaluation && (
        <a className="back-link-btn mb-3" href="#evaluations">
          <ArrowLeft size={15} aria-hidden="true" /> All evaluations
        </a>
      )}
      <div className="page-header">
        <div>
          <h1 className="page-title">{evaluation?.name ?? 'Evaluations'}</h1>
          <p className="page-description">
            {evaluation
              ? [evaluation.period, formatScoreDisplay(getEvaluationMaximum(evaluation)) + ' points', evaluation.completedAt && 'Completed'].filter(Boolean).join(' · ')
              : 'Create evaluations and define their grading criteria.'}
          </p>
        </div>
        <div className="page-header-actions">
          {evaluation ? (
            <>
              {canManageCombinedEvaluations && !evaluation.completedAt && (
                <button type="button" className="btn btn-secondary" onClick={complete}>Mark Complete</button>
              )}
              <button type="button" className="btn btn-primary" onClick={() => setEditor(evaluation)}>
                <Pencil size={15} aria-hidden="true" /> Edit Evaluation
              </button>
            </>
          ) : (
            <button type="button" className="btn btn-primary" onClick={() => setEditor(null)}>
              <Plus size={16} aria-hidden="true" /> New Evaluation
            </button>
          )}
        </div>
      </div>
      {completionError && <p className="form-error-alert mb-3" role="alert">{completionError}</p>}
      {evaluation ? (
        <section className="workspace-section" aria-labelledby="evaluation-criteria">
          <h2 className="panel-title" id="evaluation-criteria">Grading criteria</h2>
          <div className="table-responsive" role="region" aria-labelledby="evaluation-criteria" tabIndex={0}>
            <table className="mini-progress-table">
              <thead>
                <tr>
                  <th scope="col">Criterion</th>
                  <th scope="col">Evaluator</th>
                  <th scope="col" className="text-center">Max Score</th>
                </tr>
              </thead>
              <tbody>
                {[...evaluation.criteria].sort((a, b) => a.order - b.order).map((criterion) => (
                  <tr key={criterion.id}>
                    <td>
                      <strong>{criterion.name}</strong>
                      {criterion.description && <p className="tiny-hint">{criterion.description}</p>}
                    </td>
                    <td>{resolveCriterionOwner(criterion, state.criterionOwners) === 'external_committee' ? 'External Committee' : 'Doctor'}</td>
                    <td className="text-center">{formatScoreDisplay(criterion.maxScore)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : state.evaluations.length ? (
        <ul className="structured-list" aria-label="Evaluations">
          {state.evaluations.map((item) => (
            <li key={item.id} className="structured-list-row">
              <div className="row-main">
                <a className="catalog-open" href={'#evaluations/' + encodeURIComponent(item.id)}>
                  {item.name} <ArrowRight size={14} aria-hidden="true" />
                </a>
                <p className="catalog-meta">{item.period} · {item.criteria.length} criteria · {formatScoreDisplay(getEvaluationMaximum(item))} points</p>
              </div>
              {item.completedAt && <Badge>Completed</Badge>}
            </li>
          ))}
        </ul>
      ) : <p className="compact-empty">No evaluations yet.</p>}
      {editor !== undefined && (
        <CreateEvaluationModal isOpen editingEvaluation={editor} onClose={() => setEditor(undefined)}
          onEvaluationCreated={(saved) => { if (!editor) window.location.hash = 'evaluations/' + encodeURIComponent(saved.id); }} />
      )}
    </div>
  );
}
