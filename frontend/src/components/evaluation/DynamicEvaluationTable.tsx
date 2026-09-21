import React, { useState, useEffect } from 'react';
import {
  EvaluationCriterion,
  ScoreEntry,
  StudentScoreRow,
} from '../../types';
import {
  Save,
  Download,
  CheckCircle,
  AlertTriangle,
  RotateCcw,
} from 'lucide-react';
import { evaluationService } from '../../api/evaluationService';

interface DynamicEvaluationTableProps {
  teamId: string;
  teamName: string;
  evaluationId: string;
  evaluationName: string;
  criteria: EvaluationCriterion[];
  initialStudents: StudentScoreRow[];
  onScoresSaved?: () => void;
}

export const DynamicEvaluationTable: React.FC<DynamicEvaluationTableProps> = ({
  teamId,
  teamName,
  evaluationId,
  evaluationName,
  criteria,
  initialStudents,
  onScoresSaved,
}) => {
  // Local state for all cell inputs: [studentId][criterionId] -> string representation (to handle empty cells)
  const [scoresMap, setScoresMap] = useState<Record<string, Record<string, string>>>({});
  const [initialSnapshot, setInitialSnapshot] = useState<string>('');
  const [isSaving, setIsSaving] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  // Sync state whenever initialStudents or criteria changes
  useEffect(() => {
    const newMap: Record<string, Record<string, string>> = {};
    initialStudents.forEach((student) => {
      newMap[student.id] = {};
      criteria.forEach((crit) => {
        const val = student.scores[crit.id];
        newMap[student.id][crit.id] =
          val !== null && val !== undefined ? String(val) : '';
      });
    });

    setScoresMap(newMap);
    setInitialSnapshot(JSON.stringify(newMap));
    setSaveSuccess(false);
    setSaveError(null);
  }, [initialStudents, criteria, evaluationId]);

  const hasUnsavedChanges = JSON.stringify(scoresMap) !== initialSnapshot;

  const handleScoreChange = (
    studentId: string,
    criterionId: string,
    value: string,
  ) => {
    setSaveSuccess(false);
    setSaveError(null);
    setScoresMap((prev) => ({
      ...prev,
      [studentId]: {
        ...(prev[studentId] || {}),
        [criterionId]: value,
      },
    }));
  };

  const handleReset = () => {
    if (initialSnapshot) {
      setScoresMap(JSON.parse(initialSnapshot));
      setSaveError(null);
    }
  };

  const handleSave = async () => {
    setSaveError(null);
    setSaveSuccess(false);

    // Validate scores: cannot be negative or exceed maxScore
    for (const student of initialStudents) {
      for (const crit of criteria) {
        const raw = scoresMap[student.id]?.[crit.id];
        if (raw !== undefined && raw.trim() !== '') {
          const num = parseFloat(raw);
          if (isNaN(num)) {
            setSaveError(
              `Invalid numeric value for ${student.name} in "${crit.name}".`,
            );
            return;
          }
          if (num < 0) {
            setSaveError(`Score cannot be negative for ${student.name}.`);
            return;
          }
          if (num > crit.maxScore) {
            setSaveError(
              `Score ${num} for ${student.name} in "${crit.name}" exceeds the maximum score of ${crit.maxScore}.`,
            );
            return;
          }
        }
      }
    }

    try {
      setIsSaving(true);
      const entries: ScoreEntry[] = [];

      initialStudents.forEach((student) => {
        criteria.forEach((crit) => {
          const raw = scoresMap[student.id]?.[crit.id];
          const score =
            raw !== undefined && raw.trim() !== '' ? parseFloat(raw) : null;
          entries.push({
            studentId: student.id,
            criterionId: crit.id,
            score,
          });
        });
      });

      await evaluationService.saveScores(teamId, evaluationId, entries);
      setInitialSnapshot(JSON.stringify(scoresMap));
      setSaveSuccess(true);
      if (onScoresSaved) onScoresSaved();

      setTimeout(() => {
        setSaveSuccess(false);
      }, 4000);
    } catch (err: any) {
      setSaveError(err.message || 'Failed to save scores to database');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDownloadExcel = async () => {
    try {
      setIsDownloading(true);
      const filename = `${teamName}_${evaluationName}.xlsx`;
      await evaluationService.downloadExcel(teamId, evaluationId, filename);
    } catch (err: any) {
      setSaveError(err.message || 'Failed to generate Excel file');
    } finally {
      setIsDownloading(false);
    }
  };

  const totalMaxPoints = criteria.reduce((sum, c) => sum + c.maxScore, 0);

  return (
    <div className="dynamic-table-container">
      {/* Table Toolbar */}
      <div className="table-toolbar">
        <div className="toolbar-left">
          <div className="eval-info-chip">
            <span className="eval-chip-title">{evaluationName}</span>
            <span className="eval-chip-period">
              Total: <strong>{totalMaxPoints} pts</strong>
            </span>
          </div>

          {hasUnsavedChanges && (
            <span className="unsaved-badge">
              <span className="pulse-dot" />
              Unsaved changes
            </span>
          )}

          {saveSuccess && (
            <span className="saved-badge">
              <CheckCircle size={15} />
              Saved successfully!
            </span>
          )}
        </div>

        <div className="toolbar-right">
          {hasUnsavedChanges && (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={handleReset}
              disabled={isSaving}
              title="Discard unsaved changes"
            >
              <RotateCcw size={14} />
              <span>Discard</span>
            </button>
          )}

          <button
            type="button"
            className="btn btn-primary"
            onClick={handleSave}
            disabled={isSaving}
            id="save-changes-btn"
          >
            <Save size={16} />
            <span>{isSaving ? 'Saving...' : 'Save Changes'}</span>
          </button>

          <button
            type="button"
            className="btn btn-excel"
            onClick={handleDownloadExcel}
            disabled={isDownloading}
            id="download-excel-btn"
          >
            <Download size={16} />
            <span>{isDownloading ? 'Exporting...' : 'Download Excel'}</span>
          </button>
        </div>
      </div>

      {saveError && (
        <div className="table-error-banner">
          <AlertTriangle size={18} />
          <span>{saveError}</span>
        </div>
      )}

      {/* Responsive Table */}
      <div className="table-responsive">
        <table className="evaluation-table" id="team-evaluation-table">
          <thead>
            <tr>
              <th className="th-student-name">Student Name</th>
              <th className="th-student-id">Student ID</th>
              {criteria.map((crit) => (
                <th key={crit.id} className="th-criterion">
                  <div className="crit-header-cell">
                    <span className="crit-title">{crit.name}</span>
                    <span className="crit-max-tag">Max: {crit.maxScore}</span>
                  </div>
                </th>
              ))}
              <th className="th-total">
                <div className="crit-header-cell">
                  <span className="crit-title">Total</span>
                  <span className="crit-max-tag">/{totalMaxPoints}</span>
                </div>
              </th>
            </tr>
          </thead>
          <tbody>
            {initialStudents.length === 0 ? (
              <tr>
                <td colSpan={criteria.length + 3} className="empty-table-cell">
                  No students in this team yet.
                </td>
              </tr>
            ) : (
              initialStudents.map((student) => {
                let rowTotal = 0;
                let hasAnyEnteredScore = false;

                return (
                  <tr key={student.id} className="table-row">
                    <td className="cell-student-name">
                      <div className="student-name-wrap">
                        <span className="student-avatar-letter">
                          {student.name.charAt(0)}
                        </span>
                        <span className="student-fullname">{student.name}</span>
                      </div>
                    </td>
                    <td className="cell-student-id">
                      <span className="student-id-code">{student.studentId}</span>
                    </td>

                    {/* Dynamic Criteria Input Cells */}
                    {criteria.map((crit) => {
                      const valStr = scoresMap[student.id]?.[crit.id] ?? '';
                      const numVal = parseFloat(valStr);
                      const isOverMax = !isNaN(numVal) && numVal > crit.maxScore;
                      const isNegative = !isNaN(numVal) && numVal < 0;
                      const hasError = isOverMax || isNegative;

                      if (!isNaN(numVal)) {
                        rowTotal += numVal;
                        hasAnyEnteredScore = true;
                      }

                      return (
                        <td key={crit.id} className="cell-criterion-input">
                          <div className={`score-input-container ${hasError ? 'input-error' : ''}`}>
                            <input
                              type="number"
                              min="0"
                              max={crit.maxScore}
                              step="0.5"
                              placeholder="—"
                              className={`score-cell-input ${valStr !== '' ? 'has-value' : ''}`}
                              value={valStr}
                              onChange={(e) =>
                                handleScoreChange(
                                  student.id,
                                  crit.id,
                                  e.target.value,
                                )
                              }
                              title={`Max: ${crit.maxScore} pts`}
                            />
                          </div>
                        </td>
                      );
                    })}

                    {/* Computed Total Cell */}
                    <td className="cell-total">
                      <span
                        className={`total-score-badge ${hasAnyEnteredScore ? 'scored' : 'unscored'}`}
                      >
                        {hasAnyEnteredScore ? `${rowTotal}` : '—'}
                      </span>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
