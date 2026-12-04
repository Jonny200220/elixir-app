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
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      appointments: {
        Row: {
          address: Json | null
          booking_key: string | null
          changes: NonNullable<Json>
          cleanup_min: number
          client_id: string
          created_at: string
          end_at: string
          folio: string
          id: string
          modality: string
          notes: string
          payment_status: string
          prep_min: number
          pricing: NonNullable<Json>
          professional_id: string
          professional_range: unknown
          reminders: NonNullable<Json>
          resource_id: string | null
          resource_range: unknown
          service_id: string
          source: string
          start_at: string
          status: string
          status_history: NonNullable<Json>
          travel_min: number
          updated_at: string
          variant_id: string | null
        }
        ComputedFields: never
        Insert: {
          address?: Json | null
          booking_key?: string | null
          changes?: NonNullable<Json>
          cleanup_min?: number
          client_id: string
          created_at?: string
          end_at: string
          folio: string
          id?: string
          modality: string
          notes?: string
          payment_status?: string
          prep_min?: number
          pricing: NonNullable<Json>
          professional_id: string
          professional_range?: unknown
          reminders: NonNullable<Json>
          resource_id?: string | null
          resource_range?: unknown
          service_id: string
          source: string
          start_at: string
          status: string
          status_history?: NonNullable<Json>
          travel_min?: number
          updated_at?: string
          variant_id?: string | null
        }
        Update: {
          address?: Json | null
          booking_key?: string | null
          changes?: NonNullable<Json>
          cleanup_min?: number
          client_id?: string
          created_at?: string
          end_at?: string
          folio?: string
          id?: string
          modality?: string
          notes?: string
          payment_status?: string
          prep_min?: number
          pricing?: NonNullable<Json>
          professional_id?: string
          professional_range?: unknown
          reminders?: NonNullable<Json>
          resource_id?: string | null
          resource_range?: unknown
          service_id?: string
          source?: string
          start_at?: string
          status?: string
          status_history?: NonNullable<Json>
          travel_min?: number
          updated_at?: string
          variant_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "appointments_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "appointments_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "professionals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "appointments_resource_id_fkey"
            columns: ["resource_id"]
            isOneToOne: false
            referencedRelation: "resources"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "appointments_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["id"]
          },
        ]
      }
      clients: {
        Row: {
          active: boolean
          addresses: NonNullable<Json>
          aesthetic: NonNullable<Json>
          birth_date: string | null
          created_at: string
          email: string | null
          first_name: string
          id: string
          last_name: string
          notes: string
          phone: string
          phone_digits: string | null
          preferences: string
          tags: string[]
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          addresses?: NonNullable<Json>
          aesthetic?: NonNullable<Json>
          birth_date?: string | null
          created_at?: string
          email?: string | null
          first_name: string
          id?: string
          last_name?: string
          notes?: string
          phone: string
          phone_digits?: never
          preferences?: string
          tags?: string[]
        }
        Update: {
          active?: boolean
          addresses?: NonNullable<Json>
          aesthetic?: NonNullable<Json>
          birth_date?: string | null
          created_at?: string
          email?: string | null
          first_name?: string
          id?: string
          last_name?: string
          notes?: string
          phone?: string
          phone_digits?: never
          preferences?: string
          tags?: string[]
        }
        Relationships: []
      }
      payments: {
        Row: {
          amount_cents: number
          appointment_id: string | null
          client_id: string
          created_at: string
          id: string
          idempotency_key: string
          kind: string
          method: string
          note: string
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          appointment_id?: string | null
          client_id: string
          created_at?: string
          id?: string
          idempotency_key: string
          kind: string
          method: string
          note?: string
        }
        Update: {
          amount_cents?: number
          appointment_id?: string | null
          client_id?: string
          created_at?: string
          id?: string
          idempotency_key?: string
          kind?: string
          method?: string
          note?: string
        }
        Relationships: [
          {
            foreignKeyName: "payments_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: false
            referencedRelation: "appointments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      professionals: {
        Row: {
          active: boolean
          color: string
          commission_percent: number
          id: string
          initials: string
          modalities: string[]
          name: string
          schedule: NonNullable<Json>
          service_ids: string[]
          specialties: string[]
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          color: string
          commission_percent?: number
          id?: string
          initials: string
          modalities?: string[]
          name: string
          schedule: NonNullable<Json>
          service_ids?: string[]
          specialties?: string[]
        }
        Update: {
          active?: boolean
          color?: string
          commission_percent?: number
          id?: string
          initials?: string
          modalities?: string[]
          name?: string
          schedule?: NonNullable<Json>
          service_ids?: string[]
          specialties?: string[]
        }
        Relationships: []
      }
      profiles: {
        Row: {
          created_at: string
          full_name: string
          id: string
          professional_id: string | null
          role: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          full_name?: string
          id: string
          professional_id?: string | null
          role?: string | null
        }
        Update: {
          created_at?: string
          full_name?: string
          id?: string
          professional_id?: string | null
          role?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "profiles_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "professionals"
            referencedColumns: ["id"]
          },
        ]
      }
      resources: {
        Row: {
          active: boolean
          capacity: number
          exclusive: boolean
          id: string
          name: string
          notes: string
          type: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          capacity?: number
          exclusive?: boolean
          id?: string
          name: string
          notes?: string
          type: string
        }
        Update: {
          active?: boolean
          capacity?: number
          exclusive?: boolean
          id?: string
          name?: string
          notes?: string
          type?: string
        }
        Relationships: []
      }
      service_categories: {
        Row: {
          id: string
          name: string
          slug: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          name: string
          slug: string
        }
        Update: {
          id?: string
          name?: string
          slug?: string
        }
        Relationships: []
      }
      services: {
        Row: {
          active: boolean
          category_id: string
          cleanup_min: number
          description: string
          duration_min: number
          id: string
          image_url: string | null
          modalities: string[]
          name: string
          prep_min: number
          price_cents: number
          professional_ids: string[]
          public_visible: boolean
          resource_ids: string[]
          variants: NonNullable<Json>
          verified: boolean
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          category_id: string
          cleanup_min?: number
          description?: string
          duration_min: number
          id?: string
          image_url?: string | null
          modalities?: string[]
          name: string
          prep_min?: number
          price_cents: number
          professional_ids?: string[]
          public_visible?: boolean
          resource_ids?: string[]
          variants?: NonNullable<Json>
          verified?: boolean
        }
        Update: {
          active?: boolean
          category_id?: string
          cleanup_min?: number
          description?: string
          duration_min?: number
          id?: string
          image_url?: string | null
          modalities?: string[]
          name?: string
          prep_min?: number
          price_cents?: number
          professional_ids?: string[]
          public_visible?: boolean
          resource_ids?: string[]
          variants?: NonNullable<Json>
          verified?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "services_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "service_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      settings: {
        Row: {
          data: NonNullable<Json>
          id: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          data: NonNullable<Json>
          id?: number
          updated_at?: string
        }
        Update: {
          data?: NonNullable<Json>
          id?: number
          updated_at?: string
        }
        Relationships: []
      }
      time_blocks: {
        Row: {
          created_at: string
          end_at: string
          id: string
          kind: string
          professional_id: string | null
          reason: string
          resource_id: string | null
          start_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          end_at: string
          id?: string
          kind: string
          professional_id?: string | null
          reason?: string
          resource_id?: string | null
          start_at: string
        }
        Update: {
          created_at?: string
          end_at?: string
          id?: string
          kind?: string
          professional_id?: string | null
          reason?: string
          resource_id?: string | null
          start_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "time_blocks_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "professionals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "time_blocks_resource_id_fkey"
            columns: ["resource_id"]
            isOneToOne: false
            referencedRelation: "resources"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      next_appointment_folio: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      sync_appointment_folio_seq: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
    }
    Enums: {
      [_ in never]: never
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
    Enums: {},
  },
} as const
