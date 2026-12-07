export type CriterionOwner = 'doctor' | 'external_committee';

export interface Student {
  id: string;
  studentId: string;
  name: string;
  email?: string;
  teamId?: string;
}

export interface Team {
  id: string;
  cohortId?: string;
  name: string;
  projectTitle?: string;
  supervisingDoctors: string[];
  teachingAssistants: string[];
  students: Student[];
}

export interface EvaluationCriterion {
  id: string;
  evaluationId?: string;
  name: string;
  description?: string;
  maxScore: number;
  order: number;
  owner?: CriterionOwner;
}

export interface Evaluation {
  id: string;
  name: string;
  period: string;
  createdBy: string;
  maxTotalScore?: number;
  criteria: EvaluationCriterion[];
  createdAt?: string;
  cohortId?: string;
  completedAt?: string;
}

export interface CombinedEvaluationInput {
  name: string;
  sourceEvaluationIds: string[];
}

export interface CombinedEvaluation extends CombinedEvaluationInput {
  id: string;
  cohortId: string;
  approvals: Record<string, {
    approvedAt: string;
    sourceGrades: Array<{ score: number; maxScore: number; criterionScores?: Record<string, number | null> }>;
    needsReview?: boolean;
  }>;
}

export interface StudentScoreRow {
  id: string; // student's id
  name: string;
  studentId: string;
  scores: Record<string, number | null>; // criterionId -> score
}

export interface TeamEvaluationResponse {
  team: {
    id: string;
    name: string;
    supervisingDoctors: string[];
    teachingAssistants: string[];
  };
  evaluation: Evaluation;
  students: StudentScoreRow[];
}

export interface ScoreEntry {
  studentId: string;
  criterionId: string;
  score: number | null;
}

export interface CreateEvaluationPayload {
  name: string;
  period: string;
  createdBy?: string;
  maxTotalScore?: number;
  criteria: Array<{
    id?: string;
    name: string;
    description?: string;
    maxScore: number;
    order?: number;
    owner?: CriterionOwner;
  }>;
}

/* External Committees & Portal Types (Frontend Demo Simulation) */

export interface CommitteeMember {
  id: string;
  name: string;
  email: string;
}

export interface Committee {
  id: string;
  name: string;
  members: CommitteeMember[];
  createdAt: string;
  createdBy: string;
}

export type MaterialStatus = 'not_submitted' | 'pending_approval' | 'changes_requested' | 'approved';

export interface ProjectMaterialItem {
  id: string;
  label: string;
  extensions?: string[];
  summary?: string;
  file?: { name: string; size: number; type: string; demoText?: string };
}

export interface MaterialRequestInput {
  title: string;
  instructions: string;
  deadline: string;
  teamIds: string[];
  extensions: string[];
}

export interface MaterialRequest extends Omit<MaterialRequestInput, 'extensions' | 'deadline'> {
  id: string;
  deadline?: string;
  evaluationId?: string; // Compatibility with previously scoped requests.
  items: ProjectMaterialItem[];
}

export interface MaterialSubmission {
  requestId: string;
  id: string;
  teamId: string;
  status: MaterialStatus;
  submittedBy?: string;
  submittedById?: string;
  submittedAt?: string;
  approvedBy?: string;
  approvedAt?: string;
  feedback?: string;
  items: ProjectMaterialItem[];
}

export type MagicLinkStatus = 'active' | 'expired' | 'revoked';

export interface MemberAccessLink {
  id: string;
  assignmentId: string;
  memberId: string;
  memberName: string;
  memberEmail: string;
  token: string;
  status: MagicLinkStatus;
  createdAt: string;
  expiresAt: string;
}

interface MemberEvaluationValues {
  /** Map of [studentId][criterionId] to numeric score */
  scores: Record<string, Record<string, number>>;
  /** Optional feedback by student ID */
  feedback?: Record<string, string>;
}

interface MemberEvaluationRevision extends MemberEvaluationValues {
  savedAt: string;
}

export interface MemberSubmission extends MemberEvaluationValues {
  id: string;
  assignmentId: string;
  memberId: string;
  memberName: string;
  memberEmail: string;
  submittedAt: string;
  updatedAt?: string;
  revisionHistory?: MemberEvaluationRevision[];
}

export interface MemberSubmissionSnapshot extends MemberEvaluationValues {
  memberId: string;
  memberName: string;
  memberEmail: string;
  submittedAt: string;
  updatedAt?: string;
}

export interface ApprovalHistoryEntry {
  id: string;
  approvedBy: string;
  approvedAt: string;
  /** Map of [studentId][criterionId] -> calculated arithmetic mean */
  averages: Record<string, Record<string, number>>;
  memberSnapshots: MemberSubmissionSnapshot[];
}

export type AssignmentStatus =
  | 'pending_submissions'
  | 'ready_for_approval'
  | 'approved';

export interface CommitteeAssignment {
  id: string;
  evaluationId: string;
  teamId: string;
  studentIds: string[];
  criterionIds: string[];
  committeeId: string;
  committeeName: string;
  /** Snapshotted at send time so editing committee template later never silently alters sent assignments */
  assignedMembers: CommitteeMember[];
  deadline?: string;
  status: AssignmentStatus;
  createdAt: string;
  createdBy: string;
  approvalHistory: ApprovalHistoryEntry[];
}

export interface SimulatedEmail {
  id: string;
  assignmentId: string;
  fromName: string;
  fromEmail: string;
  toName: string;
  toEmail: string;
  subject: string;
  committeeName: string;
  evaluationName: string;
  teamName: string;
  studentNames: string[];
  deadline?: string;
  explanation: string;
  magicToken: string;
  createdAt: string;
  readByRecipient: boolean;
  kind: 'invitation' | 'replacement_link' | 'resend';
}

export type DemoUserRole = 'doctor' | 'ta' | 'student' | 'committee_member';

export interface DemoUser {
  id: string;
  role: DemoUserRole;
  name: string;
  email: string;
  roleLabel: string;
  teamId?: string;
  committeeId?: string;
  committeeName?: string;
}

export interface DemoStoreState {
  teams: Team[];
  evaluations: Evaluation[];
  combinedEvaluations: CombinedEvaluation[];
  /** Official scores persisted in demo mode: [studentId][criterionId] -> number */
  officialScores: Record<string, Record<string, number>>;
  /** Preserves criterion ownership metadata even when backend API has no owner column */
  criterionOwners: Record<string, CriterionOwner>;
  committees: Committee[];
  materials: MaterialSubmission[];
  materialRequests: MaterialRequest[];
  assignments: CommitteeAssignment[];
  accessLinks: MemberAccessLink[];
  submissions: MemberSubmission[];
  /** Persisted in-progress draft scores: [assignmentId][memberEmailLower][studentId][criterionId] -> string */
  memberDrafts: Record<string, Record<string, Record<string, Record<string, string>>>>;
  /** Optional draft feedback by assignment, member email, and student ID */
  memberDraftFeedback?: Record<string, Record<string, Record<string, string>>>;
  /** Simulated email client records (inbox + sent) */
  emails: SimulatedEmail[];
}
