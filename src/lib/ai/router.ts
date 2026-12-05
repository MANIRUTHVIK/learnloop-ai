import { google } from "@ai-sdk/google";
import { groq } from "@ai-sdk/groq";
import {
  generateObject,
  generateText,
  streamText,
  type ModelMessage,
} from "ai";
import type { z } from "zod";
import { logger } from "@/lib/logger";

export type AIProviderName = "gemini" | "groq";

function getGeminiModel() {
  if (!process.env.GOOGLE_GENERATIVE_AI_API_KEY) {
    throw new Error("GOOGLE_GENERATIVE_AI_API_KEY is not configured");
  }
  const modelId = process.env.GEMINI_MODEL || "gemini-2.5-flash";
  return google(modelId);
}

function getGroqModel() {
  if (!process.env.GROQ_API_KEY) {
    throw new Error("GROQ_API_KEY is not configured");
  }
  const modelId = process.env.GROQ_MODEL || "llama-3.3-70b-versatile";
  return groq(modelId);
}

/**
 * Determines whether an error from the primary AI provider is transient
 * (rate limits, temporary unavailability, network/timeout) and eligible for fallback.
 * Never falls back on invalid API keys, malformed requests, or programming errors.
 */
export function isRetryableProviderError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;

  const err = error as {
    statusCode?: number;
    status?: number;
    code?: string;
    name?: string;
    message?: string;
    cause?: unknown;
  };

  const status = err.statusCode ?? err.status;
  if (status === 429 || status === 502 || status === 503 || status === 504) {
    return true;
  }

  if (status === 400 || status === 401 || status === 403 || status === 404) {
    return false;
  }

  const retryableCodes = new Set([
    "ECONNRESET",
    "ETIMEDOUT",
    "ECONNREFUSED",
    "ENOTFOUND",
    "UND_ERR_CONNECT_TIMEOUT",
    "UND_ERR_HEADERS_TIMEOUT",
    "ABORT_ERR",
  ]);
  if (err.code && retryableCodes.has(err.code)) {
    return true;
  }

  const msg = (err.message || "").toLowerCase();
  if (
    msg.includes("rate limit") ||
    msg.includes("quota") ||
    msg.includes("429") ||
    msg.includes("503") ||
    msg.includes("service unavailable") ||
    msg.includes("overloaded") ||
    msg.includes("timeout") ||
    msg.includes("timed out")
  ) {
    return true;
  }

  if (err.cause) {
    return isRetryableProviderError(err.cause);
  }

  return false;
}

export async function generateStructuredWithFallback<T extends z.ZodTypeAny>(params: {
  schema: T;
  prompt: string;
  system?: string;
  temperature?: number;
}): Promise<{ data: z.infer<T>; provider: AIProviderName }> {
  try {
    const result = await generateObject({
      model: getGeminiModel(),
      schema: params.schema,
      prompt: params.prompt,
      system: params.system,
      temperature: params.temperature ?? 0.2,
    });
    return {
      data: params.schema.parse(result.object) as z.infer<T>,
      provider: "gemini",
    };
  } catch (primaryError) {
    if (!isRetryableProviderError(primaryError)) {
      throw primaryError;
    }

    logger.warn("AI Router", "Gemini transient failure, falling back to Groq", {
      operation: "generateObject",
      reason:
        primaryError instanceof Error ? primaryError.message : "unknown",
    });

    try {
      const fallbackResult = await generateObject({
        model: getGroqModel(),
        schema: params.schema,
        prompt: params.prompt,
        system: params.system,
        temperature: params.temperature ?? 0.2,
      });
      return {
        data: params.schema.parse(fallbackResult.object) as z.infer<T>,
        provider: "groq",
      };
    } catch (fallbackError) {
      throw new Error(
        `Both Gemini and Groq failed to generate structured output. Please retry. (${
          fallbackError instanceof Error ? fallbackError.message : "Unknown error"
        })`
      );
    }
  }
}

export async function generateTextWithFallback(params: {
  prompt: string;
  system?: string;
  temperature?: number;
}): Promise<{ text: string; provider: AIProviderName }> {
  try {
    const result = await generateText({
      model: getGeminiModel(),
      prompt: params.prompt,
      system: params.system,
      temperature: params.temperature ?? 0.3,
    });
    return { text: result.text, provider: "gemini" };
  } catch (primaryError) {
    if (!isRetryableProviderError(primaryError)) {
      throw primaryError;
    }

    logger.warn("AI Router", "Gemini transient failure, falling back to Groq", {
      operation: "generateText",
      reason:
        primaryError instanceof Error ? primaryError.message : "unknown",
    });

    try {
      const fallbackResult = await generateText({
        model: getGroqModel(),
        prompt: params.prompt,
        system: params.system,
        temperature: params.temperature ?? 0.3,
      });
      return { text: fallbackResult.text, provider: "groq" };
    } catch (fallbackError) {
      throw new Error(
        `Both Gemini and Groq failed to generate a response. Please retry. (${
          fallbackError instanceof Error ? fallbackError.message : "Unknown error"
        })`
      );
    }
  }
}

export function streamTextWithFallback(params: {
  messages: ModelMessage[];
  system?: string;
  temperature?: number;
}) {
  try {
    return streamText({
      model: getGeminiModel(),
      messages: params.messages,
      system: params.system,
      temperature: params.temperature ?? 0.3,
    });
  } catch (primaryError) {
    if (!isRetryableProviderError(primaryError)) {
      throw primaryError;
    }

    logger.warn("AI Router", "Gemini stream setup failed, falling back to Groq", {
      operation: "streamText",
      reason:
        primaryError instanceof Error ? primaryError.message : "unknown",
    });

    return streamText({
      model: getGroqModel(),
      messages: params.messages,
      system: params.system,
      temperature: params.temperature ?? 0.3,
    });
  }
}
