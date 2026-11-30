import React, { useEffect, useMemo, useState } from 'react';
import { useEvaluationStore } from '../context/EvaluationContext';
import { Badge } from '../components/common/Badge';
import { Modal } from '../components/common/Modal';
import {
  Send,
  Mail,
  MoreHorizontal,
  AlertCircle,
  CheckCircle2,
  PlusCircle,
} from 'lucide-react';
import {
  formatScoreDisplay,
  getAssignmentProgress,
  resolveCriterionOwner,
} from '../utils/committeeCalculations';

interface CommitteeAssignmentsPageProps {
  initialEvaluationId?: string | null;
  onGoToEvaluations: () => void;
  onGoToCommittees: () => void;
  onOpenEmailInMailbox: (
    recipientEmail: string,
    folder?: 'inbox' | 'sent',
    emailId?: string,
  ) => void;
}

export const CommitteeAssignmentsPage: React.FC<CommitteeAssignmentsPageProps> = ({
  initialEvaluationId,
  onGoToEvaluations,
  onGoToCommittees,
  onOpenEmailInMailbox,
}) => {
  const {
    state,
    getTeamMaterials,
    approveTeamMaterials,
    createCommitteeAssignment,
    resendInvitationEmail,
    expireAccessLink,
    revokeAccessLink,
    reissueAccessLink,
  } = useEvaluationStore();

  const evaluationsWithCommittee = useMemo(
    () =>
      state.evaluations.filter((ev) =>
        ev.criteria.some(
          (c) => resolveCriterionOwner(c, state.criterionOwners) === 'external_committee',
        ),
      ),
    [state.evaluations, state.criterionOwners],
  );

  const [isAssignModalOpen, setIsAssignModalOpen] = useState(false);
  const [selectedEvalId, setSelectedEvalId] = useState<string>(
    initialEvaluationId || evaluationsWithCommittee[0]?.id || '',
  );
  const [selectedTeamId, setSelectedTeamId] = useState<string>(
    state.teams[0]?.id || '',
  );
  const [selectedCommitteeId, setSelectedCommitteeId] = useState<string>(
    state.committees[0]?.id || '',
  );
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [selectedCriterionIds, setSelectedCriterionIds] = useState<string[]>([]);
  const [deadline, setDeadline] = useState<string>(() =>
    new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
  );

  const [focusedAssignmentId, setFocusedAssignmentId] = useState<string | null>(
    state.assignments[0]?.id || null,
  );
  const [openMenuKey, setOpenMenuKey] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [pageNotice, setPageNotice] = useState<string | null>(null);

  useEffect(() => {
    if (initialEvaluationId) {
      setSelectedEvalId(initialEvaluationId);
    }
  }, [initialEvaluationId]);

  useEffect(() => {
    const closeMenu = () => setOpenMenuKey(null);
    window.addEventListener('click', closeMenu);
    return () => window.removeEventListener('click', closeMenu);
  }, []);

  const selectedEvaluation = state.evaluations.find((e) => e.id === selectedEvalId);
  const selectedTeam = state.teams.find((t) => t.id === selectedTeamId);
  const selectedCommittee = state.committees.find((c) => c.id === selectedCommitteeId);

  const committeeCriteria = useMemo(
    () =>
      (selectedEvaluation?.criteria || []).filter(
        (c) => resolveCriterionOwner(c, state.criterionOwners) === 'external_committee',
      ),
    [selectedEvaluation, state.criterionOwners],
  );

  useEffect(() => {
    if (selectedTeam) {
      setSelectedStudentIds(selectedTeam.students.map((s) => s.id));
    }
  }, [selectedTeam]);

  useEffect(() => {
    setSelectedCriterionIds(committeeCriteria.map((c) => c.id));
  }, [committeeCriteria]);

  const materials =
    selectedTeam && selectedEvaluation
      ? getTeamMaterials(selectedTeam.id, selectedEvaluation.id)
      : null;

  const openAssignModal = () => {
    setFormError(null);
    if (!selectedEvalId && evaluationsWithCommittee[0]) {
      setSelectedEvalId(evaluationsWithCommittee[0].id);
    }
    if (!selectedCommitteeId && state.committees[0]) {
      setSelectedCommitteeId(state.committees[0].id);
    }
    setIsAssignModalOpen(true);
  };

  const handleSendAssignment = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setPageNotice(null);
    if (!selectedEvaluation || !selectedTeam || !selectedCommittee) {
      setFormError('Select an evaluation, team, and committee.');
      return;
    }

    try {
      const result = createCommitteeAssignment({
        evaluationId: selectedEvaluation.id,
        teamId: selectedTeam.id,
        studentIds: selectedStudentIds,
        criterionIds: selectedCriterionIds,
        committeeId: selectedCommittee.id,
        deadline: deadline || undefined,
      });

      setFocusedAssignmentId(result.assignment.id);
      setIsAssignModalOpen(false);
      setPageNotice(
        result.reusedExisting
          ? `Selected existing matching assignment for ${result.assignment.committeeName}.`
          : `Sent evaluation form to ${result.assignment.committeeName} (${result.emails.length} invitation emails delivered).`,
      );
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : 'Failed to send assignment.');
    }
  };

  const buildMagicLinkUrl = (token: string) => {
    if (typeof window === 'undefined') return `?portal=${token}`;
    return `${window.location.origin}${window.location.pathname}?portal=${token}`;
  };

  const handleCopyLink = async (token: string, memberName: string) => {
    try {
      await navigator.clipboard.writeText(buildMagicLinkUrl(token));
    } catch {
      // ignore
    }
    setPageNotice(`Copied Magic Link for ${memberName}.`);
  };

  const focusedAssignment =
    state.assignments.find((a) => a.id === focusedAssignmentId) ||
    state.assignments[0] ||
    null;

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h1 className="page-title">Committee Assignments</h1>
          <p className="page-description">
            Assign External Committee criteria to committees, send individual invitations, and track member submission progress.
          </p>
        </div>

        <div className="page-header-actions">
          <button type="button" className="btn btn-primary" onClick={openAssignModal}>
            <PlusCircle size={15} />
            <span>Assign Evaluation</span>
          </button>
        </div>
      </div>

      {pageNotice && (
        <div className="form-success-alert mb-3">
          <CheckCircle2 size={16} />
          <span>{pageNotice}</span>
        </div>
      )}

      <div className="assignments-master-detail">
        {/* Left: Assignments List */}
        <section className="structured-panel">
          <div className="structured-panel-header">
            <h2 className="panel-title">Assignments ({state.assignments.length})</h2>
          </div>

          {state.assignments.length === 0 ? (
            <div className="compact-empty">No committee assignments yet.</div>
          ) : (
            <div className="structured-list">
              {state.assignments.map((assign) => {
                const team = state.teams.find((t) => t.id === assign.teamId);
                const ev = state.evaluations.find((e) => e.id === assign.evaluationId);
                const prog = getAssignmentProgress(assign, state.submissions);
                const isSelected = focusedAssignment?.id === assign.id;

                return (
                  <button
                    key={assign.id}
                    type="button"
                    className={`structured-list-btn ${isSelected ? 'selected' : ''}`}
                    onClick={() => setFocusedAssignmentId(assign.id)}
                  >
                    <div className="row-main">
                      <div className="row-title-line">
                        <strong>{assign.committeeName}</strong>
                        <span>→</span>
                        <span>{team?.name}</span>
                      </div>
                      <div className="row-sub-line">
                        <span>{ev?.name}</span>
                        <span>•</span>
                        <span>
                          {prog.submittedCount}/{prog.requiredCount} submitted
                        </span>
                      </div>
                    </div>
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
                          ? 'Complete'
                          : 'Pending'}
                    </Badge>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Right: Selected Assignment Details */}
        {focusedAssignment && (
          <section className="structured-panel">
            {(() => {
              const team = state.teams.find((t) => t.id === focusedAssignment.teamId);
              const ev = state.evaluations.find(
                (e) => e.id === focusedAssignment.evaluationId,
              );
              const progress = getAssignmentProgress(
                focusedAssignment,
                state.submissions,
              );
              const links = state.accessLinks.filter(
                (l) => l.assignmentId === focusedAssignment.id,
              );
              const critNames = (ev?.criteria || [])
                .filter((c) => focusedAssignment.criterionIds.includes(c.id))
                .map((c) => `${c.name} (${formatScoreDisplay(c.maxScore)})`);

              return (
                <>
                  <div className="structured-panel-header">
                    <div>
                      <h2 className="panel-title">
                        {focusedAssignment.committeeName} → {team?.name}
                      </h2>
                      <p className="panel-subtitle">
                        {ev?.name} • Criteria: {critNames.join(', ')} •{' '}
                        {focusedAssignment.studentIds.length} students
                        {focusedAssignment.deadline
                          ? ` • Due ${focusedAssignment.deadline}`
                          : ''}
                      </p>
                    </div>
                    <Badge
                      variant={
                        focusedAssignment.status === 'approved'
                          ? 'success'
                          : focusedAssignment.status === 'ready_for_approval'
                            ? 'warning'
                            : 'primary'
                      }
                    >
                      {progress.submittedCount}/{progress.requiredCount} Submitted
                    </Badge>
                  </div>

                  <div className="table-responsive">
                    <table className="mini-progress-table">
                      <thead>
                        <tr>
                          <th>Committee Member</th>
                          <th>Submission</th>
                          <th>Invitation Link</th>
                          <th>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {focusedAssignment.assignedMembers.map((member) => {
                          const sub =
                            progress.submissionsByMemberEmail[
                              member.email.toLowerCase()
                            ];
                          const link = links.find(
                            (l) =>
                              l.memberEmail.toLowerCase() ===
                              member.email.toLowerCase(),
                          );
                          const latestEmail = state.emails.find(
                            (em) =>
                              em.assignmentId === focusedAssignment.id &&
                              em.toEmail.toLowerCase() === member.email.toLowerCase(),
                          );
                          const menuId = `${focusedAssignment.id}-${member.id}`;

                          return (
                            <tr key={member.id}>
                              <td>
                                <strong>{member.name}</strong>
                                <div className="tiny-hint">{member.email}</div>
                              </td>
                              <td>
                                {sub ? (
                                  <Badge variant="success">Submitted</Badge>
                                ) : (
                                  <Badge variant="neutral">Pending</Badge>
                                )}
                              </td>
                              <td>
                                {link ? (
                                  <Badge
                                    variant={
                                      link.status === 'active'
                                        ? 'primary'
                                        : link.status === 'expired'
                                          ? 'warning'
                                          : 'danger'
                                    }
                                  >
                                    {link.status}
                                  </Badge>
                                ) : (
                                  '—'
                                )}
                              </td>
                              <td>
                                <div className="link-action-buttons">
                                  <button
                                    type="button"
                                    className="btn btn-secondary btn-sm"
                                    onClick={() =>
                                      onOpenEmailInMailbox(
                                        member.email,
                                        'inbox',
                                        latestEmail?.id,
                                      )
                                    }
                                  >
                                    <Mail size={12} />
                                    <span>Open Email</span>
                                  </button>

                                  {link && (
                                    <div
                                      className="context-menu-wrap"
                                      onClick={(e) => e.stopPropagation()}
                                    >
                                      <button
                                        type="button"
                                        className="btn btn-secondary btn-sm btn-icon-only"
                                        aria-label={`More actions for ${member.name}`}
                                        onClick={() =>
                                          setOpenMenuKey(
                                            openMenuKey === menuId ? null : menuId,
                                          )
                                        }
                                      >
                                        <MoreHorizontal size={14} />
                                      </button>

                                      {openMenuKey === menuId && (
                                        <div className="context-menu-popover">
                                          <button
                                            type="button"
                                            className="context-menu-item"
                                            onClick={() => {
                                              handleCopyLink(link.token, member.name);
                                              setOpenMenuKey(null);
                                            }}
                                          >
                                            Copy Magic Link
                                          </button>
                                          {link.status !== 'revoked' && (
                                            <button
                                              type="button"
                                              className="context-menu-item"
                                              onClick={() => {
                                                resendInvitationEmail(
                                                  focusedAssignment.id,
                                                  member.email,
                                                );
                                                setPageNotice(
                                                  `Resent invitation email to ${member.name}.`,
                                                );
                                                setOpenMenuKey(null);
                                              }}
                                            >
                                              Resend Invitation
                                            </button>
                                          )}
                                          {link.status === 'active' ? (
                                            <>
                                              <button
                                                type="button"
                                                className="context-menu-item"
                                                onClick={() => {
                                                  expireAccessLink(link.id);
                                                  setPageNotice(
                                                    `Simulated link expiry for ${member.name}.`,
                                                  );
                                                  setOpenMenuKey(null);
                                                }}
                                              >
                                                Simulate Expiry
                                              </button>
                                              <button
                                                type="button"
                                                className="context-menu-item danger"
                                                onClick={() => {
                                                  revokeAccessLink(link.id);
                                                  setPageNotice(
                                                    `Revoked link access for ${member.name}.`,
                                                  );
                                                  setOpenMenuKey(null);
                                                }}
                                              >
                                                Revoke Access
                                              </button>
                                            </>
                                          ) : (
                                            <button
                                              type="button"
                                              className="context-menu-item"
                                              onClick={() => {
                                                reissueAccessLink(link.id);
                                                setPageNotice(
                                                  `Reissued active Magic Link for ${member.name}.`,
                                                );
                                                setOpenMenuKey(null);
                                              }}
                                            >
                                              Reissue Link
                                            </button>
                                          )}
                                        </div>
                                      )}
                                    </div>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </>
              );
            })()}
          </section>
        )}
      </div>

      {/* Assign Evaluation Modal */}
      <Modal
        isOpen={isAssignModalOpen}
        onClose={() => setIsAssignModalOpen(false)}
        title="Assign Evaluation to Committee"
        subtitle="Select an existing evaluation, External Committee criteria, team/students, and committee"
        maxWidth="680px"
      >
        <form onSubmit={handleSendAssignment} className="eval-form">
          {formError && (
            <div className="form-error-alert">
              <AlertCircle size={16} />
              <span>{formError}</span>
            </div>
          )}

          <div className="form-row-2">
            <div className="form-group">
              <div className="label-row-between">
                <label className="form-label" htmlFor="modal-assign-eval">
                  Evaluation
                </label>
                <button
                  type="button"
                  className="text-action-link"
                  onClick={() => {
                    setIsAssignModalOpen(false);
                    onGoToEvaluations();
                  }}
                >
                  Manage Evaluations
                </button>
              </div>
              <select
                id="modal-assign-eval"
                className="form-input"
                value={selectedEvalId}
                onChange={(e) => setSelectedEvalId(e.target.value)}
              >
                {state.evaluations.map((ev) => {
                  const extCount = ev.criteria.filter(
                    (c) =>
                      resolveCriterionOwner(c, state.criterionOwners) ===
                      'external_committee',
                  ).length;
                  return (
                    <option key={ev.id} value={ev.id}>
                      {ev.name} ({extCount} committee criteria)
                    </option>
                  );
                })}
              </select>
            </div>

            <div className="form-group">
              <div className="label-row-between">
                <label className="form-label" htmlFor="modal-assign-comm">
                  Committee
                </label>
                <button
                  type="button"
                  className="text-action-link"
                  onClick={() => {
                    setIsAssignModalOpen(false);
                    onGoToCommittees();
                  }}
                >
                  Manage Committees
                </button>
              </div>
              <select
                id="modal-assign-comm"
                className="form-input"
                value={selectedCommitteeId}
                onChange={(e) => setSelectedCommitteeId(e.target.value)}
              >
                {state.committees.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.members.length} members)
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="form-row-2">
            <div className="form-group">
              <label className="form-label" htmlFor="modal-assign-team">
                Team
              </label>
              <select
                id="modal-assign-team"
                className="form-input"
                value={selectedTeamId}
                onChange={(e) => setSelectedTeamId(e.target.value)}
              >
                {state.teams.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({t.students.length} students)
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="modal-assign-deadline">
                Deadline (optional)
              </label>
              <input
                id="modal-assign-deadline"
                type="date"
                className="form-input"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
              />
            </div>
          </div>

          <div className="form-row-2">
            <div className="form-group">
              <span className="form-label">
                External Committee Criteria (Doctor criteria excluded)
              </span>
              {committeeCriteria.length === 0 ? (
                <div className="inline-warning-note">
                  <AlertCircle size={14} />
                  <span>
                    No External Committee criteria on this evaluation.{' '}
                    <button
                      type="button"
                      className="text-action-link"
                      onClick={() => {
                        setIsAssignModalOpen(false);
                        onGoToEvaluations();
                      }}
                    >
                      Configure in Evaluations
                    </button>
                  </span>
                </div>
              ) : (
                <div className="check-list-box">
                  {committeeCriteria.map((c) => (
                    <label key={c.id} className="check-item-row">
                      <input
                        type="checkbox"
                        checked={selectedCriterionIds.includes(c.id)}
                        onChange={() =>
                          setSelectedCriterionIds((prev) =>
                            prev.includes(c.id)
                              ? prev.filter((id) => id !== c.id)
                              : [...prev, c.id],
                          )
                        }
                      />
                      <span className="check-item-name">{c.name}</span>
                      <Badge variant="primary">{formatScoreDisplay(c.maxScore)} pts</Badge>
                    </label>
                  ))}
                </div>
              )}
            </div>

            <div className="form-group">
              <div className="label-row-between">
                <span className="form-label">
                  Students ({selectedStudentIds.length}/{selectedTeam?.students.length || 0})
                </span>
                {selectedTeam && (
                  <div className="inline-text-actions">
                    <button
                      type="button"
                      className="text-action-link"
                      onClick={() =>
                        setSelectedStudentIds(selectedTeam.students.map((s) => s.id))
                      }
                    >
                      All
                    </button>
                    <button
                      type="button"
                      className="text-action-link"
                      onClick={() => setSelectedStudentIds([])}
                    >
                      Clear
                    </button>
                  </div>
                )}
              </div>
              <div className="check-list-box">
                {(selectedTeam?.students || []).map((stu) => (
                  <label key={stu.id} className="check-item-row">
                    <input
                      type="checkbox"
                      checked={selectedStudentIds.includes(stu.id)}
                      onChange={() =>
                        setSelectedStudentIds((prev) =>
                          prev.includes(stu.id)
                            ? prev.filter((id) => id !== stu.id)
                            : [...prev, stu.id],
                        )
                      }
                    />
                    <span className="check-item-name">{stu.name}</span>
                    <span className="student-id-code">{stu.studentId}</span>
                  </label>
                ))}
              </div>
            </div>
          </div>

          {materials && materials.status !== 'approved' && selectedTeam && selectedEvaluation && (
            <div className="inline-warning-note" style={{ justifyContent: 'space-between' }}>
              <span>
                Project materials for {selectedTeam.name} must be approved before sending invitations.
              </span>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() =>
                  approveTeamMaterials(selectedTeam.id, selectedEvaluation.id)
                }
              >
                Approve Materials
              </button>
            </div>
          )}

          <div className="modal-actions">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setIsAssignModalOpen(false)}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={
                !materials ||
                materials.status !== 'approved' ||
                committeeCriteria.length === 0
              }
            >
              <Send size={14} />
              <span>
                Send to {selectedCommittee?.name || 'Committee'} (
                {selectedCommittee?.members.length || 0} emails)
              </span>
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
