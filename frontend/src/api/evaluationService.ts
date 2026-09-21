import { BASE_API_URL, request } from './apiClient';
import {
  CreateEvaluationPayload,
  Evaluation,
  ScoreEntry,
  TeamEvaluationResponse,
} from '../types';

export const evaluationService = {
  async getEvaluations(): Promise<Evaluation[]> {
    return request<Evaluation[]>('/evaluations');
  },

  async getEvaluationById(id: string): Promise<Evaluation> {
    return request<Evaluation>(`/evaluations/${id}`);
  },

  async createEvaluation(
    payload: CreateEvaluationPayload,
  ): Promise<Evaluation> {
    return request<Evaluation>('/evaluations', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async getTeamEvaluation(
    teamId: string,
    evaluationId: string,
  ): Promise<TeamEvaluationResponse> {
    return request<TeamEvaluationResponse>(
      `/teams/${teamId}/evaluations/${evaluationId}`,
    );
  },

  async saveScores(
    teamId: string,
    evaluationId: string,
    scores: ScoreEntry[],
  ): Promise<TeamEvaluationResponse> {
    return request<TeamEvaluationResponse>(
      `/teams/${teamId}/evaluations/${evaluationId}/scores`,
      {
        method: 'POST',
        body: JSON.stringify({ scores }),
      },
    );
  },

  async downloadExcel(
    teamId: string,
    evaluationId: string,
    suggestedFilename = 'Evaluation_Grades.xlsx',
  ): Promise<void> {
    const response = await fetch(
      `${BASE_API_URL}/teams/${teamId}/evaluations/${evaluationId}/excel`,
    );

    if (!response.ok) {
      throw new Error('Failed to download Excel file');
    }

    // Try reading header filename if provided
    let filename = suggestedFilename;
    const disposition = response.headers.get('content-disposition');
    if (disposition && disposition.includes('filename=')) {
      const matches = /filename="?([^"]+)"?/i.exec(disposition);
      if (matches && matches[1]) {
        filename = matches[1];
      }
    }

    const blob = await response.blob();
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(url);
  },
};
