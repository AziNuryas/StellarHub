import { createBrowserClient } from '@supabase/ssr'
import { createClient as createSupabaseClient } from '@supabase/supabase-js'

declare global {
  interface Window {
    __supabase_client: any;
  }
}

let browserClient: any = null;

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const supabaseKey =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

export function createClient() {
  if (!supabaseUrl || !supabaseKey) {
    console.error("CRITICAL ERROR: Supabase environment variables are missing on Vercel.");
    return new Proxy({}, {
      get: function(target, prop) {
        if (prop === 'auth') return new Proxy({}, { get: () => () => ({ data: { session: null, user: null }, error: new Error('MISSING_ENV_VARS') }) });
        if (prop === 'from') return () => new Proxy({}, { get: () => () => new Proxy({}, { get: () => () => ({ data: null, error: new Error('MISSING_ENV_VARS') }) }) });
        return () => ({ data: null, error: new Error('MISSING_ENV_VARS') });
      }
    }) as any;
  }
  
  // Return singleton in browser to prevent navigator.locks deadlocks
  if (typeof window !== 'undefined') {
    if (!browserClient) {
      // @supabase/ssr browser client: session persisted + refreshed in cookies,
      // keeps server middleware + browser session in sync. (Replaces raw
      // supabase-js localStorage client.) publishable key preferred; anon key fallback.
      browserClient = createBrowserClient(supabaseUrl, supabaseKey);
    }
    return browserClient;
  }

  // Server contexts: plain anonymous client (SSR session handled by
  // lib/supabase/server + middleware); keep existing behavior.
  return createSupabaseClient(supabaseUrl, supabaseKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  })
}
