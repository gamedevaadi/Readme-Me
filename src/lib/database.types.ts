import type { TemplateId } from '../content/landing';

/**
 * Hand-written types for the Supabase schema in
 * `supabase/migrations/20261218000000_create_resumes.sql` and
 * `supabase/migrations/20261218010000_create_career_profiles.sql`.
 * Keep this file in sync with the migrations.
 *
 * These are `type` aliases (not interfaces) on purpose: supabase-js requires
 * each table's Row/Insert/Update to be assignable to `Record<string, unknown>`.
 */

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

/** Resume lifecycle. New resumes start as `draft`. */
export type ResumeStatus = 'draft' | 'in_progress' | 'ready';

export type ResumeRow = {
  id: string;
  user_id: string;
  title: string;
  target_role: string | null;
  template_id: TemplateId;
  status: ResumeStatus;
  content: Json;
  created_at: string;
  updated_at: string;
};

export type ResumeInsert = {
  id?: string;
  user_id: string;
  title: string;
  target_role?: string | null;
  template_id?: TemplateId;
  status?: ResumeStatus;
  content?: Json;
  created_at?: string;
  updated_at?: string;
};

export type ResumeUpdate = {
  id?: string;
  user_id?: string;
  title?: string;
  target_role?: string | null;
  template_id?: TemplateId;
  status?: ResumeStatus;
  content?: Json;
  created_at?: string;
  updated_at?: string;
};

/** One row per user in `public.career_profiles`. JSONB arrays are typed by the app. */
export type CareerProfileRow = {
  user_id: string;
  full_name: string | null;
  headline: string | null;
  location: string | null;
  bio: string | null;
  website: string | null;
  linkedin_url: string | null;
  github_username: string | null;
  avatar_url: string | null;
  field_sources: Json;
  experience: Json;
  education: Json;
  skills: Json;
  certifications: Json;
  projects: Json;
  sources: Json;
  interview_data: Json;
  created_at: string;
  updated_at: string;
};

export type CareerProfileInsert = {
  user_id: string;
  full_name?: string | null;
  headline?: string | null;
  location?: string | null;
  bio?: string | null;
  website?: string | null;
  linkedin_url?: string | null;
  github_username?: string | null;
  avatar_url?: string | null;
  field_sources?: Json;
  experience?: Json;
  education?: Json;
  skills?: Json;
  certifications?: Json;
  projects?: Json;
  sources?: Json;
  interview_data?: Json;
  created_at?: string;
  updated_at?: string;
};

export type CareerProfileUpdate = Partial<Omit<CareerProfileInsert, 'user_id'>> & {
  user_id?: string;
};

/** One public portfolio website in `public.portfolios`. */
export type PortfolioRow = {
  id: string;
  user_id: string;
  slug: string;
  title: string;
  config: Json;
  public_config: Json;
  published: boolean;
  published_at: string | null;
  created_at: string;
  updated_at: string;
};

export type PortfolioInsert = {
  id?: string;
  user_id: string;
  slug: string;
  title: string;
  config?: Json;
  public_config?: Json;
  published?: boolean;
  published_at?: string | null;
  created_at?: string;
  updated_at?: string;
};

export type PortfolioUpdate = {
  id?: string;
  user_id?: string;
  slug?: string;
  title?: string;
  config?: Json;
  public_config?: Json;
  published?: boolean;
  published_at?: string | null;
  created_at?: string;
  updated_at?: string;
};

/** Anonymous-safe surface exposed by the `public_portfolios` view. */
export type PublicPortfolioRow = {
  id: string;
  slug: string;
  title: string;
  config: Json;
  published_at: string | null;
};

/** Read-only to the browser; written by the billing service role. */
export type PortfolioEntitlementRow = {
  user_id: string;
  status: 'inactive' | 'active' | 'past_due' | 'canceled';
  plan: string | null;
  provider: string | null;
  provider_customer_id: string | null;
  provider_subscription_id: string | null;
  provider_plan_id: string | null;
  current_period_end: string | null;
  cancel_at_period_end: boolean;
  last_payment_at: string | null;
  created_at: string;
  updated_at: string;
};

export type PortfolioEntitlementInsert = {
  user_id: string;
  status?: PortfolioEntitlementRow['status'];
  plan?: string | null;
  provider?: string | null;
  provider_customer_id?: string | null;
  provider_subscription_id?: string | null;
  provider_plan_id?: string | null;
  current_period_end?: string | null;
  cancel_at_period_end?: boolean;
  last_payment_at?: string | null;
  created_at?: string;
  updated_at?: string;
};

export type PortfolioEntitlementUpdate = Partial<
  Omit<PortfolioEntitlementInsert, 'user_id'>
> & { user_id?: string };

export type PaymentOrderRow = {
  id: string;
  user_id: string;
  provider: string;
  provider_order_id: string;
  provider_payment_id: string | null;
  provider_subscription_id: string | null;
  plan_id: string;
  amount: number;
  currency: string;
  status: 'created' | 'paid' | 'failed' | 'refunded' | 'expired';
  receipt: string | null;
  notes: Json;
  paid_at: string | null;
  created_at: string;
  updated_at: string;
};

export type PaymentOrderInsert = {
  id?: string;
  user_id: string;
  provider?: string;
  provider_order_id: string;
  provider_payment_id?: string | null;
  provider_subscription_id?: string | null;
  plan_id: string;
  amount: number;
  currency?: string;
  status?: PaymentOrderRow['status'];
  receipt?: string | null;
  notes?: Json;
  paid_at?: string | null;
  created_at?: string;
  updated_at?: string;
};

export type PaymentOrderUpdate = {
  id?: string;
  user_id?: string;
  provider?: string;
  provider_order_id?: string;
  provider_payment_id?: string | null;
  provider_subscription_id?: string | null;
  plan_id?: string;
  amount?: number;
  currency?: string;
  status?: PaymentOrderRow['status'];
  receipt?: string | null;
  notes?: Json;
  paid_at?: string | null;
  created_at?: string;
  updated_at?: string;
};

export type PaymentEventRow = {
  id: string;
  provider: string;
  provider_event_id: string;
  event_type: string;
  payload: Json;
  processed_at: string | null;
  created_at: string;
};

export type PaymentEventInsert = {
  id?: string;
  provider?: string;
  provider_event_id: string;
  event_type: string;
  payload?: Json;
  processed_at?: string | null;
  created_at?: string;
};

export type PaymentEventUpdate = {
  id?: string;
  provider?: string;
  provider_event_id?: string;
  event_type?: string;
  payload?: Json;
  processed_at?: string | null;
  created_at?: string;
};

export type Database = {
  public: {
    Tables: {
      resumes: {
        Row: ResumeRow;
        Insert: ResumeInsert;
        Update: ResumeUpdate;
        Relationships: [];
      };
      career_profiles: {
        Row: CareerProfileRow;
        Insert: CareerProfileInsert;
        Update: CareerProfileUpdate;
        Relationships: [];
      };
      portfolios: {
        Row: PortfolioRow;
        Insert: PortfolioInsert;
        Update: PortfolioUpdate;
        Relationships: [];
      };
      portfolio_entitlements: {
        Row: PortfolioEntitlementRow;
        Insert: PortfolioEntitlementInsert;
        Update: PortfolioEntitlementUpdate;
        Relationships: [];
      };
      payment_orders: {
        Row: PaymentOrderRow;
        Insert: PaymentOrderInsert;
        Update: PaymentOrderUpdate;
        Relationships: [];
      };
      payment_events: {
        Row: PaymentEventRow;
        Insert: PaymentEventInsert;
        Update: PaymentEventUpdate;
        Relationships: [];
      };
    };
    Views: {
      public_portfolios: {
        Row: PublicPortfolioRow;
        Relationships: [];
      };
    };
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
