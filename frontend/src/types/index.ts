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

export type MaterialStatus = 'not_submitted' | 'pending_approval' | 'approved';

export interface ProjectMaterialItem {
  id: string;
  label: string;
  type: 'report' | 'presentation' | 'repository';
  summary: string;
}

export interface MaterialReadiness {
  id: string;
  teamId: string;
  evaluationId: string;
  status: MaterialStatus;
  submittedBy?: string;
  submittedAt?: string;
  approvedBy?: string;
  approvedAt?: string;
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

export interface MemberSubmission {
  id: string;
  assignmentId: string;
  memberId: string;
  memberName: string;
  memberEmail: string;
  /** Map of [studentId][criterionId] -> numeric score */
  scores: Record<string, Record<string, number>>;
  submittedAt: string;
}

export interface MemberSubmissionSnapshot {
  memberId: string;
  memberName: string;
  memberEmail: string;
  submittedAt: string;
  scores: Record<string, Record<string, number>>;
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
  /** Official scores persisted in demo mode: [studentId][criterionId] -> number */
  officialScores: Record<string, Record<string, number>>;
  /** Preserves criterion ownership metadata even when backend API has no owner column */
  criterionOwners: Record<string, CriterionOwner>;
  committees: Committee[];
  materials: MaterialReadiness[];
  assignments: CommitteeAssignment[];
  accessLinks: MemberAccessLink[];
  submissions: MemberSubmission[];
  /** Persisted in-progress draft scores: [assignmentId][memberEmailLower][studentId][criterionId] -> string */
  memberDrafts: Record<string, Record<string, Record<string, Record<string, string>>>>;
  /** Simulated email client records (inbox + sent) */
  emails: SimulatedEmail[];
}
