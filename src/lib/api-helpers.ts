import { NextResponse } from "next/server";
import { ZodError } from "zod";

export function ok<T>(data: T, status = 200): NextResponse {
  return NextResponse.json(data, { status });
}

export function err(message: string, status = 400): NextResponse {
  return NextResponse.json({ error: message }, { status });
}

/** Throw a client-facing error; handle() converts it into a 4xx response. */
export function badRequest(message: string): never {
  const e = new Error(message) as Error & { status?: number };
  e.status = 400;
  throw e;
}

/**
 * Wrap a route handler: zod errors → 400, unauthorized → 401, else 500.
 * Generic over the handler's args so Next's route-type validator sees the
 * real signature (params stay typed instead of being erased to never[]).
 */
export function handle<TArgs extends unknown[]>(
  fn: (...args: TArgs) => Promise<Response | NextResponse>,
): (...args: TArgs) => Promise<Response | NextResponse> {
  return async (...args: TArgs) => {
    try {
      return await fn(...args);
    } catch (e: unknown) {
      if (e instanceof ZodError) {
        return err(e.issues[0]?.message ?? "Invalid request.", 400);
      }
      const status =
        typeof e === "object" && e !== null && "status" in e
          ? Number((e as { status: number }).status) || 500
          : 500;
      const message =
        e instanceof Error ? e.message : "Something went wrong.";
      if (status === 500) console.error("[api]", e);
      return err(status === 500 ? "Something went wrong." : message, status);
    }
  };
}

export function unauthorized(): NextResponse {
  return err("Unauthorized.", 401);
}
