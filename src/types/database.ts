export type UUID = string
export type Timestamp = string

export interface Profile extends Record<string, unknown> {
  id: UUID
  email: string
  full_name: string
  phone: string | null
  avatar_url: string | null
  city: string | null
  bio: string | null
  skill_level: 'beginner' | 'intermediate' | 'advanced' | 'professional'
  role: 'admin' | 'venue_manager' | 'player' | 'coach'
  requested_role: 'player' | 'venue_manager' | 'admin' | 'coach'
  created_at: Timestamp
  updated_at: Timestamp
}

export interface Sport extends Record<string, unknown> {
  id: UUID
  sport_name: string
  created_at: Timestamp
}

export interface Community extends Record<string, unknown> {
  id: UUID
  community_name: string
  created_by: UUID
  created_at: Timestamp
}

export interface Team extends Record<string, unknown> {
  id: UUID
  community_id: UUID | null
  sport_id: UUID
  tournament_id: UUID | null
  team_name: string
  captain_id: UUID
  max_members: number
  skill_level: 'beginner' | 'intermediate' | 'advanced' | 'master'
  created_at: Timestamp
}

export interface TeamMember extends Record<string, unknown> {
  team_id: UUID
  player_id: UUID
  member_role: 'captain' | 'vice_captain' | 'player'
  joined_at: Timestamp
}

export interface TeamJoinRequest extends Record<string, unknown> {
  id: UUID
  team_id: UUID
  player_id: UUID
  status: 'pending' | 'approved' | 'rejected' | 'cancelled'
  requested_at: Timestamp
  reviewed_at: Timestamp | null
  reviewed_by: UUID | null
}

export interface Tournament extends Record<string, unknown> {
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
  venue_approval_status: 'pending' | 'approved' | 'rejected' | 'not_required'
  venue_response_note: string | null
  venue_responded_at: Timestamp | null
  is_published: boolean
  published_at: Timestamp | null
  quoted_amount: number | null
  additional_charges: number
  total_amount: number | null
  quotation_note: string | null
  quotation_status: 'pending' | 'sent' | 'accepted' | 'declined'
  quotation_sent_at: Timestamp | null
  payment_status: 'unpaid' | 'confirmation_submitted' | 'verified' | 'rejected'
  payment_reference: string | null
  payment_note: string | null
  payment_confirmation_submitted_at: Timestamp | null
  payment_verified_at: Timestamp | null
  payment_verified_by: UUID | null
}

export interface Match extends Record<string, unknown> {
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

export interface Venue extends Record<string, unknown> {
  id: UUID
  owner_id: UUID
  venue_name: string
  description: string | null
  address: string
  city: string
  postal_code: string | null
  manager_contact: string | null
  court_count: number
  turf_count: number
  sports: string[]
  amenities: string[]
  view_details: string | null
  latitude: number | null
  longitude: number | null
  photos: string[]
  status: 'draft' | 'pending' | 'approved' | 'rejected'
  created_at: Timestamp
  updated_at: Timestamp
}

export interface Review extends Record<string, unknown> {
  id: UUID
  player_id: UUID
  venue_id: UUID
  rating: number
  comment: string | null
  created_at: Timestamp
  updated_at: Timestamp
}

export interface Court extends Record<string, unknown> {
  id: UUID
  venue_id: UUID
  sport_id: UUID
  court_name: string
  surface_type: string | null
  is_indoor: boolean
  price_per_hour: number
  is_active: boolean
  created_at: Timestamp
}

export interface Booking extends Record<string, unknown> {
  id: UUID
  court_id: UUID
  player_id: UUID
  starts_at: Timestamp
  ends_at: Timestamp
  status: 'pending' | 'confirmed' | 'cancelled' | 'completed'
  total_amount: number
  created_at: Timestamp
}

export interface CommunityPost extends Record<string, unknown> {
  id: UUID
  community_id: UUID
  author_id: UUID
  body: string
  created_at: Timestamp
  updated_at: Timestamp
}

export interface Academy extends Record<string, unknown> {
  id: UUID
  owner_id: UUID
  academy_name: string
  description: string | null
  address: string
  city: string
  contact_phone: string | null
  email: string | null
  logo_url: string | null
  sports: string[]
  facilities: string[]
  approval_status: 'pending' | 'approved' | 'rejected'
  is_active: boolean
  created_at: Timestamp
  updated_at: Timestamp
}

export interface CoachRecord extends Record<string, unknown> {
  id: UUID
  profile_id: UUID
  bio: string | null
  sports: string[]
  qualifications: string[]
  experience_years: number
  city: string
  hourly_rate: number
  contact_email: string | null
  contact_phone: string | null
  approval_status: 'pending' | 'approved' | 'rejected'
  is_active: boolean
  created_at: Timestamp
  updated_at: Timestamp
}

export interface CoachingRequestRecord extends Record<string, unknown> {
  id: UUID
  coach_id: UUID
  player_id: UUID
  requested_date: string | null
  message: string | null
  status: 'pending' | 'accepted' | 'declined' | 'cancelled'
  created_at: Timestamp
}

export interface CoachAvailabilityRecord extends Record<string, unknown> {
  id: UUID
  coach_id: UUID
  day_of_week: number
  start_time: string
  end_time: string
  timezone: string
  is_active: boolean
  created_at: Timestamp
}

export interface CoachingSessionRecord extends Record<string, unknown> {
  id: UUID
  request_id: UUID
  coach_id: UUID
  player_id: UUID
  starts_at: Timestamp
  ends_at: Timestamp
  location: string | null
  meeting_url: string | null
  fee: number
  status: 'scheduled' | 'completed' | 'cancelled'
  coach_notes: string | null
  created_at: Timestamp
  updated_at: Timestamp
}

export interface CoachReviewRecord extends Record<string, unknown> {
  id: UUID
  session_id: UUID
  coach_id: UUID
  player_id: UUID
  rating: number
  comment: string | null
  created_at: Timestamp
}

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: Profile
        Insert: Omit<Profile, 'created_at' | 'updated_at' | 'role'>
          & Partial<Pick<Profile, 'created_at' | 'updated_at' | 'role'>>
        Update: Partial<Profile>
        Relationships: []
      }
      sports: {
        Row: Sport
        Insert: Omit<Sport, 'id' | 'created_at'> & Partial<Pick<Sport, 'id' | 'created_at'>>
        Update: Partial<Sport>
        Relationships: []
      }
      communities: {
        Row: Community
        Insert: Omit<Community, 'id' | 'created_at'> & Partial<Pick<Community, 'id' | 'created_at'>>
        Update: Partial<Community>
        Relationships: []
      }
      teams: {
        Row: Team
        Insert: Omit<Team, 'id' | 'created_at'> & Partial<Pick<Team, 'id' | 'created_at'>>
        Update: Partial<Team>
        Relationships: []
      }
      team_members: {
        Row: TeamMember
        Insert: Omit<TeamMember, 'joined_at'> & Partial<Pick<TeamMember, 'joined_at'>>
        Update: Partial<TeamMember>
        Relationships: []
      }
      team_join_requests: {
        Row: TeamJoinRequest
        Insert: Omit<TeamJoinRequest, 'id' | 'requested_at' | 'reviewed_at' | 'reviewed_by'> & Partial<Pick<TeamJoinRequest, 'id' | 'requested_at' | 'reviewed_at' | 'reviewed_by'>>
        Update: Partial<TeamJoinRequest>
        Relationships: []
      }
      tournaments: {
        Row: Tournament
        Insert: Omit<Tournament, 'id' | 'created_at'> & Partial<Pick<Tournament, 'id' | 'created_at'>>
        Update: Partial<Tournament>
        Relationships: []
      }
      matches: {
        Row: Match
        Insert: Omit<Match, 'id' | 'created_at'> & Partial<Pick<Match, 'id' | 'created_at'>>
        Update: Partial<Match>
        Relationships: []
      }
      venues: {
        Row: Venue
        Insert: Omit<Venue, 'id' | 'created_at' | 'updated_at'>
          & Partial<Pick<Venue, 'id' | 'created_at' | 'updated_at'>>
        Update: Partial<Venue>
        Relationships: []
      }
      reviews: {
        Row: Review
        Insert: Omit<Review, 'id' | 'created_at' | 'updated_at'>
          & Partial<Pick<Review, 'id' | 'created_at' | 'updated_at'>>
        Update: Partial<Review>
        Relationships: []
      }
      courts: {
        Row: Court
        Insert: Omit<Court, 'id' | 'created_at'> & Partial<Pick<Court, 'id' | 'created_at' | 'is_active'>>
        Update: Partial<Court>
        Relationships: []
      }
      bookings: {
        Row: Booking
        Insert: Omit<Booking, 'id' | 'created_at' | 'status'> & Partial<Pick<Booking, 'id' | 'created_at' | 'status'>>
        Update: Partial<Booking>
        Relationships: []
      }
      academies: {
        Row: Academy
        Insert: Omit<Academy, 'id' | 'created_at' | 'updated_at' | 'approval_status' | 'is_active'>
          & Partial<Pick<Academy, 'id' | 'created_at' | 'updated_at' | 'approval_status' | 'is_active'>>
        Update: Partial<Academy>
        Relationships: []
      }
      coaches: {
        Row: CoachRecord
        Insert: Omit<CoachRecord, 'id' | 'created_at' | 'updated_at' | 'approval_status' | 'is_active'>
          & Partial<Pick<CoachRecord, 'id' | 'created_at' | 'updated_at' | 'approval_status' | 'is_active'>>
        Update: Partial<CoachRecord>
        Relationships: []
      }
      coaching_requests: {
        Row: CoachingRequestRecord
        Insert: Omit<CoachingRequestRecord, 'id' | 'created_at' | 'status'>
          & Partial<Pick<CoachingRequestRecord, 'id' | 'created_at' | 'status'>>
        Update: Partial<CoachingRequestRecord>
        Relationships: []
      }
      coach_availability: {
        Row: CoachAvailabilityRecord
        Insert: Omit<CoachAvailabilityRecord, 'id' | 'created_at' | 'timezone' | 'is_active'>
          & Partial<Pick<CoachAvailabilityRecord, 'id' | 'created_at' | 'timezone' | 'is_active'>>
        Update: Partial<CoachAvailabilityRecord>
        Relationships: []
      }
      coaching_sessions: {
        Row: CoachingSessionRecord
        Insert: Omit<CoachingSessionRecord, 'id' | 'created_at' | 'updated_at' | 'status' | 'fee'>
          & Partial<Pick<CoachingSessionRecord, 'id' | 'created_at' | 'updated_at' | 'status' | 'fee'>>
        Update: Partial<CoachingSessionRecord>
        Relationships: []
      }
      coach_reviews: {
        Row: CoachReviewRecord
        Insert: Omit<CoachReviewRecord, 'id' | 'created_at'>
          & Partial<Pick<CoachReviewRecord, 'id' | 'created_at'>>
        Update: Partial<CoachReviewRecord>
        Relationships: []
      }
      community_posts: {
        Row: CommunityPost
        Insert: Omit<CommunityPost, 'id' | 'created_at' | 'updated_at'>
          & Partial<Pick<CommunityPost, 'id' | 'created_at' | 'updated_at'>>
        Update: Partial<CommunityPost>
        Relationships: []
      }
    }
    Views: { coach_rating_summary: { Row: { coach_id: UUID; average_rating: number; review_count: number }; Relationships: [] } }
    Functions: {
      approve_team_join_request: {
        Args: { p_request_id: string }
        Returns: undefined
      }
      set_team_vice_captain: {
        Args: { p_team_id: string; p_player_id: string }
        Returns: undefined
      }
      list_my_tournament_team_registrations: {
        Args: Record<string, never>
        Returns: { registration_id:string; tournament_id:string; team_id:string; registration_status:string; tournament_name:string; team_name:string; start_date:string; min_players_per_team:number; consent_player_id:string|null; player_name:string|null; agreed:boolean|null; responded_at:string|null; is_team_captain:boolean }[]
      }
      request_tournament_team_registration: { Args:{p_tournament_id:string;p_team_id:string}; Returns:string }
      respond_tournament_team_consent: { Args:{p_registration_id:string;p_agreed:boolean}; Returns:string }
      get_court_busy_slots: {
        Args: { p_court_id: string; p_starts_at: string; p_ends_at: string }
        Returns: { starts_at: string; ends_at: string }[]
      }
    }
    Enums: Record<string, never>
    CompositeTypes: Record<string, never>
  }
}
