import { apiRequest, type ApiEnvelope } from './client'

export type SeasonRow = {
  season_id: number
  season_name: string
  season_year: number
  status: string
  tournament_id: number
  tournament_name: string
  tournament_code: string
}

export type PointsTableApiRow = {
  points_table_id: number
  season_id: number
  team_id: number
  team_name: string
  short_name: string | null
  matches_played: number
  matches_won: number
  matches_lost: number
  matches_tied: number
  matches_nr: number
  points: number
  net_run_rate: number
}

export type MatchApiRow = {
  match_id: number
  season_id: number
  team1_id: number
  team2_id: number
  team1_name: string
  team1_short: string | null
  team2_name: string
  team2_short: string | null
  venue: string | null
  match_date: string | null
  status: string
  result_summary: string | null
  season_name?: string
  season_year?: number
}

export type TeamApiRow = {
  team_id: number
  team_name: string
  team_code: string | null
  short_name: string | null
  team_logo: string | null
  is_active: boolean
}

export type PublicAuctionCard = {
  auction_id: number
  title: string
  description: string | null
  status: string
  status_label: string
  phase: 'live' | 'completed' | 'upcoming'
  auction_date: string | null
  venue: string | null
  image_url: string | null
  season_name?: string
  season_year?: number
  event_title?: string | null
  cta_label: string
  cta_enabled: boolean
}

export type PublicLot = {
  lot_id: number
  lot_number: number
  player_name: string
  vibhaag: string | null
  category: string | null
  base_price: number
  status: string
  status_label: string
  team_id: number | null
  team_name: string | null
  sold_price: number | null
  profile_photo: string | null
  date_of_birth: string | null
  batting_style: string | null
  bowling_style: string | null
  is_wicketkeeper: string | null
  points_spent?: number | null
}

export type LiveBid = {
  amount: number
  team_id: number
  team_name: string
  placed_at: string
}

export type PublicAuctionTeam = {
  team_id: number
  team_name: string
  short_name: string | null
  team_logo: string | null
  budget: number
  spent: number
  remaining: number
  players_bought: number
  max_players: number
  slots_left: number
  players: { lot_id: number; player_name: string; category: string | null; sold_price: number }[]
}

export type SponsorRow = {
  sponsor_id: number
  sponsor_name: string
  logo_url: string | null
  website_url: string | null
  tier?: string
}

export type GalleryItem = {
  gallery_id: number
  title: string | null
  image_url: string
  caption: string | null
  category: string
  uploaded_at?: string
}

export type PublicEvent = {
  event_id: number
  kind: 'TOURNAMENT' | 'EVENT'
  title: string
  slug: string
  description: string | null
  event_date: string | null
  end_date: string | null
  status: string
  venue: string | null
  image_url: string | null
}

export type AuctionSnapshot = {
  auction: {
    auction_id: number
    title: string
    description: string | null
    rules: string | null
    status: string
    auction_date: string | null
    venue: string | null
    season_name: string
    season_year: number
    min_bid_increment: number
    max_players_per_team: number
    version: number
  }
  categories: { auction_category_id: number; name: string }[]
  teams: PublicAuctionTeam[]
  current:
    | (PublicLot & {
        bid_round: number
        highest: { amount: number; team_id: number; team_name: string } | null
        next_min_bid: number
        points_spent: number | null
        bids: LiveBid[]
      })
    | null
  featured: PublicLot | null
  next: PublicLot | null
  pool: PublicLot[]
  lots: PublicLot[]
  counts: { total: number; sold: number; unsold: number; remaining: number; on_block: number }
  total_spent: number
}

export type PlayerStatRow = {
  player_id?: number
  player_name?: string
  full_name?: string
  team_name?: string | null
  matches?: number
  runs?: number
  wickets?: number
  [key: string]: unknown
}

type TokenOpts = { token?: string | null }

async function getData<T>(path: string, token?: string | null): Promise<T> {
  const res = await apiRequest<T>(path, { token })
  return res.data
}

export const kplApi = {
  getSeasons: (opts: TokenOpts = {}) => getData<SeasonRow[]>('/stats/seasons', opts.token),

  getPointsTable: (seasonId?: number | null, opts: TokenOpts = {}) =>
    getData<PointsTableApiRow[]>(
      `/stats/points-table${seasonId ? `?seasonId=${seasonId}` : ''}`,
      opts.token,
    ),

  listMatches: async (params: { seasonId?: number | null; status?: string } = {}, opts: TokenOpts = {}) => {
    const qs = new URLSearchParams()
    if (params.seasonId) qs.set('seasonId', String(params.seasonId))
    if (params.status) qs.set('status', params.status)
    const query = qs.toString()
    // Paginated envelope: data is the rows array
    const res = (await apiRequest<MatchApiRow[]>(`/matches${query ? `?${query}` : ''}`, {
      token: opts.token,
    })) as ApiEnvelope<MatchApiRow[]>
    return Array.isArray(res.data) ? res.data : []
  },

  getMatch: (id: number | string, opts: TokenOpts = {}) =>
    getData<MatchApiRow>(`/matches/${id}`, opts.token),

  listTeams: (opts: TokenOpts = {}) => getData<TeamApiRow[]>('/teams', opts.token),

  auctionAccess: (opts: TokenOpts = {}) =>
    getData<{ allowed: boolean }>('/auctions/access', opts.token),

  listAuctions: (opts: TokenOpts = {}) =>
    getData<PublicAuctionCard[]>('/auctions/public', opts.token),

  getAuctionSnapshot: (auctionId: number | string, opts: TokenOpts = {}) =>
    getData<AuctionSnapshot>(`/auctions/${auctionId}/public`, opts.token),

  listSponsors: () => getData<SponsorRow[]>('/sponsors'),

  listGallery: () => getData<GalleryItem[]>('/gallery'),

  listEvents: (kind: 'EVENT' | 'TOURNAMENT' = 'EVENT', includePast = true) =>
    getData<PublicEvent[]>(
      `/events?kind=${kind}${includePast ? '&include_past=true' : ''}`,
    ),

  listPlayerStats: () => getData<PlayerStatRow[]>('/stats/players'),
}
