import type { CombinedEvaluation, CombinedEvaluationInput, DemoStoreState, Evaluation, Student } from '../types';

export const DEMO_COHORT_ID = 'demo-academic-cohort';

export function getCohortStudents(state: DemoStoreState, cohortId: string): Student[] {
  const byId = new Map<string, Student>();
  for (const team of state.teams) {
    if ((team.cohortId ?? DEMO_COHORT_ID) !== cohortId) continue;
    for (const student of team.students) byId.set(student.id, student);
  }
  return [...byId.values()].sort((a, b) => a.studentId.localeCompare(b.studentId));
}

export function getEvaluationMaximum(evaluation: Evaluation): number {
  return evaluation.maxTotalScore ?? evaluation.criteria.reduce((total, criterion) => total + criterion.maxScore, 0);
}

export function getStudentEvaluationGrades(
  evaluation: Evaluation,
  scores: DemoStoreState['officialScores'][string] | undefined,
) {
  const criterionScores: Record<string, number | null> = {};
  let total = 0;
  let complete = evaluation.criteria.length > 0;
  for (const criterion of evaluation.criteria) {
    const score = scores?.[criterion.id];
    if (score === undefined || !Number.isFinite(score) || score < 0 || score > criterion.maxScore) {
      criterionScores[criterion.id] = null;
      complete = false;
    } else {
      criterionScores[criterion.id] = score;
      total += score;
    }
  }
  return {
    criterionScores,
    score: complete ? total : null,
    maxScore: getEvaluationMaximum(evaluation),
  };
}

export function getEvaluationCompletionError(state: DemoStoreState, evaluation: Evaluation): string | null {
  const maxScore = getEvaluationMaximum(evaluation);
  if (!Number.isFinite(maxScore) || maxScore <= 0) return 'The evaluation must have a positive maximum grade.';
  if (state.assignments.some((assignment) =>
    assignment.evaluationId === evaluation.id && assignment.status !== 'approved',
  )) {
    return 'Approve outstanding committee results before marking this evaluation complete.';
  }
  const students = getCohortStudents(state, evaluation.cohortId ?? DEMO_COHORT_ID);
  if (!students.some((student) => getStudentEvaluationGrades(evaluation, state.officialScores[student.id]).score !== null)) {
    return 'Enter a complete official grade for at least one student before marking this evaluation complete.';
  }
  return null;
}

export function validateCombinedEvaluation(
  state: DemoStoreState,
  input: CombinedEvaluationInput,
): { error: string; cohortId?: never } | { error?: never; cohortId: string } {
  if (!input.name.trim()) return { error: 'Enter a name for the combined evaluation.' };
  if (input.sourceEvaluationIds.length < 2) return { error: 'Select at least two completed evaluations.' };
  if (new Set(input.sourceEvaluationIds).size !== input.sourceEvaluationIds.length) {
    return { error: 'Select each evaluation once.' };
  }

  let cohortId: string | undefined;
  for (const sourceId of input.sourceEvaluationIds) {
    const evaluation = state.evaluations.find((item) => item.id === sourceId);
    if (!evaluation?.completedAt) return { error: 'Only completed evaluations can be combined.' };
    const evaluationCohort = evaluation.cohortId ?? DEMO_COHORT_ID;
    if (cohortId !== undefined && cohortId !== evaluationCohort) {
      return { error: 'Choose evaluations from the same academic cohort.' };
    }
    cohortId = evaluationCohort;
    const maximum = getEvaluationMaximum(evaluation);
    if (!Number.isFinite(maximum) || maximum <= 0) {
      return { error: 'Each source evaluation must have a positive maximum grade.' };
    }
  }

  return { cohortId: cohortId ?? DEMO_COHORT_ID };
}

export function getCombinedSources(state: DemoStoreState, sourceEvaluationIds: string[]) {
  return sourceEvaluationIds.map((id) => state.evaluations.find((evaluation) => evaluation.id === id));
}

export function getCombinedMaximum(evaluations: (Evaluation | undefined)[]): number | null {
  let total = 0;
  for (const evaluation of evaluations) {
    if (!evaluation) return null;
    total += getEvaluationMaximum(evaluation);
  }
  return total;
}

export function calculateCombinedResults(
  state: DemoStoreState,
  combined: Pick<CombinedEvaluation, 'cohortId' | 'sourceEvaluationIds'> &
    Partial<Pick<CombinedEvaluation, 'approvals'>>,
  students = getCohortStudents(state, combined.cohortId),
) {
  const evaluations = getCombinedSources(state, combined.sourceEvaluationIds);

  return students.map((student) => {
    const sourceGrades = evaluations.map((evaluation) => evaluation
      ? getStudentEvaluationGrades(evaluation, state.officialScores[student.id])
      : null);
    const completeGrades = sourceGrades.flatMap((grade) => grade && grade.score !== null
      ? [{ ...grade, score: grade.score }]
      : []);
    const score = sourceGrades.length >= 2 && completeGrades.length === sourceGrades.length
      ? completeGrades.reduce((total, grade) => total + grade.score, 0)
      : null;
    const approval = combined.approvals?.[student.id];
    const needsReview = Boolean(approval && (
      approval.needsReview ||
      sourceGrades.length !== approval.sourceGrades.length ||
      sourceGrades.some((grade, index) => {
        const previous = approval.sourceGrades[index];
        if (!grade || !previous || grade.score !== previous.score || grade.maxScore !== previous.maxScore) {
          return true;
        }
        const previousScores = previous.criterionScores;
        return previousScores && (
          Object.keys(previousScores).length !== Object.keys(grade.criterionScores).length ||
          Object.entries(grade.criterionScores).some(([id, value]) => previousScores[id] !== value)
        );
      })
    ));

    return { student, sourceGrades, completeGrades, score, approval, needsReview };
  });
}

type PreviousCombinedEvaluation = Omit<CombinedEvaluation, 'sourceEvaluationIds'> & {
  sources: { evaluationId: string }[];
};

export function restoreCombinedEvaluations(
  saved: (CombinedEvaluation | PreviousCombinedEvaluation)[] = [],
): CombinedEvaluation[] {
  return saved.map((combined) => {
    if ('sourceEvaluationIds' in combined) return combined;
    return {
      id: combined.id,
      name: combined.name,
      cohortId: combined.cohortId,
      sourceEvaluationIds: [...new Set(combined.sources.map((source) => source.evaluationId))],
      approvals: Object.fromEntries(Object.entries(combined.approvals).map(([id, approval]) =>
        [id, { ...approval, needsReview: true }],
      )),
    };
  });
}

export function flagChangedCombinedResults(state: DemoStoreState): DemoStoreState {
  let changed = false;
  const combinedEvaluations = state.combinedEvaluations.map((combined) => {
    if (!Object.keys(combined.approvals).length) return combined;

    const approvals = { ...combined.approvals };
    let hasNewFlags = false;
    for (const row of calculateCombinedResults(state, combined)) {
      if (!row.approval || row.approval.needsReview || !row.needsReview) continue;
      approvals[row.student.id] = { ...row.approval, needsReview: true };
      hasNewFlags = true;
    }
    if (!hasNewFlags) return combined;
    changed = true;
    return { ...combined, approvals };
  });
  return changed ? { ...state, combinedEvaluations } : state;
}
