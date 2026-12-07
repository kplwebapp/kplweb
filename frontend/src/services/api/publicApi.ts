import { apiClient } from './client';

export interface ApiEnvelope<T> {
  success: boolean;
  message: string;
  data: T;
}

export interface Season {
  season_id: number;
  season_name: string;
  season_year: number;
  status: string;
  tournament_id: number;
  tournament_name: string;
  tournament_code: string;
}

export interface PointsTableRow {
  points_table_id: number;
  season_id: number;
  team_id: number;
  team_name: string;
  short_name: string | null;
  matches_played: number;
  matches_won: number;
  matches_lost: number;
  matches_tied: number;
  matches_nr: number;
  points: number;
  net_run_rate: number;
}

export const statsApi = {
  getSeasons: () =>
    apiClient.get<ApiEnvelope<Season[]>>('/stats/seasons'),

  getPointsTable: (seasonId?: number) =>
    apiClient.get<ApiEnvelope<PointsTableRow[]>>(
      `/stats/points-table${seasonId ? `?seasonId=${seasonId}` : ''}`
    ),

  getPlayerStats: () =>
    apiClient.get<ApiEnvelope<PlayerStatRow[]>>('/stats/players'),
  getTeamStats: () => apiClient.get<ApiEnvelope<unknown[]>>('/stats/teams'),
};

export type PlayerStatRow = {
  player_id?: number;
  player_name?: string;
  full_name?: string;
  team_name?: string | null;
  matches?: number;
  runs?: number;
  wickets?: number;
};

export const matchesApi = {
  list: (seasonId?: number, status?: string) => {
    const params = new URLSearchParams();
    if (seasonId) params.set('seasonId', String(seasonId));
    if (status) params.set('status', status);
    const qs = params.toString();
    return apiClient.get(`/matches${qs ? `?${qs}` : ''}`);
  },
  getLiveScore: (matchId: number) => apiClient.get(`/scoring/live/${matchId}`),
};

export type PublicTeam = {
  team_id: number;
  team_name: string;
  team_code: string | null;
  short_name: string | null;
  team_logo?: string | null;
  is_active: boolean;
};

export const teamsApi = {
  list: () => apiClient.get<ApiEnvelope<PublicTeam[]>>('/teams'),
};
