export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  public: {
    Tables: {
      assets: {
        Row: {
          created_at: string;
          deleted_at: string | null;
          id: string;
          kind: string;
          manifest: NonNullable<Json>;
          name: string;
          owner_id: string | null;
          storage_path: string;
          visibility: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          deleted_at?: string | null;
          id?: string;
          kind: string;
          manifest?: NonNullable<Json>;
          name: string;
          owner_id?: string | null;
          storage_path: string;
          visibility?: string;
        };
        Update: {
          created_at?: string;
          deleted_at?: string | null;
          id?: string;
          kind?: string;
          manifest?: NonNullable<Json>;
          name?: string;
          owner_id?: string | null;
          storage_path?: string;
          visibility?: string;
        };
        Relationships: [
          {
            foreignKeyName: "assets_owner_id_fkey";
            columns: ["owner_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      comments: {
        Row: {
          body: string;
          created_at: string;
          id: string;
          strip_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          body: string;
          created_at?: string;
          id?: string;
          strip_id: string;
          user_id: string;
        };
        Update: {
          body?: string;
          created_at?: string;
          id?: string;
          strip_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "comments_strip_id_fkey";
            columns: ["strip_id"];
            isOneToOne: false;
            referencedRelation: "strips";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "comments_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      friendships: {
        Row: {
          addressee_id: string;
          created_at: string;
          id: string;
          requester_id: string;
          status: string;
        };
        ComputedFields: never;
        Insert: {
          addressee_id: string;
          created_at?: string;
          id?: string;
          requester_id: string;
          status?: string;
        };
        Update: {
          addressee_id?: string;
          created_at?: string;
          id?: string;
          requester_id?: string;
          status?: string;
        };
        Relationships: [
          {
            foreignKeyName: "friendships_addressee_id_fkey";
            columns: ["addressee_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "friendships_requester_id_fkey";
            columns: ["requester_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      k405_pin_failures: {
        Row: {
          created_at: string;
          id: number;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: never;
          user_id: string;
        };
        Update: {
          created_at?: string;
          id?: never;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "k405_pin_failures_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      k407_shot_claims: {
        Row: {
          claim_request_id: string | null;
          created_at: string;
          event_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          claim_request_id?: string | null;
          created_at?: string;
          event_id: string;
          user_id: string;
        };
        Update: {
          claim_request_id?: string | null;
          created_at?: string;
          event_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "k407_shot_claims_event_id_fkey";
            columns: ["event_id"];
            isOneToOne: false;
            referencedRelation: "k407_shot_events";
            referencedColumns: ["id"];
          },
        ];
      };
      k407_shot_events: {
        Row: {
          attempt: number;
          created_at: string;
          delay_ms: number;
          expires_ms: number;
          generation: number;
          host_id: string;
          id: string;
          issued_ms: number;
          performance_origin_known: boolean;
          request_id: string;
          room_id: string;
          round: number;
          session_id: string;
          k407_event_json: Json | null;
        };
        ComputedFields: "k407_event_json";
        Insert: {
          attempt?: number;
          created_at?: string;
          delay_ms: number;
          expires_ms: number;
          generation: number;
          host_id: string;
          id?: string;
          issued_ms: number;
          performance_origin_known?: boolean;
          request_id: string;
          room_id: string;
          round: number;
          session_id: string;
        };
        Update: {
          attempt?: number;
          created_at?: string;
          delay_ms?: number;
          expires_ms?: number;
          generation?: number;
          host_id?: string;
          id?: string;
          issued_ms?: number;
          performance_origin_known?: boolean;
          request_id?: string;
          room_id?: string;
          round?: number;
          session_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "k407_shot_events_room_id_fkey";
            columns: ["room_id"];
            isOneToOne: false;
            referencedRelation: "rooms";
            referencedColumns: ["id"];
          },
        ];
      };
      k407_shot_state: {
        Row: {
          created_at: string;
          generation: number;
          room_id: string;
          session_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          generation?: number;
          room_id: string;
          session_id?: string | null;
        };
        Update: {
          created_at?: string;
          generation?: number;
          room_id?: string;
          session_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "k407_shot_state_room_id_fkey";
            columns: ["room_id"];
            isOneToOne: true;
            referencedRelation: "rooms";
            referencedColumns: ["id"];
          },
        ];
      };
      performance_metric_quotas: {
        Row: {
          actor_id: string;
          created_at: string;
          window_started_at: string;
          written: number;
        };
        ComputedFields: never;
        Insert: {
          actor_id: string;
          created_at?: string;
          window_started_at?: string;
          written?: number;
        };
        Update: {
          actor_id?: string;
          created_at?: string;
          window_started_at?: string;
          written?: number;
        };
        Relationships: [];
      };
      performance_metrics: {
        Row: {
          created_at: string;
          environment: string;
          id: string;
          name: string;
          value: number;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          environment: string;
          id?: string;
          name: string;
          value: number;
        };
        Update: {
          created_at?: string;
          environment?: string;
          id?: string;
          name?: string;
          value?: number;
        };
        Relationships: [];
      };
      performance_request_timings: {
        Row: {
          auth_ms: number | null;
          client_total_ms: number;
          created_at: string;
          database_roundtrip_ms: number | null;
          environment: string;
          id: string;
          livekit_roundtrip_ms: number | null;
          operation: string;
          outcome: string;
          server_total_ms: number | null;
          storage_roundtrip_ms: number | null;
        };
        ComputedFields: never;
        Insert: {
          auth_ms?: number | null;
          client_total_ms: number;
          created_at?: string;
          database_roundtrip_ms?: number | null;
          environment: string;
          id?: string;
          livekit_roundtrip_ms?: number | null;
          operation: string;
          outcome: string;
          server_total_ms?: number | null;
          storage_roundtrip_ms?: number | null;
        };
        Update: {
          auth_ms?: number | null;
          client_total_ms?: number;
          created_at?: string;
          database_roundtrip_ms?: number | null;
          environment?: string;
          id?: string;
          livekit_roundtrip_ms?: number | null;
          operation?: string;
          outcome?: string;
          server_total_ms?: number | null;
          storage_roundtrip_ms?: number | null;
        };
        Relationships: [];
      };
      performance_rounds: {
        Row: {
          created_at: string;
          mode: string;
          observed_from_start: boolean;
          retried_at: string | null;
          round_key: string;
          verified_at: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          mode: string;
          observed_from_start: boolean;
          retried_at?: string | null;
          round_key: string;
          verified_at?: string | null;
        };
        Update: {
          created_at?: string;
          mode?: string;
          observed_from_start?: boolean;
          retried_at?: string | null;
          round_key?: string;
          verified_at?: string | null;
        };
        Relationships: [];
      };
      profiles: {
        Row: {
          avatar_url: string | null;
          created_at: string;
          display_name: string;
          id: string;
          username: string;
        };
        ComputedFields: never;
        Insert: {
          avatar_url?: string | null;
          created_at?: string;
          display_name?: string;
          id: string;
          username: string;
        };
        Update: {
          avatar_url?: string | null;
          created_at?: string;
          display_name?: string;
          id?: string;
          username?: string;
        };
        Relationships: [];
      };
      reactions: {
        Row: {
          created_at: string;
          strip_id: string;
          type: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          strip_id: string;
          type: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          strip_id?: string;
          type?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "reactions_strip_id_fkey";
            columns: ["strip_id"];
            isOneToOne: false;
            referencedRelation: "strips";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "reactions_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      room_members: {
        Row: {
          created_at: string;
          disconnected_at: string | null;
          display_name: string;
          kicked_at: string | null;
          room_id: string;
          slot_index: number | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          disconnected_at?: string | null;
          display_name?: string;
          kicked_at?: string | null;
          room_id: string;
          slot_index?: number | null;
          user_id: string;
        };
        Update: {
          created_at?: string;
          disconnected_at?: string | null;
          display_name?: string;
          kicked_at?: string | null;
          room_id?: string;
          slot_index?: number | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "room_members_room_id_fkey";
            columns: ["room_id"];
            isOneToOne: false;
            referencedRelation: "rooms";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "room_members_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      room_queue: {
        Row: {
          joined_at: string;
          seen_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          joined_at?: string;
          seen_at?: string;
          user_id: string;
        };
        Update: {
          joined_at?: string;
          seen_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "room_queue_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: true;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      room_requests: {
        Row: {
          created_at: string;
          display_name: string;
          room_id: string;
          seen_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          display_name?: string;
          room_id: string;
          seen_at?: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          display_name?: string;
          room_id?: string;
          seen_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "room_requests_room_id_fkey";
            columns: ["room_id"];
            isOneToOne: false;
            referencedRelation: "rooms";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "room_requests_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      rooms: {
        Row: {
          booth_version: number;
          created_at: string;
          ended_at: string | null;
          frame_id: string | null;
          host_id: string | null;
          id: string;
          mode: string;
          name: string;
          pin: string;
          settings: NonNullable<Json>;
          status: string;
          strip_draft: Json | null;
          theme_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          booth_version?: number;
          created_at?: string;
          ended_at?: string | null;
          frame_id?: string | null;
          host_id?: string | null;
          id?: string;
          mode?: string;
          name?: string;
          pin: string;
          settings?: NonNullable<Json>;
          status?: string;
          strip_draft?: Json | null;
          theme_id?: string | null;
        };
        Update: {
          booth_version?: number;
          created_at?: string;
          ended_at?: string | null;
          frame_id?: string | null;
          host_id?: string | null;
          id?: string;
          mode?: string;
          name?: string;
          pin?: string;
          settings?: NonNullable<Json>;
          status?: string;
          strip_draft?: Json | null;
          theme_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "rooms_frame_id_fkey";
            columns: ["frame_id"];
            isOneToOne: false;
            referencedRelation: "assets";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "rooms_host_id_fkey";
            columns: ["host_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "rooms_theme_id_fkey";
            columns: ["theme_id"];
            isOneToOne: false;
            referencedRelation: "assets";
            referencedColumns: ["id"];
          },
        ];
      };
      session_members: {
        Row: {
          created_at: string;
          session_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          session_id: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          session_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "session_members_session_id_fkey";
            columns: ["session_id"];
            isOneToOne: false;
            referencedRelation: "sessions";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "session_members_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      sessions: {
        Row: {
          created_at: string;
          ended_at: string | null;
          frame_id: string | null;
          id: string;
          mode: string;
          room_id: string;
          rounds: number | null;
          started_at: string | null;
          status: string;
          strip_draft: Json | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          ended_at?: string | null;
          frame_id?: string | null;
          id?: string;
          mode?: string;
          room_id: string;
          rounds?: number | null;
          started_at?: string | null;
          status?: string;
          strip_draft?: Json | null;
        };
        Update: {
          created_at?: string;
          ended_at?: string | null;
          frame_id?: string | null;
          id?: string;
          mode?: string;
          room_id?: string;
          rounds?: number | null;
          started_at?: string | null;
          status?: string;
          strip_draft?: Json | null;
        };
        Relationships: [
          {
            foreignKeyName: "sessions_frame_id_fkey";
            columns: ["frame_id"];
            isOneToOne: false;
            referencedRelation: "assets";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "sessions_room_id_fkey";
            columns: ["room_id"];
            isOneToOne: false;
            referencedRelation: "rooms";
            referencedColumns: ["id"];
          },
        ];
      };
      shots: {
        Row: {
          attempt: number;
          created_at: string;
          id: string;
          look: Json | null;
          round: number;
          session_id: string | null;
          storage_path: string;
          user_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          attempt?: number;
          created_at?: string;
          id?: string;
          look?: Json | null;
          round: number;
          session_id?: string | null;
          storage_path: string;
          user_id?: string | null;
        };
        Update: {
          attempt?: number;
          created_at?: string;
          id?: string;
          look?: Json | null;
          round?: number;
          session_id?: string | null;
          storage_path?: string;
          user_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "shots_session_id_fkey";
            columns: ["session_id"];
            isOneToOne: false;
            referencedRelation: "sessions";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "shots_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      strip_owners: {
        Row: {
          created_at: string;
          hidden_at: string | null;
          strip_id: string;
          user_id: string;
          visibility: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          hidden_at?: string | null;
          strip_id: string;
          user_id: string;
          visibility?: string;
        };
        Update: {
          created_at?: string;
          hidden_at?: string | null;
          strip_id?: string;
          user_id?: string;
          visibility?: string;
        };
        Relationships: [
          {
            foreignKeyName: "strip_owners_strip_id_fkey";
            columns: ["strip_id"];
            isOneToOne: false;
            referencedRelation: "strips";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "strip_owners_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      strip_shots: {
        Row: {
          shot_id: string;
          strip_id: string;
        };
        ComputedFields: never;
        Insert: {
          shot_id: string;
          strip_id: string;
        };
        Update: {
          shot_id?: string;
          strip_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "strip_shots_shot_id_fkey";
            columns: ["shot_id"];
            isOneToOne: false;
            referencedRelation: "shots";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "strip_shots_strip_id_fkey";
            columns: ["strip_id"];
            isOneToOne: false;
            referencedRelation: "strips";
            referencedColumns: ["id"];
          },
        ];
      };
      strips: {
        Row: {
          canvas_json: NonNullable<Json>;
          created_at: string;
          created_by: string | null;
          export_path: string | null;
          id: string;
          kind: string;
          session_id: string | null;
          share_token: string | null;
          source_strip_id: string | null;
          theme_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          canvas_json?: NonNullable<Json>;
          created_at?: string;
          created_by?: string | null;
          export_path?: string | null;
          id?: string;
          kind: string;
          session_id?: string | null;
          share_token?: string | null;
          source_strip_id?: string | null;
          theme_id?: string | null;
        };
        Update: {
          canvas_json?: NonNullable<Json>;
          created_at?: string;
          created_by?: string | null;
          export_path?: string | null;
          id?: string;
          kind?: string;
          session_id?: string | null;
          share_token?: string | null;
          source_strip_id?: string | null;
          theme_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "strips_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "strips_session_id_fkey";
            columns: ["session_id"];
            isOneToOne: false;
            referencedRelation: "sessions";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "strips_source_strip_id_fkey";
            columns: ["source_strip_id"];
            isOneToOne: false;
            referencedRelation: "strips";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "strips_theme_id_fkey";
            columns: ["theme_id"];
            isOneToOne: false;
            referencedRelation: "assets";
            referencedColumns: ["id"];
          },
        ];
      };
      worker_jobs: {
        Row: {
          claimed_at: string | null;
          created_at: string;
          id: string;
          lease_expires_at: string | null;
          machine_id: string | null;
          room_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          claimed_at?: string | null;
          created_at?: string;
          id?: string;
          lease_expires_at?: string | null;
          machine_id?: string | null;
          room_id: string;
          user_id: string;
        };
        Update: {
          claimed_at?: string | null;
          created_at?: string;
          id?: string;
          lease_expires_at?: string | null;
          machine_id?: string | null;
          room_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "worker_jobs_machine_id_fkey";
            columns: ["machine_id"];
            isOneToOne: false;
            referencedRelation: "worker_machines";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "worker_jobs_room_id_fkey";
            columns: ["room_id"];
            isOneToOne: false;
            referencedRelation: "rooms";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "worker_jobs_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      worker_machines: {
        Row: {
          capacity: number;
          created_at: string;
          id: string;
          key_hash: string;
          last_seen_at: string | null;
          name: string;
          revoked_at: string | null;
          version: number;
        };
        ComputedFields: never;
        Insert: {
          capacity?: number;
          created_at?: string;
          id?: string;
          key_hash: string;
          last_seen_at?: string | null;
          name: string;
          revoked_at?: string | null;
          version?: number;
        };
        Update: {
          capacity?: number;
          created_at?: string;
          id?: string;
          key_hash?: string;
          last_seen_at?: string | null;
          name?: string;
          revoked_at?: string | null;
          version?: number;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      are_friends: { Args: { p_a: string; p_b: string }; Returns: boolean };
      can_upload_shot: { Args: { p_session_id: string; p_user_id?: string }; Returns: boolean };
      can_use_asset: { Args: { p_asset_id: string; p_user_id?: string }; Returns: boolean };
      can_view_shot: { Args: { p_shot_id: string; p_user_id?: string }; Returns: boolean };
      can_view_shot_file: { Args: { p_name: string; p_user_id?: string }; Returns: boolean };
      can_view_strip: { Args: { p_strip_id: string; p_user_id?: string }; Returns: boolean };
      cleanup_performance_metrics: { Args: Record<PropertyKey, never>; Returns: undefined };
      is_room_host: { Args: { p_room_id: string; p_user_id?: string }; Returns: boolean };
      is_room_member: { Args: { p_room_id: string; p_user_id?: string }; Returns: boolean };
      is_session_member: { Args: { p_session_id: string; p_user_id?: string }; Returns: boolean };
      is_strip_owner: { Args: { p_strip_id: string; p_user_id?: string }; Returns: boolean };
      is_valid_frame: { Args: { p_manifest: Json; p_path: string }; Returns: boolean };
      k405_answer_request: {
        Args: { p_actor: string; p_admit: boolean; p_room_id: string; p_target: string };
        Returns: Json;
      };
      k405_block: { Args: { p_actor: string; p_room_id: string; p_target: string }; Returns: Json };
      k405_create_room: {
        Args: {
          p_actor: string;
          p_display_name?: string;
          p_name?: string;
          p_pin: string;
          p_settings?: Json;
        };
        Returns: string;
      };
      k405_drop_member: { Args: { p_room_id: string; p_user: string }; Returns: Json };
      k405_find_room: {
        Args: { p_actor: string; p_pin: string; p_room_id: string };
        Returns: Json;
      };
      k405_join_room: {
        Args: { p_actor: string; p_display_name?: string; p_pin: string; p_room_id: string };
        Returns: Json;
      };
      k405_kick: { Args: { p_actor: string; p_room_id: string; p_target: string }; Returns: Json };
      k405_leave_room: { Args: { p_actor: string; p_room_id: string }; Returns: Json };
      k405_patch_room: {
        Args: { p_actor: string; p_patch: Json; p_room_id: string };
        Returns: Json;
      };
      k405_peek_room: {
        Args: { p_actor: string; p_pin: string; p_room_id: string };
        Returns: Json;
      };
      k405_queue_room: {
        Args: {
          p_actor: string;
          p_capacity: number;
          p_live: string[];
          p_name?: string;
          p_pin: string;
          p_settings?: Json;
        };
        Returns: Json;
      };
      k405_set_slots: {
        Args: { p_actor: string; p_room_id: string; p_slots: Json };
        Returns: Json;
      };
      k405_transfer_host: {
        Args: { p_actor: string; p_room_id: string; p_target: string };
        Returns: Json;
      };
      k406_cleanup: { Args: { p_after?: string }; Returns: Json };
      k406_create_personal_strip: {
        Args: { p_actor: string; p_canvas: Json; p_session: string };
        Returns: string;
      };
      k406_create_shared_strip: {
        Args: { p_actor: string; p_canvas: Json; p_session: string; p_shot_ids: string[] };
        Returns: Json;
      };
      k406_orphan_files: { Args: { p_after?: string; p_limit?: number }; Returns: string[] };
      k406_save_strip: { Args: { p_actor: string; p_strip: string }; Returns: Json };
      k406_share_strip: {
        Args: { p_actor: string; p_strip: string; p_token: string };
        Returns: string;
      };
      k406_update_shared_strip: {
        Args: { p_actor: string; p_canvas: Json; p_export_path: string; p_strip: string };
        Returns: Json;
      };
      k407_claim_start_shot: {
        Args: { p_actor: string; p_event: string; p_room: string };
        Returns: Json;
      };
      k407_claim_start_shot_v2: {
        Args: { p_actor: string; p_claim_request: string; p_event: string; p_room: string };
        Returns: Json;
      };
      k407_cleanup: { Args: { p_after?: string }; Returns: number };
      k407_draft_rounds: {
        Args: { p_draft: Json; p_members: string[]; p_mode: string; p_slots: number };
        Returns: number;
      };
      k407_end_room: { Args: { p_actor: string; p_room: string }; Returns: Json };
      k407_end_session: { Args: { p_actor: string; p_session: string }; Returns: Json };
      k407_event_json: {
        Args: {
          e: Omit<
            Database["public"]["Tables"]["k407_shot_events"]["Row"],
            Database["public"]["Tables"]["k407_shot_events"]["ComputedFields"]
          >;
        };
        Returns: Json;
      };
      k407_invalidate: { Args: { p_clear_session?: string; p_room: string }; Returns: undefined };
      k407_issue_start_shot: {
        Args: {
          p_actor: string;
          p_delay_ms: number;
          p_request: string;
          p_room: string;
          p_round: number;
          p_session: string;
        };
        Returns: Json;
      };
      k407_retry_start_shot: {
        Args: {
          p_actor: string;
          p_delay_ms: number;
          p_request: string;
          p_room: string;
          p_round: number;
          p_session: string;
        };
        Returns: Json;
      };
      k407_round_complete: { Args: { p_round: number; p_session: string }; Returns: boolean };
      k407_select_shot_session: {
        Args: { p_actor: string; p_room: string; p_session: string };
        Returns: Json;
      };
      k407_start_session: {
        Args: { p_actor: string; p_booth_version: number; p_members: string[]; p_room: string };
        Returns: Json;
      };
      k407_valid_look: { Args: { p_look: Json }; Returns: boolean };
      k408_set_processing: {
        Args: { p_enabled: boolean; p_max_jobs: number; p_room: string; p_user: string };
        Returns: Json;
      };
      k408_worker_claim: { Args: { p_capacity: number; p_machine: string }; Returns: Json };
      k408_worker_release: { Args: { p_job: string; p_machine: string }; Returns: undefined };
      k408_worker_renew: { Args: { p_job: string; p_machine: string }; Returns: string };
      record_performance_metric: {
        Args: { p_actor: string; p_environment: string; p_name: string; p_value: number };
        Returns: undefined;
      };
      record_performance_request_timing: {
        Args: {
          p_actor: string;
          p_auth_ms: number;
          p_client_total_ms: number;
          p_database_roundtrip_ms: number;
          p_environment: string;
          p_livekit_roundtrip_ms: number;
          p_operation: string;
          p_outcome: string;
          p_server_total_ms: number;
          p_storage_roundtrip_ms: number;
        };
        Returns: undefined;
      };
      shot_path_of_file: { Args: { p_name: string }; Returns: string };
      try_uuid: { Args: { p: string }; Returns: string };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema["CompositeTypes"] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {},
  },
} as const;
