import type { ReactNode } from 'react';
import { Download } from 'lucide-react';
import type { CriterionOwner, DemoStoreState, Evaluation, Student } from '../../types';
import { getCombinedMaximum, getEvaluationMaximum, getStudentEvaluationGrades } from '../../utils/combinedEvaluations';
import { formatScoreDisplay, resolveCriterionOwner } from '../../utils/committeeCalculations';

interface CommitteeGradeDetails {
  note: string;
  previewScore?: number;
  members: { id: string; name: string; score: number | null }[];
}

interface ResultsRow {
  student: Student;
  sourceGrades: (ReturnType<typeof getStudentEvaluationGrades> | null)[];
  score: number | null;
  status?: string;
  committeeDetails?: Map<string, CommitteeGradeDetails>;
}

interface HeaderCell {
  label: string;
  maximum?: number | null;
  colSpan?: number;
  rowSpan?: number;
  kind?: 'student' | 'group' | 'total';
}

const gradeSources: { owner: CriterionOwner; label: string }[] = [
  { owner: 'doctor', label: 'Supervising Doctors' },
  { owner: 'external_committee', label: 'External Committee' },
];

const gradeText = (value: number | null | undefined, missing: string) =>
  value == null ? missing : formatScoreDisplay(value);

export function ResultsSheet({
  evaluations,
  owners,
  rows,
  combined = false,
  exportName,
  controls,
}: {
  evaluations: (Evaluation | undefined)[];
  owners: DemoStoreState['criterionOwners'];
  rows: ResultsRow[];
  combined?: boolean;
  exportName?: string;
  controls?: ReactNode;
}) {
  const maximum = combined ? getCombinedMaximum(evaluations) : evaluations[0] && getEvaluationMaximum(evaluations[0]);
  const sources = evaluations.map((evaluation) => {
    const ordered = [...(evaluation?.criteria ?? [])].sort((a, b) => a.order - b.order);
    const groups = gradeSources.map((source) => ({
      label: source.label,
      criteria: ordered.filter((criterion) => resolveCriterionOwner(criterion, owners) === source.owner),
    })).filter((group) => group.criteria.length > 0);
    const criteria = groups.flatMap((group) => group.criteria);
    return { evaluation, groups, criteria, width: criteria.length + Number(combined) };
  });
  const columnCount = 2 + sources.reduce((width, source) => width + source.width, 0) + (combined ? 2 : 1);
  const levels = combined ? 3 : 2;
  const header = Array.from({ length: levels }, () => Array<HeaderCell | undefined>(columnCount).fill(undefined));
  const sourceLevel = levels - 2;
  const criterionLevel = levels - 1;
  header[0][0] = { label: 'Student / Institutional ID', rowSpan: levels, colSpan: 2, kind: 'student' };

  let column = 2;
  for (const { evaluation, groups, width } of sources) {
    const maximum = evaluation ? getEvaluationMaximum(evaluation) : null;
    if (combined) {
      header[0][column] = { label: evaluation?.name ?? 'Unavailable evaluation', maximum, colSpan: width, kind: 'group' };
    }
    for (const group of groups) {
      header[sourceLevel][column] = { label: group.label, colSpan: group.criteria.length, kind: 'group' };
      for (const criterion of group.criteria) {
        header[criterionLevel][column++] = { label: criterion.name, maximum: criterion.maxScore };
      }
    }
    if (combined) {
      header[sourceLevel][column++] = { label: 'Subtotal', maximum, rowSpan: 2, kind: 'total' };
    }
  }
  header[0][column++] = { label: combined ? 'Combined total' : 'Total grade', maximum, rowSpan: levels, kind: 'total' };
  if (combined) header[0][column] = { label: 'Status', rowSpan: levels };

  const exportResults = () => {
    const exportHeader = header.map((level, index) => level.map((cell, columnIndex) => {
      if (columnIndex < 2) {
        return index === criterionLevel ? ['Student name', 'Institutional ID'][columnIndex] : '';
      }
      if (!cell) return '';
      return cell.maximum == null ? cell.label : cell.label + ' (max ' + formatScoreDisplay(cell.maximum) + ')';
    }));
    const data = rows.map((row) => [
      row.student.name,
      row.student.studentId,
      ...sources.flatMap(({ criteria }, index) => {
        const grade = row.sourceGrades[index];
        const values = criteria.map((criterion) => {
          const score = gradeText(grade?.criterionScores[criterion.id], 'Missing');
          const details = row.committeeDetails?.get(criterion.id);
          return details && details.note !== 'Approved' ? score + ' (' + details.note + ')' : score;
        });
        if (combined) values.push(gradeText(grade?.score, 'Incomplete'));
        return values;
      }),
      gradeText(row.score, 'Incomplete'),
      ...(combined ? [row.status ?? ''] : []),
    ]);
    const csv = [...exportHeader, ...data].map((line) => line.map((value) => {
      const text = /^\s*[=+@-]/.test(value) ? "'" + value : value;
      return '"' + text.replace(/"/g, '""') + '"';
    }).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = (exportName ?? 'Results').replace(/[<>:"/\\|?*]/g, '_') + '.csv';
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
  };

  return (
    <section className="results-sheet">
      {controls && (
        <div className="results-toolbar">
          {controls}
          {exportName && (
            <button className="btn btn-secondary results-export" type="button" onClick={exportResults} disabled={!rows.length}>
              <Download size={15} aria-hidden="true" /> Export CSV
            </button>
          )}
        </div>
      )}
      {!evaluations.length ? (
        <p className="compact-empty">No evaluations available.</p>
      ) : (
        <div className="table-responsive results-scroll" role="region" aria-label={combined ? 'Combined results' : 'Evaluation results'} tabIndex={0}>
          <table className="evaluation-table results-table">
            <thead>
              {header.map((level, levelIndex) => (
                <tr key={levelIndex}>
                  {level.map((cell, index) => cell && (
                    <th key={index} className={cell.kind ? 'results-' + cell.kind : undefined}
                      scope={cell.kind === 'group' ? undefined : 'col'}
                      colSpan={cell.colSpan} rowSpan={cell.rowSpan}>
                      {cell.label}
                      {cell.maximum != null && <span className="results-maximum">Max {formatScoreDisplay(cell.maximum)}</span>}
                    </th>
                  ))}
                </tr>
              ))}
            </thead>
            <tbody>
              {rows.length === 0 && (
                <tr><td colSpan={columnCount} className="empty-table-cell">No students in the selected team.</td></tr>
              )}
              {rows.map((row) => (
                <tr key={row.student.id}>
                  <th scope="row" colSpan={2} className="results-student">
                    {row.student.name}
                    <span className="results-maximum">{row.student.studentId}</span>
                  </th>
                  {sources.flatMap(({ evaluation, criteria }, index) => {
                    const grade = row.sourceGrades[index];
                    const cells = criteria.map((criterion) => {
                      const score = grade?.criterionScores[criterion.id];
                      const details = row.committeeDetails?.get(criterion.id);
                      return (
                        <td key={criterion.id} className={score == null ? 'results-missing' : undefined}>
                          {details ? (
                            <details className="results-member-grades">
                              <summary aria-label={criterion.name + ' committee grades, ' + gradeText(score, 'Missing')}>
                                {gradeText(score, 'Missing')}
                                {details.note !== 'Approved' && <span className="results-maximum">{details.note}</span>}
                              </summary>
                              {details.previewScore !== undefined && (
                                <div className="results-preview-score">Pending average {formatScoreDisplay(details.previewScore)}</div>
                              )}
                              <ul>
                                {details.members.map((member) => (
                                  <li key={member.id}>{member.name}: {gradeText(member.score, 'Missing')}</li>
                                ))}
                              </ul>
                            </details>
                          ) : gradeText(score, 'Missing')}
                        </td>
                      );
                    });
                    if (combined) cells.push(
                      <td key={(evaluation?.id ?? index) + '-subtotal'} className="results-total">
                        {gradeText(grade?.score, 'Incomplete')}
                      </td>,
                    );
                    return cells;
                  })}
                  <td className="results-total">{gradeText(row.score, 'Incomplete')}</td>
                  {combined && <td className="results-status">{row.status}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
