import React from 'react';
import { useEvaluationStore } from '../context/EvaluationContext';
import { Badge } from '../components/common/Badge';
import { ArrowRight } from 'lucide-react';
import { getAssignmentProgress } from '../utils/committeeCalculations';
import { NavTab } from '../components/layout/Sidebar';

interface OverviewPageProps {
  onNavigateTab: (tab: NavTab) => void;
}

export const OverviewPage: React.FC<OverviewPageProps> = ({ onNavigateTab }) => {
  const { state } = useEvaluationStore();

  const readyToApprove = state.assignments.filter(
    (a) => a.status === 'ready_for_approval',
  );
  const inProgressAssignments = state.assignments.filter(
    (a) => a.status === 'pending_submissions',
  );

  const pendingMemberCount = inProgressAssignments.reduce((sum, assign) => {
    const prog = getAssignmentProgress(assign, state.submissions);
    return sum + (prog.requiredCount - prog.submittedCount);
  }, 0);

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h1 className="page-title">Overview</h1>
          <p className="page-description">
            High-level status of active evaluations, committee progress, and results awaiting approval.
          </p>
        </div>
      </div>

      <div className="overview-metrics-strip overview-metrics-4">
        <div className="strip-metric">
          <span className="strip-label">Active Evaluations</span>
          <span className="strip-value">{state.evaluations.length}</span>
        </div>
        <div className="strip-metric">
          <span className="strip-label">Committee Assignments</span>
          <span className="strip-value">{state.assignments.length}</span>
        </div>
        <div className="strip-metric">
          <span className="strip-label">Pending Member Submissions</span>
          <span className="strip-value">{pendingMemberCount}</span>
        </div>
        <div className="strip-metric">
          <span className="strip-label">Results Awaiting Approval</span>
          <span className="strip-value">{readyToApprove.length}</span>
        </div>
      </div>

      <section className="structured-panel">
        <div className="structured-panel-header">
          <div>
            <h2 className="panel-title">Committee Progress Summary</h2>
            <p className="panel-subtitle">
              Current external committee assignments and their review state.
            </p>
          </div>
          <div className="inline-action-pair">
            <button
              type="button"
              className="text-action-link"
              onClick={() => onNavigateTab('assignments')}
            >
              Committee Assignments →
            </button>
            <button
              type="button"
              className="text-action-link"
              onClick={() => onNavigateTab('results')}
            >
              Results →
            </button>
          </div>
        </div>

        {state.assignments.length === 0 ? (
          <div className="compact-empty">
            No committee assignments yet.{' '}
            <button
              type="button"
              className="text-action-link"
              onClick={() => onNavigateTab('assignments')}
            >
              Assign an evaluation
            </button>
            .
          </div>
        ) : (
          <div className="structured-list">
            {state.assignments.map((assign) => {
              const team = state.teams.find((t) => t.id === assign.teamId);
              const evaluation = state.evaluations.find(
                (e) => e.id === assign.evaluationId,
              );
              const progress = getAssignmentProgress(assign, state.submissions);
              const targetTab: NavTab =
                assign.status === 'ready_for_approval' || assign.status === 'approved'
                  ? 'results'
                  : 'assignments';

              return (
                <div key={assign.id} className="structured-list-row">
                  <div className="row-main">
                    <div className="row-title-line">
                      <strong>{team?.name}</strong>
                      <span className="text-muted">•</span>
                      <span>{evaluation?.name}</span>
                      <span className="text-muted">•</span>
                      <span>{assign.committeeName}</span>
                    </div>
                    <div className="row-sub-line">
                      <span>
                        {progress.submittedCount}/{progress.requiredCount} members submitted
                      </span>
                      <span>•</span>
                      <span>{assign.studentIds.length} students</span>
                    </div>
                  </div>

                  <div className="row-actions">
                    <Badge
                      variant={
                        assign.status === 'approved'
                          ? 'success'
                          : assign.status === 'ready_for_approval'
                            ? 'warning'
                            : 'primary'
                      }
                    >
                      {assign.status === 'approved'
                        ? 'Approved'
                        : assign.status === 'ready_for_approval'
                          ? 'Awaiting Approval'
                          : 'Pending Submissions'}
                    </Badge>
                    <button
                      type="button"
                      className="text-action-link"
                      onClick={() => onNavigateTab(targetTab)}
                    >
                      {targetTab === 'results' ? 'Review in Results' : 'Track in Assignments'}{' '}
                      <ArrowRight size={12} style={{ display: 'inline' }} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
