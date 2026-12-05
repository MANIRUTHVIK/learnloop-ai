import { z } from "zod";
import { and, eq, inArray, sql } from "drizzle-orm";
import { getDb } from "@/db";
import {
  assessments,
  documentChunks,
  documents,
  questions,
  topics,
} from "@/db/schema";
import { generateStructuredWithFallback } from "@/lib/ai/router";
import { embedQuery } from "@/lib/ai/embeddings";

const generatedQuestionSchema = z.object({
  questions: z
    .array(
      z.object({
        type: z.enum(["mcq", "true_false", "short_answer"]),
        questionText: z.string().min(8),
        options: z.array(z.string()).nullable().optional(),
        correctAnswer: z.string().min(1),
        gradingCriteria: z.string().nullable().optional(),
        explanation: z.string().min(5),
        difficulty: z.enum(["easy", "medium", "hard"]),
        sourceReference: z.string().min(1),
        topicName: z.string().min(1),
      })
    )
    .min(1),
});

export async function createAIAssessment(params: {
  userId: string;
  title: string;
  topicIds: string[];
  questionCount: number;
  difficulty: "easy" | "medium" | "hard" | "mixed";
  durationMinutes: number;
  questionTypes: Array<"mcq" | "true_false" | "short_answer">;
}) {
  const db = getDb();

  const selectedTopics = await db
    .select({
      id: topics.id,
      name: topics.name,
      description: topics.description,
      documentId: topics.documentId,
      documentTitle: documents.title,
    })
    .from(topics)
    .innerJoin(documents, eq(topics.documentId, documents.id))
    .where(
      and(
        inArray(topics.id, params.topicIds),
        eq(documents.userId, params.userId)
      )
    );

  if (selectedTopics.length === 0) {
    throw new Error("Please select at least one valid topic.");
  }

  const docIds = Array.from(new Set(selectedTopics.map((t) => t.documentId)));
  const topicSummary = selectedTopics
    .map((t) => `${t.name}${t.description ? ` (${t.description})` : ""}`)
    .join("; ");

  const queryVec = await embedQuery(topicSummary);
  const vecLiteral = `[${queryVec.join(",")}]`;

  const relevantChunks = await db
    .select({
      content: documentChunks.content,
      pageNumber: documentChunks.pageNumber,
      sectionTitle: documentChunks.sectionTitle,
      documentTitle: documents.title,
    })
    .from(documentChunks)
    .innerJoin(documents, eq(documentChunks.documentId, documents.id))
    .where(inArray(documentChunks.documentId, docIds))
    .orderBy(sql`${documentChunks.embedding} <=> ${vecLiteral}::vector`)
    .limit(14);

  if (relevantChunks.length === 0) {
    throw new Error("No indexed text chunks found for the selected topics.");
  }

  const contextBlock = relevantChunks
    .map((c, idx) => {
      const ref =
        c.sectionTitle ||
        (c.pageNumber ? `Page ${c.pageNumber}` : `Section ${idx + 1}`);
      return `[${c.documentTitle} — ${ref}]\n${c.content}`;
    })
    .join("\n\n---\n\n");

  const allowedTypes = params.questionTypes.join(", ");
  const difficultyInstruction =
    params.difficulty === "mixed"
      ? "a balanced mix of easy, medium, and hard"
      : params.difficulty;

  const { data, provider } = await generateStructuredWithFallback({
    schema: generatedQuestionSchema,
    system: `You are an expert academic assessment designer. Generate valid, unambiguous questions strictly grounded in the provided study excerpts.
Rules:
1. Only use these question types: ${allowedTypes}.
2. For "mcq": provide exactly 4 distinct options, and "correctAnswer" MUST exactly match one of the strings in "options".
3. For "true_false": set "options" to ["True", "False"], and "correctAnswer" MUST be either "True" or "False".
4. For "short_answer": set "options" to null, provide a concise model "correctAnswer", and provide clear "gradingCriteria".
5. Include "explanation", "sourceReference", and "topicName" (matching one of the requested topics).`,
    prompt: `Assessment Title: ${params.title}
Topics: ${selectedTopics.map((t) => t.name).join(", ")}
Number of Questions: ${params.questionCount}
Difficulty: ${difficultyInstruction}
Allowed Question Types: ${allowedTypes}

Study Excerpts:
${contextBlock}`,
    temperature: 0.25,
  });

  const topicByName = new Map(
    selectedTopics.map((t) => [t.name.trim().toLowerCase(), t.id])
  );

  const [createdAssessment] = await db
    .insert(assessments)
    .values({
      userId: params.userId,
      title: params.title,
      topicIds: selectedTopics.map((t) => t.id),
      difficulty: params.difficulty,
      questionCount: Math.min(data.questions.length, params.questionCount),
      durationMinutes: params.durationMinutes,
      questionTypes: params.questionTypes,
    })
    .returning();

  const normalizedQuestions = data.questions
    .slice(0, params.questionCount)
    .map((q, index) => {
      let options = q.options ?? null;
      let correctAnswer = q.correctAnswer.trim();

      if (q.type === "true_false") {
        options = ["True", "False"];
        correctAnswer =
          correctAnswer.toLowerCase().startsWith("f") ? "False" : "True";
      } else if (q.type === "mcq") {
        if (!options || options.length < 2) {
          options = [correctAnswer, "None of the above"];
        }
        if (!options.includes(correctAnswer)) {
          options = [correctAnswer, ...options.slice(0, 3)];
        }
      } else {
        options = null;
      }

      return {
        assessmentId: createdAssessment.id,
        topicId:
          topicByName.get(q.topicName.trim().toLowerCase()) ??
          selectedTopics[0].id,
        type: q.type,
        questionText: q.questionText,
        options,
        correctAnswer,
        gradingCriteria: q.gradingCriteria || null,
        explanation: q.explanation,
        difficulty: q.difficulty,
        sourceReference: q.sourceReference,
        orderIndex: index,
      };
    });

  await db.insert(questions).values(normalizedQuestions);

  return {
    assessment: createdAssessment,
    questionCount: normalizedQuestions.length,
    provider,
  };
}
