export type UUID = string
export type Timestamp = string

export interface Profile {
  id: UUID
  email: string
  full_name: string
  phone: string | null
  avatar_url: string | null
  city: string | null
  bio: string | null
  skill_level: 'beginner' | 'intermediate' | 'advanced' | 'professional'
  created_at: Timestamp
  updated_at: Timestamp
}

export interface Sport {
  id: UUID
  sport_name: string
  created_at: Timestamp
}

export interface Team {
  id: UUID
  community_id: UUID | null
  sport_id: UUID
  tournament_id: UUID | null
  team_name: string
  captain_id: UUID
  created_at: Timestamp
}

export interface TeamMember {
  team_id: UUID
  player_id: UUID
  member_role: 'captain' | 'player'
  joined_at: Timestamp
}

export interface Tournament {
  id: UUID
  sport_id: UUID
  venue_id: UUID | null
  created_by: UUID
  tournament_name: string
  season_label: string | null
  start_date: string
  end_date: string
  status: 'upcoming' | 'registration_open' | 'in_progress' | 'completed' | 'cancelled'
  created_at: Timestamp
}

export interface Match {
  id: UUID
  sport_id: UUID
  venue_id: UUID | null
  tournament_id: UUID | null
  home_team_id: UUID | null
  away_team_id: UUID | null
  created_by: UUID
  match_title: string
  scheduled_at: Timestamp
  status: 'scheduled' | 'ongoing' | 'completed' | 'cancelled'
  home_score: number | null
  away_score: number | null
  created_at: Timestamp
}

export interface Venue {
  id: UUID
  owner_id: UUID
  venue_name: string
  description: string | null
  address: string
  city: string
  postal_code: string | null
  status: 'active' | 'inactive' | 'under_review'
  created_at: Timestamp
  updated_at: Timestamp
}

export interface CommunityPost {
  id: UUID
  community_id: UUID
  author_id: UUID
  body: string
  created_at: Timestamp
  updated_at: Timestamp
}

type Table<Row, Insert, Update> = {
  Row: Row
  Insert: Insert
  Update: Update
  Relationships: []
}

type GeneratedInsert<Row, Generated extends keyof Row> =
  Omit<Row, Generated> & Partial<Pick<Row, Generated>>

export type Database = {
  public: {
    Tables: {
      profiles: Table<
        Profile,
        GeneratedInsert<Profile, 'created_at' | 'updated_at'>,
        Partial<Profile>
      >
      sports: Table<
        Sport,
        GeneratedInsert<Sport, 'id' | 'created_at'>,
        Partial<Sport>
      >
      teams: Table<
        Team,
        GeneratedInsert<Team, 'id' | 'created_at'>,
        Partial<Team>
      >
      team_members: Table<TeamMember, TeamMember, Partial<TeamMember>>
      tournaments: Table<
        Tournament,
        GeneratedInsert<Tournament, 'id' | 'created_at'>,
        Partial<Tournament>
      >
      matches: Table<
        Match,
        GeneratedInsert<Match, 'id' | 'created_at'>,
        Partial<Match>
      >
      venues: Table<
        Venue,
        GeneratedInsert<Venue, 'id' | 'created_at' | 'updated_at'>,
        Partial<Venue>
      >
      community_posts: Table<
        CommunityPost,
        GeneratedInsert<CommunityPost, 'id' | 'created_at' | 'updated_at'>,
        Partial<CommunityPost>
      >
    }
    Views: Record<string, never>
    Functions: Record<string, never>
    Enums: Record<string, never>
    CompositeTypes: Record<string, never>
  }
}
