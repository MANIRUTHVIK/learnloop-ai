import { google } from "@ai-sdk/google";
import { embed, embedMany } from "ai";
import { isRetryableProviderError } from "./router";
import { logger } from "@/lib/logger";

export const EMBEDDING_DIMENSIONS = 768;
const MAX_RETRIES = 3;
const BASE_DELAY_MS = 1000;
const BATCH_SIZE = 50;

function getGeminiEmbeddingModel() {
  if (!process.env.GOOGLE_GENERATIVE_AI_API_KEY) {
    throw new Error("GOOGLE_GENERATIVE_AI_API_KEY is not configured");
  }
  const modelId = process.env.GEMINI_EMBEDDING_MODEL || "text-embedding-004";
  return google.textEmbeddingModel(modelId);
}

async function withExponentialBackoff<T>(fn: () => Promise<T>): Promise<T> {
  let lastError: unknown;

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      if (!isRetryableProviderError(error) || attempt === MAX_RETRIES) {
        break;
      }
      const jitter = Math.floor(Math.random() * 250);
      const delay = BASE_DELAY_MS * Math.pow(2, attempt) + jitter;
      logger.warn(
        "AI Embeddings",
        `Transient error on attempt ${attempt + 1}/${MAX_RETRIES + 1}, retrying`,
        { delayMs: delay }
      );
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }

  throw new Error(
    `Gemini embeddings unavailable after ${MAX_RETRIES + 1} attempts. Ingestion paused—please retry later. (${
      lastError instanceof Error ? lastError.message : "Unknown error"
    })`
  );
}

function assertEmbeddingDimensions(embedding: number[]) {
  if (embedding.length !== EMBEDDING_DIMENSIONS) {
    throw new Error(
      `Expected ${EMBEDDING_DIMENSIONS}-dimensional embedding, received ${embedding.length}`
    );
  }
}

export async function embedQuery(text: string): Promise<number[]> {
  const model = getGeminiEmbeddingModel();
  const { embedding } = await withExponentialBackoff(() =>
    embed({
      model,
      value: text,
      providerOptions: {
        google: { outputDimensionality: EMBEDDING_DIMENSIONS },
      },
    })
  );
  assertEmbeddingDimensions(embedding);
  return embedding;
}

export async function embedChunks(texts: string[]): Promise<number[][]> {
  if (texts.length === 0) return [];
  const model = getGeminiEmbeddingModel();
  const allEmbeddings: number[][] = [];

  for (let i = 0; i < texts.length; i += BATCH_SIZE) {
    const batch = texts.slice(i, i + BATCH_SIZE);
    const { embeddings } = await withExponentialBackoff(() =>
      embedMany({
        model,
        values: batch,
        providerOptions: {
          google: { outputDimensionality: EMBEDDING_DIMENSIONS },
        },
      })
    );
    for (const vec of embeddings) {
      assertEmbeddingDimensions(vec);
      allEmbeddings.push(vec);
    }
  }

  return allEmbeddings;
}
