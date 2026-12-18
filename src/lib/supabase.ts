import { createClient } from '@supabase/supabase-js';
import type { Database } from './database.types';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL ?? '';
const supabaseKey =
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? import.meta.env.VITE_SUPABASE_ANON_KEY ?? '';
const pointsAtLocalhost = /(^https?:\/\/)?(localhost|127\.0\.0\.1)(:|\/|$)/i.test(supabaseUrl);

/**
 * True when `.env.local` (or the host's environment) provides the project URL
 * and publishable key. A production build pointed at localhost is treated as
 * unconfigured: the browser would otherwise show a confusing connection-refused
 * error instead of the "sign-in isn't configured" notice.
 */
export const isSupabaseConfigured = Boolean(
  supabaseUrl && supabaseKey && !(import.meta.env.PROD && pointsAtLocalhost),
);

// Fall back to harmless placeholders so the app can render a clear "not
// configured" notice instead of crashing at import time.
export const supabase = createClient<Database>(
  supabaseUrl || 'http://localhost:54321',
  supabaseKey || 'public-anon-key',
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      // Implicit flow keeps email links (password recovery, confirmation)
      // working when they are opened in a different browser than the request.
      flowType: 'implicit',
    },
  },
);
