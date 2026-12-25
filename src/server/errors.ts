import Anthropic from "@anthropic-ai/sdk";
import { GeminiError } from "./ai/gemini.ts";

/** An error whose message is safe to show the user. */
export class AppError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

/** A safe message for a failed AI call. Details stay in the server log. */
export function aiErrorMessage(error: unknown, retry: string): string {
  const kind = error instanceof GeminiError ? error.kind : null;
  if (kind === "auth" || error instanceof Anthropic.AuthenticationError || error instanceof Anthropic.PermissionDeniedError || String(error).includes("authentication method")) {
    return "The AI service is not configured on this server yet.";
  }
  if (kind === "busy" || error instanceof Anthropic.RateLimitError) return "The AI service is busy. Try again in a minute.";
  return retry;
}
