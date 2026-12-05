import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth/session";
import { retrieveRelevantChunks } from "@/lib/learning/rag";
import { streamTextWithFallback } from "@/lib/ai/router";
import { createRouteLogger } from "@/lib/logger";

const tutorRequestSchema = z.object({
  messages: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().min(1),
      })
    )
    .min(1),
  documentId: z.string().uuid().optional(),
});

export async function POST(request: Request) {
  const log = createRouteLogger("POST /api/tutor");
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const parsed = tutorRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid chat payload" },
        { status: 400 }
      );
    }

    const lastUserMessage = [...parsed.data.messages]
      .reverse()
      .find((m) => m.role === "user");

    if (!lastUserMessage) {
      return NextResponse.json(
        { error: "No user message provided" },
        { status: 400 }
      );
    }

    const chunks = await retrieveRelevantChunks({
      userId: session.userId,
      query: lastUserMessage.content,
      documentId: parsed.data.documentId,
      limit: 6,
    });

    const contextBlock =
      chunks.length > 0
        ? chunks
            .map((c, idx) => {
              const ref =
                c.sectionTitle ||
                (c.pageNumber ? `Page ${c.pageNumber}` : `Section ${idx + 1}`);
              return `[Source ${idx + 1}: ${c.documentTitle} — ${ref}]\n${c.content}`;
            })
            .join("\n\n---\n\n")
        : "No relevant study excerpts were found in the uploaded documents.";

    const systemPrompt = `You are LearnLoop AI Tutor, a helpful personal study assistant.
Answer the student's question grounded in the retrieved study material excerpts below.
Rules:
1. Cite your sources inline using the format [Source N: Document Title — Page/Section] whenever you use information from the excerpts.
2. If the excerpts do not contain enough information to answer the question, clearly say so—do NOT present unsupported outside facts as if they came from the student's uploaded materials.
3. Explain concepts clearly, concisely, and with helpful examples when appropriate.

Retrieved Study Material Excerpts:
${contextBlock}`;

    const result = streamTextWithFallback({
      messages: parsed.data.messages,
      system: systemPrompt,
      temperature: 0.3,
    });

    const sourceSummary = chunks.map((c, idx) => ({
      index: idx + 1,
      documentId: c.documentId,
      documentTitle: c.documentTitle,
      ref:
        c.sectionTitle ||
        (c.pageNumber ? `Page ${c.pageNumber}` : "Excerpt"),
      similarity: Math.round(c.similarity * 100),
    }));

    const response = result.toTextStreamResponse();
    response.headers.set(
      "X-Retrieved-Sources",
      Buffer.from(JSON.stringify(sourceSummary)).toString("base64")
    );
    log.info("Streaming AI Tutor response", {
      retrievedChunks: chunks.length,
      documentFiltered: Boolean(parsed.data.documentId),
    });
    return response;
  } catch (error) {
    log.error("AI Tutor request failed", error);
    const message =
      error instanceof Error ? error.message : "Failed to answer question.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
