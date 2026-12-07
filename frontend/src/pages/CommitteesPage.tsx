import React, { useMemo, useState } from 'react';
import { Committee } from '../types';
import { useEvaluationStore } from '../context/EvaluationContext';
import { Modal } from '../components/common/Modal';
import { Badge } from '../components/common/Badge';
import { CommitteeInvitations } from '../components/evaluation/CommitteeInvitations';
import {
  findAssignmentOverlap,
  formatScoreDisplay,
  getAssignmentProgress,
  hasCommitteeAssignmentWork,
  resolveCriterionOwner,
} from '../utils/committeeCalculations';
import {
  PlusCircle,
  Pencil,
  Trash2,
  ArrowLeft,
  ArrowRight,
  Users,
  Search,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';

interface MemberDraft {
  id?: string;
  name: string;
  email: string;
}

interface CommitteesPageProps {
  committeeId: string;
  onOpenInvitationEmail: (recipient: string, emailId?: string) => void;
}

export const CommitteesPage: React.FC<CommitteesPageProps> = ({ committeeId, onOpenInvitationEmail }) => {
  const { state, saveCommittee } = useEvaluationStore();

  const [editing, setEditing] = useState<'members' | 'teams' | null>(null);
  const [committeeName, setCommitteeName] = useState('');
  const [memberDrafts, setMemberDrafts] = useState<MemberDraft[]>([
    { name: '', email: '' },
  ]);
  const [formError, setFormError] = useState<string | null>(null);
  const [evaluationId, setEvaluationId] = useState('');
  const [teamSearch, setTeamSearch] = useState('');
  const [originalTeamIds, setOriginalTeamIds] = useState<string[]>([]);
  const [selectedTeams, setSelectedTeams] = useState<Record<string, string[] | null>>({});
  const [criterionIds, setCriterionIds] = useState<string[]>([]);
  const [deadline, setDeadline] = useState('');

  const selectedCommittee = state.committees.find(({ id }) => id === committeeId);

  const externalCriteria = (id: string) =>
    (state.evaluations.find((evaluation) => evaluation.id === id)?.criteria || []).filter(
      (criterion) => resolveCriterionOwner(criterion, state.criterionOwners) === 'external_committee',
    );
  const eligibleEvaluations = state.evaluations.filter((evaluation) => externalCriteria(evaluation.id).length);
  const assignedTeams = state.assignments.filter(
    (assignment) => assignment.committeeId === selectedCommittee?.id,
  );
  const currentAssignments = state.assignments.filter(
    (assignment) => assignment.committeeId === selectedCommittee?.id && assignment.evaluationId === evaluationId,
  );
  const existingTeamIds = new Set(currentAssignments.map((assignment) => assignment.teamId));
  const lockedTeamIds = new Set(currentAssignments
    .filter((assignment) => hasCommitteeAssignmentWork(assignment, state))
    .map((assignment) => assignment.teamId));
  const search = teamSearch.trim().toLowerCase();
  const teamOptions = (editing === 'teams' && evaluationId ? state.teams : []).map((team) => ({
    team,
    students: team.students.filter(
      (student) => !findAssignmentOverlap(state.assignments, evaluationId, [student.id], criterionIds),
    ),
  }));
  const visibleTeams = teamOptions.filter(({ team }) =>
    [team.name, team.projectTitle].some((value) => value?.toLowerCase().includes(search)),
  );
  const canSelectTeam = ({ team, students }: typeof teamOptions[number]) =>
    existingTeamIds.has(team.id) || (criterionIds.length > 0 && students.length > 0);

  const selectEvaluation = (id: string, committeeId?: string) => {
    setEvaluationId(id);
    setCriterionIds(externalCriteria(id).map((criterion) => criterion.id));
    const teamIds = state.assignments
      .filter((assignment) => assignment.committeeId === committeeId && assignment.evaluationId === id)
      .map((assignment) => assignment.teamId);
    setOriginalTeamIds(teamIds);
    setSelectedTeams(Object.fromEntries(teamIds.map((teamId) => [teamId, null])));
    setTeamSearch('');
  };
  const toggleTeam = (teamId: string, checked: boolean) => {
    setSelectedTeams((previous) => {
      const next = { ...previous };
      if (checked) next[teamId] = null;
      else delete next[teamId];
      return next;
    });
  };

  const knownIdentities = useMemo(() => {
    const map = new Map<string, { name: string; email: string }>();
    state.committees.forEach((c) => {
      c.members.forEach((m) => {
        map.set(m.email.toLowerCase(), { name: m.name, email: m.email });
      });
    });
    return Array.from(map.values());
  }, [state.committees]);
  const reusableMembers = knownIdentities.filter(({ email }) =>
    !memberDrafts.some((member) => member.email.trim().toLowerCase() === email.toLowerCase()),
  );

  const editMembers = (committee?: Committee) => {
    setCommitteeName(committee?.name ?? '');
    setMemberDrafts(committee?.members.map(({ id, name, email }) => ({ id, name, email })) ??
      [{ name: '', email: '' }]);
    setFormError(null);
    setEditing('members');
  };

  const editAssignments = (committee: Committee) => {
    const firstAssigned = state.assignments.find((assignment) => assignment.committeeId === committee.id);
    const firstEvaluation = eligibleEvaluations.find(({ id }) => id === firstAssigned?.evaluationId)
      ?? eligibleEvaluations[0];
    selectEvaluation(firstEvaluation?.id ?? '', committee.id);
    setDeadline(new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10));
    setFormError(null);
    setEditing('teams');
  };

  const handleAddMemberRow = () => {
    setMemberDrafts((prev) => [...prev, { name: '', email: '' }]);
  };

  const handleReuseIdentity = (identity: { name: string; email: string }) => {
    setFormError(null);
    setMemberDrafts((prev) => {
      const emptyIdx = prev.findIndex((m) => !m.name.trim() && !m.email.trim());
      if (emptyIdx >= 0) {
        return prev.map((m, i) => (i === emptyIdx ? { ...identity } : m));
      }
      return [...prev, { ...identity }];
    });
  };

  const handleRemoveMemberRow = (idx: number) => {
    if (memberDrafts.length <= 1) {
      setFormError('A committee must have at least one member.');
      return;
    }
    setMemberDrafts((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleMemberChange = (
    idx: number,
    field: 'name' | 'email',
    value: string,
  ) => {
    setMemberDrafts((prev) =>
      prev.map((m, i) => (i === idx ? { ...m, [field]: value } : m)),
    );
  };

  const handleSaveCommittee = (e: React.FormEvent) => {
    e.preventDefault();
    if (editing === 'teams' && !selectedCommittee) return;
    const committee = editing === 'teams' ? selectedCommittee : undefined;
    setFormError(null);
    try {
      const saved = saveCommittee(
        committee?.name ?? committeeName,
        committee?.members ?? memberDrafts,
        editing === 'teams' && evaluationId ? {
          evaluationId,
          criterionIds,
          deadline,
          removedTeamIds: originalTeamIds.filter((id) => !Object.hasOwn(selectedTeams, id)),
          teams: teamOptions.filter(({ team }) => Object.hasOwn(selectedTeams, team.id))
            .map(({ team, students }) => ({
              teamId: team.id,
              studentIds: students
                .filter((student) => selectedTeams[team.id]?.includes(student.id) ?? true)
                .map((student) => student.id),
            })),
        } : undefined,
        selectedCommittee?.id,
      );
      if (!selectedCommittee) window.location.hash = 'committees/' + encodeURIComponent(saved.id);
      setEditing(null);
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : 'Failed to save committee');
    }
  };

  return (
    <div className="page-container">
      {selectedCommittee && (
        <a className="back-link-btn mb-3" href="#committees">
          <ArrowLeft size={15} aria-hidden="true" /> All committees
        </a>
      )}
      <div className="page-header">
        <div>
          <h1 className="page-title">{selectedCommittee?.name ?? 'Committees'}</h1>
          {!selectedCommittee && (
            <p className="page-description">Manage committee members and team assignments.</p>
          )}
        </div>
        {!selectedCommittee && (
          <button type="button" className="btn btn-primary" onClick={() => editMembers()}>
            <PlusCircle size={15} aria-hidden="true" /> New Committee
          </button>
        )}
      </div>

      {selectedCommittee ? (
        <div className="workspace-stack">
          <section className="workspace-section" aria-labelledby="committee-members-heading">
            <div className="structured-panel-header">
              <h2 className="panel-title" id="committee-members-heading">Members</h2>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => editMembers(selectedCommittee)}>
                <Pencil size={13} aria-hidden="true" /> Edit Committee
              </button>
            </div>
            <ul className="structured-list">
              {selectedCommittee.members.map((member) => (
                <li key={member.id} className="structured-list-row">
                  <strong>{member.name}</strong>
                  <span className="member-email">{member.email}</span>
                </li>
              ))}
            </ul>
          </section>

          <section className="workspace-section" aria-labelledby="committee-teams-heading">
            <div className="structured-panel-header">
              <h2 className="panel-title" id="committee-teams-heading">Assigned teams</h2>
              <button type="button" className="btn btn-primary btn-sm" onClick={() => editAssignments(selectedCommittee)}>
                <Users size={14} aria-hidden="true" /> {assignedTeams.length ? 'Manage Team Assignments' : 'Assign Teams'}
              </button>
            </div>
            {assignedTeams.length === 0 ? <p className="compact-empty">No teams assigned.</p> : (
              <ul className="structured-list">
                {assignedTeams.map((assignment) => {
                  const team = state.teams.find(({ id }) => id === assignment.teamId);
                  const evaluation = state.evaluations.find(({ id }) => id === assignment.evaluationId);
                  const progress = getAssignmentProgress(assignment, state.submissions);
                  const pending = assignment.assignedMembers.filter((member) =>
                    !progress.submissionsByMemberEmail[member.email.toLowerCase()],
                  ).map(({ name }) => name);
                  return (
                    <li key={assignment.id} className="structured-list-row">
                      <div className="row-main">
                        <div className="row-title-line">
                          <strong>{team?.name ?? assignment.teamId}</strong>
                          {assignment.status === 'approved' ? <Badge>Approved</Badge>
                            : assignment.status === 'ready_for_approval' &&
                              <Badge>{assignment.approvalHistory.length ? 'Needs Review' : 'Awaiting Approval'}</Badge>}
                        </div>
                        <p className="row-sub-line">
                          {evaluation?.name ?? assignment.evaluationId} · {assignment.studentIds.length} students · {progress.submittedCount}/{progress.requiredCount} members submitted
                        </p>
                        {pending.length > 0 && <p className="tiny-hint">Waiting for {pending.join(', ')}</p>}
                      </div>
                      <CommitteeInvitations assignment={assignment} onOpenEmail={onOpenInvitationEmail} />
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      ) : state.committees.length ? (
        <ul className="structured-list" aria-label="Committees">
          {state.committees.map((committee) => {
            const teams = new Set(state.assignments.filter(({ committeeId }) => committeeId === committee.id).map(({ teamId }) => teamId));
            return (
              <li key={committee.id} className="structured-list-row">
                <div className="row-main">
                  <a className="catalog-open" href={'#committees/' + encodeURIComponent(committee.id)}>
                    {committee.name} <ArrowRight size={14} aria-hidden="true" />
                  </a>
                  <p className="catalog-meta">{committee.members.length} members · {teams.size} teams</p>
                </div>
              </li>
            );
          })}
        </ul>
      ) : <p className="compact-empty">No committees yet.</p>}

      <Modal
        isOpen={editing !== null}
        onClose={() => setEditing(null)}
        title={editing === 'teams' ? 'Manage Team Assignments' : selectedCommittee ? 'Edit Committee' : 'New Committee'}
        maxWidth="780px"
      >
        <form onSubmit={handleSaveCommittee} className="eval-form">
          {formError && (
            <div className="form-error-alert" role="alert">
              <AlertCircle size={16} />
              <span>{formError}</span>
            </div>
          )}

          {editing === 'members' && (
            <>
              <div className="form-group">
                <label className="form-label" htmlFor="committee-name">
                  Committee Name <span className="req">*</span>
                </label>
                <input
                  id="committee-name"
                  type="text"
                  className="form-input"
                  placeholder="e.g. Committee 3"
                  value={committeeName}
                  onChange={(e) => setCommitteeName(e.target.value)}
                  data-dialog-initial-focus
                />
              </div>

              {reusableMembers.length > 0 && (
                <label className="form-group">
                  <span className="form-label">Reuse Existing Member</span>
                  <select className="form-input" value="" onChange={(event) => {
                    const member = reusableMembers.find(({ email }) => email === event.target.value);
                    if (member) handleReuseIdentity(member);
                  }}>
                    <option value="">Choose a member</option>
                    {reusableMembers.map(({ email, name }) => (
                      <option key={email} value={email}>{name} ({email})</option>
                    ))}
                  </select>
                </label>
              )}

              <div className="criteria-section">
                <div className="criteria-header">
                  <div>
                    <span className="criteria-title">Members ({memberDrafts.length})</span>
                    <span className="criteria-subtitle">
                      Each member receives their own invitation email when assigned
                    </span>
                  </div>
                  <button
                    type="button"
                    className="add-criterion-btn"
                    onClick={handleAddMemberRow}
                  >
                    <PlusCircle size={14} />
                    <span>Add Member</span>
                  </button>
                </div>

                <div className="criteria-list">
                  {memberDrafts.map((member, idx) => (
                    <div key={member.id || idx} className="committee-member-fields">
                      <label className="form-group">
                        <span className="form-label">Name</span>
                        <input type="text" className="form-input" value={member.name}
                          onChange={(event) => handleMemberChange(idx, 'name', event.target.value)} />
                      </label>
                      <label className="form-group">
                        <span className="form-label">Email</span>
                        <input type="email" className="form-input" value={member.email}
                          onChange={(event) => handleMemberChange(idx, 'email', event.target.value)} />
                      </label>
                      <button
                        type="button"
                        className="btn btn-secondary btn-icon-only"
                        onClick={() => handleRemoveMemberRow(idx)}
                        disabled={memberDrafts.length <= 1}
                        aria-label={`Remove ${member.name || 'member ' + (idx + 1)}`}
                      >
                        <Trash2 size={15} aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}

          {editing === 'teams' && (
            <div className="criteria-section">
              <div className="criteria-header">
                <span className="criteria-title">Team Assignments</span>
                <span className="selection-count" aria-live="polite">
                  {Object.keys(selectedTeams).length} selected
                </span>
              </div>
              {eligibleEvaluations.length === 0 ? (
                <p className="text-muted">Add external committee criteria to an evaluation to assign teams.</p>
              ) : (
                <>
                  <div className="form-row-2">
                    <div className="form-group">
                      <label className="form-label" htmlFor="committee-evaluation">Evaluation</label>
                      <select
                        id="committee-evaluation"
                        className="form-input"
                      data-dialog-initial-focus
                        value={evaluationId}
                        onChange={(event) => selectEvaluation(event.target.value, selectedCommittee?.id)}
                      >
                        {eligibleEvaluations.map((evaluation) => (
                          <option key={evaluation.id} value={evaluation.id}>{evaluation.name}</option>
                        ))}
                      </select>
                    </div>
                    <div className="form-group">
                      <label className="form-label" htmlFor="committee-deadline">Deadline for new teams (optional)</label>
                      <input
                        id="committee-deadline"
                        type="date"
                        className="form-input"
                        value={deadline}
                        onChange={(event) => setDeadline(event.target.value)}
                      />
                    </div>
                  </div>

                  <div className="form-group">
                    <span className="form-label" id="committee-criteria-label">
                      External criteria for new teams
                    </span>
                    <div className="check-list-box" role="group" aria-labelledby="committee-criteria-label">
                      {externalCriteria(evaluationId).map((criterion) => (
                        <label key={criterion.id} className="check-item-row">
                          <input
                            type="checkbox"
                            checked={criterionIds.includes(criterion.id)}
                            onChange={(event) => setCriterionIds(event.target.checked
                              ? [...criterionIds, criterion.id]
                              : criterionIds.filter((id) => id !== criterion.id))}
                          />
                          <span className="check-item-name">{criterion.name}</span>
                          <span className="tiny-hint">{formatScoreDisplay(criterion.maxScore)} pts</span>
                        </label>
                      ))}
                    </div>
                  </div>

                  <div className="form-group">
                    <div className="label-row-between">
                      <label className="form-label" htmlFor="committee-team-search">Search teams</label>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        disabled={!visibleTeams.some(canSelectTeam)}
                        onClick={() => setSelectedTeams((previous) => ({
                          ...Object.fromEntries(visibleTeams.filter(canSelectTeam).map(({ team }) => [team.id, null])),
                          ...previous,
                        }))}
                      >
                        {search ? 'Select All Results' : 'Select All'}
                      </button>
                    </div>
                    <div className="field-with-icon">
                      <Search size={16} aria-hidden="true" />
                      <input
                        id="committee-team-search"
                        type="search"
                        className="form-input"
                        placeholder="Team name or project"
                        value={teamSearch}
                        onChange={(event) => setTeamSearch(event.target.value)}
                      />
                    </div>
                    <div className="check-list-box team-choice-list" role="group" aria-label="Teams">
                      {visibleTeams.length === 0 && <p className="text-muted">No matching teams.</p>}
                      {visibleTeams.map((option) => {
                        const { team, students } = option;
                        const isAssigned = existingTeamIds.has(team.id);
                        const isLocked = lockedTeamIds.has(team.id);
                        const checked = Object.hasOwn(selectedTeams, team.id);
                        const selectedStudentIds = selectedTeams[team.id] ?? students.map((student) => student.id);
                        return (
                          <div key={team.id} className="team-choice">
                            <label className="check-item-row">
                              <input
                                type="checkbox"
                                checked={checked}
                                disabled={isLocked || (!checked && !canSelectTeam(option))}
                                onChange={(event) => toggleTeam(team.id, event.target.checked)}
                              />
                              <span className="check-item-name">
                                {team.name}
                                {team.projectTitle && <span className="tiny-hint">{team.projectTitle}</span>}
                              </span>
                              {isLocked && <Badge variant="neutral">Evaluation work saved</Badge>}
                              {!isAssigned && students.length === 0 && (
                                <Badge variant="neutral">No eligible students</Badge>
                              )}
                            </label>
                            {checked && !isAssigned && (
                              <details>
                                <summary>Students in {team.name} ({students.filter((student) => selectedStudentIds.includes(student.id)).length} selected)</summary>
                                {students.map((student) => (
                                  <label key={student.id} className="check-item-row">
                                    <input
                                      type="checkbox"
                                      checked={selectedStudentIds.includes(student.id)}
                                      onChange={(event) => setSelectedTeams((previous) => ({
                                        ...previous,
                                        [team.id]: event.target.checked
                                          ? [...selectedStudentIds, student.id]
                                          : selectedStudentIds.filter((id) => id !== student.id),
                                      }))}
                                    />
                                    <span className="check-item-name">{student.name}</span>
                                  </label>
                                ))}
                              </details>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          <div className="modal-actions">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setEditing(null)}
            >
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={editing === 'teams' && !evaluationId}>
              <CheckCircle2 size={15} />
              <span>{editing === 'teams' ? 'Save Assignments' : selectedCommittee ? 'Save Committee' : 'Create Committee'}</span>
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
