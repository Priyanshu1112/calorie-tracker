// Deno-only HTTP helpers for Edge Functions (exception to the pure-shared rule).

export const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

/** JSON response with CORS headers. */
export function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
  });
}

/** Preflight response for OPTIONS requests. */
export function preflight(): Response {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}
