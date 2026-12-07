import { useState } from 'react';
import { useEvaluationStore } from '../context/EvaluationContext';
import { calculateAssignmentAverages, getAssignmentProgress } from '../utils/committeeCalculations';
import { getStudentEvaluationGrades } from '../utils/combinedEvaluations';
import { Badge } from '../components/common/Badge';
import { Modal } from '../components/common/Modal';
import { ResultsSheet } from '../components/evaluation/ResultsSheet';

const submissionDate = new Intl.DateTimeFormat('en-GB', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Africa/Cairo',
});

export function CommitteeApprovalsPage() {
  const { state, approveCommitteeAssignment } = useEvaluationStore();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');

  const pending = state.assignments.filter(({ status }) => status === 'ready_for_approval').map((assignment) => {
    const team = state.teams.find(({ id }) => id === assignment.teamId);
    const evaluation = state.evaluations.find(({ id }) => id === assignment.evaluationId);
    const progress = getAssignmentProgress(assignment, state.submissions);
    const submittedAt = Object.values(progress.submissionsByMemberEmail).reduce((latest, submission) => {
      const timestamp = Date.parse(submission.updatedAt ?? submission.submittedAt);
      return Number.isFinite(timestamp) ? Math.max(latest, timestamp) : latest;
    }, -Infinity);
    return { assignment, team, evaluation, progress, submittedAt };
  }).sort((a, b) => b.submittedAt - a.submittedAt);

  const selected = pending.find(({ assignment }) => assignment.id === selectedId);
  const averages = selected && calculateAssignmentAverages(selected.assignment, state.submissions);
  const evaluation = selected?.evaluation && {
    ...selected.evaluation,
    maxTotalScore: undefined,
    criteria: selected.evaluation.criteria.filter(({ id }) => selected.assignment.criterionIds.includes(id)),
  };
  const rows = evaluation && averages ? (selected.team?.students ?? [])
    .filter(({ id }) => selected.assignment.studentIds.includes(id))
    .map((student) => {
      const grade = getStudentEvaluationGrades(evaluation, averages[student.id]);
      const committeeDetails = new Map(evaluation.criteria.map((criterion) => [criterion.id, {
        note: 'Pending approval',
        members: selected.assignment.assignedMembers.map((member) => ({
          id: member.id,
          name: member.name,
          score: selected.progress.submissionsByMemberEmail[member.email.toLowerCase()]
            ?.scores[student.id]?.[criterion.id] ?? null,
        })),
      }]));
      return { student, sourceGrades: [grade], score: grade.score, committeeDetails };
    }) : [];

  const approve = () => {
    if (!selected || !rows.length || rows.some(({ score }) => score === null)) return;
    try {
      approveCommitteeAssignment(selected.assignment.id);
      setSuccess('Approved committee results for ' + (selected.team?.name ?? selected.assignment.teamId) + '.');
      setSelectedId(null);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Approval failed.');
    }
  };

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h1 className="page-title">Committee Approvals</h1>
          <p className="page-description">Review submitted committee grades before they become official.</p>
        </div>
      </div>
      {success && <p className="form-success-alert" role="status">{success}</p>}
      {pending.length === 0 ? <p className="compact-empty">No committee evaluations awaiting approval.</p> : (
        <ul className="structured-list" aria-label="Pending committee approvals">
          {pending.map(({ assignment, team, evaluation, submittedAt }) => {
            const teamName = team?.name ?? assignment.teamId;
            return (
              <li className="structured-list-row" key={assignment.id}>
                <div className="row-main">
                  <div className="row-title-line">
                    <strong>{teamName}</strong>
                    <span>{assignment.committeeName}</span>
                    {assignment.approvalHistory.length > 0 && <Badge>Revised</Badge>}
                  </div>
                  <div className="row-sub-line">
                    <span>{evaluation?.name ?? assignment.evaluationId}</span>
                    <span>·</span>
                    {Number.isFinite(submittedAt) ? (
                      <span>Submitted <time dateTime={new Date(submittedAt).toISOString()}>{submissionDate.format(submittedAt)}</time></span>
                    ) : <span>Submission date unavailable</span>}
                  </div>
                </div>
                <button type="button" className="btn btn-secondary btn-sm"
                  aria-label={'Review ' + (evaluation?.name ?? 'evaluation') + ' for ' + teamName + ', ' + assignment.committeeName}
                  onClick={() => {
                    setError('');
                    setSuccess('');
                    setSelectedId(assignment.id);
                  }}>
                  Review
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {selected && (
        <Modal isOpen onClose={() => setSelectedId(null)} title={selected.team?.name ?? 'Review committee results'}
          subtitle={[selected.assignment.committeeName, evaluation?.name].filter(Boolean).join(' · ')} maxWidth="960px">
          <div className="eval-form">
            {error && <p className="form-error-alert" role="alert">{error}</p>}
            {evaluation && rows.length ? (
              <ResultsSheet evaluations={[evaluation]} owners={state.criterionOwners} rows={rows} />
            ) : <p className="compact-empty">Committee grades are unavailable for review.</p>}
            <div className="modal-actions">
              <button type="button" className="btn btn-secondary" onClick={() => setSelectedId(null)}>Close</button>
              <button type="button" className="btn btn-primary"
                disabled={!rows.length || rows.some(({ score }) => score === null)} onClick={approve}>
                {selected.assignment.approvalHistory.length ? 'Approve Revised Results' : 'Approve Results'}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
