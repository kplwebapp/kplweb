/** Page chrome + empty copy aligned with the website (PageShell / content YAML). */

export const pageContent = {
  auction: {
    title: 'Auction',
    description:
      'Follow every KPL player auction — live bidding, completed results, and auctions still to come.',
    emptyTitle: 'No auctions yet',
    emptyMessage: 'No auctions have been published yet. Check back soon.',
  },
  fixtures: {
    title: 'Fixtures',
    description: 'Upcoming match schedule.',
    emptyTitle: 'No fixtures scheduled yet',
    emptyMessage: 'The match schedule will show up here once fixtures are published for this season.',
  },
  liveScores: {
    title: 'Live Scores',
    description: 'Real-time ball-by-ball updates.',
    emptyTitle: 'No live matches right now',
    emptyMessage: 'Scores will appear here when a match is live. Check Fixtures for upcoming games.',
  },
  results: {
    title: 'Results',
    description: 'Completed match results and summaries.',
    emptyTitle: 'No results yet',
    emptyMessage: 'Match results and summaries will appear here after games are completed.',
  },
  matches: {
    title: 'Matches',
    description: 'Fixtures, live scores, and results for the selected season.',
  },
  teams: {
    title: 'Teams',
    description: 'Browse all KPL teams and squads.',
    emptyTitle: 'No teams available yet',
    emptyMessage: 'Teams will appear here once they are added for the season.',
  },
  pointsTable: {
    title: 'KPL Points Table',
    description: 'Team standings for the selected season.',
    emptyTitle: 'No standings for this season yet',
    emptyMessage: 'Team standings will show here after matches are played.',
    emptySeasonsTitle: 'No seasons available yet',
    emptySeasonsMessage: 'Points tables will appear here once a season is set up.',
  },
  gallery: {
    title: 'Gallery',
    description: 'Moments from matches, events, and celebrations across the league.',
    emptyTitle: 'No gallery items yet',
    emptyMessage: 'No gallery items yet.',
  },
  sponsors: {
    title: 'Sponsors',
    description: 'Our partners and sponsors.',
    emptyTitle: 'No sponsors listed yet',
    emptyMessage: 'No sponsors listed yet.',
  },
  events: {
    title: 'Events',
    description: 'Upcoming, ongoing and completed KPL events.',
    emptyUpcomingTitle: 'No upcoming events yet',
    emptyUpcomingMessage: 'New events will be announced here. Please check back soon.',
    emptyOngoingTitle: 'Nothing happening right now',
    emptyOngoingMessage:
      'No events are in progress at the moment. Check the Upcoming tab for what\'s next.',
    emptyCompletedTitle: 'No completed ones yet',
    emptyCompletedMessage: 'Finished events and their results will be listed here.',
  },
  tournaments: {
    title: 'Tournaments',
    description: 'Upcoming, ongoing and completed KPL tournaments.',
    emptyUpcomingTitle: 'No upcoming tournaments yet',
    emptyUpcomingMessage: 'New tournaments will be announced here. Please check back soon.',
    emptyOngoingTitle: 'Nothing happening right now',
    emptyOngoingMessage:
      'No tournaments are in progress at the moment. Check the Upcoming tab for what\'s next.',
    emptyCompletedTitle: 'No completed ones yet',
    emptyCompletedMessage: 'Finished tournaments and their results will be listed here.',
  },
  statistics: {
    title: 'Statistics',
    description: 'Leaderboards, batting and bowling stats.',
    emptyTitle: 'No stats yet',
    emptyMessage: 'Leaderboards appear once match scoring data is published.',
  },
} as const
