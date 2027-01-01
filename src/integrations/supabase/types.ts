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
    PostgrestVersion: "14.4"
  }
  public: {
    Tables: {
      acquirer_connections: {
        Row: {
          account_email: string | null
          account_id: string | null
          account_nickname: string | null
          created_at: string
          created_by: string | null
          enabled: boolean
          has_token: boolean
          id: string
          last_error: string | null
          last_ok_at: string | null
          last_sync_at: string | null
          last_test_at: string | null
          provider: string
          school_id: string
          start_date: string | null
          token_enc: string | null
          token_kind: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          account_email?: string | null
          account_id?: string | null
          account_nickname?: string | null
          created_at?: string
          created_by?: string | null
          enabled?: boolean
          has_token?: boolean
          id?: string
          last_error?: string | null
          last_ok_at?: string | null
          last_sync_at?: string | null
          last_test_at?: string | null
          provider?: string
          school_id: string
          start_date?: string | null
          token_enc?: string | null
          token_kind?: string | null
          updated_at?: string
        }
        Update: {
          account_email?: string | null
          account_id?: string | null
          account_nickname?: string | null
          created_at?: string
          created_by?: string | null
          enabled?: boolean
          has_token?: boolean
          id?: string
          last_error?: string | null
          last_ok_at?: string | null
          last_sync_at?: string | null
          last_test_at?: string | null
          provider?: string
          school_id?: string
          start_date?: string | null
          token_enc?: string | null
          token_kind?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "acquirer_connections_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      acquirer_raw_events: {
        Row: {
          connection_id: string
          external_id: string
          first_seen_at: string
          id: string
          last_run_id: string | null
          payload: NonNullable<Json>
          payload_hash: string
          provider: string
          school_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          connection_id: string
          external_id: string
          first_seen_at?: string
          id?: string
          last_run_id?: string | null
          payload: NonNullable<Json>
          payload_hash: string
          provider: string
          school_id: string
          updated_at?: string
        }
        Update: {
          connection_id?: string
          external_id?: string
          first_seen_at?: string
          id?: string
          last_run_id?: string | null
          payload?: NonNullable<Json>
          payload_hash?: string
          provider?: string
          school_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "acquirer_raw_events_connection_id_fkey"
            columns: ["connection_id"]
            isOneToOne: false
            referencedRelation: "acquirer_connections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "acquirer_raw_events_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      acquirer_sales: {
        Row: {
          canal: string
          canal_evidencia: string | null
          connection_id: string
          created_at: string
          currency: string | null
          date_approved: string | null
          date_created: string | null
          date_last_updated: string | null
          descricao: string | null
          external_id: string
          external_reference: string | null
          fee_details: Json | null
          id: string
          installments: number | null
          last_run_id: string | null
          money_release_date: string | null
          money_release_status: string | null
          order_id: string | null
          payment_method: string | null
          payment_type: string | null
          provider: string
          school_id: string
          status: string | null
          status_detail: string | null
          taxas: number
          updated_at: string
          valor_bruto: number
          valor_estornado: number
          valor_liquido: number | null
        }
        ComputedFields: never
        Insert: {
          canal?: string
          canal_evidencia?: string | null
          connection_id: string
          created_at?: string
          currency?: string | null
          date_approved?: string | null
          date_created?: string | null
          date_last_updated?: string | null
          descricao?: string | null
          external_id: string
          external_reference?: string | null
          fee_details?: Json | null
          id?: string
          installments?: number | null
          last_run_id?: string | null
          money_release_date?: string | null
          money_release_status?: string | null
          order_id?: string | null
          payment_method?: string | null
          payment_type?: string | null
          provider: string
          school_id: string
          status?: string | null
          status_detail?: string | null
          taxas?: number
          updated_at?: string
          valor_bruto?: number
          valor_estornado?: number
          valor_liquido?: number | null
        }
        Update: {
          canal?: string
          canal_evidencia?: string | null
          connection_id?: string
          created_at?: string
          currency?: string | null
          date_approved?: string | null
          date_created?: string | null
          date_last_updated?: string | null
          descricao?: string | null
          external_id?: string
          external_reference?: string | null
          fee_details?: Json | null
          id?: string
          installments?: number | null
          last_run_id?: string | null
          money_release_date?: string | null
          money_release_status?: string | null
          order_id?: string | null
          payment_method?: string | null
          payment_type?: string | null
          provider?: string
          school_id?: string
          status?: string | null
          status_detail?: string | null
          taxas?: number
          updated_at?: string
          valor_bruto?: number
          valor_estornado?: number
          valor_liquido?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "acquirer_sales_connection_id_fkey"
            columns: ["connection_id"]
            isOneToOne: false
            referencedRelation: "acquirer_connections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "acquirer_sales_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      acquirer_sync_runs: {
        Row: {
          action: string
          connection_id: string
          created_by: string | null
          date_from: string | null
          date_to: string | null
          error: string | null
          fetched: number
          finished_at: string | null
          id: string
          inserted: number
          school_id: string
          started_at: string
          status: string
          summary: Json | null
          unchanged: number
          updated: number
        }
        ComputedFields: never
        Insert: {
          action: string
          connection_id: string
          created_by?: string | null
          date_from?: string | null
          date_to?: string | null
          error?: string | null
          fetched?: number
          finished_at?: string | null
          id?: string
          inserted?: number
          school_id: string
          started_at?: string
          status?: string
          summary?: Json | null
          unchanged?: number
          updated?: number
        }
        Update: {
          action?: string
          connection_id?: string
          created_by?: string | null
          date_from?: string | null
          date_to?: string | null
          error?: string | null
          fetched?: number
          finished_at?: string | null
          id?: string
          inserted?: number
          school_id?: string
          started_at?: string
          status?: string
          summary?: Json | null
          unchanged?: number
          updated?: number
        }
        Relationships: [
          {
            foreignKeyName: "acquirer_sync_runs_connection_id_fkey"
            columns: ["connection_id"]
            isOneToOne: false
            referencedRelation: "acquirer_connections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "acquirer_sync_runs_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_log: {
        Row: {
          action: string
          created_at: string
          description: string
          id: string
          school_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          created_at?: string
          description?: string
          id?: string
          school_id: string
        }
        Update: {
          action?: string
          created_at?: string
          description?: string
          id?: string
          school_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "audit_log_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      bank_account_balances: {
        Row: {
          account_id: string
          created_at: string
          data: string
          id: string
          lolli_origin_upload_id: string | null
          origem: string
          saldo_aplicado: number
          saldo_conta: number
          school_id: string
        }
        ComputedFields: never
        Insert: {
          account_id: string
          created_at?: string
          data: string
          id?: string
          lolli_origin_upload_id?: string | null
          origem?: string
          saldo_aplicado?: number
          saldo_conta?: number
          school_id: string
        }
        Update: {
          account_id?: string
          created_at?: string
          data?: string
          id?: string
          lolli_origin_upload_id?: string | null
          origem?: string
          saldo_aplicado?: number
          saldo_conta?: number
          school_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "bank_account_balances_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "bank_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bank_account_balances_lolli_origin_upload_id_fkey"
            columns: ["lolli_origin_upload_id"]
            isOneToOne: false
            referencedRelation: "lolli_import_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bank_account_balances_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      bank_accounts: {
        Row: {
          agencia: string | null
          ativa: boolean
          auto_invest_saldo_data: string | null
          auto_invest_saldo_inicial: number
          banco: string
          bank_code: string | null
          conta: string | null
          created_at: string
          extrato_esporadico: boolean
          has_auto_invest: boolean
          holder_document: string | null
          holder_entity_id: string | null
          id: string
          identity_verified: boolean
          is_virtual: boolean
          lolli_origin_upload_id: string | null
          nome: string
          saldo_inicial: number
          saldo_inicial_data: string | null
          school_id: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          agencia?: string | null
          ativa?: boolean
          auto_invest_saldo_data?: string | null
          auto_invest_saldo_inicial?: number
          banco?: string
          bank_code?: string | null
          conta?: string | null
          created_at?: string
          extrato_esporadico?: boolean
          has_auto_invest?: boolean
          holder_document?: string | null
          holder_entity_id?: string | null
          id?: string
          identity_verified?: boolean
          is_virtual?: boolean
          lolli_origin_upload_id?: string | null
          nome: string
          saldo_inicial?: number
          saldo_inicial_data?: string | null
          school_id: string
          sort_order?: number
        }
        Update: {
          agencia?: string | null
          ativa?: boolean
          auto_invest_saldo_data?: string | null
          auto_invest_saldo_inicial?: number
          banco?: string
          bank_code?: string | null
          conta?: string | null
          created_at?: string
          extrato_esporadico?: boolean
          has_auto_invest?: boolean
          holder_document?: string | null
          holder_entity_id?: string | null
          id?: string
          identity_verified?: boolean
          is_virtual?: boolean
          lolli_origin_upload_id?: string | null
          nome?: string
          saldo_inicial?: number
          saldo_inicial_data?: string | null
          school_id?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "bank_accounts_holder_entity_id_fkey"
            columns: ["holder_entity_id"]
            isOneToOne: false
            referencedRelation: "company_entities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bank_accounts_lolli_origin_upload_id_fkey"
            columns: ["lolli_origin_upload_id"]
            isOneToOne: false
            referencedRelation: "lolli_import_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bank_accounts_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      bank_api_connections: {
        Row: {
          bank_account_id: string
          cert_enc: string | null
          cert_expires_at: string | null
          client_id_enc: string | null
          client_secret_enc: string | null
          conta_corrente: string | null
          created_at: string
          created_by: string | null
          enabled: boolean
          has_credentials: boolean
          id: string
          key_enc: string | null
          last_error: string | null
          last_ok_at: string | null
          last_saldo: number | null
          last_sync_at: string | null
          provider: string
          school_id: string
          start_date: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          bank_account_id: string
          cert_enc?: string | null
          cert_expires_at?: string | null
          client_id_enc?: string | null
          client_secret_enc?: string | null
          conta_corrente?: string | null
          created_at?: string
          created_by?: string | null
          enabled?: boolean
          has_credentials?: boolean
          id?: string
          key_enc?: string | null
          last_error?: string | null
          last_ok_at?: string | null
          last_saldo?: number | null
          last_sync_at?: string | null
          provider?: string
          school_id: string
          start_date: string
          updated_at?: string
        }
        Update: {
          bank_account_id?: string
          cert_enc?: string | null
          cert_expires_at?: string | null
          client_id_enc?: string | null
          client_secret_enc?: string | null
          conta_corrente?: string | null
          created_at?: string
          created_by?: string | null
          enabled?: boolean
          has_credentials?: boolean
          id?: string
          key_enc?: string | null
          last_error?: string | null
          last_ok_at?: string | null
          last_saldo?: number | null
          last_sync_at?: string | null
          provider?: string
          school_id?: string
          start_date?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "bank_api_connections_bank_account_id_fkey"
            columns: ["bank_account_id"]
            isOneToOne: true
            referencedRelation: "bank_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bank_api_connections_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      bank_api_sync_runs: {
        Row: {
          acao: string
          connection_id: string
          created_at: string
          erro: string | null
          id: string
          import_id: string | null
          inseridas: number
          ja_existiam: number
          lidas: number
          ok: boolean
          origem: string
          periodo_fim: string | null
          periodo_inicio: string | null
          saldo: number | null
          school_id: string
          user_email: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          acao: string
          connection_id: string
          created_at?: string
          erro?: string | null
          id?: string
          import_id?: string | null
          inseridas?: number
          ja_existiam?: number
          lidas?: number
          ok?: boolean
          origem?: string
          periodo_fim?: string | null
          periodo_inicio?: string | null
          saldo?: number | null
          school_id: string
          user_email?: string | null
          user_id?: string | null
        }
        Update: {
          acao?: string
          connection_id?: string
          created_at?: string
          erro?: string | null
          id?: string
          import_id?: string | null
          inseridas?: number
          ja_existiam?: number
          lidas?: number
          ok?: boolean
          origem?: string
          periodo_fim?: string | null
          periodo_inicio?: string | null
          saldo?: number | null
          school_id?: string
          user_email?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "bank_api_sync_runs_connection_id_fkey"
            columns: ["connection_id"]
            isOneToOne: false
            referencedRelation: "bank_api_connections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bank_api_sync_runs_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      bank_auto_invest_patterns: {
        Row: {
          created_at: string
          id: string
          padrao: string
          school_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          padrao: string
          school_id: string
        }
        Update: {
          created_at?: string
          id?: string
          padrao?: string
          school_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "bank_auto_invest_patterns_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      bank_balances: {
        Row: {
          created_at: string
          data_ref: string
          entity_id: string | null
          id: string
          lolli_origin_upload_id: string | null
          nome: string
          saldo: number | null
          school_id: string
          sort_order: number
          tipo: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          data_ref: string
          entity_id?: string | null
          id?: string
          lolli_origin_upload_id?: string | null
          nome: string
          saldo?: number | null
          school_id: string
          sort_order?: number
          tipo?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          data_ref?: string
          entity_id?: string | null
          id?: string
          lolli_origin_upload_id?: string | null
          nome?: string
          saldo?: number | null
          school_id?: string
          sort_order?: number
          tipo?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "bank_balances_entity_id_fkey"
            columns: ["entity_id"]
            isOneToOne: false
            referencedRelation: "company_entities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bank_balances_lolli_origin_upload_id_fkey"
            columns: ["lolli_origin_upload_id"]
            isOneToOne: false
            referencedRelation: "lolli_import_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bank_balances_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      bank_cashflow_entries: {
        Row: {
          account_id: string
          bank_split_id: string | null
          bank_transaction_id: string
          data: string
          descricao: string
          id: string
          model_item_id: string | null
          recon_status: string
          school_id: string
          synced_at: string
          tipo: string
          tipo_nome: string
          valor: number
        }
        ComputedFields: never
        Insert: {
          account_id: string
          bank_split_id?: string | null
          bank_transaction_id: string
          data: string
          descricao: string
          id?: string
          model_item_id?: string | null
          recon_status: string
          school_id: string
          synced_at?: string
          tipo: string
          tipo_nome: string
          valor: number
        }
        Update: {
          account_id?: string
          bank_split_id?: string | null
          bank_transaction_id?: string
          data?: string
          descricao?: string
          id?: string
          model_item_id?: string | null
          recon_status?: string
          school_id?: string
          synced_at?: string
          tipo?: string
          tipo_nome?: string
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "bank_cashflow_entries_bank_split_id_fkey"
            columns: ["bank_split_id"]
            isOneToOne: false
            referencedRelation: "bank_transaction_splits"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bank_cashflow_entries_bank_transaction_id_fkey"
            columns: ["bank_transaction_id"]
            isOneToOne: false
            referencedRelation: "bank_transactions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bank_cashflow_entries_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      bank_import_guard_settings: {
        Row: {
          enforced: boolean
          singleton: boolean
        }
        ComputedFields: never
        Insert: {
          enforced?: boolean
          singleton?: boolean
        }
        Update: {
          enforced?: boolean
          singleton?: boolean
        }
        Relationships: []
      }
      bank_own_transfer_names: {
        Row: {
          created_at: string
          id: string
          padrao: string
          school_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          padrao: string
          school_id: string
        }
        Update: {
          created_at?: string
          id?: string
          padrao?: string
          school_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "bank_own_transfer_names_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      bank_recon_day_closures: {
        Row: {
          closed_at: string
          closed_by: string | null
          closed_by_email: string | null
          dia: string
          id: string
          school_id: string
        }
        ComputedFields: never
        Insert: {
          closed_at?: string
          closed_by?: string | null
          closed_by_email?: string | null
          dia: string
          id?: string
          school_id: string
        }
        Update: {
          closed_at?: string
          closed_by?: string | null
          closed_by_email?: string | null
          dia?: string
          id?: string
          school_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "bank_recon_day_closures_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      bank_reconciliation_history: {
        Row: {
          changed_at: string
          changed_by: string | null
          changed_by_email: string | null
          id: string
          new_status: string
          note: string | null
          old_status: string | null
          school_id: string
          transaction_id: string | null
          tx_account_id: string | null
          tx_data: string | null
          tx_descricao: string | null
          tx_valor: number | null
        }
        ComputedFields: never
        Insert: {
          changed_at?: string
          changed_by?: string | null
          changed_by_email?: string | null
          id?: string
          new_status: string
          note?: string | null
          old_status?: string | null
          school_id: string
          transaction_id?: string | null
          tx_account_id?: string | null
          tx_data?: string | null
          tx_descricao?: string | null
          tx_valor?: number | null
        }
        Update: {
          changed_at?: string
          changed_by?: string | null
          changed_by_email?: string | null
          id?: string
          new_status?: string
          note?: string | null
          old_status?: string | null
          school_id?: string
          transaction_id?: string | null
          tx_account_id?: string | null
          tx_data?: string | null
          tx_descricao?: string | null
          tx_valor?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "bank_reconciliation_history_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bank_reconciliation_history_transaction_id_fkey"
            columns: ["transaction_id"]
            isOneToOne: false
            referencedRelation: "bank_transactions"
            referencedColumns: ["id"]
          },
        ]
      }
      bank_statement_imports: {
        Row: {
          account_id: string
          created_at: string
          duplicadas: number
          file_hash: string
          file_name: string
          file_path: string | null
          formato: string
          id: string
          identity_checked: boolean
          identity_status: string | null
          imported_by: string | null
          inseridas: number
          lolli_origin_upload_id: string | null
          periodo_fim: string | null
          periodo_inicio: string | null
          saldo_aplicado_informado: number | null
          saldo_final_informado: number | null
          saldo_retido_informado: number | null
          school_id: string
          total_entradas: number
          total_linhas: number
          total_saidas: number
          upload_alerts: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          account_id: string
          created_at?: string
          duplicadas?: number
          file_hash: string
          file_name: string
          file_path?: string | null
          formato: string
          id?: string
          identity_checked?: boolean
          identity_status?: string | null
          imported_by?: string | null
          inseridas?: number
          lolli_origin_upload_id?: string | null
          periodo_fim?: string | null
          periodo_inicio?: string | null
          saldo_aplicado_informado?: number | null
          saldo_final_informado?: number | null
          saldo_retido_informado?: number | null
          school_id: string
          total_entradas?: number
          total_linhas?: number
          total_saidas?: number
          upload_alerts?: NonNullable<Json>
        }
        Update: {
          account_id?: string
          created_at?: string
          duplicadas?: number
          file_hash?: string
          file_name?: string
          file_path?: string | null
          formato?: string
          id?: string
          identity_checked?: boolean
          identity_status?: string | null
          imported_by?: string | null
          inseridas?: number
          lolli_origin_upload_id?: string | null
          periodo_fim?: string | null
          periodo_inicio?: string | null
          saldo_aplicado_informado?: number | null
          saldo_final_informado?: number | null
          saldo_retido_informado?: number | null
          school_id?: string
          total_entradas?: number
          total_linhas?: number
          total_saidas?: number
          upload_alerts?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "bank_statement_imports_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "bank_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bank_statement_imports_lolli_origin_upload_id_fkey"
            columns: ["lolli_origin_upload_id"]
            isOneToOne: false
            referencedRelation: "lolli_import_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bank_statement_imports_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      bank_transaction_splits: {
        Row: {
          categoria: string
          created_at: string
          created_by: string | null
          descricao: string | null
          id: string
          model_item_id: string | null
          note: string | null
          school_id: string
          sort_order: number
          transaction_id: string
          valor: number
        }
        ComputedFields: never
        Insert: {
          categoria?: string
          created_at?: string
          created_by?: string | null
          descricao?: string | null
          id?: string
          model_item_id?: string | null
          note?: string | null
          school_id: string
          sort_order?: number
          transaction_id: string
          valor: number
        }
        Update: {
          categoria?: string
          created_at?: string
          created_by?: string | null
          descricao?: string | null
          id?: string
          model_item_id?: string | null
          note?: string | null
          school_id?: string
          sort_order?: number
          transaction_id?: string
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "bank_transaction_splits_model_item_id_fkey"
            columns: ["model_item_id"]
            isOneToOne: false
            referencedRelation: "financial_model_template_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bank_transaction_splits_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bank_transaction_splits_transaction_id_fkey"
            columns: ["transaction_id"]
            isOneToOne: false
            referencedRelation: "bank_transactions"
            referencedColumns: ["id"]
          },
        ]
      }
      bank_transactions: {
        Row: {
          account_id: string
          bank_ref: string | null
          created_at: string
          data: string
          dedup_hash: string
          descricao: string
          descricao_editada: string | null
          id: string
          import_id: string
          is_forecast: boolean
          justification_note: string | null
          justification_reason_id: string | null
          justified_at: string | null
          justified_by: string | null
          lolli_origin_upload_id: string | null
          manual_pair_id: string | null
          model_item_id: string | null
          movement_kind: string
          recon_at: string | null
          recon_by: string | null
          recon_by_email: string | null
          recon_note: string | null
          recon_source: string | null
          recon_status: string
          school_id: string
          school_system_confirmed_at: string | null
          school_system_confirmed_by: string | null
          school_system_source: string | null
          school_system_status: string | null
          tipo: string
          transfer_pair_id: string | null
          transfer_pair_waived: boolean
          valor: number
        }
        ComputedFields: never
        Insert: {
          account_id: string
          bank_ref?: string | null
          created_at?: string
          data: string
          dedup_hash: string
          descricao: string
          descricao_editada?: string | null
          id?: string
          import_id: string
          is_forecast?: boolean
          justification_note?: string | null
          justification_reason_id?: string | null
          justified_at?: string | null
          justified_by?: string | null
          lolli_origin_upload_id?: string | null
          manual_pair_id?: string | null
          model_item_id?: string | null
          movement_kind?: string
          recon_at?: string | null
          recon_by?: string | null
          recon_by_email?: string | null
          recon_note?: string | null
          recon_source?: string | null
          recon_status?: string
          school_id: string
          school_system_confirmed_at?: string | null
          school_system_confirmed_by?: string | null
          school_system_source?: string | null
          school_system_status?: string | null
          tipo: string
          transfer_pair_id?: string | null
          transfer_pair_waived?: boolean
          valor: number
        }
        Update: {
          account_id?: string
          bank_ref?: string | null
          created_at?: string
          data?: string
          dedup_hash?: string
          descricao?: string
          descricao_editada?: string | null
          id?: string
          import_id?: string
          is_forecast?: boolean
          justification_note?: string | null
          justification_reason_id?: string | null
          justified_at?: string | null
          justified_by?: string | null
          lolli_origin_upload_id?: string | null
          manual_pair_id?: string | null
          model_item_id?: string | null
          movement_kind?: string
          recon_at?: string | null
          recon_by?: string | null
          recon_by_email?: string | null
          recon_note?: string | null
          recon_source?: string | null
          recon_status?: string
          school_id?: string
          school_system_confirmed_at?: string | null
          school_system_confirmed_by?: string | null
          school_system_source?: string | null
          school_system_status?: string | null
          tipo?: string
          transfer_pair_id?: string | null
          transfer_pair_waived?: boolean
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "bank_transactions_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "bank_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bank_transactions_import_id_fkey"
            columns: ["import_id"]
            isOneToOne: false
            referencedRelation: "bank_statement_imports"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bank_transactions_justification_reason_id_fkey"
            columns: ["justification_reason_id"]
            isOneToOne: false
            referencedRelation: "recon_justification_reasons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bank_transactions_lolli_origin_upload_id_fkey"
            columns: ["lolli_origin_upload_id"]
            isOneToOne: false
            referencedRelation: "lolli_import_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bank_transactions_model_item_id_fkey"
            columns: ["model_item_id"]
            isOneToOne: false
            referencedRelation: "financial_model_template_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bank_transactions_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      bank_tx_client_notes: {
        Row: {
          bank_transaction_id: string
          categoria_texto: string
          created_at: string
          id: string
          observacao: string | null
          school_id: string
          updated_at: string
          user_email: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          bank_transaction_id: string
          categoria_texto?: string
          created_at?: string
          id?: string
          observacao?: string | null
          school_id: string
          updated_at?: string
          user_email?: string | null
          user_id?: string | null
        }
        Update: {
          bank_transaction_id?: string
          categoria_texto?: string
          created_at?: string
          id?: string
          observacao?: string | null
          school_id?: string
          updated_at?: string
          user_email?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "bank_tx_client_notes_bank_transaction_id_fkey"
            columns: ["bank_transaction_id"]
            isOneToOne: true
            referencedRelation: "bank_transactions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bank_tx_client_notes_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      bank_tx_dup_backup: {
        Row: {
          account_id: string
          bank_ref: string | null
          created_at: string
          data: string
          dedup_hash: string
          descricao: string
          descricao_editada: string | null
          id: string
          import_id: string
          is_forecast: boolean
          justification_note: string | null
          justification_reason_id: string | null
          justified_at: string | null
          justified_by: string | null
          lolli_origin_upload_id: string | null
          manual_pair_id: string | null
          model_item_id: string | null
          movement_kind: string
          reason: string | null
          recon_at: string | null
          recon_by: string | null
          recon_by_email: string | null
          recon_note: string | null
          recon_source: string | null
          recon_status: string
          removed_at: string | null
          school_id: string
          school_system_confirmed_at: string | null
          school_system_confirmed_by: string | null
          school_system_source: string | null
          school_system_status: string | null
          tipo: string
          transfer_pair_id: string | null
          transfer_pair_waived: boolean
          valor: number
        }
        ComputedFields: never
        Insert: {
          account_id: string
          bank_ref?: string | null
          created_at: string
          data: string
          dedup_hash: string
          descricao: string
          descricao_editada?: string | null
          id: string
          import_id: string
          is_forecast: boolean
          justification_note?: string | null
          justification_reason_id?: string | null
          justified_at?: string | null
          justified_by?: string | null
          lolli_origin_upload_id?: string | null
          manual_pair_id?: string | null
          model_item_id?: string | null
          movement_kind: string
          reason?: string | null
          recon_at?: string | null
          recon_by?: string | null
          recon_by_email?: string | null
          recon_note?: string | null
          recon_source?: string | null
          recon_status: string
          removed_at?: string | null
          school_id: string
          school_system_confirmed_at?: string | null
          school_system_confirmed_by?: string | null
          school_system_source?: string | null
          school_system_status?: string | null
          tipo: string
          transfer_pair_id?: string | null
          transfer_pair_waived: boolean
          valor: number
        }
        Update: {
          account_id?: string
          bank_ref?: string | null
          created_at?: string
          data?: string
          dedup_hash?: string
          descricao?: string
          descricao_editada?: string | null
          id?: string
          import_id?: string
          is_forecast?: boolean
          justification_note?: string | null
          justification_reason_id?: string | null
          justified_at?: string | null
          justified_by?: string | null
          lolli_origin_upload_id?: string | null
          manual_pair_id?: string | null
          model_item_id?: string | null
          movement_kind?: string
          reason?: string | null
          recon_at?: string | null
          recon_by?: string | null
          recon_by_email?: string | null
          recon_note?: string | null
          recon_source?: string | null
          recon_status?: string
          removed_at?: string | null
          school_id?: string
          school_system_confirmed_at?: string | null
          school_system_confirmed_by?: string | null
          school_system_source?: string | null
          school_system_status?: string | null
          tipo?: string
          transfer_pair_id?: string | null
          transfer_pair_waived?: boolean
          valor?: number
        }
        Relationships: []
      }
      bank_tx_nibo_pending: {
        Row: {
          marked_at: string
          marked_by: string | null
          school_id: string
          transaction_id: string
        }
        ComputedFields: never
        Insert: {
          marked_at?: string
          marked_by?: string | null
          school_id: string
          transaction_id: string
        }
        Update: {
          marked_at?: string
          marked_by?: string | null
          school_id?: string
          transaction_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "bank_tx_nibo_pending_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bank_tx_nibo_pending_transaction_id_fkey"
            columns: ["transaction_id"]
            isOneToOne: true
            referencedRelation: "bank_transactions"
            referencedColumns: ["id"]
          },
        ]
      }
      card_deposit_coverage: {
        Row: {
          bank_transaction_id: string
          created_at: string
          dia: string
          diferenca: number
          group_id: string
          id: string
          nivel: string
          school_id: string
          total_banco: number
          total_planilha: number
        }
        ComputedFields: never
        Insert: {
          bank_transaction_id: string
          created_at?: string
          dia: string
          diferenca?: number
          group_id: string
          id?: string
          nivel: string
          school_id: string
          total_banco: number
          total_planilha: number
        }
        Update: {
          bank_transaction_id?: string
          created_at?: string
          dia?: string
          diferenca?: number
          group_id?: string
          id?: string
          nivel?: string
          school_id?: string
          total_banco?: number
          total_planilha?: number
        }
        Relationships: [
          {
            foreignKeyName: "card_deposit_coverage_bank_transaction_id_fkey"
            columns: ["bank_transaction_id"]
            isOneToOne: true
            referencedRelation: "bank_transactions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "card_deposit_coverage_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      card_merchant_ids: {
        Row: {
          adquirente: string
          created_at: string
          created_by: string | null
          id: string
          origem_upload_id: string | null
          school_id: string
          tipo: string
          valor: string
        }
        ComputedFields: never
        Insert: {
          adquirente: string
          created_at?: string
          created_by?: string | null
          id?: string
          origem_upload_id?: string | null
          school_id: string
          tipo: string
          valor: string
        }
        Update: {
          adquirente?: string
          created_at?: string
          created_by?: string | null
          id?: string
          origem_upload_id?: string | null
          school_id?: string
          tipo?: string
          valor?: string
        }
        Relationships: [
          {
            foreignKeyName: "card_merchant_ids_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      card_row_settlements: {
        Row: {
          adquirente: string
          card_key: string
          id: string
          note: string | null
          reason_id: string | null
          school_id: string
          settled_at: string
          settled_by: string | null
          settled_by_email: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          adquirente: string
          card_key: string
          id?: string
          note?: string | null
          reason_id?: string | null
          school_id: string
          settled_at?: string
          settled_by?: string | null
          settled_by_email?: string | null
          status: string
        }
        Update: {
          adquirente?: string
          card_key?: string
          id?: string
          note?: string | null
          reason_id?: string | null
          school_id?: string
          settled_at?: string
          settled_by?: string | null
          settled_by_email?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "card_row_settlements_reason_id_fkey"
            columns: ["reason_id"]
            isOneToOne: false
            referencedRelation: "recon_justification_reasons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "card_row_settlements_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      card_sheet_imports: {
        Row: {
          adquirente: string
          column_map: NonNullable<Json>
          file_hash: string
          id: string
          imported_at: string
          kind: string
          period_from: string | null
          period_to: string | null
          rows_count: number
          school_id: string
          source_file: string
          total_bruto: number
          total_liquido: number
          upload_alerts: NonNullable<Json>
          uploaded_by: string | null
        }
        ComputedFields: never
        Insert: {
          adquirente: string
          column_map?: NonNullable<Json>
          file_hash: string
          id?: string
          imported_at?: string
          kind: string
          period_from?: string | null
          period_to?: string | null
          rows_count?: number
          school_id: string
          source_file: string
          total_bruto?: number
          total_liquido?: number
          upload_alerts?: NonNullable<Json>
          uploaded_by?: string | null
        }
        Update: {
          adquirente?: string
          column_map?: NonNullable<Json>
          file_hash?: string
          id?: string
          imported_at?: string
          kind?: string
          period_from?: string | null
          period_to?: string | null
          rows_count?: number
          school_id?: string
          source_file?: string
          total_bruto?: number
          total_liquido?: number
          upload_alerts?: NonNullable<Json>
          uploaded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "card_sheet_imports_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      card_sheet_rows: {
        Row: {
          adquirente: string
          bandeira: string | null
          bruto: number | null
          card_key: string | null
          categoria: string | null
          coverage_group_id: string | null
          data_pagamento: string | null
          data_venda: string | null
          forma: string | null
          id: string
          imported_at: string
          liquido: number | null
          nsu: string | null
          origem_upload_id: string
          original_cols: Json | null
          parcela: string | null
          raw: NonNullable<Json>
          row_key: string
          school_id: string
          situacao: string | null
          source_file: string
          source_kind: string
          taxa: number | null
          terminal: string | null
        }
        ComputedFields: never
        Insert: {
          adquirente: string
          bandeira?: string | null
          bruto?: number | null
          card_key?: string | null
          categoria?: string | null
          coverage_group_id?: string | null
          data_pagamento?: string | null
          data_venda?: string | null
          forma?: string | null
          id?: string
          imported_at?: string
          liquido?: number | null
          nsu?: string | null
          origem_upload_id: string
          original_cols?: Json | null
          parcela?: string | null
          raw?: NonNullable<Json>
          row_key: string
          school_id: string
          situacao?: string | null
          source_file: string
          source_kind: string
          taxa?: number | null
          terminal?: string | null
        }
        Update: {
          adquirente?: string
          bandeira?: string | null
          bruto?: number | null
          card_key?: string | null
          categoria?: string | null
          coverage_group_id?: string | null
          data_pagamento?: string | null
          data_venda?: string | null
          forma?: string | null
          id?: string
          imported_at?: string
          liquido?: number | null
          nsu?: string | null
          origem_upload_id?: string
          original_cols?: Json | null
          parcela?: string | null
          raw?: NonNullable<Json>
          row_key?: string
          school_id?: string
          situacao?: string | null
          source_file?: string
          source_kind?: string
          taxa?: number | null
          terminal?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "card_sheet_rows_origem_upload_id_fkey"
            columns: ["origem_upload_id"]
            isOneToOne: false
            referencedRelation: "card_sheet_imports"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "card_sheet_rows_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      category_rules: {
        Row: {
          created_at: string
          id: string
          match_field: string
          school_id: string
          source_normalized: string
          source_text: string
          target_categoria: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          match_field?: string
          school_id: string
          source_normalized: string
          source_text: string
          target_categoria: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          match_field?: string
          school_id?: string
          source_normalized?: string
          source_text?: string
          target_categoria?: string
          updated_at?: string
        }
        Relationships: []
      }
      chart_of_accounts: {
        Row: {
          ativo: boolean
          codigo: string
          created_at: string
          grupo: string
          id: string
          nivel: number
          nome: string
          pai_id: string | null
          school_id: string
          tipo: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          codigo: string
          created_at?: string
          grupo?: string
          id?: string
          nivel?: number
          nome: string
          pai_id?: string | null
          school_id: string
          tipo?: string
        }
        Update: {
          ativo?: boolean
          codigo?: string
          created_at?: string
          grupo?: string
          id?: string
          nivel?: number
          nome?: string
          pai_id?: string | null
          school_id?: string
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "chart_of_accounts_pai_id_fkey"
            columns: ["pai_id"]
            isOneToOne: false
            referencedRelation: "chart_of_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chart_of_accounts_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      client_access_entries: {
        Row: {
          archived_at: string | null
          created_at: string
          created_by: string | null
          extras: NonNullable<Json>
          grupo: string
          id: string
          login: string | null
          observacao: string | null
          ordem: number
          school_id: string
          secret_enc: string | null
          servico: string
          updated_at: string
          updated_by: string | null
          url: string | null
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          created_at?: string
          created_by?: string | null
          extras?: NonNullable<Json>
          grupo?: string
          id?: string
          login?: string | null
          observacao?: string | null
          ordem?: number
          school_id: string
          secret_enc?: string | null
          servico: string
          updated_at?: string
          updated_by?: string | null
          url?: string | null
        }
        Update: {
          archived_at?: string | null
          created_at?: string
          created_by?: string | null
          extras?: NonNullable<Json>
          grupo?: string
          id?: string
          login?: string | null
          observacao?: string | null
          ordem?: number
          school_id?: string
          secret_enc?: string | null
          servico?: string
          updated_at?: string
          updated_by?: string | null
          url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "client_access_entries_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      client_access_history: {
        Row: {
          acao: string
          changed_at: string
          changed_by: string | null
          entry_id: string
          extras: Json | null
          grupo: string | null
          id: string
          login: string | null
          observacao: string | null
          school_id: string
          secret_enc: string | null
          servico: string | null
          url: string | null
        }
        ComputedFields: never
        Insert: {
          acao: string
          changed_at?: string
          changed_by?: string | null
          entry_id: string
          extras?: Json | null
          grupo?: string | null
          id?: string
          login?: string | null
          observacao?: string | null
          school_id: string
          secret_enc?: string | null
          servico?: string | null
          url?: string | null
        }
        Update: {
          acao?: string
          changed_at?: string
          changed_by?: string | null
          entry_id?: string
          extras?: Json | null
          grupo?: string | null
          id?: string
          login?: string | null
          observacao?: string | null
          school_id?: string
          secret_enc?: string | null
          servico?: string | null
          url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "client_access_history_entry_id_fkey"
            columns: ["entry_id"]
            isOneToOne: false
            referencedRelation: "client_access_entries"
            referencedColumns: ["id"]
          },
        ]
      }
      client_access_log: {
        Row: {
          day: string
          first_at: string
          last_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          day: string
          first_at?: string
          last_at?: string
          user_id: string
        }
        Update: {
          day?: string
          first_at?: string
          last_at?: string
          user_id?: string
        }
        Relationships: []
      }
      client_access_views: {
        Row: {
          acao: string
          entry_id: string
          id: string
          school_id: string
          user_id: string | null
          viewed_at: string
        }
        ComputedFields: never
        Insert: {
          acao?: string
          entry_id: string
          id?: string
          school_id: string
          user_id?: string | null
          viewed_at?: string
        }
        Update: {
          acao?: string
          entry_id?: string
          id?: string
          school_id?: string
          user_id?: string | null
          viewed_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_access_views_entry_id_fkey"
            columns: ["entry_id"]
            isOneToOne: false
            referencedRelation: "client_access_entries"
            referencedColumns: ["id"]
          },
        ]
      }
      client_employees: {
        Row: {
          ativo: boolean
          cargo: string | null
          cpf: string | null
          created_at: string
          desligado_em: string | null
          id: string
          nome: string
          pix_chave: string | null
          pix_tipo: string | null
          recebe_vt: boolean
          school_id: string
          updated_at: string
          vr_diario: number
          vt_diario: number
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          cargo?: string | null
          cpf?: string | null
          created_at?: string
          desligado_em?: string | null
          id?: string
          nome: string
          pix_chave?: string | null
          pix_tipo?: string | null
          recebe_vt?: boolean
          school_id: string
          updated_at?: string
          vr_diario?: number
          vt_diario?: number
        }
        Update: {
          ativo?: boolean
          cargo?: string | null
          cpf?: string | null
          created_at?: string
          desligado_em?: string | null
          id?: string
          nome?: string
          pix_chave?: string | null
          pix_tipo?: string | null
          recebe_vt?: boolean
          school_id?: string
          updated_at?: string
          vr_diario?: number
          vt_diario?: number
        }
        Relationships: [
          {
            foreignKeyName: "client_employees_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      client_payroll_month: {
        Row: {
          dias_trabalhados: number | null
          employee_id: string
          id: string
          liquido: number | null
          liquido_origem_upload_id: string | null
          month: string
          school_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          dias_trabalhados?: number | null
          employee_id: string
          id?: string
          liquido?: number | null
          liquido_origem_upload_id?: string | null
          month: string
          school_id: string
          updated_at?: string
        }
        Update: {
          dias_trabalhados?: number | null
          employee_id?: string
          id?: string
          liquido?: number | null
          liquido_origem_upload_id?: string | null
          month?: string
          school_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_payroll_month_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "client_employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_payroll_month_liquido_origem_upload_id_fkey"
            columns: ["liquido_origem_upload_id"]
            isOneToOne: false
            referencedRelation: "client_payroll_uploads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_payroll_month_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      client_payroll_uploads: {
        Row: {
          id: string
          imported_at: string
          imported_by: string | null
          month: string
          qtd: number
          school_id: string
          source_file: string
          source_kind: string
          storage_path: string | null
          total_liquido: number
        }
        ComputedFields: never
        Insert: {
          id?: string
          imported_at?: string
          imported_by?: string | null
          month: string
          qtd?: number
          school_id: string
          source_file: string
          source_kind: string
          storage_path?: string | null
          total_liquido?: number
        }
        Update: {
          id?: string
          imported_at?: string
          imported_by?: string | null
          month?: string
          qtd?: number
          school_id?: string
          source_file?: string
          source_kind?: string
          storage_path?: string | null
          total_liquido?: number
        }
        Relationships: [
          {
            foreignKeyName: "client_payroll_uploads_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      client_requests: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          observacoes: string | null
          prazo: string | null
          resolved_at: string | null
          responsavel_id: string | null
          school_id: string
          status: string
          titulo: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          observacoes?: string | null
          prazo?: string | null
          resolved_at?: string | null
          responsavel_id?: string | null
          school_id: string
          status?: string
          titulo: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          observacoes?: string | null
          prazo?: string | null
          resolved_at?: string | null
          responsavel_id?: string | null
          school_id?: string
          status?: string
          titulo?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_requests_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      closing_step_templates: {
        Row: {
          active: boolean
          check_kind: string
          created_at: string
          group_key: string | null
          id: string
          label: string
          link_tab: string | null
          optional: boolean
          sort_order: number
          step_key: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          check_kind?: string
          created_at?: string
          group_key?: string | null
          id?: string
          label: string
          link_tab?: string | null
          optional?: boolean
          sort_order?: number
          step_key: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          check_kind?: string
          created_at?: string
          group_key?: string | null
          id?: string
          label?: string
          link_tab?: string | null
          optional?: boolean
          sort_order?: number
          step_key?: string
          updated_at?: string
        }
        Relationships: []
      }
      commercial_history_monthly: {
        Row: {
          id: string
          imported_at: string
          metric: string
          month: number
          school_id: string
          source_file: string | null
          source_kind: string
          updated_by: string | null
          value: number
          year: number
        }
        ComputedFields: never
        Insert: {
          id?: string
          imported_at?: string
          metric: string
          month: number
          school_id: string
          source_file?: string | null
          source_kind?: string
          updated_by?: string | null
          value: number
          year: number
        }
        Update: {
          id?: string
          imported_at?: string
          metric?: string
          month?: number
          school_id?: string
          source_file?: string | null
          source_kind?: string
          updated_by?: string | null
          value?: number
          year?: number
        }
        Relationships: [
          {
            foreignKeyName: "commercial_history_monthly_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      company_entities: {
        Row: {
          cnpj: string
          created_at: string
          id: string
          nome: string
          school_id: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          cnpj?: string
          created_at?: string
          id?: string
          nome: string
          school_id: string
          sort_order?: number
        }
        Update: {
          cnpj?: string
          created_at?: string
          id?: string
          nome?: string
          school_id?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "company_entities_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      conversion_data: {
        Row: {
          contatos: number
          created_at: string
          id: string
          matriculas: number
          month: string
          school_id: string
          tipo: string
        }
        ComputedFields: never
        Insert: {
          contatos?: number
          created_at?: string
          id?: string
          matriculas?: number
          month: string
          school_id: string
          tipo?: string
        }
        Update: {
          contatos?: number
          created_at?: string
          id?: string
          matriculas?: number
          month?: string
          school_id?: string
          tipo?: string
        }
        Relationships: []
      }
      conversion_icons: {
        Row: {
          card_key: string
          created_at: string
          file_url: string
          id: string
          school_id: string
        }
        ComputedFields: never
        Insert: {
          card_key: string
          created_at?: string
          file_url: string
          id?: string
          school_id: string
        }
        Update: {
          card_key?: string
          created_at?: string
          file_url?: string
          id?: string
          school_id?: string
        }
        Relationships: []
      }
      conversion_template_items: {
        Row: {
          created_at: string
          icon_contatos_url: string | null
          icon_conversao_url: string | null
          icon_matriculas_url: string | null
          id: string
          template_id: string
          thresholds: NonNullable<Json>
          tipo: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          icon_contatos_url?: string | null
          icon_conversao_url?: string | null
          icon_matriculas_url?: string | null
          id?: string
          template_id: string
          thresholds?: NonNullable<Json>
          tipo?: string
        }
        Update: {
          created_at?: string
          icon_contatos_url?: string | null
          icon_conversao_url?: string | null
          icon_matriculas_url?: string | null
          id?: string
          template_id?: string
          thresholds?: NonNullable<Json>
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "conversion_template_items_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "conversion_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      conversion_templates: {
        Row: {
          created_at: string
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
        }
        Relationships: []
      }
      conversion_thresholds: {
        Row: {
          color: string
          created_at: string
          id: string
          label: string
          max_value: number | null
          min_value: number | null
          school_id: string
          sort_order: number
          tipo: string
        }
        ComputedFields: never
        Insert: {
          color?: string
          created_at?: string
          id?: string
          label?: string
          max_value?: number | null
          min_value?: number | null
          school_id: string
          sort_order?: number
          tipo?: string
        }
        Update: {
          color?: string
          created_at?: string
          id?: string
          label?: string
          max_value?: number | null
          min_value?: number | null
          school_id?: string
          sort_order?: number
          tipo?: string
        }
        Relationships: []
      }
      daily_task_checklist: {
        Row: {
          check_kind: string
          completed_at: string | null
          completed_by: string | null
          created_at: string
          day: string
          due_time: string | null
          id: string
          label: string
          school_id: string
          sort_order: number
          source: string
          status: string
          task_key: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          check_kind?: string
          completed_at?: string | null
          completed_by?: string | null
          created_at?: string
          day: string
          due_time?: string | null
          id?: string
          label: string
          school_id: string
          sort_order?: number
          source?: string
          status?: string
          task_key: string
          updated_at?: string
        }
        Update: {
          check_kind?: string
          completed_at?: string | null
          completed_by?: string | null
          created_at?: string
          day?: string
          due_time?: string | null
          id?: string
          label?: string
          school_id?: string
          sort_order?: number
          source?: string
          status?: string
          task_key?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "daily_task_checklist_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      daily_task_templates: {
        Row: {
          active: boolean
          check_kind: string
          created_at: string
          due_time: string | null
          id: string
          label: string
          school_ids: string[] | null
          sort_order: number
          task_key: string
          weekdays_only: boolean
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          check_kind?: string
          created_at?: string
          due_time?: string | null
          id?: string
          label: string
          school_ids?: string[] | null
          sort_order?: number
          task_key: string
          weekdays_only?: boolean
        }
        Update: {
          active?: boolean
          check_kind?: string
          created_at?: string
          due_time?: string | null
          id?: string
          label?: string
          school_ids?: string[] | null
          sort_order?: number
          task_key?: string
          weekdays_only?: boolean
        }
        Relationships: []
      }
      dashboard_manual_cards: {
        Row: {
          created_at: string
          id: string
          label: string
          month: string
          school_id: string
          section: string
          sort_order: number
          updated_at: string
          value: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          label: string
          month: string
          school_id: string
          section?: string
          sort_order?: number
          updated_at?: string
          value?: number
        }
        Update: {
          created_at?: string
          id?: string
          label?: string
          month?: string
          school_id?: string
          section?: string
          sort_order?: number
          updated_at?: string
          value?: number
        }
        Relationships: [
          {
            foreignKeyName: "dashboard_manual_cards_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      ensure_runs: {
        Row: {
          kind: string
          ran_at: string
          ref: string
          school_id: string
        }
        ComputedFields: never
        Insert: {
          kind: string
          ran_at?: string
          ref: string
          school_id: string
        }
        Update: {
          kind?: string
          ran_at?: string
          ref?: string
          school_id?: string
        }
        Relationships: []
      }
      entity_allocation_rates: {
        Row: {
          created_at: string
          entity_id: string
          id: string
          month: string
          pct: number
          school_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          entity_id: string
          id?: string
          month: string
          pct: number
          school_id: string
        }
        Update: {
          created_at?: string
          entity_id?: string
          id?: string
          month?: string
          pct?: number
          school_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "entity_allocation_rates_entity_id_fkey"
            columns: ["entity_id"]
            isOneToOne: false
            referencedRelation: "company_entities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "entity_allocation_rates_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      erp_account_links: {
        Row: {
          bank_account_id: string
          connection_id: string
          created_at: string
          id: string
          olist_conta_id: number
          olist_conta_nome: string | null
          school_id: string
          start_date: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          bank_account_id: string
          connection_id: string
          created_at?: string
          id?: string
          olist_conta_id: number
          olist_conta_nome?: string | null
          school_id: string
          start_date: string
          updated_at?: string
        }
        Update: {
          bank_account_id?: string
          connection_id?: string
          created_at?: string
          id?: string
          olist_conta_id?: number
          olist_conta_nome?: string | null
          school_id?: string
          start_date?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "erp_account_links_bank_account_id_fkey"
            columns: ["bank_account_id"]
            isOneToOne: true
            referencedRelation: "bank_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "erp_account_links_connection_id_fkey"
            columns: ["connection_id"]
            isOneToOne: false
            referencedRelation: "erp_connections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "erp_account_links_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      erp_category_map: {
        Row: {
          id: string
          model_item_id: string
          olist_categoria_id: number | null
          olist_categoria_nome: string | null
          school_id: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          id?: string
          model_item_id: string
          olist_categoria_id?: number | null
          olist_categoria_nome?: string | null
          school_id: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          id?: string
          model_item_id?: string
          olist_categoria_id?: number | null
          olist_categoria_nome?: string | null
          school_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "erp_category_map_model_item_id_fkey"
            columns: ["model_item_id"]
            isOneToOne: false
            referencedRelation: "financial_model_template_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "erp_category_map_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      erp_connections: {
        Row: {
          authorized: boolean
          client_id_enc: string | null
          client_secret_enc: string | null
          created_at: string
          created_by: string | null
          enabled: boolean
          has_credentials: boolean
          id: string
          last_error: string | null
          last_ok_at: string | null
          last_push_at: string | null
          oauth_return_url: string | null
          oauth_state: string | null
          pending_categoria_id: number | null
          pending_categoria_nome: string | null
          provider: string
          refresh_token_enc: string | null
          school_id: string
          test_mode: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          authorized?: boolean
          client_id_enc?: string | null
          client_secret_enc?: string | null
          created_at?: string
          created_by?: string | null
          enabled?: boolean
          has_credentials?: boolean
          id?: string
          last_error?: string | null
          last_ok_at?: string | null
          last_push_at?: string | null
          oauth_return_url?: string | null
          oauth_state?: string | null
          pending_categoria_id?: number | null
          pending_categoria_nome?: string | null
          provider?: string
          refresh_token_enc?: string | null
          school_id: string
          test_mode?: boolean
          updated_at?: string
        }
        Update: {
          authorized?: boolean
          client_id_enc?: string | null
          client_secret_enc?: string | null
          created_at?: string
          created_by?: string | null
          enabled?: boolean
          has_credentials?: boolean
          id?: string
          last_error?: string | null
          last_ok_at?: string | null
          last_push_at?: string | null
          oauth_return_url?: string | null
          oauth_state?: string | null
          pending_categoria_id?: number | null
          pending_categoria_nome?: string | null
          provider?: string
          refresh_token_enc?: string | null
          school_id?: string
          test_mode?: boolean
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "erp_connections_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: true
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      erp_push_log: {
        Row: {
          acao: string
          bank_transaction_id: string
          categoria_origem: string | null
          connection_id: string
          created_at: string
          data: string | null
          descricao: string | null
          erro: string | null
          id: string
          model_item_id: string | null
          olist_categoria_id: number | null
          olist_id: number | null
          school_id: string
          status: string
          tipo: string | null
          updated_at: string
          valor: number | null
        }
        ComputedFields: never
        Insert: {
          acao: string
          bank_transaction_id: string
          categoria_origem?: string | null
          connection_id: string
          created_at?: string
          data?: string | null
          descricao?: string | null
          erro?: string | null
          id?: string
          model_item_id?: string | null
          olist_categoria_id?: number | null
          olist_id?: number | null
          school_id: string
          status: string
          tipo?: string | null
          updated_at?: string
          valor?: number | null
        }
        Update: {
          acao?: string
          bank_transaction_id?: string
          categoria_origem?: string | null
          connection_id?: string
          created_at?: string
          data?: string | null
          descricao?: string | null
          erro?: string | null
          id?: string
          model_item_id?: string | null
          olist_categoria_id?: number | null
          olist_id?: number | null
          school_id?: string
          status?: string
          tipo?: string | null
          updated_at?: string
          valor?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "erp_push_log_bank_transaction_id_fkey"
            columns: ["bank_transaction_id"]
            isOneToOne: true
            referencedRelation: "bank_transactions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "erp_push_log_connection_id_fkey"
            columns: ["connection_id"]
            isOneToOne: false
            referencedRelation: "erp_connections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "erp_push_log_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      exclusion_rules: {
        Row: {
          acao: string
          campo: string
          created_at: string
          id: string
          nova_categoria: string | null
          operador: string
          school_id: string
          tipo: string
          valor: string
        }
        ComputedFields: never
        Insert: {
          acao: string
          campo: string
          created_at?: string
          id?: string
          nova_categoria?: string | null
          operador: string
          school_id: string
          tipo: string
          valor: string
        }
        Update: {
          acao?: string
          campo?: string
          created_at?: string
          id?: string
          nova_categoria?: string | null
          operador?: string
          school_id?: string
          tipo?: string
          valor?: string
        }
        Relationships: [
          {
            foreignKeyName: "exclusion_rules_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      expense_ceilings: {
        Row: {
          category_name: string
          ceiling: number
          created_at: string
          id: string
          parent_group: string | null
          school_id: string
          scope: string
          semester: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category_name: string
          ceiling?: number
          created_at?: string
          id?: string
          parent_group?: string | null
          school_id: string
          scope?: string
          semester: string
          updated_at?: string
        }
        Update: {
          category_name?: string
          ceiling?: number
          created_at?: string
          id?: string
          parent_group?: string | null
          school_id?: string
          scope?: string
          semester?: string
          updated_at?: string
        }
        Relationships: []
      }
      expense_detail_groups: {
        Row: {
          created_at: string
          id: string
          name: string
          school_id: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
          school_id: string
          sort_order?: number
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          school_id?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "expense_detail_groups_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      expense_detail_items: {
        Row: {
          created_at: string
          data: string
          descricao: string
          entity_id: string | null
          group_id: string
          id: string
          imported_at: string | null
          origem_upload_id: string | null
          school_id: string
          source_file: string | null
          tipo: string
          valor: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          data: string
          descricao?: string
          entity_id?: string | null
          group_id: string
          id?: string
          imported_at?: string | null
          origem_upload_id?: string | null
          school_id: string
          source_file?: string | null
          tipo?: string
          valor?: number
        }
        Update: {
          created_at?: string
          data?: string
          descricao?: string
          entity_id?: string | null
          group_id?: string
          id?: string
          imported_at?: string | null
          origem_upload_id?: string | null
          school_id?: string
          source_file?: string | null
          tipo?: string
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "expense_detail_items_entity_id_fkey"
            columns: ["entity_id"]
            isOneToOne: false
            referencedRelation: "company_entities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expense_detail_items_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "expense_detail_groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expense_detail_items_origem_upload_id_fkey"
            columns: ["origem_upload_id"]
            isOneToOne: false
            referencedRelation: "upload_records"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expense_detail_items_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      expense_detail_trips: {
        Row: {
          activity: string
          created_at: string
          group_id: string
          id: string
          paying_people: number
          revenue: number
          school_id: string
          source_row_key: string
          trip_date: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          activity?: string
          created_at?: string
          group_id: string
          id?: string
          paying_people?: number
          revenue?: number
          school_id: string
          source_row_key: string
          trip_date: string
          updated_at?: string
        }
        Update: {
          activity?: string
          created_at?: string
          group_id?: string
          id?: string
          paying_people?: number
          revenue?: number
          school_id?: string
          source_row_key?: string
          trip_date?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "expense_detail_trips_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "expense_detail_groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expense_detail_trips_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      expense_subcategory_map: {
        Row: {
          categoria_key: string
          created_at: string
          id: string
          school_id: string
          subcategoria: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          categoria_key: string
          created_at?: string
          id?: string
          school_id: string
          subcategoria: string
          updated_at?: string
        }
        Update: {
          categoria_key?: string
          created_at?: string
          id?: string
          school_id?: string
          subcategoria?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "expense_subcategory_map_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      financial_entries: {
        Row: {
          afeta_saldo: boolean
          categoria: string
          created_at: string
          created_by: string | null
          data: string
          data_original: string | null
          delay_rule_applied: Json | null
          descricao: string
          editado_manualmente: boolean
          entity_id: string | null
          id: string
          imported_at: string | null
          origem: string
          origem_upload_id: string | null
          payment_method_key: string | null
          school_id: string
          source_file: string | null
          source_kind: string
          tipo: string
          tipo_original: string | null
          tipo_registro: string
          valor: number
        }
        ComputedFields: never
        Insert: {
          afeta_saldo?: boolean
          categoria?: string
          created_at?: string
          created_by?: string | null
          data: string
          data_original?: string | null
          delay_rule_applied?: Json | null
          descricao?: string
          editado_manualmente?: boolean
          entity_id?: string | null
          id?: string
          imported_at?: string | null
          origem: string
          origem_upload_id?: string | null
          payment_method_key?: string | null
          school_id: string
          source_file?: string | null
          source_kind?: string
          tipo: string
          tipo_original?: string | null
          tipo_registro?: string
          valor?: number
        }
        Update: {
          afeta_saldo?: boolean
          categoria?: string
          created_at?: string
          created_by?: string | null
          data?: string
          data_original?: string | null
          delay_rule_applied?: Json | null
          descricao?: string
          editado_manualmente?: boolean
          entity_id?: string | null
          id?: string
          imported_at?: string | null
          origem?: string
          origem_upload_id?: string | null
          payment_method_key?: string | null
          school_id?: string
          source_file?: string | null
          source_kind?: string
          tipo?: string
          tipo_original?: string | null
          tipo_registro?: string
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "financial_entries_entity_id_fkey"
            columns: ["entity_id"]
            isOneToOne: false
            referencedRelation: "company_entities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "financial_entries_origem_upload_id_fkey"
            columns: ["origem_upload_id"]
            isOneToOne: false
            referencedRelation: "upload_records"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "financial_entries_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      financial_model_template_items: {
        Row: {
          created_at: string
          entra_no_resultado: boolean
          id: string
          impacta_caixa: boolean
          name: string
          sort_order: number
          template_id: string
          tipo: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          entra_no_resultado?: boolean
          id?: string
          impacta_caixa?: boolean
          name: string
          sort_order?: number
          template_id: string
          tipo: string
        }
        Update: {
          created_at?: string
          entra_no_resultado?: boolean
          id?: string
          impacta_caixa?: boolean
          name?: string
          sort_order?: number
          template_id?: string
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "financial_model_template_items_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "financial_model_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      financial_model_templates: {
        Row: {
          created_at: string
          description: string
          id: string
          is_system: boolean
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string
          id?: string
          is_system?: boolean
          name: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string
          id?: string
          is_system?: boolean
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      financial_month_statuses: {
        Row: {
          created_at: string
          id: string
          month: string
          note: string | null
          school_id: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          month: string
          note?: string | null
          school_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          month?: string
          note?: string | null
          school_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "financial_month_statuses_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      forecast_rules: {
        Row: {
          active: boolean
          categoria: string
          created_at: string
          created_by: string | null
          data: string | null
          descricao: string
          dia: number | null
          end_month: string | null
          id: string
          kind: string
          school_id: string
          start_month: string | null
          tipo: string
          updated_at: string
          valor: number
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          categoria: string
          created_at?: string
          created_by?: string | null
          data?: string | null
          descricao: string
          dia?: number | null
          end_month?: string | null
          id?: string
          kind: string
          school_id: string
          start_month?: string | null
          tipo: string
          updated_at?: string
          valor: number
        }
        Update: {
          active?: boolean
          categoria?: string
          created_at?: string
          created_by?: string | null
          data?: string | null
          descricao?: string
          dia?: number | null
          end_month?: string | null
          id?: string
          kind?: string
          school_id?: string
          start_month?: string | null
          tipo?: string
          updated_at?: string
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "forecast_rules_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      help_article_versions: {
        Row: {
          article_id: string
          changed_at: string
          changed_by: string | null
          conteudo: string | null
          id: string
          titulo: string | null
          versao: number
        }
        ComputedFields: never
        Insert: {
          article_id: string
          changed_at?: string
          changed_by?: string | null
          conteudo?: string | null
          id?: string
          titulo?: string | null
          versao: number
        }
        Update: {
          article_id?: string
          changed_at?: string
          changed_by?: string | null
          conteudo?: string | null
          id?: string
          titulo?: string | null
          versao?: number
        }
        Relationships: [
          {
            foreignKeyName: "help_article_versions_article_id_fkey"
            columns: ["article_id"]
            isOneToOne: false
            referencedRelation: "help_articles"
            referencedColumns: ["id"]
          },
        ]
      }
      help_articles: {
        Row: {
          conteudo: string
          created_at: string
          id: string
          ordem: number
          resumo: string | null
          slug: string
          tela: string | null
          titulo: string
          trilha: boolean
          updated_at: string
          updated_by: string | null
          versao: number
        }
        ComputedFields: never
        Insert: {
          conteudo?: string
          created_at?: string
          id?: string
          ordem?: number
          resumo?: string | null
          slug: string
          tela?: string | null
          titulo: string
          trilha?: boolean
          updated_at?: string
          updated_by?: string | null
          versao?: number
        }
        Update: {
          conteudo?: string
          created_at?: string
          id?: string
          ordem?: number
          resumo?: string | null
          slug?: string
          tela?: string | null
          titulo?: string
          trilha?: boolean
          updated_at?: string
          updated_by?: string | null
          versao?: number
        }
        Relationships: []
      }
      help_progress: {
        Row: {
          article_id: string
          concluido_em: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          article_id: string
          concluido_em?: string
          user_id: string
        }
        Update: {
          article_id?: string
          concluido_em?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "help_progress_article_id_fkey"
            columns: ["article_id"]
            isOneToOne: false
            referencedRelation: "help_articles"
            referencedColumns: ["id"]
          },
        ]
      }
      help_questions: {
        Row: {
          created_at: string
          fontes: string[]
          id: string
          pergunta: string
          respondida: boolean
          resposta: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          fontes?: string[]
          id?: string
          pergunta: string
          respondida?: boolean
          resposta?: string | null
          user_id?: string
        }
        Update: {
          created_at?: string
          fontes?: string[]
          id?: string
          pergunta?: string
          respondida?: boolean
          resposta?: string | null
          user_id?: string
        }
        Relationships: []
      }
      historical_monthly: {
        Row: {
          created_at: string
          id: string
          month: string
          school_id: string
          tipo_valor: string
          updated_at: string
          valor: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          month: string
          school_id: string
          tipo_valor: string
          updated_at?: string
          valor?: number
        }
        Update: {
          created_at?: string
          id?: string
          month?: string
          school_id?: string
          tipo_valor?: string
          updated_at?: string
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "historical_monthly_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      icon_folders: {
        Row: {
          created_at: string
          id: string
          name: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
          sort_order?: number
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          sort_order?: number
        }
        Relationships: []
      }
      icons_library: {
        Row: {
          created_at: string
          file_url: string
          folder_id: string | null
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          file_url: string
          folder_id?: string | null
          id?: string
          name: string
        }
        Update: {
          created_at?: string
          file_url?: string
          folder_id?: string | null
          id?: string
          name?: string
        }
        Relationships: [
          {
            foreignKeyName: "icons_library_folder_id_fkey"
            columns: ["folder_id"]
            isOneToOne: false
            referencedRelation: "icon_folders"
            referencedColumns: ["id"]
          },
        ]
      }
      import_audits: {
        Row: {
          approved: boolean
          created_at: string
          created_by: string | null
          file_name: string | null
          id: string
          school_id: string
          summary: NonNullable<Json>
          updated_at: string
          upload_id: string | null
        }
        ComputedFields: never
        Insert: {
          approved?: boolean
          created_at?: string
          created_by?: string | null
          file_name?: string | null
          id?: string
          school_id: string
          summary?: NonNullable<Json>
          updated_at?: string
          upload_id?: string | null
        }
        Update: {
          approved?: boolean
          created_at?: string
          created_by?: string | null
          file_name?: string | null
          id?: string
          school_id?: string
          summary?: NonNullable<Json>
          updated_at?: string
          upload_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "import_audits_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "import_audits_upload_id_fkey"
            columns: ["upload_id"]
            isOneToOne: false
            referencedRelation: "upload_records"
            referencedColumns: ["id"]
          },
        ]
      }
      investment_entries: {
        Row: {
          aplicacao: number
          created_at: string
          encargos: number
          id: string
          month: string
          nome: string
          rendimento_provisionado: number
          rendimentos: number
          resgate: number
          saldo_final: number
          saldo_inicial: number
          school_id: string
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          aplicacao?: number
          created_at?: string
          encargos?: number
          id?: string
          month: string
          nome?: string
          rendimento_provisionado?: number
          rendimentos?: number
          resgate?: number
          saldo_final?: number
          saldo_inicial?: number
          school_id: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          aplicacao?: number
          created_at?: string
          encargos?: number
          id?: string
          month?: string
          nome?: string
          rendimento_provisionado?: number
          rendimentos?: number
          resgate?: number
          saldo_final?: number
          saldo_inicial?: number
          school_id?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      kpi_definitions: {
        Row: {
          auto_key: string | null
          created_at: string
          decimals: number
          direction: string
          enabled: boolean
          icon_id: string | null
          id: string
          name: string
          school_id: string
          sort_order: number
          value_type: string
        }
        ComputedFields: never
        Insert: {
          auto_key?: string | null
          created_at?: string
          decimals?: number
          direction?: string
          enabled?: boolean
          icon_id?: string | null
          id?: string
          name: string
          school_id: string
          sort_order?: number
          value_type?: string
        }
        Update: {
          auto_key?: string | null
          created_at?: string
          decimals?: number
          direction?: string
          enabled?: boolean
          icon_id?: string | null
          id?: string
          name?: string
          school_id?: string
          sort_order?: number
          value_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "kpi_definitions_icon_id_fkey"
            columns: ["icon_id"]
            isOneToOne: false
            referencedRelation: "kpi_icons"
            referencedColumns: ["id"]
          },
        ]
      }
      kpi_icons: {
        Row: {
          created_at: string
          file_url: string
          id: string
          is_global: boolean
          name: string
          school_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          file_url: string
          id?: string
          is_global?: boolean
          name: string
          school_id?: string | null
        }
        Update: {
          created_at?: string
          file_url?: string
          id?: string
          is_global?: boolean
          name?: string
          school_id?: string | null
        }
        Relationships: []
      }
      kpi_template_items: {
        Row: {
          created_at: string
          direction: string
          icon_url: string | null
          id: string
          name: string
          sort_order: number
          template_id: string
          thresholds: NonNullable<Json>
          value_type: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          direction?: string
          icon_url?: string | null
          id?: string
          name: string
          sort_order?: number
          template_id: string
          thresholds?: NonNullable<Json>
          value_type?: string
        }
        Update: {
          created_at?: string
          direction?: string
          icon_url?: string | null
          id?: string
          name?: string
          sort_order?: number
          template_id?: string
          thresholds?: NonNullable<Json>
          value_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "kpi_template_items_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "kpi_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      kpi_templates: {
        Row: {
          created_at: string
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
        }
        Relationships: []
      }
      kpi_thresholds: {
        Row: {
          color: string
          created_at: string
          id: string
          kpi_definition_id: string
          label: string
          max_value: number | null
          min_value: number | null
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          color?: string
          created_at?: string
          id?: string
          kpi_definition_id: string
          label?: string
          max_value?: number | null
          min_value?: number | null
          sort_order?: number
        }
        Update: {
          color?: string
          created_at?: string
          id?: string
          kpi_definition_id?: string
          label?: string
          max_value?: number | null
          min_value?: number | null
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "kpi_thresholds_kpi_definition_id_fkey"
            columns: ["kpi_definition_id"]
            isOneToOne: false
            referencedRelation: "kpi_definitions"
            referencedColumns: ["id"]
          },
        ]
      }
      kpi_values: {
        Row: {
          created_at: string
          id: string
          kpi_definition_id: string
          month: string
          school_id: string
          value: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          kpi_definition_id: string
          month: string
          school_id: string
          value?: number
        }
        Update: {
          created_at?: string
          id?: string
          kpi_definition_id?: string
          month?: string
          school_id?: string
          value?: number
        }
        Relationships: [
          {
            foreignKeyName: "kpi_values_kpi_definition_id_fkey"
            columns: ["kpi_definition_id"]
            isOneToOne: false
            referencedRelation: "kpi_definitions"
            referencedColumns: ["id"]
          },
        ]
      }
      lolli_acquirer_sales: {
        Row: {
          adquirente: string | null
          alerta_resolvido_em: string | null
          alerta_resolvido_por: string | null
          arquivo_nome: string | null
          bandeira: string | null
          chargeback: boolean | null
          cliente: string | null
          created_at: string | null
          data: string | null
          external_id: string | null
          id: string
          imported_at: string
          nsu: string | null
          origem_upload_id: string
          pedido_aprovado: string | null
          pedido_ref: string | null
          school_id: string
          source_file: string
          source_kind: string
          status: string | null
          valor: number | null
        }
        ComputedFields: never
        Insert: {
          adquirente?: string | null
          alerta_resolvido_em?: string | null
          alerta_resolvido_por?: string | null
          arquivo_nome?: string | null
          bandeira?: string | null
          chargeback?: boolean | null
          cliente?: string | null
          created_at?: string | null
          data?: string | null
          external_id?: string | null
          id: string
          imported_at?: string
          nsu?: string | null
          origem_upload_id: string
          pedido_aprovado?: string | null
          pedido_ref?: string | null
          school_id: string
          source_file: string
          source_kind?: string
          status?: string | null
          valor?: number | null
        }
        Update: {
          adquirente?: string | null
          alerta_resolvido_em?: string | null
          alerta_resolvido_por?: string | null
          arquivo_nome?: string | null
          bandeira?: string | null
          chargeback?: boolean | null
          cliente?: string | null
          created_at?: string | null
          data?: string | null
          external_id?: string | null
          id?: string
          imported_at?: string
          nsu?: string | null
          origem_upload_id?: string
          pedido_aprovado?: string | null
          pedido_ref?: string | null
          school_id?: string
          source_file?: string
          source_kind?: string
          status?: string | null
          valor?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "lolli_acquirer_sales_origem_upload_id_fkey"
            columns: ["origem_upload_id"]
            isOneToOne: false
            referencedRelation: "lolli_import_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lolli_acquirer_sales_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      lolli_bank_source: {
        Row: {
          id: string
          imported_at: string
          origem_upload_id: string
          original: NonNullable<Json>
          school_id: string
          source_file: string
          source_id: string
          source_kind: string
          source_table: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          imported_at?: string
          origem_upload_id: string
          original: NonNullable<Json>
          school_id: string
          source_file: string
          source_id: string
          source_kind?: string
          source_table: string
        }
        Update: {
          id?: string
          imported_at?: string
          origem_upload_id?: string
          original?: NonNullable<Json>
          school_id?: string
          source_file?: string
          source_id?: string
          source_kind?: string
          source_table?: string
        }
        Relationships: [
          {
            foreignKeyName: "lolli_bank_source_origem_upload_id_fkey"
            columns: ["origem_upload_id"]
            isOneToOne: false
            referencedRelation: "lolli_import_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lolli_bank_source_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      lolli_card_fees_manuais: {
        Row: {
          created_at: string | null
          data: string | null
          id: string
          imported_at: string
          observacao: string | null
          origem_upload_id: string
          school_id: string
          source_file: string
          source_kind: string
          taxa_credito: number | null
          taxa_debito: number | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          data?: string | null
          id: string
          imported_at?: string
          observacao?: string | null
          origem_upload_id: string
          school_id: string
          source_file: string
          source_kind?: string
          taxa_credito?: number | null
          taxa_debito?: number | null
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          data?: string | null
          id?: string
          imported_at?: string
          observacao?: string | null
          origem_upload_id?: string
          school_id?: string
          source_file?: string
          source_kind?: string
          taxa_credito?: number | null
          taxa_debito?: number | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "lolli_card_fees_manuais_origem_upload_id_fkey"
            columns: ["origem_upload_id"]
            isOneToOne: false
            referencedRelation: "lolli_import_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lolli_card_fees_manuais_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      lolli_cash_flow_entries: {
        Row: {
          categoria_olist: string | null
          conta_olist: string | null
          created_at: string | null
          data_lancamento: string | null
          descricao: string | null
          expense_id: string | null
          external_id: string | null
          fornecedor_cliente: string | null
          id: string
          import_id: string | null
          imported_at: string
          origem_upload_id: string
          rule_id: string | null
          school_id: string
          source_file: string
          source_kind: string
          status: string | null
          tipo: string | null
          updated_at: string | null
          valor: number | null
        }
        ComputedFields: never
        Insert: {
          categoria_olist?: string | null
          conta_olist?: string | null
          created_at?: string | null
          data_lancamento?: string | null
          descricao?: string | null
          expense_id?: string | null
          external_id?: string | null
          fornecedor_cliente?: string | null
          id: string
          import_id?: string | null
          imported_at?: string
          origem_upload_id: string
          rule_id?: string | null
          school_id: string
          source_file: string
          source_kind?: string
          status?: string | null
          tipo?: string | null
          updated_at?: string | null
          valor?: number | null
        }
        Update: {
          categoria_olist?: string | null
          conta_olist?: string | null
          created_at?: string | null
          data_lancamento?: string | null
          descricao?: string | null
          expense_id?: string | null
          external_id?: string | null
          fornecedor_cliente?: string | null
          id?: string
          import_id?: string | null
          imported_at?: string
          origem_upload_id?: string
          rule_id?: string | null
          school_id?: string
          source_file?: string
          source_kind?: string
          status?: string | null
          tipo?: string | null
          updated_at?: string | null
          valor?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "lolli_cash_flow_entries_origem_upload_id_fkey"
            columns: ["origem_upload_id"]
            isOneToOne: false
            referencedRelation: "lolli_import_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lolli_cash_flow_entries_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      lolli_cash_flow_rules: {
        Row: {
          acertos: number | null
          categoria: string | null
          created_at: string | null
          expense_type: string | null
          id: string
          imported_at: string
          match_text: string | null
          match_type: string | null
          origem_upload_id: string
          school_id: string
          source_file: string
          source_kind: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          acertos?: number | null
          categoria?: string | null
          created_at?: string | null
          expense_type?: string | null
          id: string
          imported_at?: string
          match_text?: string | null
          match_type?: string | null
          origem_upload_id: string
          school_id: string
          source_file: string
          source_kind?: string
          updated_at?: string | null
        }
        Update: {
          acertos?: number | null
          categoria?: string | null
          created_at?: string | null
          expense_type?: string | null
          id?: string
          imported_at?: string
          match_text?: string | null
          match_type?: string | null
          origem_upload_id?: string
          school_id?: string
          source_file?: string
          source_kind?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "lolli_cash_flow_rules_origem_upload_id_fkey"
            columns: ["origem_upload_id"]
            isOneToOne: false
            referencedRelation: "lolli_import_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lolli_cash_flow_rules_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      lolli_chargebacks: {
        Row: {
          cliente: string | null
          created_at: string | null
          data_debito: string | null
          external_ref: string | null
          id: string
          imported_at: string
          motivo: string | null
          observacao: string | null
          operadora: string | null
          origem: string | null
          origem_upload_id: string
          pedido: string | null
          prazo_contestacao: string | null
          school_id: string
          source_file: string
          source_kind: string
          status: string | null
          updated_at: string | null
          valor: number | null
        }
        ComputedFields: never
        Insert: {
          cliente?: string | null
          created_at?: string | null
          data_debito?: string | null
          external_ref?: string | null
          id: string
          imported_at?: string
          motivo?: string | null
          observacao?: string | null
          operadora?: string | null
          origem?: string | null
          origem_upload_id: string
          pedido?: string | null
          prazo_contestacao?: string | null
          school_id: string
          source_file: string
          source_kind?: string
          status?: string | null
          updated_at?: string | null
          valor?: number | null
        }
        Update: {
          cliente?: string | null
          created_at?: string | null
          data_debito?: string | null
          external_ref?: string | null
          id?: string
          imported_at?: string
          motivo?: string | null
          observacao?: string | null
          operadora?: string | null
          origem?: string | null
          origem_upload_id?: string
          pedido?: string | null
          prazo_contestacao?: string | null
          school_id?: string
          source_file?: string
          source_kind?: string
          status?: string | null
          updated_at?: string | null
          valor?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "lolli_chargebacks_origem_upload_id_fkey"
            columns: ["origem_upload_id"]
            isOneToOne: false
            referencedRelation: "lolli_import_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lolli_chargebacks_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      lolli_devolucoes_venda: {
        Row: {
          cliente: string | null
          created_at: string | null
          data_devolucao: string | null
          external_id: string | null
          id: string
          imported_at: string
          numero_nota: string | null
          observacoes: string | null
          olist_devolucao_id: string | null
          origem_upload_id: string
          school_id: string
          situacao: string | null
          source_file: string
          source_kind: string
          updated_at: string | null
          valor: number | null
          valor_frete: number | null
          valor_produtos: number | null
        }
        ComputedFields: never
        Insert: {
          cliente?: string | null
          created_at?: string | null
          data_devolucao?: string | null
          external_id?: string | null
          id: string
          imported_at?: string
          numero_nota?: string | null
          observacoes?: string | null
          olist_devolucao_id?: string | null
          origem_upload_id: string
          school_id: string
          situacao?: string | null
          source_file: string
          source_kind?: string
          updated_at?: string | null
          valor?: number | null
          valor_frete?: number | null
          valor_produtos?: number | null
        }
        Update: {
          cliente?: string | null
          created_at?: string | null
          data_devolucao?: string | null
          external_id?: string | null
          id?: string
          imported_at?: string
          numero_nota?: string | null
          observacoes?: string | null
          olist_devolucao_id?: string | null
          origem_upload_id?: string
          school_id?: string
          situacao?: string | null
          source_file?: string
          source_kind?: string
          updated_at?: string | null
          valor?: number | null
          valor_frete?: number | null
          valor_produtos?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "lolli_devolucoes_venda_origem_upload_id_fkey"
            columns: ["origem_upload_id"]
            isOneToOne: false
            referencedRelation: "lolli_import_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lolli_devolucoes_venda_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      lolli_expense_category_groups: {
        Row: {
          categoria: string | null
          created_at: string | null
          grupo: string | null
          id: string
          imported_at: string
          origem_upload_id: string
          school_id: string
          source_file: string
          source_kind: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          categoria?: string | null
          created_at?: string | null
          grupo?: string | null
          id: string
          imported_at?: string
          origem_upload_id: string
          school_id: string
          source_file: string
          source_kind?: string
          updated_at?: string | null
        }
        Update: {
          categoria?: string | null
          created_at?: string | null
          grupo?: string | null
          id?: string
          imported_at?: string
          origem_upload_id?: string
          school_id?: string
          source_file?: string
          source_kind?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "lolli_expense_category_groups_origem_upload_id_fkey"
            columns: ["origem_upload_id"]
            isOneToOne: false
            referencedRelation: "lolli_import_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lolli_expense_category_groups_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      lolli_expenses: {
        Row: {
          categoria: string | null
          created_at: string | null
          data_despesa: string | null
          descricao: string | null
          id: string
          import_id: string | null
          imported_at: string
          origem_upload_id: string
          recorrente: boolean | null
          school_id: string
          source_file: string
          source_kind: string
          tipo: string | null
          valor: number | null
        }
        ComputedFields: never
        Insert: {
          categoria?: string | null
          created_at?: string | null
          data_despesa?: string | null
          descricao?: string | null
          id: string
          import_id?: string | null
          imported_at?: string
          origem_upload_id: string
          recorrente?: boolean | null
          school_id: string
          source_file: string
          source_kind?: string
          tipo?: string | null
          valor?: number | null
        }
        Update: {
          categoria?: string | null
          created_at?: string | null
          data_despesa?: string | null
          descricao?: string | null
          id?: string
          import_id?: string | null
          imported_at?: string
          origem_upload_id?: string
          recorrente?: boolean | null
          school_id?: string
          source_file?: string
          source_kind?: string
          tipo?: string | null
          valor?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "lolli_expenses_origem_upload_id_fkey"
            columns: ["origem_upload_id"]
            isOneToOne: false
            referencedRelation: "lolli_import_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lolli_expenses_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      lolli_folha_mes: {
        Row: {
          beneficios: Json | null
          created_at: string | null
          dias_trabalhados: number | null
          funcionario_id: string | null
          holerite_arquivo: string | null
          id: string
          imported_at: string
          liquido_holerite: number | null
          mes: string | null
          origem_upload_id: string
          pago_em: string | null
          school_id: string
          source_file: string
          source_kind: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          beneficios?: Json | null
          created_at?: string | null
          dias_trabalhados?: number | null
          funcionario_id?: string | null
          holerite_arquivo?: string | null
          id: string
          imported_at?: string
          liquido_holerite?: number | null
          mes?: string | null
          origem_upload_id: string
          pago_em?: string | null
          school_id: string
          source_file: string
          source_kind?: string
          updated_at?: string | null
        }
        Update: {
          beneficios?: Json | null
          created_at?: string | null
          dias_trabalhados?: number | null
          funcionario_id?: string | null
          holerite_arquivo?: string | null
          id?: string
          imported_at?: string
          liquido_holerite?: number | null
          mes?: string | null
          origem_upload_id?: string
          pago_em?: string | null
          school_id?: string
          source_file?: string
          source_kind?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "lolli_folha_mes_origem_upload_id_fkey"
            columns: ["origem_upload_id"]
            isOneToOne: false
            referencedRelation: "lolli_import_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lolli_folha_mes_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      lolli_fretes_manuais: {
        Row: {
          created_at: string | null
          id: string
          imported_at: string
          mes: string | null
          observacao: string | null
          origem_upload_id: string
          school_id: string
          source_file: string
          source_kind: string
          updated_at: string | null
          valor: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id: string
          imported_at?: string
          mes?: string | null
          observacao?: string | null
          origem_upload_id: string
          school_id: string
          source_file: string
          source_kind?: string
          updated_at?: string | null
          valor?: number | null
        }
        Update: {
          created_at?: string | null
          id?: string
          imported_at?: string
          mes?: string | null
          observacao?: string | null
          origem_upload_id?: string
          school_id?: string
          source_file?: string
          source_kind?: string
          updated_at?: string | null
          valor?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "lolli_fretes_manuais_origem_upload_id_fkey"
            columns: ["origem_upload_id"]
            isOneToOne: false
            referencedRelation: "lolli_import_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lolli_fretes_manuais_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      lolli_fretes_transportadora: {
        Row: {
          arquivo_nome: string | null
          codigo_rastreio: string | null
          created_at: string | null
          data_envio: string | null
          destinatario: string | null
          external_id: string | null
          id: string
          imported_at: string
          origem_upload_id: string
          pedido_numero: string | null
          peso: number | null
          school_id: string
          servico: string | null
          source_file: string
          source_kind: string
          transportadora: string | null
          updated_at: string | null
          valor: number | null
        }
        ComputedFields: never
        Insert: {
          arquivo_nome?: string | null
          codigo_rastreio?: string | null
          created_at?: string | null
          data_envio?: string | null
          destinatario?: string | null
          external_id?: string | null
          id: string
          imported_at?: string
          origem_upload_id: string
          pedido_numero?: string | null
          peso?: number | null
          school_id: string
          servico?: string | null
          source_file: string
          source_kind?: string
          transportadora?: string | null
          updated_at?: string | null
          valor?: number | null
        }
        Update: {
          arquivo_nome?: string | null
          codigo_rastreio?: string | null
          created_at?: string | null
          data_envio?: string | null
          destinatario?: string | null
          external_id?: string | null
          id?: string
          imported_at?: string
          origem_upload_id?: string
          pedido_numero?: string | null
          peso?: number | null
          school_id?: string
          servico?: string | null
          source_file?: string
          source_kind?: string
          transportadora?: string | null
          updated_at?: string | null
          valor?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "lolli_fretes_transportadora_origem_upload_id_fkey"
            columns: ["origem_upload_id"]
            isOneToOne: false
            referencedRelation: "lolli_import_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lolli_fretes_transportadora_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      lolli_funcionarios: {
        Row: {
          ativo: boolean | null
          banco: string | null
          beneficios: Json | null
          cargo: string | null
          cpf: string | null
          created_at: string | null
          id: string
          imported_at: string
          nome: string | null
          origem_upload_id: string
          pix_chave: string | null
          pix_tipo: string | null
          school_id: string
          source_file: string
          source_kind: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean | null
          banco?: string | null
          beneficios?: Json | null
          cargo?: string | null
          cpf?: string | null
          created_at?: string | null
          id: string
          imported_at?: string
          nome?: string | null
          origem_upload_id: string
          pix_chave?: string | null
          pix_tipo?: string | null
          school_id: string
          source_file: string
          source_kind?: string
          updated_at?: string | null
        }
        Update: {
          ativo?: boolean | null
          banco?: string | null
          beneficios?: Json | null
          cargo?: string | null
          cpf?: string | null
          created_at?: string | null
          id?: string
          imported_at?: string
          nome?: string | null
          origem_upload_id?: string
          pix_chave?: string | null
          pix_tipo?: string | null
          school_id?: string
          source_file?: string
          source_kind?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "lolli_funcionarios_origem_upload_id_fkey"
            columns: ["origem_upload_id"]
            isOneToOne: false
            referencedRelation: "lolli_import_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lolli_funcionarios_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      lolli_gateway_fee_periods: {
        Row: {
          ano_mes: string | null
          created_at: string | null
          gateway: string | null
          id: string
          import_id: string | null
          imported_at: string
          origem_upload_id: string
          primeira_data: string | null
          qtd_transacoes: number | null
          school_id: string
          source_file: string
          source_kind: string
          total_bruto: number | null
          total_liquido: number | null
          total_taxas: number | null
          ultima_data: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          ano_mes?: string | null
          created_at?: string | null
          gateway?: string | null
          id: string
          import_id?: string | null
          imported_at?: string
          origem_upload_id: string
          primeira_data?: string | null
          qtd_transacoes?: number | null
          school_id: string
          source_file: string
          source_kind?: string
          total_bruto?: number | null
          total_liquido?: number | null
          total_taxas?: number | null
          ultima_data?: string | null
          updated_at?: string | null
        }
        Update: {
          ano_mes?: string | null
          created_at?: string | null
          gateway?: string | null
          id?: string
          import_id?: string | null
          imported_at?: string
          origem_upload_id?: string
          primeira_data?: string | null
          qtd_transacoes?: number | null
          school_id?: string
          source_file?: string
          source_kind?: string
          total_bruto?: number | null
          total_liquido?: number | null
          total_taxas?: number | null
          ultima_data?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "lolli_gateway_fee_periods_origem_upload_id_fkey"
            columns: ["origem_upload_id"]
            isOneToOne: false
            referencedRelation: "lolli_import_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lolli_gateway_fee_periods_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      lolli_gateway_fees: {
        Row: {
          bandeira: string | null
          created_at: string | null
          data_transacao: string | null
          external_id: string | null
          gateway: string | null
          id: string
          import_id: string | null
          imported_at: string
          origem_upload_id: string
          parcelas: number | null
          school_id: string
          source_file: string
          source_kind: string
          tipo_transacao: string | null
          valor_bruto: number | null
          valor_liquido: number | null
          valor_taxa: number | null
        }
        ComputedFields: never
        Insert: {
          bandeira?: string | null
          created_at?: string | null
          data_transacao?: string | null
          external_id?: string | null
          gateway?: string | null
          id: string
          import_id?: string | null
          imported_at?: string
          origem_upload_id: string
          parcelas?: number | null
          school_id: string
          source_file: string
          source_kind?: string
          tipo_transacao?: string | null
          valor_bruto?: number | null
          valor_liquido?: number | null
          valor_taxa?: number | null
        }
        Update: {
          bandeira?: string | null
          created_at?: string | null
          data_transacao?: string | null
          external_id?: string | null
          gateway?: string | null
          id?: string
          import_id?: string | null
          imported_at?: string
          origem_upload_id?: string
          parcelas?: number | null
          school_id?: string
          source_file?: string
          source_kind?: string
          tipo_transacao?: string | null
          valor_bruto?: number | null
          valor_liquido?: number | null
          valor_taxa?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "lolli_gateway_fees_origem_upload_id_fkey"
            columns: ["origem_upload_id"]
            isOneToOne: false
            referencedRelation: "lolli_import_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lolli_gateway_fees_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      lolli_import_batches: {
        Row: {
          id: string
          imported_at: string
          last_sync: string | null
          manifest: NonNullable<Json>
          school_id: string
          source_company: NonNullable<Json>
          source_file: string
          source_kind: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          imported_at?: string
          last_sync?: string | null
          manifest?: NonNullable<Json>
          school_id: string
          source_company?: NonNullable<Json>
          source_file: string
          source_kind?: string
        }
        Update: {
          id?: string
          imported_at?: string
          last_sync?: string | null
          manifest?: NonNullable<Json>
          school_id?: string
          source_company?: NonNullable<Json>
          source_file?: string
          source_kind?: string
        }
        Relationships: [
          {
            foreignKeyName: "lolli_import_batches_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      lolli_import_templates: {
        Row: {
          created_at: string | null
          id: string
          imported_at: string
          mapeamento: Json | null
          nome: string | null
          origem_upload_id: string
          school_id: string
          source_file: string
          source_kind: string
          tipo: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id: string
          imported_at?: string
          mapeamento?: Json | null
          nome?: string | null
          origem_upload_id: string
          school_id: string
          source_file: string
          source_kind?: string
          tipo?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string
          imported_at?: string
          mapeamento?: Json | null
          nome?: string | null
          origem_upload_id?: string
          school_id?: string
          source_file?: string
          source_kind?: string
          tipo?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "lolli_import_templates_origem_upload_id_fkey"
            columns: ["origem_upload_id"]
            isOneToOne: false
            referencedRelation: "lolli_import_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lolli_import_templates_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      lolli_impostos_manuais: {
        Row: {
          created_at: string | null
          id: string
          imported_at: string
          mes: string | null
          observacao: string | null
          origem_upload_id: string
          school_id: string
          source_file: string
          source_kind: string
          updated_at: string | null
          valor: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id: string
          imported_at?: string
          mes?: string | null
          observacao?: string | null
          origem_upload_id: string
          school_id: string
          source_file: string
          source_kind?: string
          updated_at?: string | null
          valor?: number | null
        }
        Update: {
          created_at?: string | null
          id?: string
          imported_at?: string
          mes?: string | null
          observacao?: string | null
          origem_upload_id?: string
          school_id?: string
          source_file?: string
          source_kind?: string
          updated_at?: string | null
          valor?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "lolli_impostos_manuais_origem_upload_id_fkey"
            columns: ["origem_upload_id"]
            isOneToOne: false
            referencedRelation: "lolli_import_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lolli_impostos_manuais_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      lolli_issue_comments: {
        Row: {
          anexo_path: string | null
          autor_nome: string | null
          created_at: string | null
          id: string
          imported_at: string
          origem_upload_id: string
          school_id: string
          source_file: string
          source_kind: string
          texto: string | null
          transaction_id: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          anexo_path?: string | null
          autor_nome?: string | null
          created_at?: string | null
          id: string
          imported_at?: string
          origem_upload_id: string
          school_id: string
          source_file: string
          source_kind?: string
          texto?: string | null
          transaction_id?: string | null
          user_id?: string | null
        }
        Update: {
          anexo_path?: string | null
          autor_nome?: string | null
          created_at?: string | null
          id?: string
          imported_at?: string
          origem_upload_id?: string
          school_id?: string
          source_file?: string
          source_kind?: string
          texto?: string | null
          transaction_id?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "lolli_issue_comments_origem_upload_id_fkey"
            columns: ["origem_upload_id"]
            isOneToOne: false
            referencedRelation: "lolli_import_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lolli_issue_comments_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      lolli_manual_revenues: {
        Row: {
          canal: string | null
          created_at: string | null
          created_by: string | null
          data: string | null
          id: string
          imported_at: string
          observacao: string | null
          origem_upload_id: string
          school_id: string
          source_file: string
          source_kind: string
          updated_at: string | null
          valor: number | null
          vendedor: string | null
        }
        ComputedFields: never
        Insert: {
          canal?: string | null
          created_at?: string | null
          created_by?: string | null
          data?: string | null
          id: string
          imported_at?: string
          observacao?: string | null
          origem_upload_id: string
          school_id: string
          source_file: string
          source_kind?: string
          updated_at?: string | null
          valor?: number | null
          vendedor?: string | null
        }
        Update: {
          canal?: string | null
          created_at?: string | null
          created_by?: string | null
          data?: string | null
          id?: string
          imported_at?: string
          observacao?: string | null
          origem_upload_id?: string
          school_id?: string
          source_file?: string
          source_kind?: string
          updated_at?: string | null
          valor?: number | null
          vendedor?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "lolli_manual_revenues_origem_upload_id_fkey"
            columns: ["origem_upload_id"]
            isOneToOne: false
            referencedRelation: "lolli_import_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lolli_manual_revenues_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      lolli_marketing_spend: {
        Row: {
          campanha: string | null
          compras: number | null
          created_at: string | null
          data_mkt: string | null
          id: string
          import_id: string | null
          imported_at: string
          investimento: number | null
          observacoes: string | null
          origem_upload_id: string
          plataforma: string | null
          receita_atribuida: number | null
          school_id: string
          source_file: string
          source_kind: string
        }
        ComputedFields: never
        Insert: {
          campanha?: string | null
          compras?: number | null
          created_at?: string | null
          data_mkt?: string | null
          id: string
          import_id?: string | null
          imported_at?: string
          investimento?: number | null
          observacoes?: string | null
          origem_upload_id: string
          plataforma?: string | null
          receita_atribuida?: number | null
          school_id: string
          source_file: string
          source_kind?: string
        }
        Update: {
          campanha?: string | null
          compras?: number | null
          created_at?: string | null
          data_mkt?: string | null
          id?: string
          import_id?: string | null
          imported_at?: string
          investimento?: number | null
          observacoes?: string | null
          origem_upload_id?: string
          plataforma?: string | null
          receita_atribuida?: number | null
          school_id?: string
          source_file?: string
          source_kind?: string
        }
        Relationships: [
          {
            foreignKeyName: "lolli_marketing_spend_origem_upload_id_fkey"
            columns: ["origem_upload_id"]
            isOneToOne: false
            referencedRelation: "lolli_import_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lolli_marketing_spend_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      lolli_olist_ignored_pedidos: {
        Row: {
          created_at: string | null
          id: string
          imported_at: string
          motivo: string | null
          olist_pedido_id: string | null
          origem_upload_id: string
          school_id: string
          source_file: string
          source_kind: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          imported_at?: string
          motivo?: string | null
          olist_pedido_id?: string | null
          origem_upload_id: string
          school_id: string
          source_file: string
          source_kind?: string
        }
        Update: {
          created_at?: string | null
          id?: string
          imported_at?: string
          motivo?: string | null
          olist_pedido_id?: string | null
          origem_upload_id?: string
          school_id?: string
          source_file?: string
          source_kind?: string
        }
        Relationships: [
          {
            foreignKeyName: "lolli_olist_ignored_pedidos_origem_upload_id_fkey"
            columns: ["origem_upload_id"]
            isOneToOne: false
            referencedRelation: "lolli_import_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lolli_olist_ignored_pedidos_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      lolli_product_costs: {
        Row: {
          created_at: string | null
          custo: number | null
          id: string
          imported_at: string
          observacoes: string | null
          origem_upload_id: string
          product_id: string | null
          school_id: string
          source_file: string
          source_kind: string
          vigencia_inicio: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          custo?: number | null
          id: string
          imported_at?: string
          observacoes?: string | null
          origem_upload_id: string
          product_id?: string | null
          school_id: string
          source_file: string
          source_kind?: string
          vigencia_inicio?: string | null
        }
        Update: {
          created_at?: string | null
          custo?: number | null
          id?: string
          imported_at?: string
          observacoes?: string | null
          origem_upload_id?: string
          product_id?: string | null
          school_id?: string
          source_file?: string
          source_kind?: string
          vigencia_inicio?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "lolli_product_costs_origem_upload_id_fkey"
            columns: ["origem_upload_id"]
            isOneToOne: false
            referencedRelation: "lolli_import_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lolli_product_costs_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      lolli_products: {
        Row: {
          created_at: string | null
          id: string
          imported_at: string
          nome: string | null
          origem_upload_id: string
          preco_lista: number | null
          preco_lista_sync: string | null
          school_id: string
          sku: string | null
          source_file: string
          source_kind: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id: string
          imported_at?: string
          nome?: string | null
          origem_upload_id: string
          preco_lista?: number | null
          preco_lista_sync?: string | null
          school_id: string
          sku?: string | null
          source_file: string
          source_kind?: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string
          imported_at?: string
          nome?: string | null
          origem_upload_id?: string
          preco_lista?: number | null
          preco_lista_sync?: string | null
          school_id?: string
          sku?: string | null
          source_file?: string
          source_kind?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "lolli_products_origem_upload_id_fkey"
            columns: ["origem_upload_id"]
            isOneToOne: false
            referencedRelation: "lolli_import_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lolli_products_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      lolli_sales: {
        Row: {
          canal: string | null
          cliente: string | null
          codigo_rastreio: string | null
          created_at: string | null
          data_envio: string | null
          data_faturamento: string | null
          data_venda: string | null
          desconto: number | null
          external_id: string | null
          forma_pagamento: string | null
          frete_cobrado: number | null
          frete_empresa: number | null
          id: string
          import_id: string | null
          imported_at: string
          marketplace: string | null
          numero_ecommerce: string | null
          olist_pedido_id: string | null
          origem_upload_id: string
          pagamentos_detalhe: Json | null
          plataforma: string | null
          produto: string | null
          provisorio: boolean | null
          quantidade: number | null
          school_id: string
          sku: string | null
          source_file: string
          source_kind: string
          status: string | null
          taxa_marketplace: number | null
          valor_bruto: number | null
          valor_liquido: number | null
          vendedor: string | null
        }
        ComputedFields: never
        Insert: {
          canal?: string | null
          cliente?: string | null
          codigo_rastreio?: string | null
          created_at?: string | null
          data_envio?: string | null
          data_faturamento?: string | null
          data_venda?: string | null
          desconto?: number | null
          external_id?: string | null
          forma_pagamento?: string | null
          frete_cobrado?: number | null
          frete_empresa?: number | null
          id: string
          import_id?: string | null
          imported_at?: string
          marketplace?: string | null
          numero_ecommerce?: string | null
          olist_pedido_id?: string | null
          origem_upload_id: string
          pagamentos_detalhe?: Json | null
          plataforma?: string | null
          produto?: string | null
          provisorio?: boolean | null
          quantidade?: number | null
          school_id: string
          sku?: string | null
          source_file: string
          source_kind?: string
          status?: string | null
          taxa_marketplace?: number | null
          valor_bruto?: number | null
          valor_liquido?: number | null
          vendedor?: string | null
        }
        Update: {
          canal?: string | null
          cliente?: string | null
          codigo_rastreio?: string | null
          created_at?: string | null
          data_envio?: string | null
          data_faturamento?: string | null
          data_venda?: string | null
          desconto?: number | null
          external_id?: string | null
          forma_pagamento?: string | null
          frete_cobrado?: number | null
          frete_empresa?: number | null
          id?: string
          import_id?: string | null
          imported_at?: string
          marketplace?: string | null
          numero_ecommerce?: string | null
          olist_pedido_id?: string | null
          origem_upload_id?: string
          pagamentos_detalhe?: Json | null
          plataforma?: string | null
          produto?: string | null
          provisorio?: boolean | null
          quantidade?: number | null
          school_id?: string
          sku?: string | null
          source_file?: string
          source_kind?: string
          status?: string | null
          taxa_marketplace?: number | null
          valor_bruto?: number | null
          valor_liquido?: number | null
          vendedor?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "lolli_sales_origem_upload_id_fkey"
            columns: ["origem_upload_id"]
            isOneToOne: false
            referencedRelation: "lolli_import_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lolli_sales_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      lolli_sync_runs: {
        Row: {
          batch_id: string | null
          erro: string | null
          finished_at: string | null
          id: string
          origem: string
          pedidos_atualizados: number
          pedidos_novos: number
          restantes: number
          school_id: string
          started_at: string
          status: string
        }
        ComputedFields: never
        Insert: {
          batch_id?: string | null
          erro?: string | null
          finished_at?: string | null
          id?: string
          origem?: string
          pedidos_atualizados?: number
          pedidos_novos?: number
          restantes?: number
          school_id: string
          started_at?: string
          status?: string
        }
        Update: {
          batch_id?: string | null
          erro?: string | null
          finished_at?: string | null
          id?: string
          origem?: string
          pedidos_atualizados?: number
          pedidos_novos?: number
          restantes?: number
          school_id?: string
          started_at?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "lolli_sync_runs_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "lolli_import_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lolli_sync_runs_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      management_activity_history: {
        Row: {
          action: string
          changed_at: string
          changed_by: string | null
          entity_id: string
          entity_type: string
          id: string
          month: string | null
          new_data: Json | null
          old_data: Json | null
          school_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          changed_at?: string
          changed_by?: string | null
          entity_id: string
          entity_type: string
          id?: string
          month?: string | null
          new_data?: Json | null
          old_data?: Json | null
          school_id: string
        }
        Update: {
          action?: string
          changed_at?: string
          changed_by?: string | null
          entity_id?: string
          entity_type?: string
          id?: string
          month?: string | null
          new_data?: Json | null
          old_data?: Json | null
          school_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "management_activity_history_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      management_responsible_display_names: {
        Row: {
          created_at: string
          display_name: string
          updated_at: string
          updated_by: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          display_name: string
          updated_at?: string
          updated_by: string
          user_id: string
        }
        Update: {
          created_at?: string
          display_name?: string
          updated_at?: string
          updated_by?: string
          user_id?: string
        }
        Relationships: []
      }
      mgmt_task_comments: {
        Row: {
          body: string
          created_at: string
          id: string
          task_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          id?: string
          task_id: string
          user_id?: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          task_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "mgmt_task_comments_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "mgmt_tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      mgmt_tasks: {
        Row: {
          assignee_id: string
          completed_at: string | null
          created_at: string
          created_by: string
          description: string | null
          due_date: string | null
          id: string
          school_id: string | null
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assignee_id: string
          completed_at?: string | null
          created_at?: string
          created_by?: string
          description?: string | null
          due_date?: string | null
          id?: string
          school_id?: string | null
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          assignee_id?: string
          completed_at?: string | null
          created_at?: string
          created_by?: string
          description?: string | null
          due_date?: string | null
          id?: string
          school_id?: string | null
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "mgmt_tasks_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      mgmt_weekly_reminders: {
        Row: {
          active: boolean
          assignee_id: string
          categoria_ids: number[]
          categoria_nomes: string[]
          created_at: string
          created_by: string
          id: string
          label_a: string
          label_b: string
          last_week_start: string | null
          school_id: string
          split_pct: number
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          assignee_id: string
          categoria_ids?: number[]
          categoria_nomes?: string[]
          created_at?: string
          created_by: string
          id?: string
          label_a?: string
          label_b?: string
          last_week_start?: string | null
          school_id: string
          split_pct?: number
          title: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          assignee_id?: string
          categoria_ids?: number[]
          categoria_nomes?: string[]
          created_at?: string
          created_by?: string
          id?: string
          label_a?: string
          label_b?: string
          last_week_start?: string | null
          school_id?: string
          split_pct?: number
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "mgmt_weekly_reminders_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      module_tabs: {
        Row: {
          created_at: string
          enabled: boolean
          id: string
          school_id: string
          tab_key: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          enabled?: boolean
          id?: string
          school_id: string
          tab_key: string
        }
        Update: {
          created_at?: string
          enabled?: boolean
          id?: string
          school_id?: string
          tab_key?: string
        }
        Relationships: []
      }
      monthly_closing_checklist: {
        Row: {
          completed_at: string | null
          completed_by: string | null
          created_at: string
          id: string
          label: string
          month: string
          note: string | null
          school_id: string
          source: string
          status: string
          step_key: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          completed_by?: string | null
          created_at?: string
          id?: string
          label: string
          month: string
          note?: string | null
          school_id: string
          source?: string
          status?: string
          step_key: string
          updated_at?: string
        }
        Update: {
          completed_at?: string | null
          completed_by?: string | null
          created_at?: string
          id?: string
          label?: string
          month?: string
          note?: string | null
          school_id?: string
          source?: string
          status?: string
          step_key?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "monthly_closing_checklist_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      monthly_closing_cycles: {
        Row: {
          created_at: string
          id: string
          internal_notes: string | null
          month: string
          next_action: string | null
          review_complete: boolean
          school_id: string
          updated_at: string
          updated_by: string | null
          waiting_for_client: boolean
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          internal_notes?: string | null
          month: string
          next_action?: string | null
          review_complete?: boolean
          school_id: string
          updated_at?: string
          updated_by?: string | null
          waiting_for_client?: boolean
        }
        Update: {
          created_at?: string
          id?: string
          internal_notes?: string | null
          month?: string
          next_action?: string | null
          review_complete?: boolean
          school_id?: string
          updated_at?: string
          updated_by?: string | null
          waiting_for_client?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "monthly_closing_cycles_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      monthly_integral_revenue: {
        Row: {
          id: string
          month: string
          school_id: string
          updated_at: string
          updated_by: string | null
          valor: number
        }
        ComputedFields: never
        Insert: {
          id?: string
          month: string
          school_id: string
          updated_at?: string
          updated_by?: string | null
          valor: number
        }
        Update: {
          id?: string
          month?: string
          school_id?: string
          updated_at?: string
          updated_by?: string | null
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "monthly_integral_revenue_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      monthly_report_analyses: {
        Row: {
          content: string
          edited_by: string | null
          generated_at: string | null
          id: string
          kind: string
          month: string
          school_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          content?: string
          edited_by?: string | null
          generated_at?: string | null
          id?: string
          kind?: string
          month: string
          school_id: string
          updated_at?: string
        }
        Update: {
          content?: string
          edited_by?: string | null
          generated_at?: string | null
          id?: string
          kind?: string
          month?: string
          school_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "monthly_report_analyses_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      monthly_revenue: {
        Row: {
          created_at: string
          id: string
          month: string
          school_id: string
          value: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          month: string
          school_id: string
          value?: number
        }
        Update: {
          created_at?: string
          id?: string
          month?: string
          school_id?: string
          value?: number
        }
        Relationships: []
      }
      payable_acknowledgements: {
        Row: {
          acknowledged_at: string
          acknowledged_by: string | null
          bank_transaction_id: string | null
          due_date: string
          entry_id: string
          excluir_previsao: boolean
          id: string
          kind: string
          note: string | null
          school_id: string
        }
        ComputedFields: never
        Insert: {
          acknowledged_at?: string
          acknowledged_by?: string | null
          bank_transaction_id?: string | null
          due_date: string
          entry_id: string
          excluir_previsao?: boolean
          id?: string
          kind?: string
          note?: string | null
          school_id: string
        }
        Update: {
          acknowledged_at?: string
          acknowledged_by?: string | null
          bank_transaction_id?: string | null
          due_date?: string
          entry_id?: string
          excluir_previsao?: boolean
          id?: string
          kind?: string
          note?: string | null
          school_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "payable_acknowledgements_bank_transaction_id_fkey"
            columns: ["bank_transaction_id"]
            isOneToOne: false
            referencedRelation: "bank_transactions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payable_acknowledgements_entry_id_fkey"
            columns: ["entry_id"]
            isOneToOne: false
            referencedRelation: "financial_entries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payable_acknowledgements_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_delay_rules: {
        Row: {
          created_at: string
          forma_cobranca: string
          id: string
          prazo: number
          school_id: string
          weekend_policy: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          forma_cobranca: string
          id?: string
          prazo?: number
          school_id: string
          weekend_policy?: string
        }
        Update: {
          created_at?: string
          forma_cobranca?: string
          id?: string
          prazo?: number
          school_id?: string
          weekend_policy?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_delay_rules_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      period_closure_snapshots: {
        Row: {
          closure_id: string | null
          created_at: string
          created_by: string | null
          despesas: number
          id: string
          module: string
          month: string
          operacoes_in: number
          operacoes_out: number
          por_tipo: NonNullable<Json>
          receitas: number
          resultado: number
          saldo_final: number
          saldo_inicial: number
          saldo_movimento: number
          school_id: string
        }
        ComputedFields: never
        Insert: {
          closure_id?: string | null
          created_at?: string
          created_by?: string | null
          despesas?: number
          id?: string
          module?: string
          month: string
          operacoes_in?: number
          operacoes_out?: number
          por_tipo?: NonNullable<Json>
          receitas?: number
          resultado?: number
          saldo_final?: number
          saldo_inicial?: number
          saldo_movimento?: number
          school_id: string
        }
        Update: {
          closure_id?: string | null
          created_at?: string
          created_by?: string | null
          despesas?: number
          id?: string
          module?: string
          month?: string
          operacoes_in?: number
          operacoes_out?: number
          por_tipo?: NonNullable<Json>
          receitas?: number
          resultado?: number
          saldo_final?: number
          saldo_inicial?: number
          saldo_movimento?: number
          school_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "period_closure_snapshots_closure_id_fkey"
            columns: ["closure_id"]
            isOneToOne: false
            referencedRelation: "period_closures"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "period_closure_snapshots_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      period_closures: {
        Row: {
          closed_at: string
          closed_by: string | null
          created_at: string
          id: string
          module: string
          month: string
          reopen_reason: string | null
          reopened_at: string | null
          reopened_by: string | null
          school_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          closed_at?: string
          closed_by?: string | null
          created_at?: string
          id?: string
          module?: string
          month: string
          reopen_reason?: string | null
          reopened_at?: string | null
          reopened_by?: string | null
          school_id: string
          status?: string
        }
        Update: {
          closed_at?: string
          closed_by?: string | null
          created_at?: string
          id?: string
          module?: string
          month?: string
          reopen_reason?: string | null
          reopened_at?: string | null
          reopened_by?: string | null
          school_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "period_closures_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      product_sales_monthly: {
        Row: {
          created_at: string
          id: string
          month: string
          produto: string
          quantidade: number
          ranking: string
          school_id: string
          valor: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          month: string
          produto: string
          quantidade?: number
          ranking?: string
          school_id: string
          valor?: number
        }
        Update: {
          created_at?: string
          id?: string
          month?: string
          produto?: string
          quantidade?: number
          ranking?: string
          school_id?: string
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "product_sales_monthly_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          admin_scope: string
          created_at: string
          email: string
          id: string
          school_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          admin_scope?: string
          created_at?: string
          email: string
          id?: string
          school_id?: string | null
          user_id: string
        }
        Update: {
          admin_scope?: string
          created_at?: string
          email?: string
          id?: string
          school_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      projection_notes: {
        Row: {
          created_at: string
          id: string
          month: string
          note: string
          school_id: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          month: string
          note?: string
          school_id: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          month?: string
          note?: string
          school_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "projection_notes_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      realized_entries: {
        Row: {
          complemento: string
          conta_codigo: string
          conta_id: string | null
          conta_nome: string
          created_at: string
          data: string
          descricao: string
          entity_id: string | null
          id: string
          origem_arquivo: string
          school_id: string
          tipo: string
          valor: number
        }
        ComputedFields: never
        Insert: {
          complemento?: string
          conta_codigo?: string
          conta_id?: string | null
          conta_nome?: string
          created_at?: string
          data: string
          descricao?: string
          entity_id?: string | null
          id?: string
          origem_arquivo?: string
          school_id: string
          tipo?: string
          valor?: number
        }
        Update: {
          complemento?: string
          conta_codigo?: string
          conta_id?: string | null
          conta_nome?: string
          created_at?: string
          data?: string
          descricao?: string
          entity_id?: string | null
          id?: string
          origem_arquivo?: string
          school_id?: string
          tipo?: string
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "realized_entries_conta_id_fkey"
            columns: ["conta_id"]
            isOneToOne: false
            referencedRelation: "chart_of_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "realized_entries_entity_id_fkey"
            columns: ["entity_id"]
            isOneToOne: false
            referencedRelation: "company_entities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "realized_entries_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      receipt_matches: {
        Row: {
          bank_total: number | null
          bank_transaction_id: string | null
          created_at: string
          created_by: string | null
          detalhe: NonNullable<Json>
          diferenca: number | null
          forecast_total: number | null
          id: string
          month: string
          school_id: string
          settlement_total: number | null
          status: string
        }
        ComputedFields: never
        Insert: {
          bank_total?: number | null
          bank_transaction_id?: string | null
          created_at?: string
          created_by?: string | null
          detalhe?: NonNullable<Json>
          diferenca?: number | null
          forecast_total?: number | null
          id?: string
          month: string
          school_id: string
          settlement_total?: number | null
          status: string
        }
        Update: {
          bank_total?: number | null
          bank_transaction_id?: string | null
          created_at?: string
          created_by?: string | null
          detalhe?: NonNullable<Json>
          diferenca?: number | null
          forecast_total?: number | null
          id?: string
          month?: string
          school_id?: string
          settlement_total?: number | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "receipt_matches_bank_transaction_id_fkey"
            columns: ["bank_transaction_id"]
            isOneToOne: false
            referencedRelation: "bank_transactions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "receipt_matches_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      receivable_categories: {
        Row: {
          active: boolean
          created_at: string
          icon_url: string | null
          id: string
          name: string
          school_id: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          icon_url?: string | null
          id?: string
          name: string
          school_id: string
          sort_order?: number
        }
        Update: {
          active?: boolean
          created_at?: string
          icon_url?: string | null
          id?: string
          name?: string
          school_id?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "receivable_categories_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      receivable_category_values: {
        Row: {
          category_id: string
          created_at: string
          id: string
          month: string
          school_id: string
          value: number
        }
        ComputedFields: never
        Insert: {
          category_id: string
          created_at?: string
          id?: string
          month: string
          school_id: string
          value?: number
        }
        Update: {
          category_id?: string
          created_at?: string
          id?: string
          month?: string
          school_id?: string
          value?: number
        }
        Relationships: [
          {
            foreignKeyName: "receivable_category_values_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "receivable_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "receivable_category_values_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      recon_justification_reasons: {
        Row: {
          ativo: boolean
          created_at: string
          id: string
          nome: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          created_at?: string
          id?: string
          nome: string
          sort_order?: number
        }
        Update: {
          ativo?: boolean
          created_at?: string
          id?: string
          nome?: string
          sort_order?: number
        }
        Relationships: []
      }
      renewal_change_requests: {
        Row: {
          created_at: string
          created_by: string | null
          description: string
          id: string
          resolution: string | null
          resolved_at: string | null
          school_id: string
          sheet_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          description: string
          id?: string
          resolution?: string | null
          resolved_at?: string | null
          school_id: string
          sheet_id: string
          status?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          description?: string
          id?: string
          resolution?: string | null
          resolved_at?: string | null
          school_id?: string
          sheet_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "renewal_change_requests_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "renewal_change_requests_sheet_id_fkey"
            columns: ["sheet_id"]
            isOneToOne: false
            referencedRelation: "renewal_sheets"
            referencedColumns: ["id"]
          },
        ]
      }
      renewal_deliveries: {
        Row: {
          channel: string
          created_at: string
          created_by: string | null
          id: string
          recipient: string
          school_id: string
          sent_at: string
          sheet_id: string
          version: number
        }
        ComputedFields: never
        Insert: {
          channel: string
          created_at?: string
          created_by?: string | null
          id?: string
          recipient: string
          school_id: string
          sent_at: string
          sheet_id: string
          version: number
        }
        Update: {
          channel?: string
          created_at?: string
          created_by?: string | null
          id?: string
          recipient?: string
          school_id?: string
          sent_at?: string
          sheet_id?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "renewal_deliveries_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "renewal_deliveries_sheet_id_fkey"
            columns: ["sheet_id"]
            isOneToOne: false
            referencedRelation: "renewal_sheets"
            referencedColumns: ["id"]
          },
        ]
      }
      renewal_imports: {
        Row: {
          created_at: string
          file_name: string
          id: string
          imported_by: string | null
          row_count: number
          school_id: string
          sheet_id: string
          source_key: string
          summary: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          file_name: string
          id?: string
          imported_by?: string | null
          row_count?: number
          school_id: string
          sheet_id: string
          source_key: string
          summary?: NonNullable<Json>
        }
        Update: {
          created_at?: string
          file_name?: string
          id?: string
          imported_by?: string | null
          row_count?: number
          school_id?: string
          sheet_id?: string
          source_key?: string
          summary?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "renewal_imports_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "renewal_imports_sheet_id_fkey"
            columns: ["sheet_id"]
            isOneToOne: false
            referencedRelation: "renewal_sheets"
            referencedColumns: ["id"]
          },
        ]
      }
      renewal_issues: {
        Row: {
          created_at: string
          detail: NonNullable<Json>
          id: string
          kind: string
          message: string
          resolved: boolean
          row_key: string | null
          school_id: string
          sheet_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          detail?: NonNullable<Json>
          id?: string
          kind: string
          message: string
          resolved?: boolean
          row_key?: string | null
          school_id: string
          sheet_id: string
        }
        Update: {
          created_at?: string
          detail?: NonNullable<Json>
          id?: string
          kind?: string
          message?: string
          resolved?: boolean
          row_key?: string | null
          school_id?: string
          sheet_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "renewal_issues_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "renewal_issues_sheet_id_fkey"
            columns: ["sheet_id"]
            isOneToOne: false
            referencedRelation: "renewal_sheets"
            referencedColumns: ["id"]
          },
        ]
      }
      renewal_rows: {
        Row: {
          conflicts: NonNullable<Json>
          id: string
          imported: NonNullable<Json>
          manual: boolean
          overrides: NonNullable<Json>
          row_key: string
          school_id: string
          sheet_id: string
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          conflicts?: NonNullable<Json>
          id?: string
          imported?: NonNullable<Json>
          manual?: boolean
          overrides?: NonNullable<Json>
          row_key: string
          school_id: string
          sheet_id: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          conflicts?: NonNullable<Json>
          id?: string
          imported?: NonNullable<Json>
          manual?: boolean
          overrides?: NonNullable<Json>
          row_key?: string
          school_id?: string
          sheet_id?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "renewal_rows_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "renewal_rows_sheet_id_fkey"
            columns: ["sheet_id"]
            isOneToOne: false
            referencedRelation: "renewal_sheets"
            referencedColumns: ["id"]
          },
        ]
      }
      renewal_settings: {
        Row: {
          include_material: boolean
          module_categories: string[]
          school_id: string
          separate_modalities: string[]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          include_material?: boolean
          module_categories?: string[]
          school_id: string
          separate_modalities?: string[]
          updated_at?: string
        }
        Update: {
          include_material?: boolean
          module_categories?: string[]
          school_id?: string
          separate_modalities?: string[]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "renewal_settings_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: true
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      renewal_sheets: {
        Row: {
          columns: NonNullable<Json>
          created_at: string
          current_version: number
          dirty: boolean
          id: string
          params: NonNullable<Json>
          period: string
          responsible_user_id: string | null
          school_id: string
          sent_version: number | null
          status: string
          template_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          columns?: NonNullable<Json>
          created_at?: string
          current_version?: number
          dirty?: boolean
          id?: string
          params?: NonNullable<Json>
          period: string
          responsible_user_id?: string | null
          school_id: string
          sent_version?: number | null
          status?: string
          template_id?: string | null
          updated_at?: string
        }
        Update: {
          columns?: NonNullable<Json>
          created_at?: string
          current_version?: number
          dirty?: boolean
          id?: string
          params?: NonNullable<Json>
          period?: string
          responsible_user_id?: string | null
          school_id?: string
          sent_version?: number | null
          status?: string
          template_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "renewal_sheets_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "renewal_sheets_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "renewal_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      renewal_sources: {
        Row: {
          created_at: string
          fields: NonNullable<Json>
          filters: string | null
          id: string
          key: string
          name: string
          purpose: string
          sponte_path: string | null
          validated: boolean
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          fields?: NonNullable<Json>
          filters?: string | null
          id?: string
          key: string
          name: string
          purpose?: string
          sponte_path?: string | null
          validated?: boolean
        }
        Update: {
          created_at?: string
          fields?: NonNullable<Json>
          filters?: string | null
          id?: string
          key?: string
          name?: string
          purpose?: string
          sponte_path?: string | null
          validated?: boolean
        }
        Relationships: []
      }
      renewal_templates: {
        Row: {
          approved: boolean
          created_at: string
          created_by: string | null
          id: string
          name: string
          school_id: string
          source_file: string | null
          structure: NonNullable<Json>
          version: number
        }
        ComputedFields: never
        Insert: {
          approved?: boolean
          created_at?: string
          created_by?: string | null
          id?: string
          name: string
          school_id: string
          source_file?: string | null
          structure?: NonNullable<Json>
          version: number
        }
        Update: {
          approved?: boolean
          created_at?: string
          created_by?: string | null
          id?: string
          name?: string
          school_id?: string
          source_file?: string | null
          structure?: NonNullable<Json>
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "renewal_templates_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      renewal_versions: {
        Row: {
          created_at: string
          created_by: string | null
          file_path: string | null
          id: string
          school_id: string
          sheet_id: string
          snapshot: NonNullable<Json>
          version: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          file_path?: string | null
          id?: string
          school_id: string
          sheet_id: string
          snapshot?: NonNullable<Json>
          version: number
        }
        Update: {
          created_at?: string
          created_by?: string | null
          file_path?: string | null
          id?: string
          school_id?: string
          sheet_id?: string
          snapshot?: NonNullable<Json>
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "renewal_versions_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "renewal_versions_sheet_id_fkey"
            columns: ["sheet_id"]
            isOneToOne: false
            referencedRelation: "renewal_sheets"
            referencedColumns: ["id"]
          },
        ]
      }
      report_deliveries: {
        Row: {
          channel: string | null
          created_at: string
          delivered_at: string
          delivered_by: string | null
          id: string
          month: string
          note: string | null
          school_id: string
        }
        ComputedFields: never
        Insert: {
          channel?: string | null
          created_at?: string
          delivered_at?: string
          delivered_by?: string | null
          id?: string
          month: string
          note?: string | null
          school_id: string
        }
        Update: {
          channel?: string | null
          created_at?: string
          delivered_at?: string
          delivered_by?: string | null
          id?: string
          month?: string
          note?: string | null
          school_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "report_deliveries_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      report_writing_guidelines: {
        Row: {
          content: string
          school_id: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          content?: string
          school_id: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          content?: string
          school_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "report_writing_guidelines_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: true
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      revenue_history_monthly: {
        Row: {
          id: string
          imported_at: string
          month: string
          school_id: string
          source_file: string | null
          source_kind: string
          updated_by: string | null
          value: number
        }
        ComputedFields: never
        Insert: {
          id?: string
          imported_at?: string
          month: string
          school_id: string
          source_file?: string | null
          source_kind?: string
          updated_by?: string | null
          value: number
        }
        Update: {
          id?: string
          imported_at?: string
          month?: string
          school_id?: string
          source_file?: string | null
          source_kind?: string
          updated_by?: string | null
          value?: number
        }
        Relationships: [
          {
            foreignKeyName: "revenue_history_monthly_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      sa_icons: {
        Row: {
          created_at: string
          file_url: string
          id: string
          is_global: boolean
          name: string
          school_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          file_url: string
          id?: string
          is_global?: boolean
          name: string
          school_id?: string | null
        }
        Update: {
          created_at?: string
          file_url?: string
          id?: string
          is_global?: boolean
          name?: string
          school_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "sa_icons_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      sales_analysis_channels: {
        Row: {
          active: boolean
          created_at: string
          id: string
          name: string
          school_id: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          id?: string
          name: string
          school_id: string
          sort_order?: number
        }
        Update: {
          active?: boolean
          created_at?: string
          id?: string
          name?: string
          school_id?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "sales_analysis_channels_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      sales_analysis_order_items: {
        Row: {
          created_at: string
          id: string
          order_id: string
          product_id: string | null
          product_name: string
          quantity: number
          unit_cost: number
          unit_price: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          order_id: string
          product_id?: string | null
          product_name?: string
          quantity?: number
          unit_cost?: number
          unit_price?: number
        }
        Update: {
          created_at?: string
          id?: string
          order_id?: string
          product_id?: string | null
          product_name?: string
          quantity?: number
          unit_cost?: number
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "sales_analysis_order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "sales_analysis_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_analysis_order_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "sales_analysis_products"
            referencedColumns: ["id"]
          },
        ]
      }
      sales_analysis_orders: {
        Row: {
          channel_id: string | null
          cost_total: number
          created_at: string
          customer_name: string
          fees: number
          gross_value: number
          id: string
          notes: string
          order_date: string
          payment_method_id: string | null
          school_id: string
          shipping: number
          shipping_paid_by_customer: boolean
          status: string
        }
        ComputedFields: never
        Insert: {
          channel_id?: string | null
          cost_total?: number
          created_at?: string
          customer_name?: string
          fees?: number
          gross_value?: number
          id?: string
          notes?: string
          order_date: string
          payment_method_id?: string | null
          school_id: string
          shipping?: number
          shipping_paid_by_customer?: boolean
          status?: string
        }
        Update: {
          channel_id?: string | null
          cost_total?: number
          created_at?: string
          customer_name?: string
          fees?: number
          gross_value?: number
          id?: string
          notes?: string
          order_date?: string
          payment_method_id?: string | null
          school_id?: string
          shipping?: number
          shipping_paid_by_customer?: boolean
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "sales_analysis_orders_channel_id_fkey"
            columns: ["channel_id"]
            isOneToOne: false
            referencedRelation: "sales_analysis_channels"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_analysis_orders_payment_method_id_fkey"
            columns: ["payment_method_id"]
            isOneToOne: false
            referencedRelation: "sales_analysis_payment_methods"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_analysis_orders_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      sales_analysis_payment_methods: {
        Row: {
          active: boolean
          created_at: string
          id: string
          name: string
          school_id: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          id?: string
          name: string
          school_id: string
          sort_order?: number
        }
        Update: {
          active?: boolean
          created_at?: string
          id?: string
          name?: string
          school_id?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "sales_analysis_payment_methods_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      sales_analysis_products: {
        Row: {
          active: boolean
          created_at: string
          default_cost: number
          icon_url: string | null
          id: string
          name: string
          school_id: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          default_cost?: number
          icon_url?: string | null
          id?: string
          name: string
          school_id: string
          sort_order?: number
        }
        Update: {
          active?: boolean
          created_at?: string
          default_cost?: number
          icon_url?: string | null
          id?: string
          name?: string
          school_id?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "sales_analysis_products_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      sales_card_brands: {
        Row: {
          created_at: string
          icon_url: string | null
          id: string
          name: string
          school_id: string | null
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          icon_url?: string | null
          id?: string
          name: string
          school_id?: string | null
          sort_order?: number
        }
        Update: {
          created_at?: string
          icon_url?: string | null
          id?: string
          name?: string
          school_id?: string | null
          sort_order?: number
        }
        Relationships: []
      }
      sales_custom_charts: {
        Row: {
          chart_type: string
          created_at: string
          group_by: string
          id: string
          metric: string
          school_id: string
          sort_order: number
          source: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          chart_type?: string
          created_at?: string
          group_by?: string
          id?: string
          metric?: string
          school_id: string
          sort_order?: number
          source?: string
          title?: string
          updated_at?: string
        }
        Update: {
          chart_type?: string
          created_at?: string
          group_by?: string
          id?: string
          metric?: string
          school_id?: string
          sort_order?: number
          source?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "sales_custom_charts_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      sales_data: {
        Row: {
          brand_id: string | null
          created_at: string
          id: string
          method_key: string
          month: string
          school_id: string
          value: number
        }
        ComputedFields: never
        Insert: {
          brand_id?: string | null
          created_at?: string
          id?: string
          method_key: string
          month: string
          school_id: string
          value?: number
        }
        Update: {
          brand_id?: string | null
          created_at?: string
          id?: string
          method_key?: string
          month?: string
          school_id?: string
          value?: number
        }
        Relationships: []
      }
      sales_payment_methods: {
        Row: {
          created_at: string
          enabled: boolean
          id: string
          label: string
          method_key: string
          school_id: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          enabled?: boolean
          id?: string
          label: string
          method_key: string
          school_id: string
          sort_order?: number
        }
        Update: {
          created_at?: string
          enabled?: boolean
          id?: string
          label?: string
          method_key?: string
          school_id?: string
          sort_order?: number
        }
        Relationships: []
      }
      school_aliases: {
        Row: {
          alias: string
          created_at: string
          created_by: string | null
          id: string
          normalized_alias: string | null
          school_id: string
        }
        ComputedFields: never
        Insert: {
          alias: string
          created_at?: string
          created_by?: string | null
          id?: string
          normalized_alias?: never
          school_id: string
        }
        Update: {
          alias?: string
          created_at?: string
          created_by?: string | null
          id?: string
          normalized_alias?: never
          school_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_aliases_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      school_closing_step_overrides: {
        Row: {
          created_at: string
          disabled: boolean
          id: string
          label: string | null
          school_id: string
          sort_order: number
          step_key: string
          template_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          disabled?: boolean
          id?: string
          label?: string | null
          school_id: string
          sort_order?: number
          step_key: string
          template_id?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          disabled?: boolean
          id?: string
          label?: string | null
          school_id?: string
          sort_order?: number
          step_key?: string
          template_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_closing_step_overrides_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_closing_step_overrides_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "closing_step_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      school_data_sources: {
        Row: {
          created_at: string
          daily_flow_source: string
          dashboard_source: string
          import_cut_month: string | null
          last_error: string | null
          last_synced_at: string | null
          opening_adjustment: number | null
          opening_balance: number | null
          school_id: string
          start_month: string
          status: string
          synced_through: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          daily_flow_source?: string
          dashboard_source?: string
          import_cut_month?: string | null
          last_error?: string | null
          last_synced_at?: string | null
          opening_adjustment?: number | null
          opening_balance?: number | null
          school_id: string
          start_month: string
          status?: string
          synced_through?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          daily_flow_source?: string
          dashboard_source?: string
          import_cut_month?: string | null
          last_error?: string | null
          last_synced_at?: string | null
          opening_adjustment?: number | null
          opening_balance?: number | null
          school_id?: string
          start_month?: string
          status?: string
          synced_through?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_data_sources_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: true
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      school_features: {
        Row: {
          created_at: string
          enabled: boolean
          feature_key: string
          id: string
          school_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          enabled?: boolean
          feature_key: string
          id?: string
          school_id: string
        }
        Update: {
          created_at?: string
          enabled?: boolean
          feature_key?: string
          id?: string
          school_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_features_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      school_kpis: {
        Row: {
          alunos_modalidade: number | null
          created_at: string
          evasao: number | null
          id: string
          inadimplencia: number | null
          lucratividade: number | null
          media_alunos_turma: number | null
          month: string
          school_id: string
        }
        ComputedFields: never
        Insert: {
          alunos_modalidade?: number | null
          created_at?: string
          evasao?: number | null
          id?: string
          inadimplencia?: number | null
          lucratividade?: number | null
          media_alunos_turma?: number | null
          month: string
          school_id: string
        }
        Update: {
          alunos_modalidade?: number | null
          created_at?: string
          evasao?: number | null
          id?: string
          inadimplencia?: number | null
          lucratividade?: number | null
          media_alunos_turma?: number | null
          month?: string
          school_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_kpis_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      school_management_settings: {
        Row: {
          closing_due_day: number
          created_at: string
          id: string
          is_active: boolean
          responsible_user_id: string | null
          school_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          closing_due_day?: number
          created_at?: string
          id?: string
          is_active?: boolean
          responsible_user_id?: string | null
          school_id: string
          updated_at?: string
        }
        Update: {
          closing_due_day?: number
          created_at?: string
          id?: string
          is_active?: boolean
          responsible_user_id?: string | null
          school_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_management_settings_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: true
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      school_profile: {
        Row: {
          bancos: string | null
          contatos: NonNullable<Json>
          dia_extrato: string | null
          observacoes: string | null
          school_id: string
          sistemas: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          bancos?: string | null
          contatos?: NonNullable<Json>
          dia_extrato?: string | null
          observacoes?: string | null
          school_id: string
          sistemas?: string | null
          updated_at?: string
        }
        Update: {
          bancos?: string | null
          contatos?: NonNullable<Json>
          dia_extrato?: string | null
          observacoes?: string | null
          school_id?: string
          sistemas?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_profile_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: true
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      schools: {
        Row: {
          allow_weekend_entries: boolean
          ativo: boolean
          created_at: string
          expense_detail_enabled: boolean
          expense_detail_label: string
          financial_model_template_id: string | null
          id: string
          inativado_em: string | null
          inativado_por: string | null
          nome: string
          restrita: boolean
          saldo_inicial: number
          saldo_inicial_data: string | null
        }
        ComputedFields: never
        Insert: {
          allow_weekend_entries?: boolean
          ativo?: boolean
          created_at?: string
          expense_detail_enabled?: boolean
          expense_detail_label?: string
          financial_model_template_id?: string | null
          id?: string
          inativado_em?: string | null
          inativado_por?: string | null
          nome: string
          restrita?: boolean
          saldo_inicial?: number
          saldo_inicial_data?: string | null
        }
        Update: {
          allow_weekend_entries?: boolean
          ativo?: boolean
          created_at?: string
          expense_detail_enabled?: boolean
          expense_detail_label?: string
          financial_model_template_id?: string | null
          id?: string
          inativado_em?: string | null
          inativado_por?: string | null
          nome?: string
          restrita?: boolean
          saldo_inicial?: number
          saldo_inicial_data?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "schools_financial_model_template_id_fkey"
            columns: ["financial_model_template_id"]
            isOneToOne: false
            referencedRelation: "financial_model_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      sicoob_description_backfill_stage: {
        Row: {
          data: string
          descricao: string
          tipo: string
          valor: number
        }
        ComputedFields: never
        Insert: {
          data: string
          descricao: string
          tipo: string
          valor: number
        }
        Update: {
          data?: string
          descricao?: string
          tipo?: string
          valor?: number
        }
        Relationships: []
      }
      simulation_adjustments: {
        Row: {
          created_at: string
          descricao: string
          id: string
          month: string
          school_id: string
          sort_order: number
          tipo: string
          updated_at: string
          valor: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          descricao?: string
          id?: string
          month: string
          school_id: string
          sort_order?: number
          tipo?: string
          updated_at?: string
          valor?: number
        }
        Update: {
          created_at?: string
          descricao?: string
          id?: string
          month?: string
          school_id?: string
          sort_order?: number
          tipo?: string
          updated_at?: string
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "simulation_adjustments_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      simulation_assumptions: {
        Row: {
          data: NonNullable<Json>
          id: string
          school_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          data?: NonNullable<Json>
          id?: string
          school_id: string
          updated_at?: string
        }
        Update: {
          data?: NonNullable<Json>
          id?: string
          school_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "simulation_assumptions_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: true
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      simulation_entries: {
        Row: {
          created_at: string
          id: string
          mes_inicio: string
          nome: string
          parcelas: number
          school_id: string
          sort_order: number
          updated_at: string
          valor: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          mes_inicio: string
          nome?: string
          parcelas?: number
          school_id: string
          sort_order?: number
          updated_at?: string
          valor?: number
        }
        Update: {
          created_at?: string
          id?: string
          mes_inicio?: string
          nome?: string
          parcelas?: number
          school_id?: string
          sort_order?: number
          updated_at?: string
          valor?: number
        }
        Relationships: []
      }
      simulation_monthly_quantities: {
        Row: {
          created_at: string
          id: string
          month: string
          parcelas: number
          product_id: string
          quantity: number
          school_id: string
          valor_unitario: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          month: string
          parcelas?: number
          product_id: string
          quantity?: number
          school_id: string
          valor_unitario?: number
        }
        Update: {
          created_at?: string
          id?: string
          month?: string
          parcelas?: number
          product_id?: string
          quantity?: number
          school_id?: string
          valor_unitario?: number
        }
        Relationships: [
          {
            foreignKeyName: "simulation_monthly_quantities_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "simulation_products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "simulation_monthly_quantities_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      simulation_products: {
        Row: {
          created_at: string
          id: string
          nome: string
          parcelas: number
          school_id: string
          sort_order: number
          updated_at: string
          valor_unitario: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          nome?: string
          parcelas?: number
          school_id: string
          sort_order?: number
          updated_at?: string
          valor_unitario?: number
        }
        Update: {
          created_at?: string
          id?: string
          nome?: string
          parcelas?: number
          school_id?: string
          sort_order?: number
          updated_at?: string
          valor_unitario?: number
        }
        Relationships: [
          {
            foreignKeyName: "simulation_products_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      team_activity_events: {
        Row: {
          created_at: string
          id: string
          kind: string
          ref: string | null
          school_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          kind: string
          ref?: string | null
          school_id?: string | null
          user_id?: string
        }
        Update: {
          created_at?: string
          id?: string
          kind?: string
          ref?: string | null
          school_id?: string | null
          user_id?: string
        }
        Relationships: []
      }
      team_alert_acks: {
        Row: {
          alert_key: string
          created_at: string
          dia: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          alert_key: string
          created_at?: string
          dia: string
          user_id?: string
        }
        Update: {
          alert_key?: string
          created_at?: string
          dia?: string
          user_id?: string
        }
        Relationships: []
      }
      team_alert_dismissals: {
        Row: {
          dia: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          dia: string
          user_id: string
        }
        Update: {
          dia?: string
          user_id?: string
        }
        Relationships: []
      }
      team_announcement_deadlines: {
        Row: {
          announcement_id: string
          data: string
          id: string
          ordem: number
          rotulo: string
        }
        ComputedFields: never
        Insert: {
          announcement_id: string
          data: string
          id?: string
          ordem?: number
          rotulo: string
        }
        Update: {
          announcement_id?: string
          data?: string
          id?: string
          ordem?: number
          rotulo?: string
        }
        Relationships: [
          {
            foreignKeyName: "team_announcement_deadlines_announcement_id_fkey"
            columns: ["announcement_id"]
            isOneToOne: false
            referencedRelation: "team_announcements"
            referencedColumns: ["id"]
          },
        ]
      }
      team_announcement_dismissals: {
        Row: {
          dia: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          dia: string
          user_id: string
        }
        Update: {
          dia?: string
          user_id?: string
        }
        Relationships: []
      }
      team_announcements: {
        Row: {
          ativo: boolean
          created_at: string
          created_by: string | null
          destinatarios: string[] | null
          id: string
          titulo: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          created_at?: string
          created_by?: string | null
          destinatarios?: string[] | null
          id?: string
          titulo?: string
        }
        Update: {
          ativo?: boolean
          created_at?: string
          created_by?: string | null
          destinatarios?: string[] | null
          id?: string
          titulo?: string
        }
        Relationships: []
      }
      team_benefit_month: {
        Row: {
          ausencias_override: NonNullable<Json>
          dias_uteis: number | null
          liquidos: NonNullable<Json>
          month: string
          updated_at: string
          vt_diario: number
        }
        ComputedFields: never
        Insert: {
          ausencias_override?: NonNullable<Json>
          dias_uteis?: number | null
          liquidos?: NonNullable<Json>
          month: string
          updated_at?: string
          vt_diario?: number
        }
        Update: {
          ausencias_override?: NonNullable<Json>
          dias_uteis?: number | null
          liquidos?: NonNullable<Json>
          month?: string
          updated_at?: string
          vt_diario?: number
        }
        Relationships: []
      }
      team_payroll_defaults: {
        Row: {
          chave_pix: string | null
          codigo_folha: number | null
          external_id: string
          nome_folha: string | null
          odonto: number | null
          recebe_vt: boolean
          updated_at: string
          vr: number | null
          vr_diario: number | null
          vt_cartao: boolean
        }
        ComputedFields: never
        Insert: {
          chave_pix?: string | null
          codigo_folha?: number | null
          external_id: string
          nome_folha?: string | null
          odonto?: number | null
          recebe_vt?: boolean
          updated_at?: string
          vr?: number | null
          vr_diario?: number | null
          vt_cartao?: boolean
        }
        Update: {
          chave_pix?: string | null
          codigo_folha?: number | null
          external_id?: string
          nome_folha?: string | null
          odonto?: number | null
          recebe_vt?: boolean
          updated_at?: string
          vr?: number | null
          vr_diario?: number | null
          vt_cartao?: boolean
        }
        Relationships: []
      }
      team_payroll_month: {
        Row: {
          external_id: string
          mes: string
          overrides: NonNullable<Json>
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          external_id: string
          mes: string
          overrides?: NonNullable<Json>
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          external_id?: string
          mes?: string
          overrides?: NonNullable<Json>
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      team_payroll_uploads: {
        Row: {
          competencia: string | null
          id: string
          ignored: NonNullable<Json>
          imported_at: string
          imported_by: string | null
          items: NonNullable<Json>
          kind: string
          mes: string
          source_file: string
        }
        ComputedFields: never
        Insert: {
          competencia?: string | null
          id?: string
          ignored?: NonNullable<Json>
          imported_at?: string
          imported_by?: string | null
          items?: NonNullable<Json>
          kind: string
          mes: string
          source_file: string
        }
        Update: {
          competencia?: string | null
          id?: string
          ignored?: NonNullable<Json>
          imported_at?: string
          imported_by?: string | null
          items?: NonNullable<Json>
          kind?: string
          mes?: string
          source_file?: string
        }
        Relationships: []
      }
      team_supervision: {
        Row: {
          created_at: string
          member_id: string
          supervisor_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          member_id: string
          supervisor_id: string
        }
        Update: {
          created_at?: string
          member_id?: string
          supervisor_id?: string
        }
        Relationships: []
      }
      team_time_daily: {
        Row: {
          dia: string
          employee_external_id: string
          horario_previsto: string | null
          horas_extras: string | null
          horas_trabalhadas: string | null
          id: string
          marcacoes: string[]
          ocorrencia: string | null
          primeira_marcacao: string | null
          situacao: string
          synced_at: string
          ultima_marcacao: string | null
        }
        ComputedFields: never
        Insert: {
          dia: string
          employee_external_id: string
          horario_previsto?: string | null
          horas_extras?: string | null
          horas_trabalhadas?: string | null
          id?: string
          marcacoes?: string[]
          ocorrencia?: string | null
          primeira_marcacao?: string | null
          situacao?: string
          synced_at?: string
          ultima_marcacao?: string | null
        }
        Update: {
          dia?: string
          employee_external_id?: string
          horario_previsto?: string | null
          horas_extras?: string | null
          horas_trabalhadas?: string | null
          id?: string
          marcacoes?: string[]
          ocorrencia?: string | null
          primeira_marcacao?: string | null
          situacao?: string
          synced_at?: string
          ultima_marcacao?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "team_time_daily_employee_external_id_fkey"
            columns: ["employee_external_id"]
            isOneToOne: false
            referencedRelation: "team_time_employees"
            referencedColumns: ["external_id"]
          },
        ]
      }
      team_time_daily_overrides: {
        Row: {
          batidas_corrigidas: string[] | null
          batidas_ignoradas: string[]
          dia: string
          employee_external_id: string
          tipo_ausencia: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          batidas_corrigidas?: string[] | null
          batidas_ignoradas?: string[]
          dia: string
          employee_external_id: string
          tipo_ausencia?: string | null
          updated_at?: string
        }
        Update: {
          batidas_corrigidas?: string[] | null
          batidas_ignoradas?: string[]
          dia?: string
          employee_external_id?: string
          tipo_ausencia?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "team_time_daily_overrides_employee_external_id_fkey"
            columns: ["employee_external_id"]
            isOneToOne: false
            referencedRelation: "team_time_employees"
            referencedColumns: ["external_id"]
          },
        ]
      }
      team_time_employees: {
        Row: {
          ativo: boolean
          cargo: string | null
          created_at: string
          departamento: string | null
          desligado_em: string | null
          external_id: string
          horario_override: string | null
          horario_previsto: string | null
          id: string
          matricula: string | null
          nome: string
          oculto: boolean
          oculto_em: string | null
          oculto_por: string | null
          synced_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          cargo?: string | null
          created_at?: string
          departamento?: string | null
          desligado_em?: string | null
          external_id: string
          horario_override?: string | null
          horario_previsto?: string | null
          id?: string
          matricula?: string | null
          nome: string
          oculto?: boolean
          oculto_em?: string | null
          oculto_por?: string | null
          synced_at?: string
          user_id?: string | null
        }
        Update: {
          ativo?: boolean
          cargo?: string | null
          created_at?: string
          departamento?: string | null
          desligado_em?: string | null
          external_id?: string
          horario_override?: string | null
          horario_previsto?: string | null
          id?: string
          matricula?: string | null
          nome?: string
          oculto?: boolean
          oculto_em?: string | null
          oculto_por?: string | null
          synced_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      team_time_hour_bank: {
        Row: {
          competencia: string
          employee_external_id: string
          id: string
          saldo: string | null
          saldo_minutos: number | null
          synced_at: string
        }
        ComputedFields: never
        Insert: {
          competencia: string
          employee_external_id: string
          id?: string
          saldo?: string | null
          saldo_minutos?: number | null
          synced_at?: string
        }
        Update: {
          competencia?: string
          employee_external_id?: string
          id?: string
          saldo?: string | null
          saldo_minutos?: number | null
          synced_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "team_time_hour_bank_employee_external_id_fkey"
            columns: ["employee_external_id"]
            isOneToOne: false
            referencedRelation: "team_time_employees"
            referencedColumns: ["external_id"]
          },
        ]
      }
      team_time_justifications: {
        Row: {
          created_at: string
          criado_por: string
          dia: string
          employee_external_id: string
          id: string
          motivo: string
          revisado_em: string | null
          revisado_por: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          criado_por?: string
          dia: string
          employee_external_id: string
          id?: string
          motivo: string
          revisado_em?: string | null
          revisado_por?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          criado_por?: string
          dia?: string
          employee_external_id?: string
          id?: string
          motivo?: string
          revisado_em?: string | null
          revisado_por?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      team_time_occurrences: {
        Row: {
          descricao: string | null
          dia: string
          employee_external_id: string
          external_key: string
          id: string
          origem: string
          synced_at: string
          tipo: string
        }
        ComputedFields: never
        Insert: {
          descricao?: string | null
          dia: string
          employee_external_id: string
          external_key: string
          id?: string
          origem?: string
          synced_at?: string
          tipo: string
        }
        Update: {
          descricao?: string | null
          dia?: string
          employee_external_id?: string
          external_key?: string
          id?: string
          origem?: string
          synced_at?: string
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "team_time_occurrences_employee_external_id_fkey"
            columns: ["employee_external_id"]
            isOneToOne: false
            referencedRelation: "team_time_employees"
            referencedColumns: ["external_id"]
          },
        ]
      }
      team_time_settings: {
        Row: {
          auto_sync_enabled: boolean
          id: boolean
          sync_interval_minutes: number
          updated_at: string
          work_end: string
          work_start: string
        }
        ComputedFields: never
        Insert: {
          auto_sync_enabled?: boolean
          id?: boolean
          sync_interval_minutes?: number
          updated_at?: string
          work_end?: string
          work_start?: string
        }
        Update: {
          auto_sync_enabled?: boolean
          id?: boolean
          sync_interval_minutes?: number
          updated_at?: string
          work_end?: string
          work_start?: string
        }
        Relationships: []
      }
      team_time_sync_errors: {
        Row: {
          created_at: string
          endpoint: string | null
          http_status: number | null
          id: string
          message: string
          run_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          endpoint?: string | null
          http_status?: number | null
          id?: string
          message: string
          run_id?: string | null
        }
        Update: {
          created_at?: string
          endpoint?: string | null
          http_status?: number | null
          id?: string
          message?: string
          run_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "team_time_sync_errors_run_id_fkey"
            columns: ["run_id"]
            isOneToOne: false
            referencedRelation: "team_time_sync_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      team_time_sync_runs: {
        Row: {
          counts: NonNullable<Json>
          finished_at: string | null
          id: string
          message: string | null
          reference_date: string | null
          requested_by: string | null
          started_at: string
          status: string
          trigger: string
        }
        ComputedFields: never
        Insert: {
          counts?: NonNullable<Json>
          finished_at?: string | null
          id?: string
          message?: string | null
          reference_date?: string | null
          requested_by?: string | null
          started_at?: string
          status?: string
          trigger?: string
        }
        Update: {
          counts?: NonNullable<Json>
          finished_at?: string | null
          id?: string
          message?: string | null
          reference_date?: string | null
          requested_by?: string | null
          started_at?: string
          status?: string
          trigger?: string
        }
        Relationships: []
      }
      upload_records: {
        Row: {
          file_name: string
          id: string
          record_count: number
          school_id: string
          tipo: string
          uploaded_at: string
        }
        ComputedFields: never
        Insert: {
          file_name: string
          id?: string
          record_count?: number
          school_id: string
          tipo: string
          uploaded_at?: string
        }
        Update: {
          file_name?: string
          id?: string
          record_count?: number
          school_id?: string
          tipo?: string
          uploaded_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "upload_records_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      user_access_changes: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          id: string
          school_id: string | null
          target_user_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          id?: string
          school_id?: string | null
          target_user_id?: string | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          id?: string
          school_id?: string | null
          target_user_id?: string | null
        }
        Relationships: []
      }
      user_permissions: {
        Row: {
          granted_at: string
          permission: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          granted_at?: string
          permission: string
          user_id: string
        }
        Update: {
          granted_at?: string
          permission?: string
          user_id?: string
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
      user_schools: {
        Row: {
          created_at: string
          id: string
          school_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          school_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          school_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_schools_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      _access_can: { Args: { _school: string }; Returns: boolean }
      _card_refresh_coverage: { Args: { _school: string }; Returns: number }
      _card_sync_deposit_status: {
        Args: { _school: string }
        Returns: undefined
      }
      _card_team_ok: { Args: { _school: string }; Returns: boolean }
      _refresh_report_progress: {
        Args: { _month: string; _school_id: string }
        Returns: number
      }
      acquirer_get_token: { Args: { _conn: string }; Returns: string }
      acquirer_set_token: {
        Args: { _conn: string; _kind: string; _token: string }
        Returns: undefined
      }
      admin_manages_school: { Args: { _school_id: string }; Returns: boolean }
      archive_access_entry: {
        Args: { _archive: boolean; _id: string }
        Returns: undefined
      }
      bank_account_identity_shared: {
        Args: { _account: string }
        Returns: boolean
      }
      bank_api_check_cron: { Args: { _token: string }; Returns: boolean }
      bank_api_get_credentials: {
        Args: { _conn: string }
        Returns: {
          cert: string
          client_id: string
          client_secret: string
          key: string
        }[]
      }
      bank_api_set_credentials: {
        Args: {
          _cert: string
          _cert_expires: string
          _client_id: string
          _client_secret: string
          _conn: string
          _key: string
        }
        Returns: undefined
      }
      bank_identity_cmp_bank: {
        Args: { _file: string; _reg: string }
        Returns: string
      }
      bank_identity_cmp_num: {
        Args: { _file: string; _reg: string }
        Returns: string
      }
      bank_identity_file_code: { Args: { _v: string }; Returns: string }
      bank_identity_norm: { Args: { v: string }; Returns: string }
      bank_identity_owner: {
        Args: {
          _account: string
          _bank: string
          _branch: string
          _number: string
          _school: string
        }
        Returns: {
          account_id: string
          account_name: string
          same_school: boolean
          school_name: string
        }[]
      }
      bank_import_allowed: {
        Args: { _account: string; _school: string }
        Returns: boolean
      }
      bank_import_guard_enforced: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      bank_learn_account_identity: {
        Args: {
          _account: string
          _bank: string
          _branch: string
          _number: string
          _user: string
        }
        Returns: boolean
      }
      bank_registered_code: {
        Args: { _bank: string; _code?: string }
        Returns: string
      }
      bank_replace_provisional_charges: {
        Args: { _account: string; _file_charges?: Json; _import: string }
        Returns: number
      }
      bank_replace_superseded_scheduled: {
        Args: { _account: string; _file_rows: Json; _import: string }
        Returns: number
      }
      bank_tx_auto_recon_eligible: {
        Args: {
          _desc: string
          _forecast: boolean
          _item: string
          _mk: string
          _pair: string
          _school: string
          _tipo: string
        }
        Returns: boolean
      }
      can_manage_collaborator: { Args: { _user_id: string }; Returns: boolean }
      can_manage_collaborators: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      can_manage_team_time: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      can_oversee_team: { Args: Record<PropertyKey, never>; Returns: boolean }
      can_see_school: { Args: { _school_id: string }; Returns: boolean }
      can_use_mgmt_tasks: { Args: Record<PropertyKey, never>; Returns: boolean }
      can_view_client_logins: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      can_view_team_time: { Args: Record<PropertyKey, never>; Returns: boolean }
      card_coverage_summary: {
        Args: { _school: string }
        Returns: {
          cards_open: number
          cards_total: number
          cards_unjustified: number
          diferenca: number
          group_id: string
          nivel: string
          open_valor: number
          sem_planilha: boolean
          sobra_banco: number
          sobra_planilha: number
          transaction_id: string
        }[]
      }
      card_date: { Args: { _j: Json }; Returns: string }
      card_deposit_acquirer: { Args: { _d: string }; Returns: string }
      card_deposit_detail: {
        Args: { _data: string; _descricao: string; _school: string }
        Returns: {
          diff: number
          sent_at: string
          status: string
        }[]
      }
      card_group_cards: {
        Args: { _day?: string; _group: string; _school: string }
        Returns: {
          bandeira: string
          bruto: number
          categoria: string
          data_pagamento: string
          data_venda: string
          forma: string
          id: string
          liquido: number
          note: string
          nsu: string
          parcela: string
          precisa_baixa: boolean
          reason_id: string
          settled_at: string
          settled_by_email: string
          situacao: string
          status: string
          terminal: string
        }[]
      }
      card_import_add_warning: {
        Args: { _import: string; _message: string }
        Returns: undefined
      }
      card_like: { Args: { _d: string }; Returns: boolean }
      card_lot_active: {
        Args: { _data: string; _recon_source: string; _recon_status: string }
        Returns: boolean
      }
      card_lot_availability: {
        Args: { _from: string; _school: string; _until: string }
        Returns: {
          eligible_rows: number
          linked_rows: number
          open_status_rows: number
          sheet_rows: number
          unsupported_rows: number
        }[]
      }
      card_merchant_check: {
        Args: { _adquirente: string; _codes: Json; _school: string }
        Returns: {
          other_school: string
          status: string
          tipo: string
          valor: string
        }[]
      }
      card_merchant_codes: {
        Args: { _adq: string; _raw: Json }
        Returns: {
          tipo: string
          valor: string
        }[]
      }
      card_money: { Args: { _j: Json }; Returns: number }
      card_norm_key: { Args: { _k: string }; Returns: string }
      card_pending_cards: {
        Args: { _school: string; _until: string }
        Returns: {
          account_id: string
          account_name: string
          adquirente: string
          bandeira: string
          bruto: number
          categoria: string
          data_pagamento: string
          data_venda: string
          deposit_date: string
          deposit_id: string
          final_cartao: string
          forma: string
          group_id: string
          id: string
          liquido: number
          lot_cards: number
          lot_open: number
          lot_settled: number
          lot_total: number
          note: string
          nsu: string
          parcela: string
          precisa_baixa: boolean
          reason_id: string
          settled_at: string
          settled_by_email: string
          situacao: string
          status: string
          terminal: string
        }[]
      }
      card_raw_get: { Args: { _key: string; _raw: Json }; Returns: Json }
      card_recon_start: { Args: Record<PropertyKey, never>; Returns: string }
      card_refresh_coverage: { Args: { _school: string }; Returns: number }
      card_row_paid: {
        Args: { _pagamento: string; _situacao: string }
        Returns: boolean
      }
      card_settle: {
        Args: {
          _action: string
          _note?: string
          _reason?: string
          _row_ids: string[]
          _school: string
        }
        Returns: number
      }
      card_settle_required_from: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      card_sheets_required: {
        Args: { _day: string; _school: string }
        Returns: {
          adquirente: string
          sent: boolean
        }[]
      }
      card_text: { Args: { _j: Json }; Returns: string }
      client_pending_outflows: {
        Args: { _school_id: string }
        Returns: {
          categoria_texto: string
          conta: string
          data: string
          descricao: string
          id: string
          note_updated_at: string
          observacao: string
          tipo: string
          valor: number
        }[]
      }
      client_pending_outflows_enabled: {
        Args: { _school_id: string }
        Returns: boolean
      }
      client_pending_types: { Args: { _school_id: string }; Returns: string[] }
      close_recon_day: {
        Args: { _day: string; _school_id: string }
        Returns: {
          account_name: string
          data: string
          descricao: string
          ok: boolean
          tipo: string
          transaction_id: string
          valor: number
        }[]
      }
      commit_verified_bank_import: {
        Args: {
          _account: string
          _identity: Json
          _links: Json
          _meta: Json
          _rows: Json
          _school: string
          _user: string
        }
        Returns: string
      }
      create_partner_cheque_pair: {
        Args: {
          _data: string
          _in_item: string
          _nota: string
          _out_item: string
          _school_id: string
          _socio: string
          _valor: number
        }
        Returns: string
      }
      current_user_school_id: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      delete_bank_tx: {
        Args: { _motivo: string; _tx_id: string }
        Returns: undefined
      }
      delete_partner_cheque_pair: {
        Args: { _motivo: string; _pair_id: string }
        Returns: undefined
      }
      demo_school_id: { Args: Record<PropertyKey, never>; Returns: string }
      ensure_daily_tasks: {
        Args: { _day: string; _school_id: string }
        Returns: number
      }
      ensure_daily_tasks_bulk: {
        Args: { _day: string; _school_ids: string[] }
        Returns: number
      }
      ensure_monthly_checklist: {
        Args: { _month: string; _school_id: string }
        Returns: number
      }
      ensure_monthly_checklist_bulk: {
        Args: { _month: string; _school_ids: string[] }
        Returns: number
      }
      entity_monthly_totals: {
        Args: { _entity_id: string; _school_id: string }
        Returns: {
          month: string
          tipo_valor: string
          valor: number
        }[]
      }
      erp_get_secrets: {
        Args: { _conn: string }
        Returns: {
          client_id: string
          client_secret: string
          refresh_token: string
        }[]
      }
      erp_set_secret: {
        Args: { _conn: string; _field: string; _value: string }
        Returns: undefined
      }
      get_available_financial_months: {
        Args: { _school_id: string }
        Returns: {
          month: string
        }[]
      }
      get_client_access_overview: {
        Args: Record<PropertyKey, never>
        Returns: {
          days_30: number
          email: string
          last_seen_at: string
          last_sign_in_at: string
          school_id: string
          school_name: string
          user_id: string
        }[]
      }
      get_management_daily_status: {
        Args: { _day: string }
        Returns: {
          imports_today: number
          last_activity: string
          recon_pending: number
          recon_required: number
          reconciled: number
          reconciled_today: number
          ref_day: string
          school_id: string
          statement_received: boolean
          statement_today: boolean
        }[]
      }
      get_management_portfolio: {
        Args: { _month: string }
        Returns: {
          checklist_pending: number
          closing_due_day: number
          closing_percent: number
          data_updated_through: string
          last_activity_at: string
          next_action: string
          period_closed: boolean
          reconciliation_pending: number
          reconciliation_percent: number
          report_delivered: boolean
          responsible_email: string
          responsible_user_id: string
          review_complete: boolean
          school_id: string
          school_name: string
          waiting_for_client: boolean
        }[]
      }
      get_management_reconciliation_backlog: {
        Args: { _day: string }
        Returns: {
          account_name: string
          data: string
          descricao: string
          justification_note: string
          reason_name: string
          school_id: string
          tipo: string
          transaction_id: string
          valor: number
        }[]
      }
      get_management_reconciliation_backlog_v2: {
        Args: { _day: string }
        Returns: {
          account_name: string
          adquirente: string
          card_row_id: string
          data: string
          descricao: string
          final_cartao: string
          group_id: string
          justification_note: string
          kind: string
          lot_settled: number
          lot_total: number
          nsu: string
          reason_name: string
          school_id: string
          tipo: string
          transaction_id: string
          valor: number
        }[]
      }
      get_management_reconciliation_backlog_v3: {
        Args: { _day: string }
        Returns: {
          account_name: string
          adquirente: string
          card_detail_diff: number
          card_detail_sent_at: string
          card_detail_status: string
          card_row_id: string
          data: string
          descricao: string
          final_cartao: string
          group_id: string
          justification_note: string
          kind: string
          lot_nivel: string
          lot_settled: number
          lot_total: number
          nsu: string
          reason_name: string
          school_id: string
          tipo: string
          transaction_id: string
          valor: number
        }[]
      }
      get_management_responsible_candidates: {
        Args: Record<PropertyKey, never>
        Returns: {
          email: string
          school_id: string
          user_id: string
        }[]
      }
      get_management_responsible_display_names: {
        Args: Record<PropertyKey, never>
        Returns: {
          display_name: string
          user_id: string
        }[]
      }
      get_report_step_hints: {
        Args: { _month: string; _school_id: string }
        Returns: {
          has_data: boolean
          step_key: string
        }[]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_client_user: { Args: { _uid: string }; Returns: boolean }
      is_date_in_closed_month: {
        Args: { _date: string; _school_id: string }
        Returns: boolean
      }
      is_date_in_closed_month_for_module: {
        Args: { _date: string; _module: string; _school_id: string }
        Returns: boolean
      }
      is_demo_school: { Args: { _id: string }; Returns: boolean }
      is_month_closed: {
        Args: { _month: string; _school_id: string }
        Returns: boolean
      }
      is_month_closed_for_module: {
        Args: { _module: string; _month: string; _school_id: string }
        Returns: boolean
      }
      is_platform_member: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_super_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      mark_payables_paid: {
        Args: { _items: Json; _school: string }
        Returns: number
      }
      mgmt_task_members: {
        Args: Record<PropertyKey, never>
        Returns: {
          email: string
          user_id: string
        }[]
      }
      my_team_time_external_id: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      recon_network_patterns: {
        Args: { _school_id: string }
        Returns: {
          descricao: string
          item_name: string
          n: number
          tipo: string
        }[]
      }
      recon_pending_items: {
        Args: { _from?: string; _school: string; _until: string }
        Returns: {
          account_name: string
          card_row_id: string
          data: string
          descricao: string
          justified: boolean
          kind: string
          note: string
          reason_id: string
          tipo: string
          transaction_id: string
          valor: number
        }[]
      }
      refresh_bank_cashflow_status: {
        Args: { _school_id: string }
        Returns: undefined
      }
      regenerate_forecast_entries: {
        Args: { _months?: number; _school_id: string }
        Returns: number
      }
      report_due_date: { Args: { _month: string }; Returns: string }
      restore_access_version: { Args: { _hist_id: string }; Returns: undefined }
      reveal_access_history_secret: {
        Args: { _hist_id: string }
        Returns: string
      }
      reveal_access_secret: {
        Args: { _acao?: string; _id: string }
        Returns: string
      }
      run_weekly_mgmt_reminders: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      save_access_entry: {
        Args: {
          _change_senha: boolean
          _extras: Json
          _grupo: string
          _id: string
          _login: string
          _observacao: string
          _school_id: string
          _senha: string
          _servico: string
          _url: string
        }
        Returns: string
      }
      save_client_tx_note: {
        Args: { _obs: string; _texto: string; _tx_id: string }
        Returns: undefined
      }
      school_alias_check: {
        Args: { _names: string[]; _school: string }
        Returns: {
          alias: string
          other_school: string
          status: string
        }[]
      }
      school_alias_norm: { Args: { _text: string }; Returns: string }
      school_name_owners: {
        Args: { _name: string }
        Returns: {
          school_id: string
          school_name: string
        }[]
      }
      school_uses_cards: { Args: { _school: string }; Returns: boolean }
      set_bank_import_guard_enforced: {
        Args: { _enabled: boolean }
        Returns: boolean
      }
      set_bank_split_model_item: {
        Args: { _item_id: string; _split_id: string }
        Returns: undefined
      }
      set_bank_tx_splits: {
        Args: { _parts: Json; _tx_id: string }
        Returns: undefined
      }
      set_collaborator_scope: {
        Args: { _scope: string; _user_id: string }
        Returns: undefined
      }
      set_management_responsible: {
        Args: { _school_id: string; _user_id: string }
        Returns: undefined
      }
      set_management_responsible_display_name: {
        Args: { _display_name: string; _user_id: string }
        Returns: undefined
      }
      sync_bank_cashflow_school: {
        Args: { _school_id: string }
        Returns: number
      }
      sync_bank_cashflow_tx: { Args: { _tx_id: string }; Returns: undefined }
      sync_school_management_responsible: {
        Args: { _school_id: string }
        Returns: undefined
      }
      touch_client_access: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      transfer_portfolio: {
        Args: { _from: string; _school_ids: string[]; _to: string }
        Returns: number
      }
      unmark_payable_paid: {
        Args: { _due: string; _entry: string; _school: string }
        Returns: undefined
      }
      user_has_school_access: {
        Args: { _school_id: string; _user_id: string }
        Returns: boolean
      }
    }
    Enums: {
      app_role: "admin" | "cliente" | "super_admin"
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
      app_role: ["admin", "cliente", "super_admin"],
    },
  },
} as const
