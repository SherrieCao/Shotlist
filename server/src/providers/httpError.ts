/**
 * Build a safe error from a failed provider HTTP response.
 *
 * Never echoes the raw response body (provider auth errors can embed a partial
 * key, e.g. OpenAI's "Incorrect API key provided: sk-…"). Auth failures collapse
 * to a generic message; other failures surface only the provider's structured
 * `error.message` or the status code.
 */
export async function providerHttpError(id: string, res: Response): Promise<Error> {
  if (res.status === 401 || res.status === 403) {
    return new Error(`${id}: authentication failed (check the API key)`);
  }
  let detail = `HTTP ${res.status}`;
  try {
    const body = (await res.json()) as {
      error?: { message?: string } | string;
      detail?: Array<{ loc?: unknown[]; msg?: string }> | string;
    };
    if (typeof body.error === 'object' && body.error?.message) {
      detail = body.error.message; // OpenAI / Together / OpenRouter
    } else if (typeof body.error === 'string') {
      detail = body.error;
    } else if (Array.isArray(body.detail)) {
      detail =
        body.detail
          .map((d) => `${String((d.loc ?? []).at(-1) ?? '')} ${d.msg ?? ''}`.trim())
          .filter(Boolean)
          .join('; ') || `HTTP ${res.status}`; // fal / FastAPI validation
    } else if (typeof body.detail === 'string') {
      detail = body.detail;
    }
  } catch {
    // keep the status-code detail
  }
  return new Error(`${id}: ${detail}`);
}
