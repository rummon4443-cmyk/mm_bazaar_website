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
      activity_logs: {
        Row: {
          action: string
          at: string | null
          by: string | null
          id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          at?: string | null
          by?: string | null
          id?: string
        }
        Update: {
          action?: string
          at?: string | null
          by?: string | null
          id?: string
        }
        Relationships: []
      }
      banners: {
        Row: {
          created_at: string | null
          id: string
          image_url: string
          is_active: boolean | null
          link_url: string | null
          sort_order: number | null
          title: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          image_url: string
          is_active?: boolean | null
          link_url?: string | null
          sort_order?: number | null
          title?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string
          image_url?: string
          is_active?: boolean | null
          link_url?: string | null
          sort_order?: number | null
          title?: string | null
        }
        Relationships: []
      }
      bundles: {
        Row: {
          created_at: string | null
          id: string
          is_active: boolean | null
          name: string
          price: number
          products: Json | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          name: string
          price?: number
          products?: Json | null
        }
        Update: {
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          name?: string
          price?: number
          products?: Json | null
        }
        Relationships: []
      }
      categories: {
        Row: {
          created_at: string | null
          icon_url: string | null
          id: string
          is_active: boolean | null
          name: string
          parent_id: string | null
          sort_order: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          icon_url?: string | null
          id?: string
          is_active?: boolean | null
          name: string
          parent_id?: string | null
          sort_order?: number | null
        }
        Update: {
          created_at?: string | null
          icon_url?: string | null
          id?: string
          is_active?: boolean | null
          name?: string
          parent_id?: string | null
          sort_order?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "categories_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
      category_aliases: {
        Row: {
          alias: string
          category_id: string
          created_at: string
          id: string
          normalized_alias: string
        }
        ComputedFields: never
        Insert: {
          alias: string
          category_id: string
          created_at?: string
          id?: string
          normalized_alias: string
        }
        Update: {
          alias?: string
          category_id?: string
          created_at?: string
          id?: string
          normalized_alias?: string
        }
        Relationships: [
          {
            foreignKeyName: "category_aliases_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
      category_keywords: {
        Row: {
          category_id: string
          created_at: string
          field_scope: string
          id: string
          keyword: string
          normalized_keyword: string
          weight: number
        }
        ComputedFields: never
        Insert: {
          category_id: string
          created_at?: string
          field_scope?: string
          id?: string
          keyword: string
          normalized_keyword: string
          weight?: number
        }
        Update: {
          category_id?: string
          created_at?: string
          field_scope?: string
          id?: string
          keyword?: string
          normalized_keyword?: string
          weight?: number
        }
        Relationships: [
          {
            foreignKeyName: "category_keywords_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_messages: {
        Row: {
          chat_id: string
          id: string
          sender_id: string
          text: string
          timestamp: string | null
        }
        ComputedFields: never
        Insert: {
          chat_id: string
          id?: string
          sender_id: string
          text: string
          timestamp?: string | null
        }
        Update: {
          chat_id?: string
          id?: string
          sender_id?: string
          text?: string
          timestamp?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "chat_messages_chat_id_fkey"
            columns: ["chat_id"]
            isOneToOne: false
            referencedRelation: "chats"
            referencedColumns: ["id"]
          },
        ]
      }
      chats: {
        Row: {
          email: string | null
          id: string
          last_message: string | null
          phone: string | null
          unread_for_admin: boolean | null
          unread_for_user: boolean | null
          updated_at: string | null
          user_id: string | null
          user_name: string | null
          welcome_message_sent: boolean | null
        }
        ComputedFields: never
        Insert: {
          email?: string | null
          id: string
          last_message?: string | null
          phone?: string | null
          unread_for_admin?: boolean | null
          unread_for_user?: boolean | null
          updated_at?: string | null
          user_id?: string | null
          user_name?: string | null
          welcome_message_sent?: boolean | null
        }
        Update: {
          email?: string | null
          id?: string
          last_message?: string | null
          phone?: string | null
          unread_for_admin?: boolean | null
          unread_for_user?: boolean | null
          updated_at?: string | null
          user_id?: string | null
          user_name?: string | null
          welcome_message_sent?: boolean | null
        }
        Relationships: []
      }
      coupons: {
        Row: {
          code: string
          created_at: string | null
          expires_at: string | null
          id: string
          is_active: boolean | null
          max_discount: number | null
          min_order: number | null
          type: string | null
          usage_limit: number | null
          used_count: number | null
          value: number
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string | null
          expires_at?: string | null
          id?: string
          is_active?: boolean | null
          max_discount?: number | null
          min_order?: number | null
          type?: string | null
          usage_limit?: number | null
          used_count?: number | null
          value?: number
        }
        Update: {
          code?: string
          created_at?: string | null
          expires_at?: string | null
          id?: string
          is_active?: boolean | null
          max_discount?: number | null
          min_order?: number | null
          type?: string | null
          usage_limit?: number | null
          used_count?: number | null
          value?: number
        }
        Relationships: []
      }
      expenses: {
        Row: {
          amount: number
          by: string | null
          created_at: string | null
          id: string
          title: string
        }
        ComputedFields: never
        Insert: {
          amount?: number
          by?: string | null
          created_at?: string | null
          id?: string
          title: string
        }
        Update: {
          amount?: number
          by?: string | null
          created_at?: string | null
          id?: string
          title?: string
        }
        Relationships: []
      }
      guest_order_access: {
        Row: {
          created_at: string
          order_id: string
          token_hash: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          order_id: string
          token_hash: string
        }
        Update: {
          created_at?: string
          order_id?: string
          token_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "guest_order_access_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: true
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      order_supplier_fulfillment: {
        Row: {
          order_id: string
          supplier_courier: string
          supplier_order_id: string
          supplier_order_note: string
          supplier_order_status: string
          supplier_tracking_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          order_id: string
          supplier_courier?: string
          supplier_order_id?: string
          supplier_order_note?: string
          supplier_order_status?: string
          supplier_tracking_id?: string
          updated_at?: string
        }
        Update: {
          order_id?: string
          supplier_courier?: string
          supplier_order_id?: string
          supplier_order_note?: string
          supplier_order_status?: string
          supplier_tracking_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_supplier_fulfillment_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: true
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          address: string
          admin_note: string | null
          coupon_code: string | null
          courier_info: Json | null
          created_at: string | null
          customer_name: string
          delivery_charge: number | null
          delivery_zone: string | null
          discount: number | null
          guest_access_token_hash: string | null
          id: string
          items: Json | null
          notes: string | null
          payable_amount: number | null
          payment_method: string | null
          phone: string
          refund_reason: string | null
          refund_status: string | null
          status: string | null
          status_history: Json | null
          stock_deducted: boolean | null
          subtotal: number | null
          supplier_billed: boolean | null
          tax: number | null
          total_amount: number | null
          trx_id: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          address: string
          admin_note?: string | null
          coupon_code?: string | null
          courier_info?: Json | null
          created_at?: string | null
          customer_name: string
          delivery_charge?: number | null
          delivery_zone?: string | null
          discount?: number | null
          guest_access_token_hash?: string | null
          id?: string
          items?: Json | null
          notes?: string | null
          payable_amount?: number | null
          payment_method?: string | null
          phone: string
          refund_reason?: string | null
          refund_status?: string | null
          status?: string | null
          status_history?: Json | null
          stock_deducted?: boolean | null
          subtotal?: number | null
          supplier_billed?: boolean | null
          tax?: number | null
          total_amount?: number | null
          trx_id?: string | null
          user_id?: string | null
        }
        Update: {
          address?: string
          admin_note?: string | null
          coupon_code?: string | null
          courier_info?: Json | null
          created_at?: string | null
          customer_name?: string
          delivery_charge?: number | null
          delivery_zone?: string | null
          discount?: number | null
          guest_access_token_hash?: string | null
          id?: string
          items?: Json | null
          notes?: string | null
          payable_amount?: number | null
          payment_method?: string | null
          phone?: string
          refund_reason?: string | null
          refund_status?: string | null
          status?: string | null
          status_history?: Json | null
          stock_deducted?: boolean | null
          subtotal?: number | null
          supplier_billed?: boolean | null
          tax?: number | null
          total_amount?: number | null
          trx_id?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      product_category_reviews: {
        Row: {
          candidates: NonNullable<Json>
          confidence: number | null
          created_at: string
          match_type: string | null
          previous_category_id: string | null
          product_id: string
          raw_category: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          suggested_category_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          candidates?: NonNullable<Json>
          confidence?: number | null
          created_at?: string
          match_type?: string | null
          previous_category_id?: string | null
          product_id: string
          raw_category?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          suggested_category_id?: string | null
          updated_at?: string
        }
        Update: {
          candidates?: NonNullable<Json>
          confidence?: number | null
          created_at?: string
          match_type?: string | null
          previous_category_id?: string | null
          product_id?: string
          raw_category?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          suggested_category_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_category_reviews_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: true
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_category_reviews_suggested_category_id_fkey"
            columns: ["suggested_category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
      products: {
        Row: {
          avg_rating: number | null
          brand: string | null
          category_ai_checked_at: string | null
          category_ai_model: string | null
          category_ai_notes: string | null
          category_ai_status: string
          category_confidence: number | null
          category_id: string | null
          category_image_confidence: number | null
          category_image_label: string | null
          category_locked: boolean
          category_match_type: string | null
          category_previous_id: string | null
          category_review_status: string
          category_text_label: string | null
          colors: Json | null
          created_at: string | null
          description: string | null
          flash_ends_at: string | null
          id: string
          image_gallery: Json | null
          image_url: string | null
          is_active: boolean | null
          is_flash_sale: boolean | null
          old_price: number | null
          price: number
          purchase_price: number | null
          review_count: number | null
          sizes: Json | null
          stock: number | null
          supplier_category_raw: string | null
          supplier_id: string | null
          supplier_product_id: string | null
          title: string
          variant_stock: Json | null
        }
        ComputedFields: never
        Insert: {
          avg_rating?: number | null
          brand?: string | null
          category_ai_checked_at?: string | null
          category_ai_model?: string | null
          category_ai_notes?: string | null
          category_ai_status?: string
          category_confidence?: number | null
          category_id?: string | null
          category_image_confidence?: number | null
          category_image_label?: string | null
          category_locked?: boolean
          category_match_type?: string | null
          category_previous_id?: string | null
          category_review_status?: string
          category_text_label?: string | null
          colors?: Json | null
          created_at?: string | null
          description?: string | null
          flash_ends_at?: string | null
          id?: string
          image_gallery?: Json | null
          image_url?: string | null
          is_active?: boolean | null
          is_flash_sale?: boolean | null
          old_price?: number | null
          price?: number
          purchase_price?: number | null
          review_count?: number | null
          sizes?: Json | null
          stock?: number | null
          supplier_category_raw?: string | null
          supplier_id?: string | null
          supplier_product_id?: string | null
          title: string
          variant_stock?: Json | null
        }
        Update: {
          avg_rating?: number | null
          brand?: string | null
          category_ai_checked_at?: string | null
          category_ai_model?: string | null
          category_ai_notes?: string | null
          category_ai_status?: string
          category_confidence?: number | null
          category_id?: string | null
          category_image_confidence?: number | null
          category_image_label?: string | null
          category_locked?: boolean
          category_match_type?: string | null
          category_previous_id?: string | null
          category_review_status?: string
          category_text_label?: string | null
          colors?: Json | null
          created_at?: string | null
          description?: string | null
          flash_ends_at?: string | null
          id?: string
          image_gallery?: Json | null
          image_url?: string | null
          is_active?: boolean | null
          is_flash_sale?: boolean | null
          old_price?: number | null
          price?: number
          purchase_price?: number | null
          review_count?: number | null
          sizes?: Json | null
          stock?: number | null
          supplier_category_raw?: string | null
          supplier_id?: string | null
          supplier_product_id?: string | null
          title?: string
          variant_stock?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "products_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
      resellhat_sync_events: {
        Row: {
          created_at: string
          event_type: string
          id: number
          level: string
          message: string
          product_title: string | null
          run_id: string
          supplier_product_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_type: string
          id?: never
          level?: string
          message: string
          product_title?: string | null
          run_id: string
          supplier_product_id?: string | null
        }
        Update: {
          created_at?: string
          event_type?: string
          id?: never
          level?: string
          message?: string
          product_title?: string | null
          run_id?: string
          supplier_product_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "resellhat_sync_events_run_id_fkey"
            columns: ["run_id"]
            isOneToOne: false
            referencedRelation: "resellhat_sync_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      resellhat_sync_runs: {
        Row: {
          added: number
          completed_at: string | null
          created_at: string
          duplicates: number
          failed: number
          id: string
          image_errors: number
          message: string
          pages_fetched: number
          skipped: number
          started_at: string
          status: string
          supplier_id: string
          total_api: number
          triggered_by: string
          updated: number
        }
        ComputedFields: never
        Insert: {
          added?: number
          completed_at?: string | null
          created_at?: string
          duplicates?: number
          failed?: number
          id?: string
          image_errors?: number
          message?: string
          pages_fetched?: number
          skipped?: number
          started_at?: string
          status?: string
          supplier_id: string
          total_api?: number
          triggered_by?: string
          updated?: number
        }
        Update: {
          added?: number
          completed_at?: string | null
          created_at?: string
          duplicates?: number
          failed?: number
          id?: string
          image_errors?: number
          message?: string
          pages_fetched?: number
          skipped?: number
          started_at?: string
          status?: string
          supplier_id?: string
          total_api?: number
          triggered_by?: string
          updated?: number
        }
        Relationships: [
          {
            foreignKeyName: "resellhat_sync_runs_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      reviews: {
        Row: {
          created_at: string | null
          id: string
          product_id: string
          rating: number
          replied_at: string | null
          replied_by: string | null
          reply: string | null
          text: string | null
          user_id: string
          user_name: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          product_id: string
          rating: number
          replied_at?: string | null
          replied_by?: string | null
          reply?: string | null
          text?: string | null
          user_id: string
          user_name?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string
          product_id?: string
          rating?: number
          replied_at?: string | null
          replied_by?: string | null
          reply?: string | null
          text?: string | null
          user_id?: string
          user_name?: string | null
        }
        Relationships: []
      }
      settings: {
        Row: {
          data: NonNullable<Json>
          id: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          data?: NonNullable<Json>
          id: string
          updated_at?: string | null
        }
        Update: {
          data?: NonNullable<Json>
          id?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      staff: {
        Row: {
          created_at: string | null
          email: string | null
          id: string
          is_active: boolean | null
          name: string | null
          role: string | null
          uid: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          email?: string | null
          id: string
          is_active?: boolean | null
          name?: string | null
          role?: string | null
          uid?: string | null
        }
        Update: {
          created_at?: string | null
          email?: string | null
          id?: string
          is_active?: boolean | null
          name?: string | null
          role?: string | null
          uid?: string | null
        }
        Relationships: []
      }
      supplier_category_mappings: {
        Row: {
          category_id: string
          created_at: string
          external_category: string
          id: string
          normalized_external_category: string
          supplier_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category_id: string
          created_at?: string
          external_category: string
          id?: string
          normalized_external_category: string
          supplier_id: string
          updated_at?: string
        }
        Update: {
          category_id?: string
          created_at?: string
          external_category?: string
          id?: string
          normalized_external_category?: string
          supplier_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "supplier_category_mappings_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_category_mappings_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      supplier_product_image_sources: {
        Row: {
          source_url: string
          supplier_id: string
          supplier_product_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          source_url: string
          supplier_id: string
          supplier_product_id: string
          updated_at?: string
        }
        Update: {
          source_url?: string
          supplier_id?: string
          supplier_product_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "supplier_product_image_sources_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      suppliers: {
        Row: {
          address: string | null
          api_endpoint: string | null
          api_key: string | null
          created_at: string | null
          delivery_cost: number | null
          id: string
          name: string
          payment_history: Json | null
          phone: string | null
          profit_percent: number | null
          total_bill: number | null
          total_paid: number | null
          updated_at: string | null
          whatsapp: string | null
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          api_endpoint?: string | null
          api_key?: string | null
          created_at?: string | null
          delivery_cost?: number | null
          id?: string
          name: string
          payment_history?: Json | null
          phone?: string | null
          profit_percent?: number | null
          total_bill?: number | null
          total_paid?: number | null
          updated_at?: string | null
          whatsapp?: string | null
        }
        Update: {
          address?: string | null
          api_endpoint?: string | null
          api_key?: string | null
          created_at?: string | null
          delivery_cost?: number | null
          id?: string
          name?: string
          payment_history?: Json | null
          phone?: string | null
          profit_percent?: number | null
          total_bill?: number | null
          total_paid?: number | null
          updated_at?: string | null
          whatsapp?: string | null
        }
        Relationships: []
      }
      users: {
        Row: {
          address: string | null
          created_at: string | null
          email: string | null
          id: string
          is_blocked: boolean | null
          loyalty_points: number | null
          name: string | null
          phone: string | null
          role: string | null
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          created_at?: string | null
          email?: string | null
          id: string
          is_blocked?: boolean | null
          loyalty_points?: number | null
          name?: string | null
          phone?: string | null
          role?: string | null
        }
        Update: {
          address?: string | null
          created_at?: string | null
          email?: string | null
          id?: string
          is_blocked?: boolean | null
          loyalty_points?: number | null
          name?: string | null
          phone?: string | null
          role?: string | null
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      admin_can_manage_products: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      admin_delete_order: { Args: { p_order_id: string }; Returns: undefined }
      admin_detach_supplier_products: {
        Args: { p_supplier_id: string }
        Returns: undefined
      }
      admin_dispatch_order: {
        Args: { p_order_id: string; p_service: string; p_tracking_id: string }
        Returns: undefined
      }
      admin_get_orders: {
        Args: Record<PropertyKey, never>
        Returns: {
          address: string
          admin_note: string
          coupon_code: string
          courier_info: Json
          created_at: string
          customer_name: string
          delivery_charge: number
          delivery_zone: string
          discount: number
          id: string
          items: Json
          notes: string
          payable_amount: number
          payment_method: string
          phone: string
          refund_reason: string
          refund_status: string
          status: string
          status_history: Json
          stock_deducted: boolean
          subtotal: number
          supplier_billed: boolean
          tax: number
          total_amount: number
          trx_id: string
          user_id: string
        }[]
      }
      admin_get_products: {
        Args: Record<PropertyKey, never>
        Returns: {
          avg_rating: number | null
          brand: string | null
          category_ai_checked_at: string | null
          category_ai_model: string | null
          category_ai_notes: string | null
          category_ai_status: string
          category_confidence: number | null
          category_id: string | null
          category_image_confidence: number | null
          category_image_label: string | null
          category_locked: boolean
          category_match_type: string | null
          category_previous_id: string | null
          category_review_status: string
          category_text_label: string | null
          colors: Json | null
          created_at: string | null
          description: string | null
          flash_ends_at: string | null
          id: string
          image_gallery: Json | null
          image_url: string | null
          is_active: boolean | null
          is_flash_sale: boolean | null
          old_price: number | null
          price: number
          purchase_price: number | null
          review_count: number | null
          sizes: Json | null
          stock: number | null
          supplier_category_raw: string | null
          supplier_id: string | null
          supplier_product_id: string | null
          title: string
          variant_stock: Json | null
        }[]
        SetofOptions: {
          from: "*"
          to: "products"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      admin_get_settings: {
        Args: Record<PropertyKey, never>
        Returns: {
          data: Json
          id: string
          updated_at: string
        }[]
      }
      admin_get_supplier_fulfillment: {
        Args: { p_order_id: string }
        Returns: Json
      }
      admin_handle_order_refund: {
        Args: { p_order_id: string; p_refund_status: string }
        Returns: undefined
      }
      admin_review_product_category: {
        Args: { p_category_id: string; p_product_id: string }
        Returns: Json
      }
      admin_save_order_note: {
        Args: { p_note: string; p_order_id: string }
        Returns: undefined
      }
      admin_save_settings: {
        Args: { p_data: Json; p_id: string }
        Returns: undefined
      }
      admin_save_supplier_fulfillment: {
        Args: {
          p_order_id: string
          p_supplier_courier?: string
          p_supplier_order_id: string
          p_supplier_order_note?: string
          p_supplier_order_status: string
          p_supplier_tracking_id?: string
        }
        Returns: undefined
      }
      admin_set_user_blocked: {
        Args: { p_is_blocked: boolean; p_user_id: string }
        Returns: undefined
      }
      admin_update_order_status: {
        Args: { p_new_status: string; p_order_id: string }
        Returns: undefined
      }
      cancel_guest_order_with_token: {
        Args: { p_access_token?: string; p_order_id: string }
        Returns: undefined
      }
      cancel_order_atomic: { Args: { p_order_id: string }; Returns: undefined }
      get_guest_orders_by_ids: {
        Args: { p_ids: string[] }
        Returns: {
          courier_info: Json
          created_at: string
          id: string
          items: Json
          status: string
          total_amount: number
        }[]
      }
      get_guest_orders_with_token: {
        Args: { p_access_token: string; p_order_id: string }
        Returns: {
          courier_info: Json
          created_at: string
          id: string
          items: Json
          status: string
          total_amount: number
        }[]
      }
      get_my_orders_safe: {
        Args: Record<PropertyKey, never>
        Returns: {
          address: string
          coupon_code: string
          courier_info: Json
          created_at: string
          customer_name: string
          delivery_charge: number
          delivery_zone: string
          discount: number
          id: string
          items: Json
          notes: string
          payable_amount: number
          payment_method: string
          phone: string
          refund_reason: string
          refund_status: string
          status: string
          status_history: Json
          subtotal: number
          tax: number
          total_amount: number
          trx_id: string
          user_id: string
        }[]
      }
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_admin_or_staff: { Args: Record<PropertyKey, never>; Returns: boolean }
      mmb_normalize_search: { Args: { p_text: string }; Returns: string }
      mmb_search_products: {
        Args: {
          p_category_id?: string
          p_in_stock_only?: boolean
          p_limit?: number
          p_max_price?: number
          p_min_price?: number
          p_offset?: number
          p_query: string
        }
        Returns: {
          product_id: string
          relevance: number
        }[]
      }
      normalize_category_text: { Args: { p_text: string }; Returns: string }
      place_order_atomic: {
        Args: {
          p_address: string
          p_coupon_code: string
          p_customer_name: string
          p_delivery_charge: number
          p_delivery_zone: string
          p_items: Json
          p_notes: string
          p_payment_method: string
          p_phone: string
          p_tax: number
          p_trx_id: string
        }
        Returns: string
      }
      place_order_with_guest_token:
        | {
            Args: {
              p_address: string
              p_coupon_code: string
              p_customer_name: string
              p_delivery_charge: number
              p_delivery_zone: string
              p_items: Json
              p_notes: string
              p_payment_method: string
              p_phone: string
              p_tax: number
              p_trx_id: string
            }
            Returns: Json
          }
        | {
            Args: {
              p_address: string
              p_coupon_code: string
              p_customer_name: string
              p_delivery_charge: number
              p_delivery_zone: string
              p_items: Json
              p_notes: string
              p_payment_method: string
              p_phone: string
              p_tax: number
              p_trx_id: string
              p_wallet_used: number
            }
            Returns: Json
          }
      resolve_product_categories: {
        Args: { p_products: Json; p_supplier_id: string }
        Returns: Json
      }
      resolve_product_category: {
        Args: {
          p_description?: string
          p_external_category: string
          p_supplier_id: string
          p_title: string
        }
        Returns: Json
      }
      submit_review_atomic: {
        Args: {
          p_product_id: string
          p_rating: number
          p_text: string
          p_user_name: string
        }
        Returns: undefined
      }
      track_order_by_phone_and_code: {
        Args: { p_order_code: string; p_phone: string }
        Returns: {
          courier_info: Json
          created_at: string
          id: string
          items: Json
          status: string
          total_amount: number
        }[]
      }
      track_orders_by_phone: {
        Args: { p_phone: string }
        Returns: {
          courier_info: Json
          created_at: string
          id: string
          items: Json
          status: string
          total_amount: number
        }[]
      }
      validate_resellhat_cron_token: {
        Args: { p_token: string }
        Returns: boolean
      }
      verify_resellhat_cron_token: {
        Args: { p_token: string }
        Returns: boolean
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
