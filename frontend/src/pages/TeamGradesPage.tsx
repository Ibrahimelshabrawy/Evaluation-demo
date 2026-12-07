import { ArrowLeft } from 'lucide-react';
import { DynamicEvaluationTable } from '../components/evaluation/DynamicEvaluationTable';
import { ResultsTeamSelect } from '../components/evaluation/ResultsTeamSelect';
import { useEvaluationStore } from '../context/EvaluationContext';

export function TeamGradesPage({ evaluationId, teamId, onSelectEvaluation, onSelectTeam }: {
  evaluationId: string;
  teamId: string;
  onSelectEvaluation: (id: string) => void;
  onSelectTeam: (id: string) => void;
}) {
  const { state, getTeamEvaluation } = useEvaluationStore();
  const evaluation = state.evaluations.find(({ id }) => id === evaluationId) ?? state.evaluations[0];
  const team = state.teams.find(({ id }) => id === teamId) ?? state.teams[0];
  const teamEvaluation = team && evaluation && getTeamEvaluation(team.id, evaluation.id);
  const assignments = state.assignments.filter((assignment) =>
    assignment.teamId === team?.id && assignment.evaluationId === evaluation?.id,
  );

  return (
    <div className="page-container">
      <a className="back-link-btn mb-3" href="#results">
        <ArrowLeft size={15} aria-hidden="true" /> Results
      </a>
      <div className="page-header">
        <div>
          <h1 className="page-title">Enter Team Grades</h1>
          <p className="page-description">Enter and save grades for criteria assigned to doctors.</p>
        </div>
      </div>
      <div className="results-toolbar">
        <label className="results-field">
          <span className="form-label">Evaluation</span>
          <select className="form-input" value={evaluation?.id ?? ''} onChange={(event) => onSelectEvaluation(event.target.value)}>
            {!evaluation && <option value="">No evaluations available</option>}
            {state.evaluations.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
          </select>
        </label>
        <ResultsTeamSelect teams={state.teams} teamId={team?.id} onSelect={onSelectTeam} />
      </div>
      {teamEvaluation ? (
        <>
          {teamEvaluation.team.supervisingDoctors.length > 0 && (
            <p className="tiny-hint mb-3">Supervisors · {teamEvaluation.team.supervisingDoctors.join(', ')}</p>
          )}
          <DynamicEvaluationTable key={teamEvaluation.evaluation.id + '/' + teamEvaluation.team.id}
            teamId={teamEvaluation.team.id} teamName={teamEvaluation.team.name}
            evaluationId={teamEvaluation.evaluation.id} evaluationName={teamEvaluation.evaluation.name}
            criteria={teamEvaluation.evaluation.criteria} initialStudents={teamEvaluation.students}
            teamAssignments={assignments} />
        </>
      ) : <p className="compact-empty">A team and evaluation are required to enter grades.</p>}
    </div>
  );
}
