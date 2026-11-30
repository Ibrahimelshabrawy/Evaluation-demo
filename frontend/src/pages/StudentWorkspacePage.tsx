import React from 'react';
import { useEvaluationStore } from '../context/EvaluationContext';
import { Badge } from '../components/common/Badge';
import { GraduationCap, Lock } from 'lucide-react';
import {
  formatScoreDisplay,
  resolveCriterionOwner,
} from '../utils/committeeCalculations';

interface StudentWorkspacePageProps {
  studentId: string;
}

export const StudentWorkspacePage: React.FC<StudentWorkspacePageProps> = ({
  studentId,
}) => {
  const { state } = useEvaluationStore();

  const team = state.teams.find((t) =>
    t.students.some((s) => s.id === studentId),
  );
  const student = team?.students.find((s) => s.id === studentId);

  if (!team || !student) {
    return (
      <main className="portal-main">
        <div className="empty-state">
          <h3>Student record not found</h3>
        </div>
      </main>
    );
  }

  return (
    <main className="portal-main">
      <div className="portal-identity-strip">
        <div className="portal-identity-left">
          <div className="portal-avatar-lg">{student.name.charAt(0)}</div>
          <div>
            <h1 className="page-title">{student.name}</h1>
            <div className="portal-member-meta">
              <span className="student-id-code">{student.studentId}</span>
              <span>•</span>
              <span>
                <GraduationCap size={13} /> {team.name}
              </span>
              {team.projectTitle && (
                <>
                  <span>•</span>
                  <span>{team.projectTitle}</span>
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="info-banner-subtle mb-4">
        <Lock size={15} />
        <span>
          Only official Doctor grades and doctor-approved External Committee marks are displayed here.
        </span>
      </div>

      <div className="assignments-list">
        {state.evaluations.map((ev) => {
          const sortedCriteria = [...ev.criteria].sort((a, b) => a.order - b.order);
          const totalMax = sortedCriteria.reduce((s, c) => s + c.maxScore, 0);
          let earned = 0;
          let hasAny = false;

          return (
            <section key={ev.id} className="structured-panel">
              <div className="structured-panel-header">
                <div>
                  <h2 className="panel-title">{ev.name}</h2>
                  <p className="panel-subtitle">
                    {ev.period} • Maximum Score: {formatScoreDisplay(totalMax)} pts
                  </p>
                </div>
              </div>

              <div className="table-responsive">
                <table className="mini-progress-table">
                  <thead>
                    <tr>
                      <th>Criterion</th>
                      <th>Evaluator</th>
                      <th className="text-center">Max Score</th>
                      <th className="text-center">Official Score</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sortedCriteria.map((crit) => {
                      const owner = resolveCriterionOwner(crit, state.criterionOwners);
                      const score = state.officialScores[student.id]?.[crit.id];
                      if (typeof score === 'number') {
                        earned += score;
                        hasAny = true;
                      }
                      return (
                        <tr key={crit.id}>
                          <td>
                            <strong>{crit.name}</strong>
                          </td>
                          <td>
                            <Badge
                              variant={
                                owner === 'external_committee' ? 'primary' : 'neutral'
                              }
                            >
                              {owner === 'external_committee'
                                ? 'External Committee'
                                : 'Doctor'}
                            </Badge>
                          </td>
                          <td className="text-center">{formatScoreDisplay(crit.maxScore)}</td>
                          <td className="text-center">
                            {typeof score === 'number' ? (
                              <span className="avg-score-pill">
                                {formatScoreDisplay(score)}
                              </span>
                            ) : (
                              <span className="text-muted">Pending</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                    <tr>
                      <td colSpan={2}>
                        <strong>Official Total</strong>
                      </td>
                      <td className="text-center">
                        <strong>{formatScoreDisplay(totalMax)}</strong>
                      </td>
                      <td className="text-center">
                        <span className="total-score-badge scored">
                          {hasAny ? formatScoreDisplay(earned) : '—'}
                        </span>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </section>
          );
        })}
      </div>
    </main>
  );
};
