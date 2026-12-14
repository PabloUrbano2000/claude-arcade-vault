export interface SupabaseEnv {
  url: string;
  publishableKey: string;
}

/**
 * Reads the Supabase settings on call, not on import, so the build works without them.
 * Each variable is accessed by its literal name: Next does not inline dynamic lookups
 * such as process.env[name] into the client bundle.
 */
export function getSupabaseEnv(): SupabaseEnv {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!url) throw new Error("Missing environment variable: NEXT_PUBLIC_SUPABASE_URL");
  if (!publishableKey) {
    throw new Error("Missing environment variable: NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY");
  }

  return { url, publishableKey };
}
