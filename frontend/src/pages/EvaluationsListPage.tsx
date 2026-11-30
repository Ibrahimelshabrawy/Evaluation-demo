import React, { useEffect, useState } from 'react';
import { Evaluation } from '../types';
import {
  PlusCircle,
  Pencil,
  UserCheck,
  Users,
  ArrowLeft,
  ArrowRight,
} from 'lucide-react';
import { Badge } from '../components/common/Badge';
import { formatScoreDisplay, resolveCriterionOwner } from '../utils/committeeCalculations';
import { useEvaluationStore } from '../context/EvaluationContext';
import { DynamicEvaluationTable } from '../components/evaluation/DynamicEvaluationTable';

interface EvaluationsListPageProps {
  evaluations: Evaluation[];
  selectedEvaluationId: string | null;
  onSelectEvaluationId: (id: string | null) => void;
  selectedTeamId: string;
  onSelectTeamId: (teamId: string) => void;
  onOpenCreateEval: () => void;
  onEditEvaluation: (evaluation: Evaluation) => void;
  onGoToAssignments: (evaluationId: string) => void;
}

export const EvaluationsListPage: React.FC<EvaluationsListPageProps> = ({
  evaluations,
  selectedEvaluationId,
  onSelectEvaluationId,
  selectedTeamId,
  onSelectTeamId,
  onOpenCreateEval,
  onEditEvaluation,
  onGoToAssignments,
}) => {
  const { state, getTeamEvaluation } = useEvaluationStore();
  const [viewMode, setViewMode] = useState<'grade' | 'criteria'>('grade');

  const selectedEvaluation = selectedEvaluationId
    ? evaluations.find((e) => e.id === selectedEvaluationId) || null
    : null;

  useEffect(() => {
    if (!selectedTeamId && state.teams.length > 0) {
      onSelectTeamId(state.teams[0].id);
    }
  }, [selectedTeamId, state.teams, onSelectTeamId]);

  // Detail View for a Selected Evaluation (Criteria + Doctor Team Grading)
  if (selectedEvaluation) {
    const activeTeamId = selectedTeamId || state.teams[0]?.id || '';
    const teamEval = activeTeamId
      ? getTeamEvaluation(activeTeamId, selectedEvaluation.id)
      : null;
    const teamAssignments = state.assignments.filter(
      (a) => a.teamId === activeTeamId && a.evaluationId === selectedEvaluation.id,
    );
    const hasCommitteeCriteria = selectedEvaluation.criteria.some(
      (c) => resolveCriterionOwner(c, state.criterionOwners) === 'external_committee',
    );
    const totalMax = selectedEvaluation.criteria.reduce((s, c) => s + c.maxScore, 0);

    return (
      <div className="page-container">
        <div className="mb-3">
          <button
            type="button"
            className="back-link-btn"
            onClick={() => onSelectEvaluationId(null)}
          >
            <ArrowLeft size={15} />
            <span>All Evaluations</span>
          </button>
        </div>

        <div className="page-header">
          <div>
            <div className="assignment-title-row">
              <h1 className="page-title" style={{ marginBottom: 0 }}>
                {selectedEvaluation.name}
              </h1>
              <span className="eval-period-tag">{selectedEvaluation.period}</span>
              <Badge variant="neutral">{formatScoreDisplay(totalMax)} pts max</Badge>
            </div>
            <p className="page-description mt-2">
              Manage criteria ownership and enter Doctor scores per team.
            </p>
          </div>

          <div className="page-header-actions">
            {hasCommitteeCriteria && (
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => onGoToAssignments(selectedEvaluation.id)}
              >
                <span>Assign Committee</span>
                <ArrowRight size={14} />
              </button>
            )}
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => onEditEvaluation(selectedEvaluation)}
            >
              <Pencil size={14} />
              <span>Edit Criteria</span>
            </button>
          </div>
        </div>

        <div className="eval-subtabs-bar">
          <button
            type="button"
            className={`eval-subtab-btn ${viewMode === 'grade' ? 'active' : ''}`}
            onClick={() => setViewMode('grade')}
          >
            Doctor Team Grading
          </button>
          <button
            type="button"
            className={`eval-subtab-btn ${viewMode === 'criteria' ? 'active' : ''}`}
            onClick={() => setViewMode('criteria')}
          >
            Criteria ({selectedEvaluation.criteria.length})
          </button>
        </div>

        {viewMode === 'criteria' ? (
          <section className="structured-panel">
            <div className="table-responsive">
              <table className="mini-progress-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Criterion</th>
                    <th>Description</th>
                    <th>Evaluator</th>
                    <th className="text-center">Max Score</th>
                  </tr>
                </thead>
                <tbody>
                  {[...selectedEvaluation.criteria]
                    .sort((a, b) => a.order - b.order)
                    .map((c, idx) => {
                      const isCommittee =
                        resolveCriterionOwner(c, state.criterionOwners) ===
                        'external_committee';
                      return (
                        <tr key={c.id}>
                          <td className="text-muted">{idx + 1}</td>
                          <td>
                            <strong>{c.name}</strong>
                          </td>
                          <td className="text-muted">{c.description || '—'}</td>
                          <td>
                            <span
                              className={`c-owner-pill ${isCommittee ? 'owner-committee' : 'owner-doctor'}`}
                            >
                              {isCommittee ? <Users size={11} /> : <UserCheck size={11} />}
                              {isCommittee ? 'External Committee' : 'Doctor'}
                            </span>
                          </td>
                          <td className="text-center">
                            <strong>{formatScoreDisplay(c.maxScore)} pts</strong>
                          </td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>
          </section>
        ) : (
          <div className="evaluation-main-section">
            <div className="team-selector-bar">
              <div className="team-selector-pills">
                {state.teams.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    className={`preset-pill ${activeTeamId === t.id ? 'active' : ''}`}
                    onClick={() => onSelectTeamId(t.id)}
                  >
                    {t.name} ({t.students.length})
                  </button>
                ))}
              </div>
              {teamEval && (
                <div className="tiny-hint">
                  Supervisors: {teamEval.team.supervisingDoctors.join(', ')}
                </div>
              )}
            </div>

            {teamEval && (
              <DynamicEvaluationTable
                teamId={teamEval.team.id}
                teamName={teamEval.team.name}
                evaluationId={teamEval.evaluation.id}
                evaluationName={teamEval.evaluation.name}
                criteria={teamEval.evaluation.criteria}
                initialStudents={teamEval.students}
                teamAssignments={teamAssignments}
              />
            )}
          </div>
        )}
      </div>
    );
  }

  // Evaluations Index View
  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h1 className="page-title">Evaluations</h1>
          <p className="page-description">
            Create evaluation schemes, assign criteria to Doctors or External Committees, and enter Doctor grades per team.
          </p>
        </div>

        <div className="page-header-actions">
          <button type="button" className="btn btn-primary" onClick={onOpenCreateEval}>
            <PlusCircle size={15} />
            <span>New Evaluation</span>
          </button>
        </div>
      </div>

      <section className="structured-panel" style={{ padding: 0, overflow: 'hidden' }}>
        <div className="table-responsive">
          <table className="evaluation-table">
            <thead>
              <tr>
                <th>Evaluation</th>
                <th>Period</th>
                <th>Criteria &amp; Ownership</th>
                <th className="text-center">Max Score</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {evaluations.map((ev) => {
                const totalPoints = ev.criteria.reduce((sum, c) => sum + c.maxScore, 0);
                return (
                  <tr
                    key={ev.id}
                    className="table-row clickable-row"
                    onClick={() => {
                      setViewMode('grade');
                      onSelectEvaluationId(ev.id);
                    }}
                  >
                    <td>
                      <strong>{ev.name}</strong>
                      <div className="tiny-hint">By {ev.createdBy || 'Doctor'}</div>
                    </td>
                    <td>
                      <span className="eval-period-tag">{ev.period}</span>
                    </td>
                    <td>
                      <div className="member-scores-inline">
                        {[...ev.criteria]
                          .sort((a, b) => a.order - b.order)
                          .map((c) => {
                            const isComm =
                              resolveCriterionOwner(c, state.criterionOwners) ===
                              'external_committee';
                            return (
                              <span
                                key={c.id}
                                className={`c-owner-pill ${isComm ? 'owner-committee' : 'owner-doctor'}`}
                              >
                                {c.name} ({formatScoreDisplay(c.maxScore)}) ·{' '}
                                {isComm ? 'Committee' : 'Doctor'}
                              </span>
                            );
                          })}
                      </div>
                    </td>
                    <td className="text-center">
                      <strong>{formatScoreDisplay(totalPoints)}</strong>
                    </td>
                    <td onClick={(e) => e.stopPropagation()}>
                      <div className="link-action-buttons">
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => {
                            setViewMode('grade');
                            onSelectEvaluationId(ev.id);
                          }}
                        >
                          Open
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => onEditEvaluation(ev)}
                          aria-label={`Edit ${ev.name}`}
                        >
                          <Pencil size={12} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
