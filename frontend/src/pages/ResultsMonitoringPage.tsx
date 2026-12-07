import { useState } from 'react';
import { useEvaluationStore } from '../context/EvaluationContext';
import { CombineEvaluationModal, getCombinedResultStatus } from '../components/evaluation/CombinedEvaluations';
import { Pencil, Plus } from 'lucide-react';
import { ResultsSheet } from '../components/evaluation/ResultsSheet';
import { ResultsTeamSelect } from '../components/evaluation/ResultsTeamSelect';
import {
  calculateAssignmentAverages,
  getAssignmentProgress,
} from '../utils/committeeCalculations';
import {
  calculateCombinedResults,
  DEMO_COHORT_ID,
  getCombinedSources,
  getStudentEvaluationGrades,
} from '../utils/combinedEvaluations';

export function ResultsMonitoringPage({
  resultId,
  onSelectResult,
  teamId,
  onSelectTeam,
}: {
  resultId: string;
  onSelectResult: (id: string) => void;
  teamId: string;
  onSelectTeam: (id: string) => void;
}) {
  const { state, canManageCombinedEvaluations, approveCombinedEvaluation } = useEvaluationStore();
  const [combining, setCombining] = useState(false);
  const [notice, setNotice] = useState<{ message: string; fails?: boolean } | null>(null);
  const combined = state.combinedEvaluations.find(({ id }) => id === resultId);
  const evaluation = combined ? undefined : state.evaluations.find(({ id }) => id === resultId) ?? state.evaluations[0];
  const cohortId = combined?.cohortId ?? evaluation?.cohortId ?? DEMO_COHORT_ID;
  const teams = state.teams.filter((team) => (team.cohortId ?? DEMO_COHORT_ID) === cohortId);
  const selectedTeam = teams.find(({ id }) => id === teamId) ?? teams[0];
  const students = [...(selectedTeam?.students ?? [])].sort((a, b) => a.studentId.localeCompare(b.studentId));
  const evaluations = combined ? getCombinedSources(state, combined.sourceEvaluationIds) : evaluation ? [evaluation] : [];
  const teamAssignments = state.assignments.filter((assignment) => assignment.teamId === selectedTeam?.id);
  const assignmentDetails = teamAssignments.filter((assignment) => assignment.evaluationId === evaluation?.id).map((assignment) => ({
    assignment,
    progress: getAssignmentProgress(assignment, state.submissions),
    average: assignment.status === 'ready_for_approval' ? calculateAssignmentAverages(assignment, state.submissions) : null,
  }));

  const rows = combined
    ? calculateCombinedResults(state, combined, students).map((row) => ({ ...row, status: getCombinedResultStatus(row) }))
    : students.flatMap((student) => {
      if (!evaluation) return [];
      const grade = getStudentEvaluationGrades(evaluation, state.officialScores[student.id]);
      const committeeDetails = new Map(assignmentDetails.flatMap(({ assignment, progress, average }) => {
        if (!assignment.studentIds.includes(student.id)) return [];
        const note = assignment.status === 'approved' ? 'Approved'
          : assignment.status === 'ready_for_approval'
            ? assignment.approvalHistory.length ? 'Awaiting review' : 'Awaiting approval'
            : 'Pending submissions';
        return assignment.criterionIds.map((criterionId) => [criterionId, {
          note,
          previewScore: average?.[student.id]?.[criterionId],
          members: assignment.assignedMembers.map((member) => ({
            id: member.id,
            name: member.name,
            score: progress.submissionsByMemberEmail[member.email.toLowerCase()]?.scores[student.id]?.[criterionId] ?? null,
          })),
        }] as const);
      }));
      return [{ student, sourceGrades: [grade], score: grade.score, committeeDetails }];
    });

  const canApproveCombined = combined && canManageCombinedEvaluations &&
    calculateCombinedResults(state, combined).some(({ score, approval, needsReview }) =>
      score !== null && (!approval || needsReview),
    );

  const approve = (save: () => void, message: string) => {
    try {
      save();
      setNotice({ message });
    } catch (error) {
      setNotice({ message: error instanceof Error ? error.message : 'Approval failed.', fails: true });
    }
  };

  const title = combined?.name ?? evaluation?.name;
  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h1 className="page-title">Results</h1>
          <p className="page-description">View and export student grades for individual and combined evaluations.</p>
        </div>
        <div className="page-header-actions">
          {canManageCombinedEvaluations && (
            <button type="button" className="btn btn-secondary" onClick={() => setCombining(true)}>
              <Plus size={15} aria-hidden="true" /> Combine Evaluations
            </button>
          )}
          <a className="btn btn-primary" href="#results/grades">
            <Pencil size={14} aria-hidden="true" /> Enter Team Grades
          </a>
        </div>
      </div>

      <ResultsSheet evaluations={evaluations} owners={state.criterionOwners} rows={rows} combined={Boolean(combined)}
        exportName={selectedTeam && title ? selectedTeam.name + ' - ' + title : undefined}
        controls={
          <>
            <label className="results-field">
              <span className="form-label">Evaluation</span>
              <select className="form-input" value={combined?.id ?? evaluation?.id ?? ''} onChange={(event) => {
                setNotice(null);
                onSelectResult(event.target.value);
              }}>
                {!state.evaluations.length && !state.combinedEvaluations.length && <option value="">No evaluations available</option>}
                {state.evaluations.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                {state.combinedEvaluations.length > 0 && (
                  <optgroup label="Combined evaluations">
                    {state.combinedEvaluations.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                  </optgroup>
                )}
              </select>
            </label>
            <ResultsTeamSelect teams={teams} teamId={selectedTeam?.id} onSelect={(id) => {
              setNotice(null);
              onSelectTeam(id);
            }} />
          </>
        } />

      {notice && <p className={notice.fails ? 'form-error-alert mt-2' : 'form-success-alert mt-2'}
        role={notice.fails ? 'alert' : 'status'}>{notice.message}</p>}
      {combined && canApproveCombined && (
        <div className="results-approvals">
          <button type="button" className="btn btn-secondary"
            onClick={() => approve(() => approveCombinedEvaluation(combined.id), 'Complete combined results approved.')}>
            Approve Complete Results for All Teams
          </button>
        </div>
      )}
      {combining && (
        <CombineEvaluationModal onClose={() => setCombining(false)} onSaved={(id) => {
          setCombining(false);
          setNotice(null);
          onSelectResult(id);
        }} />
      )}
    </div>
  );
}
