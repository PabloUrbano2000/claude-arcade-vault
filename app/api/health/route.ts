import { connection } from "next/server";
import { getSupabaseEnv } from "@/lib/supabase/env";

type HealthResponse = { status: "ok" } | { status: "error" };

const TIMEOUT_MS = 5000;

function respond(body: HealthResponse, status: number) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

async function checkSupabase(): Promise<void> {
  const { url, publishableKey } = getSupabaseEnv();
  let res: Response;
  try {
    res = await fetch(new URL("/auth/v1/health", url), {
      headers: { apikey: publishableKey },
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (error) {
    // Only the error name: fetch messages can quote header values, including the key.
    throw new Error(`Supabase request failed (${error instanceof Error ? error.name : "unknown"})`);
  }
  if (!res.ok) throw new Error(`Supabase responded with HTTP ${res.status}`);
}

export async function GET() {
  // Must stay first and outside try/catch: it stops prerendering, so the build
  // never freezes a response.
  await connection();

  try {
    await checkSupabase();
    return respond({ status: "ok" }, 200);
  } catch (error) {
    console.error("[health]", error instanceof Error ? error.message : "Unknown error");
    return respond({ status: "error" }, 503);
  }
}
