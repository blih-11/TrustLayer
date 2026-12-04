import type { z } from 'zod';
import { apiErrorSchema } from '@trustlayer/types';

export class ApiRequestError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly retryAfterSeconds?: number,
  ) {
    super(message);
    this.name = 'ApiRequestError';
  }
}

export type ClientOptions = {
  baseUrl: string;
  /** Returns the current access token, if signed in. */
  getAccessToken?: () => string | null | undefined | Promise<string | null | undefined>;
  fetch?: typeof fetch;
};

export function createHttp(opts: ClientOptions) {
  const doFetch = opts.fetch ?? fetch;

  async function request<T>(
    method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
    path: string,
    schema: z.ZodType<T> | null,
    body?: unknown,
    auth = false,
  ): Promise<T> {
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (auth) {
      const token = await opts.getAccessToken?.();
      if (token) headers.Authorization = `Bearer ${token}`;
    }

    const res = await doFetch(`${opts.baseUrl}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });

    if (res.status === 204) return undefined as T;

    const json: unknown = await res.json().catch(() => null);
    if (!res.ok) {
      const parsed = apiErrorSchema.safeParse(json);
      throw new ApiRequestError(
        res.status,
        parsed.success ? parsed.data.error : `Request failed (${res.status})`,
        parsed.success ? parsed.data.retryAfterSeconds : undefined,
      );
    }
    return schema ? schema.parse(json) : (json as T);
  }

  return { request };
}
