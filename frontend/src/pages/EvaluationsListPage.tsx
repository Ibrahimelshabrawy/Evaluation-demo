import React from 'react';
import { Evaluation } from '../types';
import {
  ClipboardList,
  PlusCircle,
  Calendar,
  Layers,
  Award,
} from 'lucide-react';
import { Badge } from '../components/common/Badge';

interface EvaluationsListPageProps {
  evaluations: Evaluation[];
  onOpenCreateEval: () => void;
  onSelectEvaluation?: (evaluation: Evaluation) => void;
}

export const EvaluationsListPage: React.FC<EvaluationsListPageProps> = ({
  evaluations,
  onOpenCreateEval,
}) => {
  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h1 className="page-title">Evaluation Schemes</h1>
          <p className="page-description">
            Reusable academic evaluation rubrics applied across all student teams. Add dynamic criteria with maximum scores.
          </p>
        </div>

        <div className="page-header-actions">
          <button className="btn btn-primary" onClick={onOpenCreateEval}>
            <PlusCircle size={16} />
            <span>New Evaluation</span>
          </button>
        </div>
      </div>

      <div className="evaluations-grid">
        {evaluations.map((ev) => {
          const totalPoints = ev.criteria.reduce(
            (sum, c) => sum + c.maxScore,
            0,
          );

          return (
            <div key={ev.id} className="evaluation-card">
              <div className="eval-card-header">
                <div className="eval-card-icon">
                  <ClipboardList size={20} />
                </div>
                <div>
                  <h3 className="eval-card-title">{ev.name}</h3>
                  <div className="eval-card-meta">
                    <span className="eval-period-tag">
                      <Calendar size={12} />
                      {ev.period}
                    </span>
                    <span className="eval-creator-tag">
                      By {ev.createdBy || 'Doctor'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="eval-criteria-list">
                <div className="eval-criteria-title">
                  <Layers size={13} />
                  <span>Evaluation Criteria ({ev.criteria.length})</span>
                </div>
                <div className="criteria-chips-wrap">
                  {ev.criteria.map((c) => (
                    <div key={c.id} className="criterion-spec-chip">
                      <span className="c-name">{c.name}</span>
                      <span className="c-score">{c.maxScore} pts</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="eval-card-footer">
                <div className="eval-total-summary">
                  <Award size={16} />
                  <span>Total Maximum:</span>
                  <strong>{totalPoints} Points</strong>
                </div>
                <Badge variant="success">Active Scheme</Badge>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
