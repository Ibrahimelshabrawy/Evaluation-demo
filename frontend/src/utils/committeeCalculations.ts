import type {
  CommitteeAssignment,
  DemoStoreState,
  CriterionOwner,
  EvaluationCriterion,
  MemberSubmission,
  Student,
} from '../types';

export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Explicit demo migration default: persisted criteria without an owner default to 'doctor',
 * preserving existing scores and avoiding silent reinterpretation of committee records.
 */
export function resolveCriterionOwner(
  criterion: Pick<EvaluationCriterion, 'id' | 'owner'>,
  ownerOverrides?: Record<string, CriterionOwner>,
): CriterionOwner {
  if (criterion.owner === 'doctor' || criterion.owner === 'external_committee') {
    return criterion.owner;
  }
  const override = ownerOverrides?.[criterion.id];
  if (override === 'doctor' || override === 'external_committee') {
    return override;
  }
  return 'doctor';
}

export function isValidEmail(email: string): boolean {
  return EMAIL_REGEX.test(email.trim());
}

/**
 * Display-only rounding: keeps full floating-point precision in calculations and state,
 * while displaying integers cleanly or up to 2 decimal places.
 */
export function formatScoreDisplay(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return '—';
  }
  const rounded = Math.round((value + Number.EPSILON) * 100) / 100;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(2).replace(/\.?0+$/, '');
}

export function validateEvaluationCriteriaSum(
  criteria: Array<{ name: string; maxScore: number }>,
  evaluationMaxScore: number,
): string | null {
  if (!Number.isFinite(evaluationMaxScore) || evaluationMaxScore <= 0) {
    return 'Evaluation maximum score must be greater than 0.';
  }
  if (criteria.length === 0) {
    return 'An evaluation must have at least one criterion.';
  }
  let sum = 0;
  for (let i = 0; i < criteria.length; i++) {
    const c = criteria[i];
    if (!c.name.trim()) {
      return `Criterion #${i + 1} must have a valid title.`;
    }
    if (!Number.isFinite(c.maxScore) || c.maxScore <= 0) {
      return `Criterion "${c.name}" must have a maximum score greater than 0.`;
    }
    sum += c.maxScore;
  }
  if (Math.abs(sum - evaluationMaxScore) > 0.001) {
    return `Sum of criterion maximums (${formatScoreDisplay(sum)}) must equal the evaluation maximum (${formatScoreDisplay(evaluationMaxScore)}).`;
  }
  return null;
}

export interface MemberFormValidationResult {
  valid: boolean;
  error?: string;
  scores?: Record<string, Record<string, number>>;
}

/**
 * Validates an external member's form:
 * - Distinguishes empty/missing values from valid 0.
 * - Requires all assigned student-criterion pairs to be filled.
 * - Ensures every numeric score is in [0, criterion.maxScore].
 */
export function validateMemberFormScores(
  students: Pick<Student, 'id' | 'name'>[],
  criteria: Pick<EvaluationCriterion, 'id' | 'name' | 'maxScore'>[],
  rawMap: Record<string, Record<string, string>>,
): MemberFormValidationResult {
  const parsed: Record<string, Record<string, number>> = {};

  for (const student of students) {
    parsed[student.id] = {};
    for (const crit of criteria) {
      const raw = rawMap[student.id]?.[crit.id];
      if (raw === undefined || raw.trim() === '') {
        return {
          valid: false,
          error: `Missing score for ${student.name} in "${crit.name}". All fields are required (0 is valid).`,
        };
      }
      const num = Number(raw);
      if (!Number.isFinite(num)) {
        return {
          valid: false,
          error: `Invalid numeric score for ${student.name} in "${crit.name}".`,
        };
      }
      if (num < 0) {
        return {
          valid: false,
          error: `Score for ${student.name} in "${crit.name}" cannot be negative.`,
        };
      }
      if (num > crit.maxScore) {
        return {
          valid: false,
          error: `Score ${num} for ${student.name} in "${crit.name}" exceeds the maximum of ${crit.maxScore}.`,
        };
      }
      parsed[student.id][crit.id] = num;
    }
  }

  return { valid: true, scores: parsed };
}

export interface OverlapConflict {
  assignmentId: string;
  committeeName: string;
  studentId: string;
  criterionId: string;
}

/**
 * Temporary demo guard: prevents overlapping active committee assignments
 * for the same evaluation, student, and criterion.
 */
export function findAssignmentOverlap(
  existingAssignments: CommitteeAssignment[],
  evaluationId: string,
  studentIds: string[],
  criterionIds: string[],
): OverlapConflict | null {
  const sameEvalAssignments = existingAssignments.filter(
    (a) => a.evaluationId === evaluationId,
  );

  for (const assignment of sameEvalAssignments) {
    for (const studentId of studentIds) {
      if (!assignment.studentIds.includes(studentId)) continue;
      for (const criterionId of criterionIds) {
        if (assignment.criterionIds.includes(criterionId)) {
          return {
            assignmentId: assignment.id,
            committeeName: assignment.committeeName,
            studentId,
            criterionId,
          };
        }
      }
    }
  }

  return null;
}

export function hasCommitteeAssignmentWork(
  assignment: CommitteeAssignment,
  state: Pick<DemoStoreState, 'memberDrafts' | 'memberDraftFeedback' | 'submissions'>,
): boolean {
  return (
    assignment.status !== 'pending_submissions' ||
    assignment.approvalHistory.length > 0 ||
    state.submissions.some((submission) => submission.assignmentId === assignment.id) ||
    Object.values(state.memberDrafts[assignment.id] || {}).some((draft) =>
      Object.values(draft).some((scores) => Object.values(scores).some((score) => score.trim())),
    ) ||
    Object.values(state.memberDraftFeedback?.[assignment.id] || {}).some((draft) =>
      Object.values(draft).some((feedback) => feedback.trim()),
    )
  );
}

export interface AssignmentProgress {
  requiredCount: number;
  submittedCount: number;
  isComplete: boolean;
  submissionsByMemberEmail: Record<string, MemberSubmission>;
}

export function getAssignmentProgress(
  assignment: CommitteeAssignment,
  allSubmissions: MemberSubmission[],
): AssignmentProgress {
  const requiredEmails = new Set(
    assignment.assignedMembers.map((m) => m.email.toLowerCase()),
  );
  const submissionsByMemberEmail: Record<string, MemberSubmission> = {};

  for (const sub of allSubmissions) {
    if (sub.assignmentId !== assignment.id) continue;
    const normalizedEmail = sub.memberEmail.toLowerCase();
    if (requiredEmails.has(normalizedEmail) && !submissionsByMemberEmail[normalizedEmail]) {
      submissionsByMemberEmail[normalizedEmail] = sub;
    }
  }

  const requiredCount = assignment.assignedMembers.length;
  const submittedCount = Object.keys(submissionsByMemberEmail).length;

  return {
    requiredCount,
    submittedCount,
    isComplete: requiredCount > 0 && submittedCount === requiredCount,
    submissionsByMemberEmail,
  };
}

/**
 * Calculates per-student, per-criterion arithmetic mean strictly across
 * required members of the assigned committee. Returns null if any required
 * member submission or score is missing (missing scores are never treated as zero).
 */
export function calculateAssignmentAverages(
  assignment: CommitteeAssignment,
  allSubmissions: MemberSubmission[],
): Record<string, Record<string, number>> | null {
  const progress = getAssignmentProgress(assignment, allSubmissions);
  if (!progress.isComplete) {
    return null;
  }

  const requiredMembers = assignment.assignedMembers;
  const averages: Record<string, Record<string, number>> = {};

  for (const studentId of assignment.studentIds) {
    averages[studentId] = {};
    for (const criterionId of assignment.criterionIds) {
      let sum = 0;
      for (const member of requiredMembers) {
        const sub = progress.submissionsByMemberEmail[member.email.toLowerCase()];
        const val = sub?.scores?.[studentId]?.[criterionId];
        if (typeof val !== 'number' || !Number.isFinite(val)) {
          return null;
        }
        sum += val;
      }
      averages[studentId][criterionId] = sum / requiredMembers.length;
    }
  }

  return averages;
}
