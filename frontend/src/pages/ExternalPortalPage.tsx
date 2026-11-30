import React, { useEffect, useMemo, useState } from 'react';
import { useEvaluationStore } from '../context/EvaluationContext';
import { Badge } from '../components/common/Badge';
import {
  Clock,
  ShieldAlert,
  Mail,
  CheckCircle2,
  AlertCircle,
  FileText,
  ArrowLeft,
  ArrowRight,
  Lock,
  Send,
  Save,
  Users,
  Check,
} from 'lucide-react';
import { formatScoreDisplay } from '../utils/committeeCalculations';

interface ExternalPortalPageProps {
  token: string | null;
  memberEmailOverride?: string;
  onChangeToken: (newToken: string) => void;
  onOpenMailbox: (recipientEmail?: string) => void;
}

export const ExternalPortalPage: React.FC<ExternalPortalPageProps> = ({
  token,
  memberEmailOverride,
  onChangeToken,
  onOpenMailbox,
}) => {
  const {
    state,
    activeUser,
    getTeamMaterials,
    requestNewMagicLinkByEmail,
    saveMemberDraftScores,
    submitMemberEvaluation,
  } = useEvaluationStore();

  const currentLink = token
    ? state.accessLinks.find((l) => l.token === token)
    : undefined;

  const resolvedMemberEmail =
    currentLink?.memberEmail || memberEmailOverride || activeUser.email;
  const resolvedMemberName =
    currentLink?.memberName ||
    state.committees
      .flatMap((c) => c.members)
      .find((m) => m.email.toLowerCase() === resolvedMemberEmail.toLowerCase())
      ?.name ||
    activeUser.name;

  const [activeAssignmentId, setActiveAssignmentId] = useState<string | null>(null);
  const [selectedStudentIdx, setSelectedStudentIdx] = useState<number>(0);

  const [draftScores, setDraftScores] = useState<
    Record<string, Record<string, Record<string, string>>>
  >({});
  const [feedbackMsg, setFeedbackMsg] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const [requestEmail, setRequestEmail] = useState(resolvedMemberEmail || '');
  const [requestResult, setRequestResult] = useState<{
    ok: boolean;
    message: string;
    newToken?: string;
  } | null>(null);

  useEffect(() => {
    const emailKey = resolvedMemberEmail.toLowerCase();
    const hydrated: Record<string, Record<string, Record<string, string>>> = {};
    Object.entries(state.memberDrafts || {}).forEach(([assignId, byEmail]) => {
      if (byEmail[emailKey]) {
        hydrated[assignId] = byEmail[emailKey];
      }
    });
    setDraftScores(hydrated);
  }, [resolvedMemberEmail, state.memberDrafts]);

  useEffect(() => {
    setActiveAssignmentId(null);
    setSelectedStudentIdx(0);
    setFeedbackMsg(null);
    setRequestResult(null);
    setRequestEmail(resolvedMemberEmail);
  }, [resolvedMemberEmail]);

  const memberAssignments = useMemo(() => {
    const emailLower = resolvedMemberEmail.toLowerCase();
    return state.assignments.filter((assign) => {
      const isMember = assign.assignedMembers.some(
        (m) => m.email.toLowerCase() === emailLower,
      );
      if (!isMember) return false;
      const assignLink = state.accessLinks.find(
        (l) =>
          l.assignmentId === assign.id &&
          l.memberEmail.toLowerCase() === emailLower,
      );
      return !assignLink || assignLink.status !== 'revoked';
    });
  }, [resolvedMemberEmail, state.assignments, state.accessLinks]);

  const memberCommittees = useMemo(() => {
    const emailLower = resolvedMemberEmail.toLowerCase();
    return state.committees.filter((c) =>
      c.members.some((m) => m.email.toLowerCase() === emailLower),
    );
  }, [state.committees, resolvedMemberEmail]);

  // Expired / Revoked / Invalid Token Handling
  if (token !== null && (!currentLink || currentLink.status !== 'active')) {
    const isRevoked = currentLink?.status === 'revoked';
    const isExpired = currentLink?.status === 'expired';

    const handleRequestNewLink = (e: React.FormEvent) => {
      e.preventDefault();
      const res = requestNewMagicLinkByEmail(requestEmail, token);
      setRequestResult(res);
    };

    return (
      <main className="portal-main">
        <div className="portal-status-card">
          <div className={`portal-status-icon ${isRevoked ? 'danger' : 'warning'}`}>
            {isRevoked ? <ShieldAlert size={28} /> : <Clock size={28} />}
          </div>
          <h1 className="portal-status-title">
            {isRevoked
              ? 'Invitation Access Revoked'
              : isExpired
                ? 'Magic Link Expired'
                : 'Invalid Magic Link'}
          </h1>
          <p className="portal-status-desc">
            {isRevoked
              ? 'Access for this invitation was revoked by the supervising doctor and cannot be restored via self-service.'
              : isExpired
                ? 'Your Magic Link has expired. Request a replacement link below — a simulated email will be delivered to your inbox with all progress preserved.'
                : 'This Magic Link could not be verified. Enter your invited email address below to receive a replacement link.'}
          </p>

          <form onSubmit={handleRequestNewLink} className="portal-recovery-form">
            <label className="form-label" htmlFor="recovery-email">
              Invited Committee Member Email
            </label>
            <div className="recovery-input-row">
              <input
                id="recovery-email"
                type="email"
                className="form-input"
                style={{ flex: 1 }}
                placeholder="e.g. walid@external.edu"
                value={requestEmail}
                onChange={(e) => setRequestEmail(e.target.value)}
              />
              <button type="submit" className="btn btn-primary">
                <Mail size={15} />
                <span>Request New Link</span>
              </button>
            </div>
          </form>

          {requestResult && (
            <div
              className={
                requestResult.ok ? 'form-success-alert mt-3' : 'form-error-alert mt-3'
              }
              style={{ width: '100%', justifyContent: 'space-between', flexWrap: 'wrap' }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                {requestResult.ok ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
                <span>{requestResult.message}</span>
              </div>
              {requestResult.ok && requestResult.newToken && (
                <div className="inline-action-pair">
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => onOpenMailbox(requestEmail)}
                  >
                    Open Mailbox
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => onChangeToken(requestResult.newToken!)}
                  >
                    Open Portal Now
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </main>
    );
  }

  // Consecutive Student Evaluation View
  const activeAssignment = activeAssignmentId
    ? memberAssignments.find((a) => a.id === activeAssignmentId) || null
    : null;

  if (activeAssignment) {
    const team = state.teams.find((t) => t.id === activeAssignment.teamId);
    const evaluation = state.evaluations.find(
      (e) => e.id === activeAssignment.evaluationId,
    );

    if (team && evaluation) {
      const assignedStudents = team.students
        .filter((s) => activeAssignment.studentIds.includes(s.id))
        .sort((a, b) => a.studentId.localeCompare(b.studentId));
      const selectedCriteria = evaluation.criteria
        .filter((c) => activeAssignment.criterionIds.includes(c.id))
        .sort((a, b) => a.order - b.order);

      const safeStudentIdx = Math.min(
        Math.max(selectedStudentIdx, 0),
        Math.max(assignedStudents.length - 1, 0),
      );
      const currentStudent = assignedStudents[safeStudentIdx];

      const mySubmission = state.submissions.find(
        (s) =>
          s.assignmentId === activeAssignment.id &&
          s.memberEmail.toLowerCase() === resolvedMemberEmail.toLowerCase(),
      );
      const isSubmitted = Boolean(mySubmission);
      const materials = getTeamMaterials(team.id, evaluation.id);

      const isStudentComplete = (stuId: string): boolean => {
        return selectedCriteria.every((crit) => {
          if (isSubmitted && mySubmission) {
            return typeof mySubmission.scores[stuId]?.[crit.id] === 'number';
          }
          const raw = draftScores[activeAssignment.id]?.[stuId]?.[crit.id];
          if (raw === undefined || raw.trim() === '') return false;
          const num = Number(raw);
          return Number.isFinite(num) && num >= 0 && num <= crit.maxScore;
        });
      };

      const completedStudentsCount = assignedStudents.filter((s) =>
        isStudentComplete(s.id),
      ).length;

      const handleScoreChange = (stuId: string, critId: string, val: string) => {
        setFeedbackMsg(null);
        setDraftScores((prev) => ({
          ...prev,
          [activeAssignment.id]: {
            ...(prev[activeAssignment.id] || {}),
            [stuId]: {
              ...(prev[activeAssignment.id]?.[stuId] || {}),
              [critId]: val,
            },
          },
        }));
      };

      const handleSaveAndContinue = () => {
        if (!currentStudent) return;
        setFeedbackMsg(null);

        for (const crit of selectedCriteria) {
          const raw = draftScores[activeAssignment.id]?.[currentStudent.id]?.[crit.id];
          if (raw !== undefined && raw.trim() !== '') {
            const num = Number(raw);
            if (!Number.isFinite(num) || num < 0 || num > crit.maxScore) {
              setFeedbackMsg({
                type: 'error',
                text: `Score for "${crit.name}" must be between 0 and ${crit.maxScore}.`,
              });
              return;
            }
          }
        }

        saveMemberDraftScores(
          activeAssignment.id,
          resolvedMemberEmail,
          draftScores[activeAssignment.id] || {},
        );

        if (safeStudentIdx < assignedStudents.length - 1) {
          setSelectedStudentIdx(safeStudentIdx + 1);
          setFeedbackMsg({
            type: 'success',
            text: `Saved draft for ${currentStudent.name}.`,
          });
        } else {
          setFeedbackMsg({
            type: 'success',
            text: `Saved draft for ${currentStudent.name}. Submit when ready.`,
          });
        }
      };

      const handleSubmitAll = () => {
        setFeedbackMsg(null);
        try {
          const currentDraft = draftScores[activeAssignment.id] || {};
          saveMemberDraftScores(activeAssignment.id, resolvedMemberEmail, currentDraft);
          submitMemberEvaluation(
            token ? { token } : { memberEmail: resolvedMemberEmail },
            activeAssignment.id,
            currentDraft,
          );
          setFeedbackMsg({
            type: 'success',
            text: 'All student evaluations submitted and locked.',
          });
        } catch (err: unknown) {
          setFeedbackMsg({
            type: 'error',
            text: err instanceof Error ? err.message : 'Please complete all required scores.',
          });
        }
      };

      return (
        <main className="portal-main">
          <div className="portal-breadcrumb-row">
            <button
              type="button"
              className="back-link-btn"
              onClick={() => {
                if (!isSubmitted) {
                  saveMemberDraftScores(
                    activeAssignment.id,
                    resolvedMemberEmail,
                    draftScores[activeAssignment.id] || {},
                  );
                }
                setActiveAssignmentId(null);
                setFeedbackMsg(null);
              }}
            >
              <ArrowLeft size={15} />
              <span>All Assigned Evaluations</span>
            </button>

            <div className="portal-progress-pill">
              <strong>
                {completedStudentsCount} / {assignedStudents.length}
              </strong>{' '}
              students scored
            </div>
          </div>

          <div className="portal-eval-header">
            <div>
              <h1 className="page-title">
                {team.name} — {evaluation.name}
              </h1>
              <p className="page-description">
                {activeAssignment.committeeName} • {team.projectTitle || 'Graduation Project'}
              </p>
            </div>
            <Badge variant={isSubmitted ? 'success' : 'warning'}>
              {isSubmitted ? 'Submitted' : 'In Progress'}
            </Badge>
          </div>

          {feedbackMsg && (
            <div
              className={
                feedbackMsg.type === 'success' ? 'form-success-alert' : 'form-error-alert'
              }
            >
              {feedbackMsg.type === 'success' ? (
                <CheckCircle2 size={16} />
              ) : (
                <AlertCircle size={16} />
              )}
              <span>{feedbackMsg.text}</span>
            </div>
          )}

          <div className="portal-student-workspace">
            <aside className="student-roster-sidebar">
              <div className="roster-header">
                <span>Students ({assignedStudents.length})</span>
              </div>
              <div className="roster-list">
                {assignedStudents.map((stu, idx) => {
                  const done = isStudentComplete(stu.id);
                  const isSelected = idx === safeStudentIdx;
                  return (
                    <button
                      key={stu.id}
                      type="button"
                      className={`roster-student-btn ${isSelected ? 'active' : ''}`}
                      onClick={() => {
                        if (!isSubmitted) {
                          saveMemberDraftScores(
                            activeAssignment.id,
                            resolvedMemberEmail,
                            draftScores[activeAssignment.id] || {},
                          );
                        }
                        setSelectedStudentIdx(idx);
                        setFeedbackMsg(null);
                      }}
                    >
                      <span className="roster-student-info">
                        <span className="roster-stu-name">{stu.name}</span>
                        <span className="roster-stu-id">{stu.studentId}</span>
                      </span>
                      <span className={`roster-status-tag ${done ? 'done' : 'pending'}`}>
                        {done && <Check size={12} />}
                        {done ? 'Ready' : 'Pending'}
                      </span>
                    </button>
                  );
                })}
              </div>

              {materials.status === 'approved' && (
                <div className="roster-materials-block">
                  <div className="roster-materials-title">
                    <FileText size={13} />
                    <span>Project Materials</span>
                  </div>
                  {materials.items.map((item) => (
                    <div key={item.id} className="roster-material-item">
                      <strong>{item.label}</strong>
                      <span>{item.summary}</span>
                    </div>
                  ))}
                </div>
              )}
            </aside>

            {currentStudent && (
              <section className="student-scoring-panel">
                <div className="scoring-panel-header">
                  <div>
                    <div className="scoring-student-kicker">
                      Student {safeStudentIdx + 1} of {assignedStudents.length}
                    </div>
                    <h2 className="scoring-student-title">
                      {currentStudent.name}{' '}
                      <span className="student-id-code">{currentStudent.studentId}</span>
                    </h2>
                    <p className="scoring-student-sub">
                      {team.name} • {team.projectTitle || 'Academic Project'}
                    </p>
                  </div>
                </div>

                <div className="criteria-scoring-list">
                  {selectedCriteria.map((crit) => {
                    const submittedVal = mySubmission?.scores?.[currentStudent.id]?.[crit.id];
                    const rawVal =
                      draftScores[activeAssignment.id]?.[currentStudent.id]?.[crit.id] ?? '';
                    const numVal = rawVal.trim() === '' ? NaN : Number(rawVal);
                    const isInvalid =
                      !isSubmitted &&
                      rawVal.trim() !== '' &&
                      (!Number.isFinite(numVal) || numVal < 0 || numVal > crit.maxScore);

                    return (
                      <div
                        key={crit.id}
                        className={`criterion-scoring-row ${isInvalid ? 'row-invalid' : ''}`}
                      >
                        <div className="crit-scoring-info">
                          <div className="crit-scoring-name-line">
                            <strong>{crit.name}</strong>
                            <span className="crit-max-tag">
                              Max: {formatScoreDisplay(crit.maxScore)} pts
                            </span>
                          </div>
                          {crit.description && (
                            <p className="crit-scoring-desc">{crit.description}</p>
                          )}
                          {isInvalid && (
                            <p className="crit-validation-error">
                              Enter a score between 0 and {crit.maxScore}.
                            </p>
                          )}
                        </div>

                        <div className="crit-scoring-input-box">
                          {isSubmitted ? (
                            <div className="submitted-score-display">
                              <strong>{formatScoreDisplay(submittedVal)}</strong>
                              <span>/ {formatScoreDisplay(crit.maxScore)}</span>
                            </div>
                          ) : (
                            <input
                              type="number"
                              min="0"
                              max={crit.maxScore}
                              step="0.5"
                              placeholder="0–max"
                              className={`score-cell-input ${rawVal !== '' ? 'has-value' : ''}`}
                              value={rawVal}
                              onChange={(e) =>
                                handleScoreChange(currentStudent.id, crit.id, e.target.value)
                              }
                              aria-label={`${currentStudent.name} ${crit.name}`}
                            />
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="scoring-panel-footer">
                  <div className="student-nav-buttons">
                    <button
                      type="button"
                      className="btn btn-secondary"
                      disabled={safeStudentIdx === 0}
                      onClick={() => {
                        if (!isSubmitted) {
                          saveMemberDraftScores(
                            activeAssignment.id,
                            resolvedMemberEmail,
                            draftScores[activeAssignment.id] || {},
                          );
                        }
                        setSelectedStudentIdx(Math.max(0, safeStudentIdx - 1));
                        setFeedbackMsg(null);
                      }}
                    >
                      <ArrowLeft size={14} />
                      <span>Previous Student</span>
                    </button>

                    <button
                      type="button"
                      className="btn btn-secondary"
                      disabled={safeStudentIdx >= assignedStudents.length - 1}
                      onClick={() => {
                        if (!isSubmitted) {
                          saveMemberDraftScores(
                            activeAssignment.id,
                            resolvedMemberEmail,
                            draftScores[activeAssignment.id] || {},
                          );
                        }
                        setSelectedStudentIdx(
                          Math.min(assignedStudents.length - 1, safeStudentIdx + 1),
                        );
                        setFeedbackMsg(null);
                      }}
                    >
                      <span>Next Student</span>
                      <ArrowRight size={14} />
                    </button>
                  </div>

                  {!isSubmitted ? (
                    <div className="student-submit-buttons">
                      <button
                        type="button"
                        className="btn btn-secondary"
                        onClick={handleSaveAndContinue}
                      >
                        <Save size={14} />
                        <span>Save &amp; Continue</span>
                      </button>
                      <button
                        type="button"
                        className="btn btn-primary"
                        onClick={handleSubmitAll}
                      >
                        <Send size={14} />
                        <span>Submit Final Evaluation</span>
                      </button>
                    </div>
                  ) : (
                    <div className="portal-submitted-note">
                      <Lock size={14} />
                      <span>
                        Submitted {new Date(mySubmission!.submittedAt).toLocaleString()}
                      </span>
                    </div>
                  )}
                </div>
              </section>
            )}
          </div>
        </main>
      );
    }
  }

  // Unified Member Portal Home
  const pendingCount = memberAssignments.filter(
    (a) =>
      !state.submissions.some(
        (s) =>
          s.assignmentId === a.id &&
          s.memberEmail.toLowerCase() === resolvedMemberEmail.toLowerCase(),
      ),
  ).length;
  const completedCount = memberAssignments.length - pendingCount;

  return (
    <main className="portal-main">
      <div className="portal-identity-strip">
        <div className="portal-identity-left">
          <div className="portal-avatar-lg">
            {resolvedMemberName.replace(/^Dr\.\s*/i, '').charAt(0)}
          </div>
          <div>
            <h1 className="page-title">{resolvedMemberName}</h1>
            <div className="portal-member-meta">
              <span>
                <Mail size={13} /> {resolvedMemberEmail}
              </span>
              {memberCommittees.length > 0 && (
                <>
                  <span>•</span>
                  <span>
                    <Users size={13} /> {memberCommittees.map((c) => c.name).join(', ')}
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="portal-summary-counts">
          <div className="compact-metric">
            <span className="metric-num">{pendingCount}</span>
            <span className="metric-lbl">Pending</span>
          </div>
          <div className="compact-metric">
            <span className="metric-num">{completedCount}</span>
            <span className="metric-lbl">Completed</span>
          </div>
        </div>
      </div>

      {memberAssignments.length === 0 ? (
        <div className="empty-state">
          <FileText size={32} />
          <h3>No evaluations assigned yet</h3>
          <p>Assigned evaluations for your committee will appear here.</p>
        </div>
      ) : (
        <section className="structured-panel">
          <div className="structured-panel-header">
            <div>
              <h2 className="panel-title">Assigned Evaluations</h2>
              <p className="panel-subtitle">
                Independent evaluations assigned to your committee identity.
              </p>
            </div>
          </div>

          <div className="structured-list">
            {memberAssignments.map((assign) => {
              const team = state.teams.find((t) => t.id === assign.teamId);
              const evaluation = state.evaluations.find(
                (e) => e.id === assign.evaluationId,
              );
              if (!team || !evaluation) return null;

              const sub = state.submissions.find(
                (s) =>
                  s.assignmentId === assign.id &&
                  s.memberEmail.toLowerCase() === resolvedMemberEmail.toLowerCase(),
              );
              const assignedCriteria = evaluation.criteria.filter((c) =>
                assign.criterionIds.includes(c.id),
              );
              const draftCount = assign.studentIds.filter((stuId) =>
                assignedCriteria.every((crit) => {
                  const raw = draftScores[assign.id]?.[stuId]?.[crit.id];
                  return raw !== undefined && raw.trim() !== '';
                }),
              ).length;

              return (
                <div key={assign.id} className="structured-list-row">
                  <div className="row-main">
                    <div className="row-title-line">
                      <strong>{team.name}</strong>
                      <span>—</span>
                      <span>{evaluation.name}</span>
                      <Badge variant="neutral">{assign.committeeName}</Badge>
                    </div>
                    <div className="row-sub-line">
                      <span>{assign.studentIds.length} students</span>
                      <span>•</span>
                      <span>{assignedCriteria.map((c) => c.name).join(', ')}</span>
                      {assign.deadline && (
                        <>
                          <span>•</span>
                          <span>Due {assign.deadline}</span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="row-actions">
                    {sub ? (
                      <Badge variant="success">Completed</Badge>
                    ) : (
                      <Badge variant="warning">
                        {draftCount > 0
                          ? `${draftCount}/${assign.studentIds.length} Drafted`
                          : 'Pending'}
                      </Badge>
                    )}
                    <button
                      type="button"
                      className={`btn btn-sm ${sub ? 'btn-secondary' : 'btn-primary'}`}
                      onClick={() => {
                        setActiveAssignmentId(assign.id);
                        setSelectedStudentIdx(0);
                        setFeedbackMsg(null);
                      }}
                    >
                      <span>
                        {sub
                          ? 'View'
                          : draftCount > 0
                            ? 'Continue'
                            : 'Start Evaluation'}
                      </span>
                      <ArrowRight size={13} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </main>
  );
};
