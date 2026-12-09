export type Json = null | boolean | number | string | Json[] | { [key: string]: Json }
type Owned = { user_id: string; created_at: string }
export type Profile = Owned & { display_name: string; updated_at: string }
export type Preferences = Owned & { theme: 'system' | 'light' | 'dark'; updated_at: string }
export type Progress = Owned & {
  lab_id: string
  experiment_id: string
  started_at: string
  last_accessed_at: string
  completed_at: string | null
}
export type LearningSession = Owned & {
  id: string
  lab_id: string
  experiment_id: string
  started_at: string
  duration_seconds: number
}
export type QuizAttempt = Owned & {
  id: string
  lab_id: string
  quiz_id: string
  correct_answers: number
  total_questions: number
  attempted_at: string
}
export type SavedExperiment = Owned & {
  id: string
  lab_id: string
  experiment_id: string
  title: string
  configuration_version: number
  configuration: Json | null
  updated_at: string
}

type Table<Row, Required extends keyof Row> = {
  Row: Row
  Insert: Pick<Row, Required> & Partial<Omit<Row, Required>>
  Update: Partial<Row>
  Relationships: []
}

export type Database = {
  public: {
    Tables: {
      profiles: Table<Profile, 'user_id'>
      user_preferences: Table<Preferences, 'user_id'>
      experiment_progress: Table<Progress, 'user_id' | 'lab_id' | 'experiment_id'>
      learning_sessions: Table<
        LearningSession,
        'id' | 'user_id' | 'lab_id' | 'experiment_id' | 'started_at' | 'duration_seconds'
      >
      saved_experiments: Table<
        SavedExperiment,
        'id' | 'user_id' | 'lab_id' | 'experiment_id' | 'title'
      >
      quiz_attempts: Table<
        QuizAttempt,
        'id' | 'user_id' | 'lab_id' | 'quiz_id' | 'correct_answers' | 'total_questions'
      >
    }
    Views: Record<never, never>
    Functions: Record<never, never>
    Enums: Record<never, never>
    CompositeTypes: Record<never, never>
  }
}

export type Insert<TableName extends keyof Database['public']['Tables']> =
  Database['public']['Tables'][TableName]['Insert']
