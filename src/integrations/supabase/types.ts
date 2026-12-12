export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      ads: {
        Row: {
          ad_code: string | null
          ad_network: string | null
          clicks: number
          created_at: string
          id: string
          image_url: string
          is_active: boolean
          link_url: string
          position: string
          priority: number
          schedule_end: string | null
          schedule_start: string | null
          series_id: string | null
          title: string
          type: string
          updated_at: string
          video_url: string | null
          views: number
        }
        ComputedFields: never
        Insert: {
          ad_code?: string | null
          ad_network?: string | null
          clicks?: number
          created_at?: string
          id?: string
          image_url?: string
          is_active?: boolean
          link_url?: string
          position?: string
          priority?: number
          schedule_end?: string | null
          schedule_start?: string | null
          series_id?: string | null
          title: string
          type?: string
          updated_at?: string
          video_url?: string | null
          views?: number
        }
        Update: {
          ad_code?: string | null
          ad_network?: string | null
          clicks?: number
          created_at?: string
          id?: string
          image_url?: string
          is_active?: boolean
          link_url?: string
          position?: string
          priority?: number
          schedule_end?: string | null
          schedule_start?: string | null
          series_id?: string | null
          title?: string
          type?: string
          updated_at?: string
          video_url?: string | null
          views?: number
        }
        Relationships: []
      }
      b2_movies: {
        Row: {
          description: string
          file_size: number
          file_type: string
          genre: string | null
          id: string
          is_premium: boolean
          object_key: string
          poster_url: string
          storage_bucket_id: string
          subtitle_key: string | null
          thumbnail_url: string
          title: string
          upload_status: string
          uploaded_at: string
        }
        ComputedFields: never
        Insert: {
          description?: string
          file_size: number
          file_type?: string
          genre?: string | null
          id?: string
          is_premium?: boolean
          object_key: string
          poster_url?: string
          storage_bucket_id: string
          subtitle_key?: string | null
          thumbnail_url?: string
          title: string
          upload_status?: string
          uploaded_at?: string
        }
        Update: {
          description?: string
          file_size?: number
          file_type?: string
          genre?: string | null
          id?: string
          is_premium?: boolean
          object_key?: string
          poster_url?: string
          storage_bucket_id?: string
          subtitle_key?: string | null
          thumbnail_url?: string
          title?: string
          upload_status?: string
          uploaded_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "b2_movies_storage_bucket_id_fkey"
            columns: ["storage_bucket_id"]
            isOneToOne: false
            referencedRelation: "storage_buckets"
            referencedColumns: ["id"]
          },
        ]
      }
      episodes: {
        Row: {
          b2_movie_id: string | null
          created_at: string
          duration: string
          id: string
          is_premium: boolean
          number: number
          r2_movie_id: string | null
          season_id: string
          thumbnail: string
          title: string
          video_url: string | null
        }
        ComputedFields: never
        Insert: {
          b2_movie_id?: string | null
          created_at?: string
          duration?: string
          id?: string
          is_premium?: boolean
          number: number
          r2_movie_id?: string | null
          season_id: string
          thumbnail?: string
          title: string
          video_url?: string | null
        }
        Update: {
          b2_movie_id?: string | null
          created_at?: string
          duration?: string
          id?: string
          is_premium?: boolean
          number?: number
          r2_movie_id?: string | null
          season_id?: string
          thumbnail?: string
          title?: string
          video_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "episodes_b2_movie_id_fkey"
            columns: ["b2_movie_id"]
            isOneToOne: false
            referencedRelation: "b2_movies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "episodes_r2_movie_id_fkey"
            columns: ["r2_movie_id"]
            isOneToOne: false
            referencedRelation: "r2_movies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "episodes_season_id_fkey"
            columns: ["season_id"]
            isOneToOne: false
            referencedRelation: "seasons"
            referencedColumns: ["id"]
          },
        ]
      }
      lovable_transfer_accounts: {
        Row: {
          created_at: string
          created_by: string
          email: string
          encrypted_api_key: string
          id: string
          key_last4: string | null
          label: string
          last_verified_at: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          email: string
          encrypted_api_key: string
          id?: string
          key_last4?: string | null
          label: string
          last_verified_at?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string
          email?: string
          encrypted_api_key?: string
          id?: string
          key_last4?: string | null
          label?: string
          last_verified_at?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      notifications: {
        Row: {
          created_at: string
          id: string
          message: string
          sent_count: number
          series_id: string | null
          title: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          message: string
          sent_count?: number
          series_id?: string | null
          title: string
        }
        Update: {
          created_at?: string
          id?: string
          message?: string
          sent_count?: number
          series_id?: string | null
          title?: string
        }
        Relationships: []
      }
      payment_settings: {
        Row: {
          account_name: string | null
          account_number: string
          created_at: string
          id: string
          is_active: boolean
          method: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          account_name?: string | null
          account_number: string
          created_at?: string
          id?: string
          is_active?: boolean
          method?: string
          updated_at?: string
        }
        Update: {
          account_name?: string | null
          account_number?: string
          created_at?: string
          id?: string
          is_active?: boolean
          method?: string
          updated_at?: string
        }
        Relationships: []
      }
      payments: {
        Row: {
          admin_note: string | null
          amount: number
          bkash_number: string
          bkash_trx_id: string
          created_at: string
          id: string
          plan_id: string
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          admin_note?: string | null
          amount: number
          bkash_number: string
          bkash_trx_id: string
          created_at?: string
          id?: string
          plan_id: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          admin_note?: string | null
          amount?: number
          bkash_number?: string
          bkash_trx_id?: string
          created_at?: string
          id?: string
          plan_id?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "payments_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "subscription_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          display_name: string | null
          id: string
          phone: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          id?: string
          phone?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          id?: string
          phone?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      project_transfer_events: {
        Row: {
          actor_id: string
          created_at: string
          details: NonNullable<Json>
          event_type: string
          id: string
          transfer_id: string
        }
        ComputedFields: never
        Insert: {
          actor_id: string
          created_at?: string
          details?: NonNullable<Json>
          event_type: string
          id?: string
          transfer_id: string
        }
        Update: {
          actor_id?: string
          created_at?: string
          details?: NonNullable<Json>
          event_type?: string
          id?: string
          transfer_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_transfer_events_transfer_id_fkey"
            columns: ["transfer_id"]
            isOneToOne: false
            referencedRelation: "project_transfer_records"
            referencedColumns: ["id"]
          },
        ]
      }
      project_transfer_records: {
        Row: {
          created_at: string
          created_by: string
          destination_account_id: string | null
          destination_email: string
          error_detail: string | null
          id: string
          project_id: string | null
          project_name: string
          source_account_id: string | null
          status: string
          updated_at: string
          verified_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          destination_account_id?: string | null
          destination_email: string
          error_detail?: string | null
          id?: string
          project_id?: string | null
          project_name: string
          source_account_id?: string | null
          status?: string
          updated_at?: string
          verified_at?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string
          destination_account_id?: string | null
          destination_email?: string
          error_detail?: string | null
          id?: string
          project_id?: string | null
          project_name?: string
          source_account_id?: string | null
          status?: string
          updated_at?: string
          verified_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "project_transfer_records_destination_account_id_fkey"
            columns: ["destination_account_id"]
            isOneToOne: false
            referencedRelation: "lovable_transfer_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_transfer_records_source_account_id_fkey"
            columns: ["source_account_id"]
            isOneToOne: false
            referencedRelation: "lovable_transfer_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      r2_movies: {
        Row: {
          bucket_name: string
          created_at: string
          description: string
          file_size: number
          file_type: string
          genre: string | null
          id: string
          is_premium: boolean
          object_key: string
          poster_url: string
          storage_connection_id: string
          title: string
          updated_at: string
          upload_status: string
          uploaded_at: string
        }
        ComputedFields: never
        Insert: {
          bucket_name: string
          created_at?: string
          description?: string
          file_size?: number
          file_type?: string
          genre?: string | null
          id?: string
          is_premium?: boolean
          object_key: string
          poster_url?: string
          storage_connection_id: string
          title: string
          updated_at?: string
          upload_status?: string
          uploaded_at?: string
        }
        Update: {
          bucket_name?: string
          created_at?: string
          description?: string
          file_size?: number
          file_type?: string
          genre?: string | null
          id?: string
          is_premium?: boolean
          object_key?: string
          poster_url?: string
          storage_connection_id?: string
          title?: string
          updated_at?: string
          upload_status?: string
          uploaded_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "r2_movies_storage_connection_id_fkey"
            columns: ["storage_connection_id"]
            isOneToOne: false
            referencedRelation: "r2_storage_connections"
            referencedColumns: ["id"]
          },
        ]
      }
      r2_storage_connections: {
        Row: {
          account_id: string
          archived_at: string | null
          bucket_name: string
          connection_status: string
          created_at: string
          encrypted_credentials: string
          endpoint_url: string
          id: string
          is_enabled: boolean
          last_tested_at: string | null
          object_count: number | null
          priority: number
          storage_name: string
          updated_at: string
          usage_bytes: number | null
          usage_checked_at: string | null
        }
        ComputedFields: never
        Insert: {
          account_id: string
          archived_at?: string | null
          bucket_name: string
          connection_status?: string
          created_at?: string
          encrypted_credentials: string
          endpoint_url: string
          id?: string
          is_enabled?: boolean
          last_tested_at?: string | null
          object_count?: number | null
          priority?: number
          storage_name: string
          updated_at?: string
          usage_bytes?: number | null
          usage_checked_at?: string | null
        }
        Update: {
          account_id?: string
          archived_at?: string | null
          bucket_name?: string
          connection_status?: string
          created_at?: string
          encrypted_credentials?: string
          endpoint_url?: string
          id?: string
          is_enabled?: boolean
          last_tested_at?: string | null
          object_count?: number | null
          priority?: number
          storage_name?: string
          updated_at?: string
          usage_bytes?: number | null
          usage_checked_at?: string | null
        }
        Relationships: []
      }
      r2_upload_history: {
        Row: {
          completed_at: string | null
          created_at: string
          error_message: string | null
          file_size: number
          id: string
          movie_id: string | null
          session_id: string | null
          started_at: string
          status: string
          storage_connection_id: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          created_at?: string
          error_message?: string | null
          file_size?: number
          id?: string
          movie_id?: string | null
          session_id?: string | null
          started_at?: string
          status: string
          storage_connection_id: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          error_message?: string | null
          file_size?: number
          id?: string
          movie_id?: string | null
          session_id?: string | null
          started_at?: string
          status?: string
          storage_connection_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "r2_upload_history_movie_id_fkey"
            columns: ["movie_id"]
            isOneToOne: false
            referencedRelation: "r2_movies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "r2_upload_history_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "r2_upload_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "r2_upload_history_storage_connection_id_fkey"
            columns: ["storage_connection_id"]
            isOneToOne: false
            referencedRelation: "r2_storage_connections"
            referencedColumns: ["id"]
          },
        ]
      }
      r2_upload_sessions: {
        Row: {
          chunk_size: number
          content_type: string
          created_at: string
          file_last_modified: number
          file_name: string
          file_size: number
          id: string
          is_premium: boolean
          last_error: string | null
          movie_description: string
          movie_genre: string | null
          movie_id: string | null
          movie_title: string
          multipart_upload_id: string | null
          object_key: string
          poster_url: string
          storage_connection_id: string
          updated_at: string
          upload_status: string
          uploaded_parts: NonNullable<Json>
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          chunk_size: number
          content_type: string
          created_at?: string
          file_last_modified?: number
          file_name: string
          file_size: number
          id?: string
          is_premium?: boolean
          last_error?: string | null
          movie_description?: string
          movie_genre?: string | null
          movie_id?: string | null
          movie_title?: string
          multipart_upload_id?: string | null
          object_key: string
          poster_url?: string
          storage_connection_id: string
          updated_at?: string
          upload_status?: string
          uploaded_parts?: NonNullable<Json>
          user_id?: string | null
        }
        Update: {
          chunk_size?: number
          content_type?: string
          created_at?: string
          file_last_modified?: number
          file_name?: string
          file_size?: number
          id?: string
          is_premium?: boolean
          last_error?: string | null
          movie_description?: string
          movie_genre?: string | null
          movie_id?: string | null
          movie_title?: string
          multipart_upload_id?: string | null
          object_key?: string
          poster_url?: string
          storage_connection_id?: string
          updated_at?: string
          upload_status?: string
          uploaded_parts?: NonNullable<Json>
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "r2_upload_sessions_movie_id_fkey"
            columns: ["movie_id"]
            isOneToOne: false
            referencedRelation: "r2_movies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "r2_upload_sessions_storage_connection_id_fkey"
            columns: ["storage_connection_id"]
            isOneToOne: false
            referencedRelation: "r2_storage_connections"
            referencedColumns: ["id"]
          },
        ]
      }
      seasons: {
        Row: {
          created_at: string
          id: string
          number: number
          series_id: string
          title: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          number: number
          series_id: string
          title: string
        }
        Update: {
          created_at?: string
          id?: string
          number?: number
          series_id?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "seasons_series_id_fkey"
            columns: ["series_id"]
            isOneToOne: false
            referencedRelation: "series"
            referencedColumns: ["id"]
          },
        ]
      }
      series: {
        Row: {
          created_at: string
          description: string
          genre: string[]
          id: string
          is_home_banner: boolean
          is_trending: boolean
          rating: number
          release_date: string
          status: string
          thumbnail: string
          title: string
          updated_at: string
          views: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string
          genre?: string[]
          id?: string
          is_home_banner?: boolean
          is_trending?: boolean
          rating?: number
          release_date?: string
          status?: string
          thumbnail?: string
          title: string
          updated_at?: string
          views?: number
        }
        Update: {
          created_at?: string
          description?: string
          genre?: string[]
          id?: string
          is_home_banner?: boolean
          is_trending?: boolean
          rating?: number
          release_date?: string
          status?: string
          thumbnail?: string
          title?: string
          updated_at?: string
          views?: number
        }
        Relationships: []
      }
      storage_buckets: {
        Row: {
          archived_at: string | null
          bucket_id: string
          bucket_name: string
          capacity_bytes: number | null
          cdn_url: string
          connection_status: string
          created_at: string
          endpoint_url: string
          id: string
          is_enabled: boolean
          last_sync_at: string | null
          priority: number
          provider_id: string
          region: string
          storage_name: string
          warning_bytes: number | null
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          bucket_id: string
          bucket_name: string
          capacity_bytes?: number | null
          cdn_url?: string
          connection_status?: string
          created_at?: string
          endpoint_url: string
          id?: string
          is_enabled?: boolean
          last_sync_at?: string | null
          priority?: number
          provider_id: string
          region: string
          storage_name: string
          warning_bytes?: number | null
        }
        Update: {
          archived_at?: string | null
          bucket_id?: string
          bucket_name?: string
          capacity_bytes?: number | null
          cdn_url?: string
          connection_status?: string
          created_at?: string
          endpoint_url?: string
          id?: string
          is_enabled?: boolean
          last_sync_at?: string | null
          priority?: number
          provider_id?: string
          region?: string
          storage_name?: string
          warning_bytes?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "storage_buckets_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "storage_providers"
            referencedColumns: ["id"]
          },
        ]
      }
      storage_credentials: {
        Row: {
          bucket_id: string
          encrypted_credentials: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          bucket_id: string
          encrypted_credentials: string
          updated_at?: string
        }
        Update: {
          bucket_id?: string
          encrypted_credentials?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "storage_credentials_bucket_id_fkey"
            columns: ["bucket_id"]
            isOneToOne: true
            referencedRelation: "storage_buckets"
            referencedColumns: ["id"]
          },
        ]
      }
      storage_providers: {
        Row: {
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          id: string
          name: string
        }
        Update: {
          id?: string
          name?: string
        }
        Relationships: []
      }
      storage_uploads: {
        Row: {
          bucket_id: string
          chunk_size: number
          content_type: string
          created_at: string
          description: string
          file_last_modified: number
          file_name: string
          file_size: number
          genre: string | null
          id: string
          is_premium: boolean
          last_error: string | null
          media_kind: string
          movie_id: string | null
          object_key: string
          poster_url: string
          status: string
          thumbnail_url: string
          title: string
          updated_at: string
          upload_id: string
          uploaded_parts: NonNullable<Json>
          user_id: string
        }
        ComputedFields: never
        Insert: {
          bucket_id: string
          chunk_size: number
          content_type: string
          created_at?: string
          description?: string
          file_last_modified: number
          file_name: string
          file_size: number
          genre?: string | null
          id?: string
          is_premium?: boolean
          last_error?: string | null
          media_kind?: string
          movie_id?: string | null
          object_key: string
          poster_url?: string
          status?: string
          thumbnail_url?: string
          title: string
          updated_at?: string
          upload_id: string
          uploaded_parts?: NonNullable<Json>
          user_id: string
        }
        Update: {
          bucket_id?: string
          chunk_size?: number
          content_type?: string
          created_at?: string
          description?: string
          file_last_modified?: number
          file_name?: string
          file_size?: number
          genre?: string | null
          id?: string
          is_premium?: boolean
          last_error?: string | null
          media_kind?: string
          movie_id?: string | null
          object_key?: string
          poster_url?: string
          status?: string
          thumbnail_url?: string
          title?: string
          updated_at?: string
          upload_id?: string
          uploaded_parts?: NonNullable<Json>
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "storage_uploads_bucket_id_fkey"
            columns: ["bucket_id"]
            isOneToOne: false
            referencedRelation: "storage_buckets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "storage_uploads_movie_id_fkey"
            columns: ["movie_id"]
            isOneToOne: false
            referencedRelation: "b2_movies"
            referencedColumns: ["id"]
          },
        ]
      }
      storage_usage: {
        Row: {
          bucket_id: string
          file_count: number | null
          measured_at: string
          storage_bytes: number | null
          warning_active: boolean
        }
        ComputedFields: never
        Insert: {
          bucket_id: string
          file_count?: number | null
          measured_at?: string
          storage_bytes?: number | null
          warning_active?: boolean
        }
        Update: {
          bucket_id?: string
          file_count?: number | null
          measured_at?: string
          storage_bytes?: number | null
          warning_active?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "storage_usage_bucket_id_fkey"
            columns: ["bucket_id"]
            isOneToOne: true
            referencedRelation: "storage_buckets"
            referencedColumns: ["id"]
          },
        ]
      }
      subscription_plans: {
        Row: {
          created_at: string
          duration_days: number
          features: string[]
          id: string
          is_active: boolean
          name: string
          name_bn: string
          plan_type: string
          price: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          duration_days: number
          features?: string[]
          id?: string
          is_active?: boolean
          name: string
          name_bn: string
          plan_type?: string
          price: number
        }
        Update: {
          created_at?: string
          duration_days?: number
          features?: string[]
          id?: string
          is_active?: boolean
          name?: string
          name_bn?: string
          plan_type?: string
          price?: number
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      user_subscriptions: {
        Row: {
          created_at: string
          expires_at: string
          id: string
          is_active: boolean
          payment_id: string | null
          plan_id: string
          starts_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at: string
          id?: string
          is_active?: boolean
          payment_id?: string | null
          plan_id: string
          starts_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          expires_at?: string
          id?: string
          is_active?: boolean
          payment_id?: string | null
          plan_id?: string
          starts_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_subscriptions_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "payments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_subscriptions_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "subscription_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      watch_ads: {
        Row: {
          ad_duration: number
          ad_url: string
          clicks: number
          created_at: string
          id: string
          is_active: boolean
          priority: number
          thumbnail: string
          title: string
          updated_at: string
          video_url: string
          views: number
        }
        ComputedFields: never
        Insert: {
          ad_duration?: number
          ad_url?: string
          clicks?: number
          created_at?: string
          id?: string
          is_active?: boolean
          priority?: number
          thumbnail?: string
          title: string
          updated_at?: string
          video_url?: string
          views?: number
        }
        Update: {
          ad_duration?: number
          ad_url?: string
          clicks?: number
          created_at?: string
          id?: string
          is_active?: boolean
          priority?: number
          thumbnail?: string
          title?: string
          updated_at?: string
          video_url?: string
          views?: number
        }
        Relationships: []
      }
      watchlist: {
        Row: {
          created_at: string
          id: string
          series_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          series_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          series_id?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      b2_playback_target: {
        Args: { _episode_id: string; _movie_id: string; _user_id: string }
        Returns: {
          bucket_id: string
          object_key: string
          subtitle_key: string
        }[]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      increment_ad_click: { Args: { _id: string }; Returns: undefined }
      increment_ad_view: { Args: { _id: string }; Returns: undefined }
      increment_watch_ad_click: { Args: { _id: string }; Returns: undefined }
      increment_watch_ad_view: { Args: { _id: string }; Returns: undefined }
      r2_archive_connection: {
        Args: { _id: string }
        Returns: {
          archived: boolean
          movie_count: number
        }[]
      }
      r2_archive_connection_server: {
        Args: { _id: string }
        Returns: {
          archived: boolean
          movie_count: number
        }[]
      }
      r2_get_connection_runtime: {
        Args: { _id: string }
        Returns: {
          account_id: string
          bucket_name: string
          encrypted_credentials: string
          endpoint_url: string
        }[]
      }
      r2_get_connection_runtime_server: {
        Args: { _id: string }
        Returns: {
          account_id: string
          bucket_name: string
          encrypted_credentials: string
          endpoint_url: string
        }[]
      }
      r2_get_movie_runtime: {
        Args: { _movie_id: string }
        Returns: {
          account_id: string
          bucket_name: string
          encrypted_credentials: string
          endpoint_url: string
          is_premium: boolean
          object_key: string
          storage_connection_id: string
        }[]
      }
      r2_get_playback_target: {
        Args: { _episode_id?: string; _movie_id: string }
        Returns: {
          account_id: string
          bucket_name: string
          encrypted_credentials: string
          endpoint_url: string
          object_key: string
          storage_connection_id: string
        }[]
      }
      r2_get_playback_target_for_user: {
        Args: { _episode_id: string; _movie_id: string; _user_id: string }
        Returns: {
          account_id: string
          bucket_name: string
          encrypted_credentials: string
          endpoint_url: string
          object_key: string
          storage_connection_id: string
        }[]
      }
      r2_list_movies_admin: {
        Args: { _connection_id?: string }
        Returns: {
          bucket_name: string
          created_at: string
          description: string
          file_size: number
          file_type: string
          id: string
          is_premium: boolean
          object_key: string
          poster_url: string
          storage_connection_id: string
          title: string
          updated_at: string
          upload_status: string
          uploaded_at: string
        }[]
      }
      r2_list_movies_admin_server: {
        Args: { _connection_id?: string }
        Returns: {
          bucket_name: string
          created_at: string
          description: string
          file_size: number
          file_type: string
          genre: string | null
          id: string
          is_premium: boolean
          object_key: string
          poster_url: string
          storage_connection_id: string
          title: string
          updated_at: string
          upload_status: string
          uploaded_at: string
        }[]
      }
      r2_save_connection: {
        Args: {
          _account_id: string
          _bucket_name: string
          _encrypted_credentials: string
          _endpoint_url: string
          _id: string
          _is_enabled: boolean
          _priority: number
          _storage_name: string
        }
        Returns: string
      }
      r2_save_connection_server: {
        Args: {
          _account_id: string
          _bucket_name: string
          _encrypted_credentials: string
          _endpoint_url: string
          _id: string
          _is_enabled: boolean
          _priority: number
          _storage_name: string
        }
        Returns: string
      }
      r2_set_connection_enabled: {
        Args: { _enabled: boolean; _id: string }
        Returns: boolean
      }
      r2_set_connection_enabled_server: {
        Args: { _enabled: boolean; _id: string }
        Returns: boolean
      }
      r2_update_connection_status: {
        Args: {
          _checked_at?: string
          _id: string
          _object_count?: number
          _status: string
          _usage_bytes?: number
        }
        Returns: boolean
      }
      r2_update_connection_status_server: {
        Args: {
          _checked_at?: string
          _id: string
          _object_count?: number
          _status: string
          _usage_bytes?: number
        }
        Returns: boolean
      }
    }
    Enums: {
      app_role: "admin" | "moderator" | "user"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "moderator", "user"],
    },
  },
} as const
