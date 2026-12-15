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

type TableDefinition<Row, Insert, Update = Partial<Row>> = {
  Row: Row
  Insert: Insert
  Update: Update
  Relationships: []
}

export interface Database {
  public: {
    Tables: {
      profiles: TableDefinition<Profile, Omit<Profile, 'created_at' | 'updated_at'> & Partial<Pick<Profile, 'created_at' | 'updated_at'>>>
      sports: TableDefinition<Sport, Omit<Sport, 'id' | 'created_at'> & Partial<Pick<Sport, 'id' | 'created_at'>>>
      teams: TableDefinition<Team, Omit<Team, 'id' | 'created_at'> & Partial<Pick<Team, 'id' | 'created_at'>>>
      team_members: TableDefinition<TeamMember, TeamMember>
      tournaments: TableDefinition<Tournament, Omit<Tournament, 'id' | 'created_at'> & Partial<Pick<Tournament, 'id' | 'created_at'>>>
      matches: TableDefinition<Match, Omit<Match, 'id' | 'created_at'> & Partial<Pick<Match, 'id' | 'created_at'>>>
      venues: TableDefinition<Venue, Omit<Venue, 'id' | 'created_at' | 'updated_at'> & Partial<Pick<Venue, 'id' | 'created_at' | 'updated_at'>>>
      community_posts: TableDefinition<CommunityPost, Omit<CommunityPost, 'id' | 'created_at' | 'updated_at'> & Partial<Pick<CommunityPost, 'id' | 'created_at' | 'updated_at'>>>
    }
    Views: Record<string, never>
    Functions: Record<string, never>
    Enums: Record<string, never>
    CompositeTypes: Record<string, never>
  }
}
