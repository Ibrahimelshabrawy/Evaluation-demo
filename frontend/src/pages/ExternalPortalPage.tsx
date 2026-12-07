import { MaterialFiles } from '../components/evaluation/MaterialFileActions';
import React, { useEffect, useMemo, useState } from 'react';
import { useEvaluationStore } from '../context/EvaluationContext';
import { Badge } from '../components/common/Badge';
import { Progress } from '../components/common/Progress';
import { Modal } from '../components/common/Modal';
import {
  Clock,
  ShieldAlert,
  Mail,
  CheckCircle2,
  AlertCircle,
  FileText,
  ArrowLeft,
  ArrowRight,
  Pencil,
  Send,
  Save,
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
    getCommitteeMaterials,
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
  const [draftFeedback, setDraftFeedback] = useState<Record<string, Record<string, string>>>({});
  const [revision, setRevision] = useState<{
    assignmentId: string;
    memberEmail: string;
    version: number;
    scores: Record<string, Record<string, string>>;
    feedback: Record<string, string>;
  } | null>(null);
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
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

    const hydratedFeedback: Record<string, Record<string, string>> = {};
    Object.entries(state.memberDraftFeedback || {}).forEach(([assignId, byEmail]) => {
      if (byEmail[emailKey]) {
        hydratedFeedback[assignId] = byEmail[emailKey];
      }
    });
    setDraftFeedback(hydratedFeedback);
  }, [resolvedMemberEmail, state.memberDrafts, state.memberDraftFeedback]);

  useEffect(() => {
    setActiveAssignmentId(null);
    setRevision(null);
    setIsConfirmOpen(false);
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
      const activeRevision = revision?.assignmentId === activeAssignment.id &&
        revision.memberEmail === resolvedMemberEmail ? revision : null;
      const isEditing = Boolean(activeRevision);
      const isReadOnly = isSubmitted && !isEditing;
      const currentScores = activeRevision?.scores ?? draftScores[activeAssignment.id] ?? {};
      const currentFeedback = activeRevision?.feedback ?? draftFeedback[activeAssignment.id] ?? {};
      const materials = getCommitteeMaterials(team.id, evaluation.id);

      const isStudentComplete = (stuId: string): boolean => {
        return selectedCriteria.every((crit) => {
          if (isReadOnly && mySubmission) {
            return typeof mySubmission.scores[stuId]?.[crit.id] === 'number';
          }
          const raw = currentScores[stuId]?.[crit.id];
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
        const scores = {
          ...currentScores,
          [stuId]: { ...currentScores[stuId], [critId]: val },
        };
        if (activeRevision) {
          setRevision({ ...activeRevision, scores });
        } else {
          setDraftScores((previous) => ({ ...previous, [activeAssignment.id]: scores }));
        }
      };

      const handleFeedbackChange = (studentId: string, value: string) => {
        setFeedbackMsg(null);
        const feedback = { ...currentFeedback, [studentId]: value };
        if (activeRevision) {
          setRevision({ ...activeRevision, feedback });
        } else {
          setDraftFeedback((previous) => ({ ...previous, [activeAssignment.id]: feedback }));
        }
      };

      const saveDraft = () => {
        if (!isSubmitted) {
          saveMemberDraftScores(activeAssignment.id, resolvedMemberEmail, {
            scores: currentScores,
            feedback: currentFeedback,
          });
        }
      };

      const handleStartEdit = () => {
        if (!mySubmission) return;
        const scores = Object.fromEntries(Object.entries(mySubmission.scores).map(([id, values]) => [
          id,
          Object.fromEntries(Object.entries(values).map(([criterionId, value]) => [criterionId, String(value)])),
        ]));
        setFeedbackMsg(null);
        setRevision({
          assignmentId: activeAssignment.id,
          memberEmail: resolvedMemberEmail,
          version: mySubmission.revisionHistory?.length ?? 0,
          scores,
          feedback: mySubmission.feedback ?? {},
        });
      };

      const handleCancelEdit = () => {
        setRevision(null);
        setIsConfirmOpen(false);
        setFeedbackMsg(null);
      };

      const handleSaveAndContinue = () => {
        if (!currentStudent) return;
        setFeedbackMsg(null);

        for (const crit of selectedCriteria) {
          const raw = currentScores[currentStudent.id]?.[crit.id];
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

        saveDraft();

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
        setIsConfirmOpen(false);
        setFeedbackMsg(null);
        try {
          saveDraft();
          submitMemberEvaluation(
            token,
            activeAssignment.id,
            { scores: currentScores, feedback: currentFeedback },
            activeRevision?.version,
          );
          setRevision(null);
          setFeedbackMsg({
            type: 'success',
            text: activeRevision
              ? activeAssignment.approvalHistory.length > 0
                ? 'Changes saved. The revised result is awaiting staff review.'
                : 'Changes saved to your evaluation.'
              : 'All student evaluations submitted.',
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
                saveDraft();
                setActiveAssignmentId(null);
                setRevision(null);
                setIsConfirmOpen(false);
                setFeedbackMsg(null);
              }}
            >
              <ArrowLeft size={15} />
              <span>Assigned Teams</span>
            </button>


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
            <div className="portal-eval-progress">
              <Badge variant={isReadOnly ? 'success' : 'neutral'}>
                {isEditing ? 'Editing Grades' : isSubmitted ? 'Submitted' : 'In Progress'}
              </Badge>
              <Progress value={completedStudentsCount} total={assignedStudents.length}
                label="Student scoring progress" unit="students scored" />
            </div>
          </div>

          {feedbackMsg && (
            <div
              role={feedbackMsg.type === 'error' ? 'alert' : 'status'}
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
              <nav className="roster-list" aria-label="Students in this evaluation">
                {assignedStudents.map((stu, idx) => {
                  const done = isStudentComplete(stu.id);
                  const isSelected = idx === safeStudentIdx;
                  return (
                    <button
                      key={stu.id}
                      type="button"
                      className={`roster-student-btn ${isSelected ? 'active' : ''}`}
                      aria-current={isSelected ? true : undefined}
                      onClick={() => {
                        saveDraft();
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
              </nav>

              {materials.length > 0 && (
                <details className="roster-materials-block">
                  <summary className="roster-materials-title">
                    <FileText size={13} />
                    <span>Project Materials</span>
                  </summary>
                  {materials.map((submission) => <MaterialFiles key={submission.id} submission={submission} />)}
                </details>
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

                <div className="criteria-scoring-list" role="group" aria-label="Scores by criterion">
                  {selectedCriteria.map((crit) => {
                    const submittedVal = mySubmission?.scores?.[currentStudent.id]?.[crit.id];
                    const rawVal =
                      currentScores[currentStudent.id]?.[crit.id] ?? '';
                    const numVal = rawVal.trim() === '' ? NaN : Number(rawVal);
                    const isInvalid =
                      !isReadOnly &&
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
                            <p className="crit-validation-error" id={`score-error-${crit.id}`}>
                              Enter a score between 0 and {crit.maxScore}.
                            </p>
                          )}
                        </div>

                        <div className="crit-scoring-input-box">
                          {isReadOnly ? (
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
                              aria-label={`${crit.name} score for ${currentStudent.name}`}
                              aria-invalid={isInvalid || undefined}
                              aria-describedby={isInvalid ? `score-error-${crit.id}` : undefined}
                            />
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="scoring-feedback">
                  <div className="form-group">
                    {isReadOnly ? (
                      <>
                        <div className="form-label">Feedback for {currentStudent.name}</div>
                        <p style={{ whiteSpace: 'pre-wrap' }}>
                          {mySubmission?.feedback?.[currentStudent.id] || 'No feedback recorded.'}
                        </p>
                      </>
                    ) : (
                      <>
                        <label className="form-label" htmlFor="student-feedback">
                          Feedback for {currentStudent.name} (optional)
                        </label>
                        <textarea
                          id="student-feedback"
                          className="form-input"
                          rows={3}
                          value={currentFeedback[currentStudent.id] || ''}
                          onChange={(event) => handleFeedbackChange(currentStudent.id, event.target.value)}
                        />
                      </>
                    )}
                  </div>
                  {mySubmission?.revisionHistory && mySubmission.revisionHistory.length > 0 && (
                    <details className="grade-history">
                      <summary>Grade history for {currentStudent.name}</summary>
                      <ul>
                        {[...mySubmission.revisionHistory].reverse().map((entry, index) => (
                          <li key={index}>
                            <time dateTime={entry.savedAt}>{new Date(entry.savedAt).toLocaleString()}</time>
                            <ul>
                              {selectedCriteria.map((criterion) => (
                                <li key={criterion.id}>
                                  {criterion.name}{' '}
                                  <strong>{formatScoreDisplay(entry.scores[currentStudent.id]?.[criterion.id])}</strong>
                                </li>
                              ))}
                            </ul>
                            {entry.feedback?.[currentStudent.id] && (
                              <p style={{ whiteSpace: 'pre-wrap' }}>{entry.feedback[currentStudent.id]}</p>
                            )}
                          </li>
                        ))}
                      </ul>
                    </details>
                  )}
                </div>

                <div className="scoring-panel-footer">
                  <div className="student-nav-buttons">
                    <button
                      type="button"
                      className="btn btn-secondary"
                      disabled={safeStudentIdx === 0}
                      onClick={() => {
                        saveDraft();
                        setSelectedStudentIdx(Math.max(0, safeStudentIdx - 1));
                        setFeedbackMsg(null);
                      }}
                    >
                      <ArrowLeft size={14} />
                      <span>Previous</span>
                    </button>

                    <button
                      type="button"
                      className="btn btn-secondary"
                      disabled={safeStudentIdx >= assignedStudents.length - 1}
                      onClick={() => {
                        saveDraft();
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

                  {isEditing ? (
                    <div className="student-submit-buttons">
                      <button type="button" className="btn btn-secondary" onClick={handleCancelEdit}>
                        Cancel
                      </button>
                      <button type="button" className="btn btn-primary" onClick={() => setIsConfirmOpen(true)}>
                        <Save size={14} />
                        <span>Save Changes</span>
                      </button>
                    </div>
                  ) : !mySubmission ? (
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
                        <span>Submit Evaluation</span>
                      </button>
                    </div>
                  ) : (
                    <div className="student-submit-buttons">
                      <span className="portal-submitted-note">
                        {mySubmission.updatedAt ? 'Updated' : 'Submitted'}{' '}
                        {new Date(mySubmission.updatedAt || mySubmission.submittedAt).toLocaleString()}
                      </span>
                      <button type="button" className="btn btn-secondary" onClick={handleStartEdit}>
                        <Pencil size={14} />
                        <span>Edit Grade</span>
                      </button>
                    </div>
                  )}
                </div>
              </section>
            )}
          </div>

          <Modal
            isOpen={isConfirmOpen && isEditing}
            onClose={() => setIsConfirmOpen(false)}
            title="Save revised grades?"
            subtitle="Save your updated scores and feedback for this team."
          >
            <div className="modal-actions">
              <button type="button" className="btn btn-secondary" onClick={() => setIsConfirmOpen(false)}>
                Keep Editing
              </button>
              <button type="button" className="btn btn-primary" onClick={handleSubmitAll}>
                Confirm Save
              </button>
            </div>
          </Modal>
        </main>
      );
    }
  }

  const submittedAssignments = new Set(state.submissions
    .filter(({ memberEmail }) => memberEmail.toLowerCase() === resolvedMemberEmail.toLowerCase())
    .map(({ assignmentId }) => assignmentId));
  const orderedAssignments = [...memberAssignments].sort((a, b) =>
    Number(submittedAssignments.has(a.id)) - Number(submittedAssignments.has(b.id)),
  );

  return (
    <main className="portal-main">
      <div className="page-header">
        <div>
          <h1 className="page-title">Assigned Teams</h1>
          <p className="page-description">
            {[resolvedMemberName, memberCommittees.map(({ name }) => name).join(', ')].filter(Boolean).join(' · ')}
          </p>
        </div>
      </div>

      {memberAssignments.length === 0 ? (
        <div className="empty-state">
          <FileText size={32} />
          <h2>No teams assigned yet</h2>
        </div>
      ) : (
        <ul className="structured-list" role="list">
          {orderedAssignments.map((assign) => {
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
              <li key={assign.id} className="structured-list-row">
                <div className="row-main">
                  <div className="row-title-line">
                    <strong>{team.name}</strong>
                    <span className="text-muted">{evaluation.name}</span>
                  </div>
                  <div className="row-sub-line">
                    <span>{assign.committeeName}</span>
                    <span aria-hidden="true">·</span>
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

                <div className="row-actions portal-assignment-actions">
                  <Badge>
                    {assign.status === 'approved' ? 'Approved'
                      : sub && assign.status === 'ready_for_approval' ? (assign.approvalHistory.length ? 'Awaiting Review' : 'Awaiting Approval')
                        : sub ? 'Submitted'
                          : draftCount > 0 ? draftCount + '/' + assign.studentIds.length + ' drafted' : 'Pending'}
                  </Badge>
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
                        ? 'View Evaluation'
                        : draftCount > 0
                          ? 'Continue'
                          : 'Start Evaluation'}
                    </span>
                    <ArrowRight size={13} />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
};
