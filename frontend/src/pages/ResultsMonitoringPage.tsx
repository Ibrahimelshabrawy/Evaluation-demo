import React, { useMemo, useState } from 'react';
import { useEvaluationStore } from '../context/EvaluationContext';
import { Badge } from '../components/common/Badge';
import { CheckCircle2, Lock, Filter, AlertCircle } from 'lucide-react';
import {
  calculateAssignmentAverages,
  formatScoreDisplay,
  getAssignmentProgress,
  resolveCriterionOwner,
} from '../utils/committeeCalculations';

type StatusFilter =
  | 'all'
  | 'pending'
  | 'partial'
  | 'ready_for_approval'
  | 'approved'
  | 'doctor_graded';

export const ResultsMonitoringPage: React.FC = () => {
  const { state, approveCommitteeAssignment } = useEvaluationStore();

  const [evalFilter, setEvalFilter] = useState<string>('all');
  const [committeeFilter, setCommitteeFilter] = useState<string>('all');
  const [teamFilter, setTeamFilter] = useState<string>('all');
  const [studentFilter, setStudentFilter] = useState<string>('all');
  const [criterionFilter, setCriterionFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  const allStudents = useMemo(
    () => state.teams.flatMap((t) => t.students),
    [state.teams],
  );

  const allCriteria = useMemo(
    () => state.evaluations.flatMap((e) => e.criteria),
    [state.evaluations],
  );

  // Build unified results rows covering External Committee assignments AND Doctor-owned scores
  const monitoringRows = useMemo(() => {
    const rows: Array<{
      key: string;
      assignmentId?: string;
      evaluationId: string;
      evaluationName: string;
      committeeId?: string;
      evaluatorLabel: string;
      ownerType: 'doctor' | 'external_committee';
      teamId: string;
      teamName: string;
      studentId: string;
      studentName: string;
      studentCode: string;
      criterionId: string;
      criterionName: string;
      criterionMax: number;
      progressLabel: string;
      rowState: 'pending' | 'partial' | 'ready_for_approval' | 'approved' | 'doctor_graded';
      memberScores: Array<{ memberName: string; score: number | null }>;
      officialOrAvgScore: number | null;
    }> = [];

    // 1. Committee assignment rows (with member scores, averages, approval status)
    const coveredPairs = new Set<string>();
    state.assignments.forEach((assign) => {
      const evaluation = state.evaluations.find((e) => e.id === assign.evaluationId);
      const team = state.teams.find((t) => t.id === assign.teamId);
      if (!evaluation || !team) return;

      const progress = getAssignmentProgress(assign, state.submissions);
      const averages = calculateAssignmentAverages(assign, state.submissions);

      const rowState: 'pending' | 'partial' | 'ready_for_approval' | 'approved' =
        assign.status === 'approved'
          ? 'approved'
          : assign.status === 'ready_for_approval'
            ? 'ready_for_approval'
            : progress.submittedCount > 0
              ? 'partial'
              : 'pending';

      const assignStudents = team.students.filter((s) =>
        assign.studentIds.includes(s.id),
      );
      const assignCriteria = evaluation.criteria.filter((c) =>
        assign.criterionIds.includes(c.id),
      );

      assignStudents.forEach((stu) => {
        assignCriteria.forEach((crit) => {
          coveredPairs.add(`${stu.id}::${crit.id}`);
          const memberScores = assign.assignedMembers.map((m) => {
            const sub = progress.submissionsByMemberEmail[m.email.toLowerCase()];
            const val = sub?.scores?.[stu.id]?.[crit.id];
            return {
              memberName: m.name,
              score: typeof val === 'number' ? val : null,
            };
          });

          rows.push({
            key: `${assign.id}-${stu.id}-${crit.id}`,
            assignmentId: assign.id,
            evaluationId: evaluation.id,
            evaluationName: evaluation.name,
            committeeId: assign.committeeId,
            evaluatorLabel: assign.committeeName,
            ownerType: 'external_committee',
            teamId: team.id,
            teamName: team.name,
            studentId: stu.id,
            studentName: stu.name,
            studentCode: stu.studentId,
            criterionId: crit.id,
            criterionName: crit.name,
            criterionMax: crit.maxScore,
            progressLabel: `${progress.submittedCount}/${progress.requiredCount} submitted`,
            rowState,
            memberScores,
            officialOrAvgScore: averages?.[stu.id]?.[crit.id] ?? null,
          });
        });
      });
    });

    // 2. Doctor-owned criterion rows (where Doctor score exists or criterion is Doctor-owned)
    state.evaluations.forEach((ev) => {
      ev.criteria.forEach((crit) => {
        const owner = resolveCriterionOwner(crit, state.criterionOwners);
        if (owner !== 'doctor') return;
        state.teams.forEach((team) => {
          team.students.forEach((stu) => {
            if (coveredPairs.has(`${stu.id}::${crit.id}`)) return;
            const score = state.officialScores[stu.id]?.[crit.id];
            rows.push({
              key: `doc-${ev.id}-${stu.id}-${crit.id}`,
              evaluationId: ev.id,
              evaluationName: ev.name,
              evaluatorLabel: 'Doctor',
              ownerType: 'doctor',
              teamId: team.id,
              teamName: team.name,
              studentId: stu.id,
              studentName: stu.name,
              studentCode: stu.studentId,
              criterionId: crit.id,
              criterionName: crit.name,
              criterionMax: crit.maxScore,
              progressLabel: typeof score === 'number' ? 'Scored' : 'Not entered',
              rowState: typeof score === 'number' ? 'doctor_graded' : 'pending',
              memberScores: [],
              officialOrAvgScore: typeof score === 'number' ? score : null,
            });
          });
        });
      });
    });

    return rows;
  }, [
    state.assignments,
    state.evaluations,
    state.teams,
    state.submissions,
    state.criterionOwners,
    state.officialScores,
  ]);

  const filteredRows = useMemo(() => {
    return monitoringRows.filter((r) => {
      if (evalFilter !== 'all' && r.evaluationId !== evalFilter) return false;
      if (committeeFilter !== 'all' && r.committeeId !== committeeFilter) return false;
      if (teamFilter !== 'all' && r.teamId !== teamFilter) return false;
      if (studentFilter !== 'all' && r.studentId !== studentFilter) return false;
      if (criterionFilter !== 'all' && r.criterionId !== criterionFilter) return false;
      if (statusFilter !== 'all' && r.rowState !== statusFilter) return false;
      return true;
    });
  }, [
    monitoringRows,
    evalFilter,
    committeeFilter,
    teamFilter,
    studentFilter,
    criterionFilter,
    statusFilter,
  ]);

  const readyAssignments = state.assignments.filter(
    (a) => a.status === 'ready_for_approval',
  );

  const handleApprove = (assignmentId: string, label: string) => {
    setActionError(null);
    setActionSuccess(null);
    try {
      approveCommitteeAssignment(assignmentId);
      setActionSuccess(
        `Approved and merged official committee results for ${label}.`,
      );
    } catch (err: unknown) {
      setActionError(err instanceof Error ? err.message : 'Approval failed.');
    }
  };

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h1 className="page-title">Results</h1>
          <p className="page-description">
            Inspect Doctor and External Committee scores, individual member submissions, per-student averages, and approve completed results.
          </p>
        </div>
      </div>

      {actionError && (
        <div className="form-error-alert mb-3">
          <AlertCircle size={16} />
          <span>{actionError}</span>
        </div>
      )}
      {actionSuccess && (
        <div className="form-success-alert mb-3">
          <CheckCircle2 size={16} />
          <span>{actionSuccess}</span>
        </div>
      )}

      {/* Results Awaiting Approval */}
      {readyAssignments.length > 0 && (
        <section className="structured-panel mb-4">
          <div className="structured-panel-header">
            <div>
              <h2 className="panel-title">
                Results Awaiting Approval ({readyAssignments.length})
              </h2>
              <p className="panel-subtitle">
                All required committee members have submitted scores. Approve to merge averages into official student grades.
              </p>
            </div>
          </div>

          <div className="structured-list">
            {readyAssignments.map((assign) => {
              const team = state.teams.find((t) => t.id === assign.teamId);
              const ev = state.evaluations.find((e) => e.id === assign.evaluationId);
              const label = `${assign.committeeName} (${team?.name} — ${ev?.name})`;
              return (
                <div key={assign.id} className="structured-list-row">
                  <div className="row-main">
                    <div className="row-title-line">
                      <strong>{assign.committeeName}</strong>
                      <span>→</span>
                      <span>{team?.name}</span>
                      <Badge variant="neutral">{ev?.name}</Badge>
                    </div>
                    <div className="row-sub-line">
                      <span>
                        {assign.assignedMembers.length}/{assign.assignedMembers.length}{' '}
                        submitted • {assign.studentIds.length} students
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => handleApprove(assign.id, label)}
                  >
                    <CheckCircle2 size={14} />
                    <span>Approve Results</span>
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Filters & Unified Results Table */}
      <section className="structured-panel">
        <div className="results-filter-bar">
          <div className="filter-heading">
            <Filter size={14} />
            <span>Filter Results</span>
          </div>
          <div className="filter-controls-grid">
            <select
              className="form-input"
              value={evalFilter}
              onChange={(e) => setEvalFilter(e.target.value)}
              aria-label="Filter by evaluation"
            >
              <option value="all">All Evaluations</option>
              {state.evaluations.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.name}
                </option>
              ))}
            </select>

            <select
              className="form-input"
              value={committeeFilter}
              onChange={(e) => setCommitteeFilter(e.target.value)}
              aria-label="Filter by committee"
            >
              <option value="all">All Evaluators</option>
              {state.committees.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>

            <select
              className="form-input"
              value={teamFilter}
              onChange={(e) => setTeamFilter(e.target.value)}
              aria-label="Filter by team"
            >
              <option value="all">All Teams</option>
              {state.teams.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>

            <select
              className="form-input"
              value={studentFilter}
              onChange={(e) => setStudentFilter(e.target.value)}
              aria-label="Filter by student"
            >
              <option value="all">All Students</option>
              {allStudents.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.studentId})
                </option>
              ))}
            </select>

            <select
              className="form-input"
              value={criterionFilter}
              onChange={(e) => setCriterionFilter(e.target.value)}
              aria-label="Filter by criterion"
            >
              <option value="all">All Criteria</option>
              {allCriteria.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>

            <select
              className="form-input"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
              aria-label="Filter by status"
            >
              <option value="all">All Statuses</option>
              <option value="ready_for_approval">Awaiting Approval</option>
              <option value="partial">Partially Completed</option>
              <option value="pending">Pending</option>
              <option value="approved">Approved</option>
              <option value="doctor_graded">Doctor Graded</option>
            </select>
          </div>
        </div>

        <div className="table-responsive">
          <table className="evaluation-table">
            <thead>
              <tr>
                <th>Student</th>
                <th>Evaluation / Team</th>
                <th>Criterion</th>
                <th>Evaluator</th>
                <th>Member Scores</th>
                <th className="text-center">Result / Avg</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="empty-table-cell">
                    No results match the selected filters.
                  </td>
                </tr>
              ) : (
                filteredRows.map((row) => (
                  <tr key={row.key} className="table-row">
                    <td>
                      <div className="student-name-wrap">
                        <span className="student-avatar-letter">
                          {row.studentName.charAt(0)}
                        </span>
                        <div>
                          <div className="student-fullname">{row.studentName}</div>
                          <span className="student-id-code">{row.studentCode}</span>
                        </div>
                      </div>
                    </td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{row.teamName}</div>
                      <div className="tiny-hint">{row.evaluationName}</div>
                    </td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{row.criterionName}</div>
                      <div className="tiny-hint">
                        Max: {formatScoreDisplay(row.criterionMax)} pts
                      </div>
                    </td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{row.evaluatorLabel}</div>
                      <div className="tiny-hint">{row.progressLabel}</div>
                    </td>
                    <td>
                      {row.ownerType === 'doctor' ? (
                        <span className="tiny-hint">Direct Doctor score</span>
                      ) : (
                        <div className="member-scores-inline">
                          {row.memberScores.map((ms, idx) => (
                            <span
                              key={idx}
                              className={`member-score-chip ${ms.score === null ? 'missing' : ''}`}
                            >
                              {ms.memberName.replace(/^Dr\.\s*/i, '')}:{' '}
                              <strong>
                                {ms.score === null
                                  ? 'Pending'
                                  : formatScoreDisplay(ms.score)}
                              </strong>
                            </span>
                          ))}
                        </div>
                      )}
                    </td>
                    <td className="text-center">
                      {row.officialOrAvgScore !== null ? (
                        <span className="avg-score-pill">
                          {formatScoreDisplay(row.officialOrAvgScore)}
                        </span>
                      ) : (
                        <span className="text-muted">Pending</span>
                      )}
                    </td>
                    <td>
                      {row.rowState === 'approved' ? (
                        <Badge variant="success">
                          <Lock size={10} style={{ marginRight: 4 }} />
                          Approved
                        </Badge>
                      ) : row.rowState === 'ready_for_approval' ? (
                        <Badge variant="warning">Awaiting Approval</Badge>
                      ) : row.rowState === 'partial' ? (
                        <Badge variant="primary">Partial</Badge>
                      ) : row.rowState === 'doctor_graded' ? (
                        <Badge variant="success">Doctor Graded</Badge>
                      ) : (
                        <Badge variant="neutral">Pending</Badge>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
