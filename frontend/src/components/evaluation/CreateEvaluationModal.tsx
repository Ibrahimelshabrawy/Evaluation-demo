import React, { useEffect, useState } from 'react';
import { Modal } from '../common/Modal';
import { Plus, Trash2, CheckCircle2, AlertCircle, UserCheck, Users } from 'lucide-react';
import { CriterionOwner, Evaluation } from '../../types';
import { useEvaluationStore } from '../../context/EvaluationContext';
import {
  formatScoreDisplay,
  resolveCriterionOwner,
  validateEvaluationCriteriaSum,
} from '../../utils/committeeCalculations';

interface CreateEvaluationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onEvaluationCreated?: (evaluation: Evaluation) => void;
  editingEvaluation?: Evaluation | null;
}

interface CriterionDraft {
  id: string;
  isExisting?: boolean;
  name: string;
  description: string;
  maxScore: string;
  owner: CriterionOwner;
}

const DEFAULT_CRITERIA: CriterionDraft[] = [
  { id: 'draft-1', name: 'Oral', description: '', maxScore: '20', owner: 'doctor' },
  { id: 'draft-2', name: 'Practical', description: '', maxScore: '30', owner: 'doctor' },
  { id: 'draft-3', name: 'Coursework', description: '', maxScore: '50', owner: 'doctor' },
];

export const CreateEvaluationModal: React.FC<CreateEvaluationModalProps> = ({
  isOpen,
  onClose,
  onEvaluationCreated,
  editingEvaluation = null,
}) => {
  const { createEvaluation, updateEvaluation, state } = useEvaluationStore();
  const isEditing = Boolean(editingEvaluation);

  const [name, setName] = useState('');
  const [period, setPeriod] = useState('Term 1');
  const [maxTotalScore, setMaxTotalScore] = useState('100');
  const [criteria, setCriteria] = useState<CriterionDraft[]>(DEFAULT_CRITERIA);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    if (editingEvaluation) {
      const sumMax = editingEvaluation.criteria.reduce((s, c) => s + c.maxScore, 0);
      setName(editingEvaluation.name);
      setPeriod(editingEvaluation.period);
      setMaxTotalScore(String(editingEvaluation.maxTotalScore ?? sumMax));
      setCriteria(
        [...editingEvaluation.criteria]
          .sort((a, b) => a.order - b.order)
          .map((c) => ({
            id: c.id,
            isExisting: true,
            name: c.name,
            description: c.description || '',
            maxScore: String(c.maxScore),
            owner: resolveCriterionOwner(c, state.criterionOwners),
          })),
      );
    } else {
      setName('');
      setPeriod('Term 1');
      setMaxTotalScore('100');
      setCriteria(DEFAULT_CRITERIA.map((d) => ({ ...d, id: `${Date.now()}-${d.id}` })));
    }
  }, [isOpen, editingEvaluation, state.criterionOwners]);

  const handleAddCriterion = () => {
    setCriteria((prev) => [
      ...prev,
      {
        id: `draft-${Date.now()}-${prev.length}`,
        name: '',
        description: '',
        maxScore: '20',
        owner: 'doctor',
      },
    ]);
  };

  const handleRemoveCriterion = (id: string) => {
    if (criteria.length <= 1) {
      setError('An evaluation must have at least one criterion.');
      return;
    }
    setCriteria((prev) => prev.filter((c) => c.id !== id));
  };

  const handleCriterionChange = (
    id: string,
    field: 'name' | 'description' | 'maxScore' | 'owner',
    value: string,
  ) => {
    setCriteria((prev) =>
      prev.map((c) => (c.id === id ? { ...c, [field]: value } : c)),
    );
  };

  const totalCriteriaScore = criteria.reduce(
    (sum, c) => sum + (parseFloat(c.maxScore) || 0),
    0,
  );
  const targetMax = parseFloat(maxTotalScore) || 0;
  const sumMatchesTarget = targetMax > 0 && Math.abs(totalCriteriaScore - targetMax) <= 0.001;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!name.trim()) {
      setError('Evaluation name is required.');
      return;
    }

    if (!period.trim()) {
      setError('Period is required (e.g. Term 1, Term 2, Yearly).');
      return;
    }

    const parsedTargetMax = parseFloat(maxTotalScore);
    const sumError = validateEvaluationCriteriaSum(
      criteria.map((c) => ({ name: c.name, maxScore: parseFloat(c.maxScore) })),
      parsedTargetMax,
    );
    if (sumError) {
      setError(sumError);
      return;
    }

    try {
      setIsSubmitting(true);
      const payload = {
        name: name.trim(),
        period: period.trim(),
        createdBy: 'Dr. Hazem El-Bakry',
        maxTotalScore: parsedTargetMax,
        criteria: criteria.map((c, index) => ({
          id: c.isExisting ? c.id : undefined,
          name: c.name.trim(),
          description: c.description.trim() || undefined,
          maxScore: parseFloat(c.maxScore),
          order: index + 1,
          owner: c.owner,
        })),
      };

      const saved = editingEvaluation
        ? await updateEvaluation(editingEvaluation.id, payload)
        : await createEvaluation(payload);

      if (onEvaluationCreated) {
        onEvaluationCreated(saved);
      }
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to save evaluation');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEditing ? 'Edit Evaluation' : 'New Evaluation'}
      maxWidth="740px"
    >
      <form onSubmit={handleSubmit} className="eval-form">
        {error && (
          <div className="form-error-alert" role="alert">
            <AlertCircle size={18} />
            <span>{error}</span>
          </div>
        )}

        <div className="form-row-2">
          <div className="form-group">
            <label className="form-label" htmlFor="eval-name">
              Evaluation Name <span className="req">*</span>
            </label>
            <input
              id="eval-name"
              type="text"
              className="form-input"
              placeholder="e.g. Final Defense Evaluation"
              value={name}
              onChange={(e) => setName(e.target.value)}
              data-dialog-initial-focus
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="eval-max-total">
              Evaluation Maximum Score <span className="req">*</span>
            </label>
            <div className="score-input-wrap">
              <input
                id="eval-max-total"
                type="number"
                min="1"
                step="0.5"
                className="form-input"
                style={{ width: '100%', paddingRight: '36px' }}
                value={maxTotalScore}
                onChange={(e) => setMaxTotalScore(e.target.value)}
              />
              <span className="pts-label">pts</span>
            </div>
          </div>
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="eval-period">
            Period / Semester <span className="req">*</span>
          </label>
          <div className="period-presets">
            {['Term 1', 'Term 2', 'Yearly', 'Summer'].map((p) => (
              <button
                type="button"
                key={p}
                className={`preset-pill ${period === p ? 'active' : ''}`}
                aria-pressed={period === p}
                onClick={() => setPeriod(p)}
              >
                {p}
              </button>
            ))}
          </div>
          <input
            id="eval-period"
            type="text"
            className="form-input mt-2"
            placeholder="Or type custom period..."
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
          />
        </div>

        <div className="criteria-section">
          <div className="criteria-header">
            <div>
              <span className="criteria-title">Evaluation Criteria &amp; Ownership</span>
              <span className="criteria-subtitle">
                Allocated{' '}
                <strong className={sumMatchesTarget ? 'text-success' : 'text-danger'}>
                  {formatScoreDisplay(totalCriteriaScore)} pts
                </strong>{' '}
                of <strong>{formatScoreDisplay(targetMax)} pts</strong>
                {!sumMatchesTarget && ' (Must match evaluation maximum)'}
              </span>
            </div>
            <button
              type="button"
              className="add-criterion-btn"
              onClick={handleAddCriterion}
            >
              <Plus size={15} />
              <span>Add Criterion</span>
            </button>
          </div>

          <div className="criteria-list">
            {criteria.map((crit, idx) => (
              <div key={crit.id} className="criterion-editor-card">
                <div className="criterion-fields">
                  <input
                    type="text"
                    className="form-input crit-name"
                    aria-label={`Criterion ${idx + 1} name`}
                    placeholder="Criterion name"
                    value={crit.name}
                    onChange={(e) =>
                      handleCriterionChange(crit.id, 'name', e.target.value)
                    }
                  />
                  <div className="owner-toggle-group" role="group" aria-label={`Grade source for criterion ${idx + 1}`}>
                    <button
                      type="button"
                      className={`owner-toggle-btn ${crit.owner === 'doctor' ? 'active-doctor' : ''}`}
                      aria-pressed={crit.owner === 'doctor'}
                      onClick={() => handleCriterionChange(crit.id, 'owner', 'doctor')}
                    >
                      <UserCheck size={13} />
                      <span>Doctor</span>
                    </button>
                    <button
                      type="button"
                      className={`owner-toggle-btn ${crit.owner === 'external_committee' ? 'active-committee' : ''}`}
                      aria-pressed={crit.owner === 'external_committee'}
                      onClick={() =>
                        handleCriterionChange(crit.id, 'owner', 'external_committee')
                      }
                    >
                      <Users size={13} />
                      <span>External Committee</span>
                    </button>
                  </div>
                  <div className="score-input-wrap">
                    <input
                      type="number"
                      min="0.5"
                      step="0.5"
                      className="form-input crit-score"
                      aria-label={`Maximum points for criterion ${idx + 1}`}
                      placeholder="Max"
                      value={crit.maxScore}
                      onChange={(e) =>
                        handleCriterionChange(crit.id, 'maxScore', e.target.value)
                      }
                    />
                    <span className="pts-label">pts</span>
                  </div>
                  <button
                    type="button"
                    className="crit-remove-btn"
                    onClick={() => handleRemoveCriterion(crit.id)}
                    aria-label={`Remove criterion ${idx + 1}`}
                    disabled={criteria.length <= 1}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
                <input
                  type="text"
                  className="form-input crit-desc-input"
                  aria-label={`Description for criterion ${idx + 1}`}
                  placeholder="Grading guidance (optional)"
                  value={crit.description}
                  onChange={(e) =>
                    handleCriterionChange(crit.id, 'description', e.target.value)
                  }
                />
              </div>
            ))}
          </div>
        </div>

        <div className="modal-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onClose}
            disabled={isSubmitting}
          >
            Cancel
          </button>
          <button
            type="submit"
            className="btn btn-primary"
            disabled={isSubmitting}
          >
            {isSubmitting ? (
              <span>Saving...</span>
            ) : (
              <>
                <CheckCircle2 size={16} />
                <span>{isEditing ? 'Update Evaluation' : 'Save Evaluation'}</span>
              </>
            )}
          </button>
        </div>
      </form>
    </Modal>
  );
};
