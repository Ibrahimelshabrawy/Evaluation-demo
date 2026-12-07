import { useState } from 'react';
import { useEvaluationStore } from '../context/EvaluationContext';
import { StudentMaterials } from '../components/evaluation/StudentMaterials';
import { formatScoreDisplay, resolveCriterionOwner } from '../utils/committeeCalculations';

export function StudentWorkspacePage({ studentId, view }: {
  studentId: string;
  view: 'materials' | 'results';
}) {
  const { state } = useEvaluationStore();
  const [evaluationId, setEvaluationId] = useState('');
  const team = state.teams.find(({ students }) => students.some(({ id }) => id === studentId));
  const student = team?.students.find(({ id }) => id === studentId);
  const evaluation = state.evaluations.find(({ id }) => id === evaluationId) ?? state.evaluations[0];
  const title = view === 'materials' ? 'Required Materials' : 'Results';

  if (!team || !student) {
    return <div className="page-container"><h1 className="page-title">{title}</h1><p>Student record not found.</p></div>;
  }

  const criteria = [...(evaluation?.criteria ?? [])].sort((a, b) => a.order - b.order);
  const scores = state.officialScores[student.id] ?? {};
  const graded = criteria.filter(({ id }) => typeof scores[id] === 'number');
  const earned = graded.reduce((sum, { id }) => sum + scores[id], 0);
  const totalMax = criteria.reduce((sum, { maxScore }) => sum + maxScore, 0);

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h1 className="page-title">{title}</h1>
          <p className="page-description">
            {view === 'materials' ? [team.name, team.projectTitle].filter(Boolean).join(' · ')
              : [student.name, student.studentId, team.name].join(' · ')}
          </p>
        </div>
      </div>
      {view === 'materials' ? (
        <StudentMaterials key={team.id} teamId={team.id} />
      ) : evaluation ? (
        <>
          <div className="results-toolbar">
            <label className="results-field">
              <span className="form-label">Evaluation</span>
              <select className="form-input" value={evaluation.id} onChange={(event) => setEvaluationId(event.target.value)}>
                {state.evaluations.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
              </select>
            </label>
          </div>
          <p className="tiny-hint mb-3">Committee scores appear once approved.</p>
          <div className="table-responsive" role="region" aria-label={evaluation.name + ' official grades'} tabIndex={0}>
            <table className="mini-progress-table">
              <thead>
                <tr>
                  <th scope="col">Criterion</th>
                  <th scope="col">Evaluator</th>
                  <th scope="col" className="text-center">Max Score</th>
                  <th scope="col" className="text-center">Official Score</th>
                </tr>
              </thead>
              <tbody>
                {criteria.map((criterion) => (
                  <tr key={criterion.id}>
                    <th scope="row">{criterion.name}</th>
                    <td>{resolveCriterionOwner(criterion, state.criterionOwners) === 'external_committee' ? 'External Committee' : 'Doctor'}</td>
                    <td className="text-center">{formatScoreDisplay(criterion.maxScore)}</td>
                    <td className="text-center">{typeof scores[criterion.id] === 'number'
                      ? formatScoreDisplay(scores[criterion.id]) : 'Pending'}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <th scope="row" colSpan={2}>Official Total</th>
                  <td className="text-center"><strong>{formatScoreDisplay(totalMax)}</strong></td>
                  <td className="text-center"><strong>{graded.length ? formatScoreDisplay(earned) : '—'}</strong></td>
                </tr>
              </tfoot>
            </table>
          </div>
        </>
      ) : <p className="compact-empty">No evaluations available.</p>}
    </div>
  );
}
