import { z } from "zod";
import { generateStructuredWithFallback } from "@/lib/ai/router";

const shortAnswerGradeSchema = z.object({
  scoreAwarded: z.number().min(0).max(1),
  isCorrect: z.boolean(),
  feedback: z.string().min(5),
});

/**
 * Deterministic scoring for objective questions (MCQ and True/False).
 * Never uses an AI model during evaluation.
 */
export function evaluateObjectiveAnswer(
  submittedAnswer: string,
  correctAnswer: string
): boolean {
  return (
    submittedAnswer.trim().toLowerCase() === correctAnswer.trim().toLowerCase()
  );
}

/**
 * AI-assisted evaluation for short-answer questions using stored grading criteria
 * and model answer.
 */
export async function evaluateShortAnswer(params: {
  questionText: string;
  correctAnswer: string;
  gradingCriteria: string | null;
  sourceReference: string | null;
  submittedAnswer: string;
}): Promise<{
  scoreAwarded: number;
  isCorrect: boolean;
  feedback: string;
}> {
  if (!params.submittedAnswer.trim()) {
    return {
      scoreAwarded: 0,
      isCorrect: false,
      feedback: "No answer was submitted.",
    };
  }

  const { data } = await generateStructuredWithFallback({
    schema: shortAnswerGradeSchema,
    system:
      "You are a fair, precise academic grader. Evaluate the student's short answer strictly against the provided model answer and grading criteria. Award a score between 0.0 and 1.0 (use 1.0 for fully correct, 0.5 for partially correct, 0.0 for incorrect). Set isCorrect to true if scoreAwarded >= 0.6.",
    prompt: `Question: ${params.questionText}
Model Answer: ${params.correctAnswer}
Grading Criteria: ${params.gradingCriteria || "Key concepts must match the model answer accurately."}
Source Reference: ${params.sourceReference || "Study material"}

Student's Submitted Answer:
${params.submittedAnswer}`,
    temperature: 0.1,
  });

  return {
    scoreAwarded: Math.max(0, Math.min(1, data.scoreAwarded)),
    isCorrect: data.scoreAwarded >= 0.6,
    feedback: data.feedback,
  };
}
