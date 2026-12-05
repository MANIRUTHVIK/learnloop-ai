import { z } from "zod";
import { generateStructuredWithFallback } from "@/lib/ai/router";

const definitionSchema = z.object({
  term: z.string().min(1),
  definition: z.string().min(1),
});

const subtopicSchema = z.object({
  name: z.string().min(1),
  description: z.string().min(1),
  keyDefinitions: z.array(definitionSchema).default([]),
});

const topicOutlineSchema = z.object({
  topics: z
    .array(
      z.object({
        name: z.string().min(1),
        description: z.string().min(1),
        keyDefinitions: z.array(definitionSchema).default([]),
        subtopics: z.array(subtopicSchema).default([]),
      })
    )
    .min(1),
});

export type ExtractedTopicOutline = z.infer<typeof topicOutlineSchema>;

function sampleDocumentForTopics(fullText: string, maxChars = 24000): string {
  if (fullText.length <= maxChars) return fullText;
  const partSize = Math.floor(maxChars / 3);
  const start = fullText.slice(0, partSize);
  const midStart = Math.floor(fullText.length / 2 - partSize / 2);
  const middle = fullText.slice(midStart, midStart + partSize);
  const end = fullText.slice(-partSize);
  return `${start}\n\n[...middle section...]\n\n${middle}\n\n[...final section...]\n\n${end}`;
}

export async function extractDocumentTopics(params: {
  title: string;
  fullText: string;
}): Promise<ExtractedTopicOutline> {
  const sampledText = sampleDocumentForTopics(params.fullText);

  const { data } = await generateStructuredWithFallback({
    schema: topicOutlineSchema,
    system:
      "You are an expert academic curriculum designer. Extract a clean, structured knowledge outline of topics, subtopics, and key definitions strictly from the provided study material. Do not invent concepts not present in the text.",
    prompt: `Document Title: ${params.title}\n\nExtract 3 to 10 main topics, their subtopics (if present), and important definitions/concepts from the study material below.\n\n---\n${sampledText}`,
    temperature: 0.2,
  });

  return data;
}
