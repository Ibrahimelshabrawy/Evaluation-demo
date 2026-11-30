import React, { useMemo, useState } from 'react';
import { Committee } from '../types';
import { useEvaluationStore } from '../context/EvaluationContext';
import { Modal } from '../components/common/Modal';
import { Badge } from '../components/common/Badge';
import {
  PlusCircle,
  Pencil,
  Trash2,
  Mail,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';

interface MemberDraft {
  id?: string;
  name: string;
  email: string;
}

export const CommitteesPage: React.FC = () => {
  const { state, createCommittee, updateCommittee } = useEvaluationStore();

  const [selectedCommitteeId, setSelectedCommitteeId] = useState<string>(
    state.committees[0]?.id || '',
  );
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCommittee, setEditingCommittee] = useState<Committee | null>(null);
  const [committeeName, setCommitteeName] = useState('');
  const [memberDrafts, setMemberDrafts] = useState<MemberDraft[]>([
    { name: '', email: '' },
  ]);
  const [formError, setFormError] = useState<string | null>(null);

  const selectedCommittee =
    state.committees.find((c) => c.id === selectedCommitteeId) ||
    state.committees[0] ||
    null;

  const knownIdentities = useMemo(() => {
    const map = new Map<string, { name: string; email: string }>();
    state.committees.forEach((c) => {
      c.members.forEach((m) => {
        map.set(m.email.toLowerCase(), { name: m.name, email: m.email });
      });
    });
    return Array.from(map.values());
  }, [state.committees]);

  const openCreateModal = () => {
    setEditingCommittee(null);
    setCommitteeName('');
    setMemberDrafts([{ name: '', email: '' }]);
    setFormError(null);
    setIsModalOpen(true);
  };

  const openEditModal = (committee: Committee) => {
    setEditingCommittee(committee);
    setCommitteeName(committee.name);
    setMemberDrafts(
      committee.members.map((m) => ({ id: m.id, name: m.name, email: m.email })),
    );
    setFormError(null);
    setIsModalOpen(true);
  };

  const handleAddMemberRow = () => {
    setMemberDrafts((prev) => [...prev, { name: '', email: '' }]);
  };

  const handleReuseIdentity = (identity: { name: string; email: string }) => {
    const exists = memberDrafts.some(
      (m) => m.email.trim().toLowerCase() === identity.email.toLowerCase(),
    );
    if (exists) {
      setFormError(`"${identity.email}" is already in this committee list.`);
      return;
    }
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
    setFormError(null);
    try {
      if (editingCommittee) {
        const updated = updateCommittee(editingCommittee.id, committeeName, memberDrafts);
        setSelectedCommitteeId(updated.id);
      } else {
        const created = createCommittee(committeeName, memberDrafts);
        setSelectedCommitteeId(created.id);
      }
      setIsModalOpen(false);
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : 'Failed to save committee');
    }
  };

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h1 className="page-title">Committees</h1>
          <p className="page-description">
            Create external evaluation committees and manage their individual members.
          </p>
        </div>

        <div className="page-header-actions">
          <button type="button" className="btn btn-primary" onClick={openCreateModal}>
            <PlusCircle size={15} />
            <span>New Committee</span>
          </button>
        </div>
      </div>

      <div className="assignments-master-detail">
        {/* Left: Committee List */}
        <section className="structured-panel">
          <div className="structured-panel-header">
            <h2 className="panel-title">Committees ({state.committees.length})</h2>
          </div>

          <div className="structured-list">
            {state.committees.map((committee) => {
              const isSelected = selectedCommittee?.id === committee.id;
              return (
                <button
                  key={committee.id}
                  type="button"
                  className={`structured-list-btn ${isSelected ? 'selected' : ''}`}
                  onClick={() => setSelectedCommitteeId(committee.id)}
                >
                  <div className="row-main">
                    <div className="row-title-line">
                      <strong>{committee.name}</strong>
                    </div>
                    <div className="row-sub-line">
                      <span>{committee.members.length} members</span>
                    </div>
                  </div>
                  <Badge variant="neutral">{committee.members.length}</Badge>
                </button>
              );
            })}
          </div>
        </section>

        {/* Right: Selected Committee Details & Members */}
        {selectedCommittee && (
          <section className="structured-panel">
            <div className="structured-panel-header">
              <div>
                <h2 className="panel-title">{selectedCommittee.name}</h2>
                <p className="panel-subtitle">
                  {selectedCommittee.members.length} committee member(s) • Created by{' '}
                  {selectedCommittee.createdBy}
                </p>
              </div>

              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => openEditModal(selectedCommittee)}
              >
                <Pencil size={13} />
                <span>Edit &amp; Manage Members</span>
              </button>
            </div>

            <div className="table-responsive">
              <table className="mini-progress-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Member Name</th>
                    <th>Email Address</th>
                  </tr>
                </thead>
                <tbody>
                  {selectedCommittee.members.map((member, idx) => (
                    <tr key={member.id}>
                      <td className="text-muted">{idx + 1}</td>
                      <td>
                        <div className="student-name-wrap">
                          <span className="student-avatar-letter">
                            {member.name.replace(/^Dr\.\s*/i, '').charAt(0)}
                          </span>
                          <strong>{member.name}</strong>
                        </div>
                      </td>
                      <td>
                        <span className="member-email">
                          <Mail size={12} /> {member.email}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </div>

      {/* Create / Edit Committee Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingCommittee ? `Edit ${editingCommittee.name}` : 'Create Committee'}
        subtitle="Add committee name and members (name and email address)"
        maxWidth="620px"
      >
        <form onSubmit={handleSaveCommittee} className="eval-form">
          {formError && (
            <div className="form-error-alert">
              <AlertCircle size={16} />
              <span>{formError}</span>
            </div>
          )}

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
              autoFocus
            />
          </div>

          {knownIdentities.length > 0 && (
            <div className="form-group">
              <span className="form-label">Reuse Existing Member</span>
              <div className="reuse-chips-wrap">
                {knownIdentities.map((idItem) => (
                  <button
                    key={idItem.email}
                    type="button"
                    className="preset-pill"
                    onClick={() => handleReuseIdentity(idItem)}
                    title={idItem.email}
                  >
                    + {idItem.name}
                  </button>
                ))}
              </div>
            </div>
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
                <div key={idx} className="criterion-row">
                  <span className="crit-num">#{idx + 1}</span>
                  <input
                    type="text"
                    className="form-input"
                    style={{ flex: 1 }}
                    placeholder="Member Name (e.g. Dr. Walid)"
                    value={member.name}
                    onChange={(e) => handleMemberChange(idx, 'name', e.target.value)}
                  />
                  <input
                    type="email"
                    className="form-input"
                    style={{ flex: 1.3 }}
                    placeholder="Email (e.g. walid@external.edu)"
                    value={member.email}
                    onChange={(e) => handleMemberChange(idx, 'email', e.target.value)}
                  />
                  <button
                    type="button"
                    className="crit-remove-btn"
                    onClick={() => handleRemoveMemberRow(idx)}
                    disabled={memberDrafts.length <= 1}
                    title="Remove member"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="modal-actions">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setIsModalOpen(false)}
            >
              Cancel
            </button>
            <button type="submit" className="btn btn-primary">
              <CheckCircle2 size={15} />
              <span>{editingCommittee ? 'Save Committee' : 'Create Committee'}</span>
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
