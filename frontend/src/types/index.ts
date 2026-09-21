export interface Student {
  id: string;
  studentId: string;
  name: string;
  teamId?: string;
}

export interface Team {
  id: string;
  name: string;
  supervisingDoctors: string[];
  teachingAssistants: string[];
  students: Student[];
}

export interface EvaluationCriterion {
  id: string;
  evaluationId?: string;
  name: string;
  maxScore: number;
  order: number;
}

export interface Evaluation {
  id: string;
  name: string;
  period: string;
  createdBy: string;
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
  criteria: Array<{
    name: string;
    maxScore: number;
    order?: number;
  }>;
}
