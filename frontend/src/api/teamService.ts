import { request } from './apiClient';
import { Team } from '../types';

export const teamService = {
  async getTeams(): Promise<Team[]> {
    return request<Team[]>('/teams');
  },

  async getTeamById(id: string): Promise<Team> {
    return request<Team>(`/teams/${id}`);
  },
};
