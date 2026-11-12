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
          title: string
          type: string
          updated_at: string
          video_url: string | null
          views: number
        }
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
          title?: string
          type?: string
          updated_at?: string
          video_url?: string | null
          views?: number
        }
        Relationships: []
      }
      episodes: {
        Row: {
          created_at: string
          duration: string
          id: string
          is_premium: boolean
          number: number
          season_id: string
          thumbnail: string
          title: string
          video_url: string | null
        }
        Insert: {
          created_at?: string
          duration?: string
          id?: string
          is_premium?: boolean
          number: number
          season_id: string
          thumbnail?: string
          title: string
          video_url?: string | null
        }
        Update: {
          created_at?: string
          duration?: string
          id?: string
          is_premium?: boolean
          number?: number
          season_id?: string
          thumbnail?: string
          title?: string
          video_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "episodes_season_id_fkey"
            columns: ["season_id"]
            isOneToOne: false
            referencedRelation: "seasons"
            referencedColumns: ["id"]
          },
        ]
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
      seasons: {
        Row: {
          created_at: string
          id: string
          number: number
          series_id: string
          title: string
        }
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
          is_trending: boolean
          rating: number
          release_date: string
          status: string
          thumbnail: string
          title: string
          updated_at: string
          views: number
        }
        Insert: {
          created_at?: string
          description?: string
          genre?: string[]
          id?: string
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
