import React, { useState } from 'react';
import { Modal } from '../common/Modal';
import { Plus, Trash2, CheckCircle2, AlertCircle } from 'lucide-react';
import { evaluationService } from '../../api/evaluationService';
import { Evaluation } from '../../types';

interface CreateEvaluationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onEvaluationCreated: (evaluation: Evaluation) => void;
}

interface CriterionDraft {
  id: string;
  name: string;
  maxScore: string;
}

export const CreateEvaluationModal: React.FC<CreateEvaluationModalProps> = ({
  isOpen,
  onClose,
  onEvaluationCreated,
}) => {
  const [name, setName] = useState('');
  const [period, setPeriod] = useState('Term 1');
  const [criteria, setCriteria] = useState<CriterionDraft[]>([
    { id: '1', name: 'Oral', maxScore: '20' },
    { id: '2', name: 'Practical', maxScore: '30' },
    { id: '3', name: 'Coursework', maxScore: '50' },
  ]);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleAddCriterion = () => {
    setCriteria((prev) => [
      ...prev,
      { id: Date.now().toString(), name: '', maxScore: '20' },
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
    field: 'name' | 'maxScore',
    value: string,
  ) => {
    setCriteria((prev) =>
      prev.map((c) => (c.id === id ? { ...c, [field]: value } : c)),
    );
  };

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

    // Validate criteria
    for (let i = 0; i < criteria.length; i++) {
      const c = criteria[i];
      if (!c.name.trim()) {
        setError(`Criterion #${i + 1} must have a valid title.`);
        return;
      }
      const score = parseFloat(c.maxScore);
      if (isNaN(score) || score <= 0) {
        setError(`Criterion "${c.name}" must have a maximum score greater than 0.`);
        return;
      }
    }

    try {
      setIsSubmitting(true);
      const newEval = await evaluationService.createEvaluation({
        name: name.trim(),
        period: period.trim(),
        createdBy: 'Dr. Hazem El-Bakry',
        criteria: criteria.map((c, index) => ({
          name: c.name.trim(),
          maxScore: parseFloat(c.maxScore),
          order: index + 1,
        })),
      });

      // Reset form and notify parent
      setName('');
      setPeriod('Term 1');
      setCriteria([
        { id: '1', name: 'Oral', maxScore: '20' },
        { id: '2', name: 'Practical', maxScore: '30' },
        { id: '3', name: 'Coursework', maxScore: '50' },
      ]);
      onEvaluationCreated(newEval);
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to create evaluation');
    } finally {
      setIsSubmitting(false);
    }
  };

  const totalMaxScore = criteria.reduce(
    (sum, c) => sum + (parseFloat(c.maxScore) || 0),
    0,
  );

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Create New Evaluation"
      subtitle="Define a reusable evaluation structure with custom grading criteria"
      maxWidth="620px"
    >
      <form onSubmit={handleSubmit} className="eval-form">
        {error && (
          <div className="form-error-alert">
            <AlertCircle size={18} />
            <span>{error}</span>
          </div>
        )}

        <div className="form-group">
          <label className="form-label" htmlFor="eval-name">
            Evaluation Name <span className="req">*</span>
          </label>
          <input
            id="eval-name"
            type="text"
            className="form-input"
            placeholder="e.g. Graduation Project Evaluation"
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoFocus
          />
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
              <span className="criteria-title">Evaluation Criteria</span>
              <span className="criteria-subtitle">
                Total Max Score: <strong>{totalMaxScore} pts</strong>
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
              <div key={crit.id} className="criterion-row">
                <span className="crit-num">#{idx + 1}</span>
                <input
                  type="text"
                  className="form-input crit-name"
                  placeholder="Criterion Name (e.g. Implementation)"
                  value={crit.name}
                  onChange={(e) =>
                    handleCriterionChange(crit.id, 'name', e.target.value)
                  }
                />
                <div className="score-input-wrap">
                  <input
                    type="number"
                    min="1"
                    max="100"
                    step="0.5"
                    className="form-input crit-score"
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
                  title="Remove criterion"
                  disabled={criteria.length <= 1}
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
                <span>Save Evaluation</span>
              </>
            )}
          </button>
        </div>
      </form>
    </Modal>
  );
};
