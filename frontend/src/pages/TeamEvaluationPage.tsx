import React, { useEffect, useState, useCallback } from 'react';
import { Evaluation, Team, TeamEvaluationResponse } from '../types';
import { evaluationService } from '../api/evaluationService';
import { DynamicEvaluationTable } from '../components/evaluation/DynamicEvaluationTable';
import {
  ArrowLeft,
  GraduationCap,
  UserCheck,
  Users,
  PlusCircle,
  Calendar,
  AlertCircle,
} from 'lucide-react';
import { Badge } from '../components/common/Badge';

interface TeamEvaluationPageProps {
  team: Team;
  onBack: () => void;
  onOpenCreateEval: () => void;
  availableEvaluations: Evaluation[];
  onRefreshEvaluations: () => void;
}

export const TeamEvaluationPage: React.FC<TeamEvaluationPageProps> = ({
  team,
  onBack,
  onOpenCreateEval,
  availableEvaluations,
  onRefreshEvaluations,
}) => {
  const [selectedEvalId, setSelectedEvalId] = useState<string>('');
  const [evalData, setEvalData] = useState<TeamEvaluationResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Set default selected evaluation when available evaluations load
  useEffect(() => {
    if (availableEvaluations.length > 0 && !selectedEvalId) {
      setSelectedEvalId(availableEvaluations[0].id);
    }
  }, [availableEvaluations, selectedEvalId]);

  const fetchTeamEvaluationData = useCallback(async (evalId: string) => {
    if (!evalId) return;
    try {
      setLoading(true);
      setError(null);
      const data = await evaluationService.getTeamEvaluation(team.id, evalId);
      setEvalData(data);
    } catch (err: any) {
      setError(err.message || 'Failed to fetch team evaluation data');
    } finally {
      setLoading(false);
    }
  }, [team.id]);

  useEffect(() => {
    if (selectedEvalId) {
      fetchTeamEvaluationData(selectedEvalId);
    }
  }, [selectedEvalId, fetchTeamEvaluationData]);

  const activeEvaluation =
    evalData?.evaluation ||
    availableEvaluations.find((e) => e.id === selectedEvalId);

  return (
    <div className="page-container">
      {/* Navigation Header */}
      <div className="team-eval-header-nav">
        <button className="back-link-btn" onClick={onBack}>
          <ArrowLeft size={16} />
          <span>Back to Supervised Teams</span>
        </button>
      </div>

      {/* Team Details Hero Card */}
      <div className="team-hero-card">
        <div className="team-hero-top">
          <div className="team-hero-info">
            <div className="team-icon-large">
              <GraduationCap size={28} />
            </div>
            <div>
              <div className="team-hero-title-row">
                <h1 className="team-hero-title">{team.name}</h1>
                <Badge variant="primary">Graduation Project 2026</Badge>
              </div>
              <p className="team-hero-subtitle">
                Supervised academic team evaluation & grading console
              </p>
            </div>
          </div>

          <div className="team-eval-selector-wrap">
            <label className="selector-label" htmlFor="eval-select">
              Active Evaluation Scheme:
            </label>
            <div className="selector-controls">
              <select
                id="eval-select"
                className="form-select eval-dropdown"
                value={selectedEvalId}
                onChange={(e) => setSelectedEvalId(e.target.value)}
              >
                {availableEvaluations.map((ev) => (
                  <option key={ev.id} value={ev.id}>
                    {ev.name} ({ev.period})
                  </option>
                ))}
              </select>

              <button
                className="btn btn-secondary btn-icon-only"
                onClick={onOpenCreateEval}
                title="Create a new evaluation criteria scheme"
              >
                <PlusCircle size={16} />
              </button>
            </div>
          </div>
        </div>

        {/* Supervisors & Details Bar */}
        <div className="team-supervisors-bar">
          <div className="bar-item">
            <div className="bar-label">
              <UserCheck size={14} />
              <span>Supervising Doctors</span>
            </div>
            <div className="bar-values">
              {team.supervisingDoctors.map((doc, idx) => (
                <span key={idx} className="bar-chip doctor">
                  {doc}
                </span>
              ))}
            </div>
          </div>

          <div className="bar-item">
            <div className="bar-label">
              <UserCheck size={14} />
              <span>Teaching Assistants</span>
            </div>
            <div className="bar-values">
              {team.teachingAssistants.map((ta, idx) => (
                <span key={idx} className="bar-chip ta">
                  {ta}
                </span>
              ))}
            </div>
          </div>

          <div className="bar-item">
            <div className="bar-label">
              <Users size={14} />
              <span>Team Size</span>
            </div>
            <div className="bar-values">
              <span className="bar-text">
                {team.students.length} Registered Students
              </span>
            </div>
          </div>

          {activeEvaluation && (
            <div className="bar-item">
              <div className="bar-label">
                <Calendar size={14} />
                <span>Evaluation Period</span>
              </div>
              <div className="bar-values">
                <span className="bar-chip period">
                  {activeEvaluation.period}
                </span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Main Dynamic Evaluation Section */}
      <div className="evaluation-main-section">
        <div className="section-title-row">
          <div>
            <h2 className="section-title">
              {activeEvaluation?.name || 'Evaluation Table'}
            </h2>
            <p className="section-desc">
              Enter student scores for each criterion below. Criteria columns are generated dynamically from the selected evaluation.
            </p>
          </div>
        </div>

        {loading ? (
          <div className="loading-state">
            <div className="spinner" />
            <span>Loading evaluation criteria & saved scores...</span>
          </div>
        ) : error ? (
          <div className="error-state">
            <AlertCircle size={32} />
            <p>{error}</p>
            <button
              className="btn btn-secondary mt-3"
              onClick={() => fetchTeamEvaluationData(selectedEvalId)}
            >
              Try Again
            </button>
          </div>
        ) : evalData ? (
          <DynamicEvaluationTable
            teamId={team.id}
            teamName={team.name}
            evaluationId={evalData.evaluation.id}
            evaluationName={evalData.evaluation.name}
            criteria={evalData.evaluation.criteria}
            initialStudents={evalData.students}
            onScoresSaved={() => fetchTeamEvaluationData(selectedEvalId)}
          />
        ) : null}
      </div>
    </div>
  );
};
