import {
  pgTable,
  uuid,
  text,
  integer,
  boolean,
  real,
  timestamp,
  jsonb,
  vector,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";

// ─── 1. Users (Single-user prototype, seeded manually) ───────────────────────
export const users = pgTable("users", {
  id: uuid("id").defaultRandom().primaryKey(),
  email: text("email").notNull().unique(),
  name: text("name").notNull(),
  passwordHash: text("password_hash").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

// ─── 2. Documents (Metadata & Extracted Text in Neon PostgreSQL) ─────────────
export const documents = pgTable(
  "documents",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    originalFilename: text("original_filename").notNull(),
    mimeType: text("mime_type").notNull(),
    fileSize: integer("file_size").notNull(),
    extractedText: text("extracted_text"),
    processingStatus: text("processing_status", {
      enum: ["pending", "processing", "completed", "failed"],
    })
      .default("pending")
      .notNull(),
    processingError: text("processing_error"),
    contentHash: text("content_hash"),
    pageCount: integer("page_count"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("documents_user_id_idx").on(table.userId),
    index("documents_content_hash_idx").on(table.contentHash),
  ]
);

// ─── 3. Topics & Subtopics ───────────────────────────────────────────────────
export const topics = pgTable(
  "topics",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    documentId: uuid("document_id")
      .notNull()
      .references(() => documents.id, { onDelete: "cascade" }),
    parentTopicId: uuid("parent_topic_id"),
    name: text("name").notNull(),
    description: text("description"),
    keyDefinitions: jsonb("key_definitions").$type<
      Array<{ term: string; definition: string }>
    >(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("topics_document_id_idx").on(table.documentId)]
);

// ─── 4. Document Chunks & pgvector Embeddings (768 dims for Gemini) ──────────
export const documentChunks = pgTable(
  "document_chunks",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    documentId: uuid("document_id")
      .notNull()
      .references(() => documents.id, { onDelete: "cascade" }),
    topicId: uuid("topic_id").references(() => topics.id, {
      onDelete: "set null",
    }),
    chunkIndex: integer("chunk_index").notNull(),
    content: text("content").notNull(),
    contentHash: text("content_hash").notNull(),
    pageNumber: integer("page_number"),
    sectionTitle: text("section_title"),
    embedding: vector("embedding", { dimensions: 768 }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("document_chunks_document_id_idx").on(table.documentId),
    index("document_chunks_content_hash_idx").on(table.contentHash),
    index("document_chunks_embedding_idx").using(
      "hnsw",
      table.embedding.op("vector_cosine_ops")
    ),
  ]
);

// ─── 5. Flashcards ───────────────────────────────────────────────────────────
export const flashcards = pgTable(
  "flashcards",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    documentId: uuid("document_id").references(() => documents.id, {
      onDelete: "set null",
    }),
    topicId: uuid("topic_id").references(() => topics.id, {
      onDelete: "set null",
    }),
    question: text("question").notNull(),
    answer: text("answer").notNull(),
    explanation: text("explanation"),
    difficulty: text("difficulty", { enum: ["easy", "medium", "hard"] })
      .default("medium")
      .notNull(),
    sourceReference: text("source_reference"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("flashcards_user_id_idx").on(table.userId),
    index("flashcards_topic_id_idx").on(table.topicId),
  ]
);

// ─── 6. Assessments ──────────────────────────────────────────────────────────
export const assessments = pgTable(
  "assessments",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    topicIds: jsonb("topic_ids").$type<string[]>().notNull(),
    difficulty: text("difficulty", {
      enum: ["easy", "medium", "hard", "mixed"],
    })
      .default("mixed")
      .notNull(),
    questionCount: integer("question_count").notNull(),
    durationMinutes: integer("duration_minutes").notNull(),
    questionTypes: jsonb("question_types")
      .$type<Array<"mcq" | "true_false" | "short_answer">>()
      .notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("assessments_user_id_idx").on(table.userId)]
);

// ─── 7. Questions ────────────────────────────────────────────────────────────
export const questions = pgTable(
  "questions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    assessmentId: uuid("assessment_id")
      .notNull()
      .references(() => assessments.id, { onDelete: "cascade" }),
    topicId: uuid("topic_id").references(() => topics.id, {
      onDelete: "set null",
    }),
    type: text("type", {
      enum: ["mcq", "true_false", "short_answer"],
    }).notNull(),
    questionText: text("question_text").notNull(),
    options: jsonb("options").$type<string[]>(),
    correctAnswer: text("correct_answer").notNull(),
    gradingCriteria: text("grading_criteria"),
    explanation: text("explanation").notNull(),
    difficulty: text("difficulty", { enum: ["easy", "medium", "hard"] }).notNull(),
    sourceReference: text("source_reference"),
    orderIndex: integer("order_index").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("questions_assessment_id_idx").on(table.assessmentId)]
);

// ─── 8. Quiz Attempts ────────────────────────────────────────────────────────
export const quizAttempts = pgTable(
  "quiz_attempts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    assessmentId: uuid("assessment_id")
      .notNull()
      .references(() => assessments.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    status: text("status", { enum: ["in_progress", "completed"] })
      .default("in_progress")
      .notNull(),
    score: real("score"),
    totalQuestions: integer("total_questions").notNull(),
    correctCount: integer("correct_count"),
    startedAt: timestamp("started_at", { withTimezone: true }).defaultNow().notNull(),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    timeSpentSeconds: integer("time_spent_seconds"),
  },
  (table) => [
    index("quiz_attempts_user_id_idx").on(table.userId),
    index("quiz_attempts_assessment_id_idx").on(table.assessmentId),
  ]
);

// ─── 9. Student Answers ──────────────────────────────────────────────────────
export const studentAnswers = pgTable(
  "student_answers",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    attemptId: uuid("attempt_id")
      .notNull()
      .references(() => quizAttempts.id, { onDelete: "cascade" }),
    questionId: uuid("question_id")
      .notNull()
      .references(() => questions.id, { onDelete: "cascade" }),
    submittedAnswer: text("submitted_answer").notNull(),
    isCorrect: boolean("is_correct"),
    scoreAwarded: real("score_awarded"),
    aiFeedback: text("ai_feedback"),
    timeSpentSeconds: integer("time_spent_seconds"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("student_answers_attempt_question_idx").on(
      table.attemptId,
      table.questionId
    ),
  ]
);

// ─── 10. Performance Analysis (Evidence-based AI Diagnosis) ──────────────────
export const performanceAnalysis = pgTable(
  "performance_analysis",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    attemptId: uuid("attempt_id")
      .notNull()
      .unique()
      .references(() => quizAttempts.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    overallSummary: text("overall_summary").notNull(),
    topicBreakdown: jsonb("topic_breakdown")
      .$type<
        Array<{
          topicId: string;
          topicName: string;
          accuracy: number;
          total: number;
          correct: number;
        }>
      >()
      .notNull(),
    evidenceBasedWeaknesses: jsonb("evidence_based_weaknesses")
      .$type<
        Array<{
          concept: string;
          evidenceQuestionIds: string[];
          misconceptionExplanation: string;
          isEvidenceBacked: boolean;
          suggestedRevision: string;
        }>
      >()
      .notNull(),
    recommendedActions: jsonb("recommended_actions").$type<string[]>().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("performance_analysis_user_id_idx").on(table.userId)]
);

// ─── 11. Study Plans ─────────────────────────────────────────────────────────
export const studyPlans = pgTable(
  "study_plans",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    targetExamDate: timestamp("target_exam_date", { withTimezone: true }),
    dailyMinutesAvailable: integer("daily_minutes_available"),
    items: jsonb("items")
      .$type<
        Array<{
          id: string;
          topicName: string;
          activity: string;
          estimatedMinutes: number;
          priority: "high" | "medium" | "low";
          completed: boolean;
        }>
      >()
      .notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("study_plans_user_id_idx").on(table.userId)]
);

// ─── 12. Revision Schedule (Spaced Repetition) ───────────────────────────────
export const revisionSchedule = pgTable(
  "revision_schedule",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    flashcardId: uuid("flashcard_id")
      .notNull()
      .unique()
      .references(() => flashcards.id, { onDelete: "cascade" }),
    nextReviewAt: timestamp("next_review_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    intervalDays: integer("interval_days").default(1).notNull(),
    easeFactor: real("ease_factor").default(2.5).notNull(),
    repetitions: integer("repetitions").default(0).notNull(),
    lastReviewedAt: timestamp("last_reviewed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("revision_schedule_user_next_review_idx").on(
      table.userId,
      table.nextReviewAt
    ),
  ]
);

// ─── Relations ───────────────────────────────────────────────────────────────
export const documentsRelations = relations(documents, ({ one, many }) => ({
  user: one(users, { fields: [documents.userId], references: [users.id] }),
  topics: many(topics),
  chunks: many(documentChunks),
  flashcards: many(flashcards),
}));

export const topicsRelations = relations(topics, ({ one, many }) => ({
  document: one(documents, {
    fields: [topics.documentId],
    references: [documents.id],
  }),
  chunks: many(documentChunks),
  flashcards: many(flashcards),
}));

export const assessmentsRelations = relations(assessments, ({ many }) => ({
  questions: many(questions),
  attempts: many(quizAttempts),
}));

export const quizAttemptsRelations = relations(quizAttempts, ({ one, many }) => ({
  assessment: one(assessments, {
    fields: [quizAttempts.assessmentId],
    references: [assessments.id],
  }),
  answers: many(studentAnswers),
  analysis: one(performanceAnalysis),
}));
