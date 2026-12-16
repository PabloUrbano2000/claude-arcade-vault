"use client";

import { DataError } from "@/components/data-error";

// Catches failed Supabase reads in this segment (lib/catalog.ts throws a generic error;
// the real cause is only in the server log).
export default function SegmentError({ retry }: { error: unknown; retry: () => void }) {
  return <DataError onRetry={retry} />;
}
