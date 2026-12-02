import type { TournamentMatch } from '@/services/api/tournamentApi'
import { formatEventDateRange } from '@/utils/eventDate'

export function matchWhenText(match: TournamentMatch) {
  const date = formatEventDateRange(match.match_date, null)
  if (date && match.match_time) return `${date} · ${match.match_time}`
  return date || match.match_time || 'To be announced'
}

export function matchStatusLabel(match: TournamentMatch) {
  if (match.status === 'SCHEDULED') return 'Scheduled'
  if (match.status === 'LIVE') return 'Live'
  if (match.status === 'NO_RESULT') return 'No result'
  if (match.result === 'TIE') return 'Draw / tie'
  if (match.result === 'TEAM1') return `${match.team1_name} won`
  if (match.result === 'TEAM2') return `${match.team2_name} won`
  return 'Completed'
}

export const MATCH_STATUS_BADGE: Record<TournamentMatch['status'], string> = {
  SCHEDULED: 'primary',
  LIVE: 'danger',
  COMPLETED: 'success',
  NO_RESULT: 'secondary',
}
