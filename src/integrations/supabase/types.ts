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
      bot_requests: {
        Row: {
          body: string | null
          chat_id: number
          created_at: string
          id: string
          kind: string
          status: string
          telegram_update_id: number | null
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          chat_id: number
          created_at?: string
          id?: string
          kind: string
          status?: string
          telegram_update_id?: number | null
        }
        Update: {
          body?: string | null
          chat_id?: number
          created_at?: string
          id?: string
          kind?: string
          status?: string
          telegram_update_id?: number | null
        }
        Relationships: []
      }
      family_invitations: {
        Row: {
          created_at: string
          id: string
          invitee_email: string
          inviter_id: string
          relation: string
          responded_at: string | null
          responded_by: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          invitee_email: string
          inviter_id: string
          relation?: string
          responded_at?: string | null
          responded_by?: string | null
          status?: string
        }
        Update: {
          created_at?: string
          id?: string
          invitee_email?: string
          inviter_id?: string
          relation?: string
          responded_at?: string | null
          responded_by?: string | null
          status?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          created_at: string
          display_name: string | null
          id: string
          language: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          display_name?: string | null
          id: string
          language?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          display_name?: string | null
          id?: string
          language?: string
          updated_at?: string
        }
        Relationships: []
      }
      telegram_chats: {
        Row: {
          chat_id: number
          first_name: string | null
          is_admin: boolean
          last_seen_at: string
          linked_at: string
          pending_action: string | null
          username: string | null
        }
        ComputedFields: never
        Insert: {
          chat_id: number
          first_name?: string | null
          is_admin?: boolean
          last_seen_at?: string
          linked_at?: string
          pending_action?: string | null
          username?: string | null
        }
        Update: {
          chat_id?: number
          first_name?: string | null
          is_admin?: boolean
          last_seen_at?: string
          linked_at?: string
          pending_action?: string | null
          username?: string | null
        }
        Relationships: []
      }
      telegram_messages: {
        Row: {
          chat_id: number
          created_at: string
          raw_update: NonNullable<Json>
          text: string | null
          update_id: number
        }
        ComputedFields: never
        Insert: {
          chat_id: number
          created_at?: string
          raw_update: NonNullable<Json>
          text?: string | null
          update_id: number
        }
        Update: {
          chat_id?: number
          created_at?: string
          raw_update?: NonNullable<Json>
          text?: string | null
          update_id?: number
        }
        Relationships: []
      }
      testimonials: {
        Row: {
          approved: boolean
          author_id: string
          author_name: string
          body_am: string | null
          body_en: string | null
          created_at: string
          id: string
        }
        ComputedFields: never
        Insert: {
          approved?: boolean
          author_id: string
          author_name: string
          body_am?: string | null
          body_en?: string | null
          created_at?: string
          id?: string
        }
        Update: {
          approved?: boolean
          author_id?: string
          author_name?: string
          body_am?: string | null
          body_en?: string | null
          created_at?: string
          id?: string
        }
        Relationships: []
      }
      tutor_applications: {
        Row: {
          bio: string | null
          created_at: string
          documents: NonNullable<Json>
          email: string | null
          full_name: string
          gender: string | null
          id: string
          kebele: string | null
          phone: string
          references_text: string | null
          region: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          subjects: string[]
          telegram: string | null
          telegram_username: string | null
          user_id: string | null
          woreda: string | null
          years_experience: number
          zone: string | null
        }
        ComputedFields: never
        Insert: {
          bio?: string | null
          created_at?: string
          documents?: NonNullable<Json>
          email?: string | null
          full_name: string
          gender?: string | null
          id?: string
          kebele?: string | null
          phone: string
          references_text?: string | null
          region?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          subjects?: string[]
          telegram?: string | null
          telegram_username?: string | null
          user_id?: string | null
          woreda?: string | null
          years_experience?: number
          zone?: string | null
        }
        Update: {
          bio?: string | null
          created_at?: string
          documents?: NonNullable<Json>
          email?: string | null
          full_name?: string
          gender?: string | null
          id?: string
          kebele?: string | null
          phone?: string
          references_text?: string | null
          region?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          subjects?: string[]
          telegram?: string | null
          telegram_username?: string | null
          user_id?: string | null
          woreda?: string | null
          years_experience?: number
          zone?: string | null
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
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
      respond_family_invitation: {
        Args: { _accept: boolean; _id: string }
        Returns: string
      }
    }
    Enums: {
      app_role: "admin" | "teacher" | "parent" | "student"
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
      app_role: ["admin", "teacher", "parent", "student"],
    },
  },
} as const

