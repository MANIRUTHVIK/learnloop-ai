import "dotenv/config";
import { createHash, randomUUID } from "crypto";
import { and, eq, inArray } from "drizzle-orm";
import { getDb } from "./index";
import {
  assessments,
  documentChunks,
  documents,
  flashcards,
  performanceAnalysis,
  questions,
  quizAttempts,
  revisionSchedule,
  studentAnswers,
  studyPlans,
  topics,
  users,
} from "./schema";
import { embedChunks } from "../lib/ai/embeddings";

const DEMO_DOC_TITLES = [
  "DBMS Normalization & Indexing",
  "Transactions & Concurrency Control",
  "OS Deadlocks & CPU Scheduling",
];

const DEMO_ASSESSMENT_TITLES = [
  "DBMS Normalization Baseline",
  "Transactions & Indexing Practice",
  "Full Systems & DBMS Review",
];

const DEMO_PLAN_TITLE = "Interview & Systems Revision Plan";

function sha256(text: string): string {
  return createHash("sha256").update(text).digest("hex");
}

function daysAgo(days: number): Date {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d;
}

function daysFromNow(days: number): Date {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d;
}

async function resetDemoData(userId: string) {
  const db = getDb();
  await db
    .delete(documents)
    .where(
      and(
        eq(documents.userId, userId),
        inArray(documents.title, DEMO_DOC_TITLES)
      )
    );
  await db
    .delete(assessments)
    .where(
      and(
        eq(assessments.userId, userId),
        inArray(assessments.title, DEMO_ASSESSMENT_TITLES)
      )
    );
  await db
    .delete(studyPlans)
    .where(
      and(eq(studyPlans.userId, userId), eq(studyPlans.title, DEMO_PLAN_TITLE))
    );
  console.log("Cleared existing demo data.");
}

async function seedDemo() {
  const email = process.env.SEED_USER_EMAIL?.trim().toLowerCase();
  if (!email) {
    throw new Error("SEED_USER_EMAIL must be set in .env");
  }

  const db = getDb();
  const [user] = await db
    .select({ id: users.id, name: users.name })
    .from(users)
    .where(eq(users.email, email))
    .limit(1);

  if (!user) {
    throw new Error(
      `User ${email} not found. Run "npm run db:seed" first.`
    );
  }

  const shouldReset = process.argv.includes("--reset");
  if (shouldReset) {
    await resetDemoData(user.id);
    if (process.argv.includes("--only-reset")) return;
  }

  const existingDemo = await db
    .select({ id: documents.id })
    .from(documents)
    .where(
      and(
        eq(documents.userId, user.id),
        inArray(documents.title, DEMO_DOC_TITLES)
      )
    )
    .limit(1);

  if (existingDemo.length > 0) {
    console.log(
      "Demo data already exists. Pass --reset to recreate it: npm run db:seed:demo -- --reset"
    );
    return;
  }

  // ── 1. Seed 3 Processed Documents, Topics & Chunks ───────────────────────
  const docSpecs = [
    {
      title: "DBMS Normalization & Indexing",
      originalFilename: "dbms-normalization-indexing.pdf",
      mimeType: "application/pdf",
      fileSize: 1_240_500,
      pageCount: 14,
      createdAt: daysAgo(18),
      extractedText:
        "Normalization reduces data redundancy and update anomalies. 1NF requires atomic values. 2NF eliminates partial dependencies on a composite key. 3NF eliminates transitive dependencies (non-prime attribute depending on another non-prime attribute). BCNF requires every determinant to be a superkey.\n\nIndexing speeds up reads using B+ Trees and Hash indexes. A clustered index determines the physical order of data rows in a table (only one per table). A non-clustered index stores pointers to the physical data rows and allows multiple indexes per table.",
      topics: [
        {
          name: "Normalization Forms (1NF–BCNF)",
          description:
            "Progressive decomposition of relational schemas to eliminate redundancy and anomalies.",
          keyDefinitions: [
            {
              term: "3NF (Third Normal Form)",
              definition:
                "Relation is in 2NF and has no transitive dependencies of non-prime attributes on candidate keys.",
            },
            {
              term: "BCNF",
              definition:
                "For every non-trivial functional dependency X -> Y, X must be a superkey.",
            },
          ],
        },
        {
          name: "B+ Tree & Clustered Indexing",
          description:
            "Disk-friendly balanced tree structures and physical vs logical row ordering.",
          keyDefinitions: [
            {
              term: "Clustered Index",
              definition:
                "Sorts and stores the actual data rows in the table based on key values (one per table).",
            },
            {
              term: "Non-Clustered Index",
              definition:
                "Separate structure containing key values and row pointers to the heap or clustered index.",
            },
          ],
        },
      ],
      chunks: [
        {
          pageNumber: 3,
          sectionTitle: "Page 3 — Normal Forms",
          content:
            "First Normal Form (1NF) enforces atomic column values. Second Normal Form (2NF) removes partial dependencies where a non-prime attribute depends on part of a composite primary key. Third Normal Form (3NF) removes transitive dependencies, and Boyce-Codd Normal Form (BCNF) requires every determinant to be a superkey.",
        },
        {
          pageNumber: 9,
          sectionTitle: "Page 9 — Clustered vs Non-Clustered Indexes",
          content:
            "A clustered index defines the physical sort order of rows in a table, so a table can have only one clustered index. A non-clustered index maintains a separate B+ Tree whose leaf nodes hold pointers to the underlying data rows, enabling multiple secondary indexes.",
        },
      ],
    },
    {
      title: "Transactions & Concurrency Control",
      originalFilename: "transactions-concurrency.docx",
      mimeType:
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      fileSize: 842_100,
      pageCount: 11,
      createdAt: daysAgo(14),
      extractedText:
        "ACID properties ensure reliable database transactions: Atomicity (all or nothing), Consistency (valid state transitions), Isolation (concurrent execution equivalence), Durability (committed changes survive crashes).\n\nTwo-Phase Locking (2PL) guarantees conflict serializability via a growing phase (acquiring locks) and shrinking phase (releasing locks). Strict 2PL holds exclusive locks until commit to prevent cascading aborts. MVCC allows readers not to block writers by keeping row snapshots.",
      topics: [
        {
          name: "ACID Properties",
          description:
            "Core guarantees for safe, fault-tolerant database transactions.",
          keyDefinitions: [
            {
              term: "Atomicity",
              definition:
                "A transaction executes completely or rolls back entirely on failure.",
            },
            {
              term: "Isolation",
              definition:
                "Concurrent transactions do not expose intermediate uncommitted states.",
            },
          ],
        },
        {
          name: "Two-Phase Locking & MVCC",
          description:
            "Lock-based and snapshot-based concurrency control mechanisms.",
          keyDefinitions: [
            {
              term: "Strict 2PL",
              definition:
                "Holds all exclusive locks until the transaction commits or aborts, preventing dirty reads and cascading rollbacks.",
            },
            {
              term: "MVCC",
              definition:
                "Multi-Version Concurrency Control maintains multiple row versions so readers never block writers.",
            },
          ],
        },
      ],
      chunks: [
        {
          pageNumber: 2,
          sectionTitle: "Section 1 — ACID Guarantees",
          content:
            "Atomicity ensures all-or-nothing execution using write-ahead logging (WAL). Isolation levels (Read Committed, Repeatable Read, Serializable) trade concurrency against anomalies like dirty reads, non-repeatable reads, and phantom reads.",
        },
        {
          pageNumber: 7,
          sectionTitle: "Section 3 — 2PL and MVCC",
          content:
            "Strict Two-Phase Locking guarantees conflict serializability and prevents cascading aborts by holding exclusive locks until commit. MVCC avoids read-write lock contention by serving consistent snapshots based on transaction timestamps.",
        },
      ],
    },
    {
      title: "OS Deadlocks & CPU Scheduling",
      originalFilename: "os-deadlocks-scheduling.pptx",
      mimeType:
        "application/vnd.openxmlformats-officedocument.presentationml.presentation",
      fileSize: 1_620_000,
      pageCount: 16,
      createdAt: daysAgo(10),
      extractedText:
        "Deadlock requires four Coffman conditions simultaneously: Mutual Exclusion, Hold and Wait, No Preemption, and Circular Wait. Banker's Algorithm avoids deadlocks by checking for a safe state before granting resource requests.\n\nCPU scheduling algorithms include FCFS, SJF (optimal average waiting time, risks starvation), Round Robin (fair time quantum), and Multi-Level Feedback Queue.",
      topics: [
        {
          name: "Deadlock Conditions & Avoidance",
          description:
            "Coffman conditions and safe-state resource allocation with Banker's Algorithm.",
          keyDefinitions: [
            {
              term: "Coffman Conditions",
              definition:
                "Mutual Exclusion, Hold and Wait, No Preemption, Circular Wait — all four must hold for deadlock.",
            },
            {
              term: "Banker's Algorithm",
              definition:
                "Checks whether granting a resource request leaves the system in a safe sequence.",
            },
          ],
        },
        {
          name: "CPU Scheduling Algorithms",
          description:
            "Preemptive and non-preemptive scheduling trade-offs between throughput, turnaround, and starvation.",
          keyDefinitions: [
            {
              term: "Round Robin",
              definition:
                "Preemptive time-sliced scheduling offering bounded response time.",
            },
            {
              term: "SJF",
              definition:
                "Shortest Job First minimizes average waiting time but can starve long processes.",
            },
          ],
        },
      ],
      chunks: [
        {
          pageNumber: 5,
          sectionTitle: "Slide 5 — Deadlock Conditions",
          content:
            "A deadlock occurs only if Mutual Exclusion, Hold and Wait, No Preemption, and Circular Wait all hold at once. Breaking Circular Wait by imposing a strict global lock ordering prevents deadlocks.",
        },
        {
          pageNumber: 12,
          sectionTitle: "Slide 12 — CPU Scheduling",
          content:
            "Shortest Job First (SJF) achieves the minimum average waiting time among non-preemptive schedulers, while Round Robin ensures fairness and low response time using a fixed time quantum.",
        },
      ],
    },
  ];

  // Attempt optional Gemini embeddings so AI Tutor works out of the box
  const allChunkTexts = docSpecs.flatMap((d) => d.chunks.map((c) => c.content));
  let chunkVectors: Array<number[] | null> = allChunkTexts.map(() => null);
  if (process.env.GOOGLE_GENERATIVE_AI_API_KEY) {
    try {
      console.log("Generating 768-dim embeddings for demo chunks...");
      chunkVectors = await embedChunks(allChunkTexts);
    } catch (err) {
      console.warn(
        "Skipping embeddings for demo seed (API unavailable):",
        err instanceof Error ? err.message : err
      );
    }
  }

  let vecCursor = 0;
  const topicIdsByName = new Map<string, string>();

  for (const spec of docSpecs) {
    const [insertedDoc] = await db
      .insert(documents)
      .values({
        userId: user.id,
        title: spec.title,
        originalFilename: spec.originalFilename,
        mimeType: spec.mimeType,
        fileSize: spec.fileSize,
        extractedText: spec.extractedText,
        contentHash: sha256(spec.extractedText),
        pageCount: spec.pageCount,
        processingStatus: "completed",
        createdAt: spec.createdAt,
        updatedAt: spec.createdAt,
      })
      .returning();

    const insertedTopics = await db
      .insert(topics)
      .values(
        spec.topics.map((t) => ({
          documentId: insertedDoc.id,
          name: t.name,
          description: t.description,
          keyDefinitions: t.keyDefinitions,
          createdAt: spec.createdAt,
        }))
      )
      .returning();

    for (const t of insertedTopics) {
      topicIdsByName.set(t.name, t.id);
    }

    await db.insert(documentChunks).values(
      spec.chunks.map((c, idx) => {
        const embedding = chunkVectors[vecCursor++];
        return {
          documentId: insertedDoc.id,
          topicId: insertedTopics[idx % insertedTopics.length].id,
          chunkIndex: idx,
          content: c.content,
          contentHash: sha256(c.content),
          pageNumber: c.pageNumber,
          sectionTitle: c.sectionTitle,
          embedding,
          createdAt: spec.createdAt,
        };
      })
    );
  }

  // ── 2. Seed 12 Flashcards + Spaced-Repetition Schedule (5 due now) ───────
  const flashcardSpecs: Array<{
    topicName: string;
    question: string;
    answer: string;
    explanation: string;
    difficulty: "easy" | "medium" | "hard";
    sourceReference: string;
    dueNow: boolean;
  }> = [
    {
      topicName: "Normalization Forms (1NF–BCNF)",
      question: "What dependency does 3NF eliminate that 2NF allows?",
      answer: "Transitive dependencies of non-prime attributes on a candidate key.",
      explanation: "If A -> B and B -> C where B is non-prime, C transitively depends on A.",
      difficulty: "medium",
      sourceReference: "DBMS Normalization & Indexing (Page 3)",
      dueNow: true,
    },
    {
      topicName: "Normalization Forms (1NF–BCNF)",
      question: "How does BCNF differ from 3NF?",
      answer: "BCNF requires every determinant in a non-trivial FD to be a superkey.",
      explanation: "3NF allows X -> A if A is a prime attribute, whereas BCNF forbids it unless X is a superkey.",
      difficulty: "hard",
      sourceReference: "DBMS Normalization & Indexing (Page 3)",
      dueNow: true,
    },
    {
      topicName: "B+ Tree & Clustered Indexing",
      question: "How many clustered indexes can a single database table have?",
      answer: "At most one clustered index per table.",
      explanation: "A clustered index dictates the physical sort order of the data rows.",
      difficulty: "easy",
      sourceReference: "DBMS Normalization & Indexing (Page 9)",
      dueNow: false,
    },
    {
      topicName: "B+ Tree & Clustered Indexing",
      question: "What do the leaf nodes of a non-clustered index store?",
      answer: "Index key values paired with row pointers (RID or clustered key).",
      explanation: "Non-clustered indexes require an extra lookup to fetch full row columns unless covering.",
      difficulty: "medium",
      sourceReference: "DBMS Normalization & Indexing (Page 9)",
      dueNow: true,
    },
    {
      topicName: "ACID Properties",
      question: "Which ACID property guarantees that committed data survives a power failure?",
      answer: "Durability.",
      explanation: "Typically implemented via Write-Ahead Logging (WAL) flushed to non-volatile storage.",
      difficulty: "easy",
      sourceReference: "Transactions & Concurrency Control (Section 1)",
      dueNow: false,
    },
    {
      topicName: "Two-Phase Locking & MVCC",
      question: "Why does Strict 2PL hold exclusive locks until commit or abort?",
      answer: "To prevent dirty reads and cascading aborts.",
      explanation: "If another transaction read uncommitted changes, a rollback would force cascading rollbacks.",
      difficulty: "medium",
      sourceReference: "Transactions & Concurrency Control (Section 3)",
      dueNow: true,
    },
    {
      topicName: "Two-Phase Locking & MVCC",
      question: "How does MVCC allow readers not to block writers?",
      answer: "By keeping timestamped row versions so readers see a consistent snapshot.",
      explanation: "Writers create a new version instead of overwriting in-place while active readers read older snapshots.",
      difficulty: "hard",
      sourceReference: "Transactions & Concurrency Control (Section 3)",
      dueNow: false,
    },
    {
      topicName: "Deadlock Conditions & Avoidance",
      question: "Name the four Coffman conditions required for a deadlock.",
      answer: "Mutual Exclusion, Hold and Wait, No Preemption, and Circular Wait.",
      explanation: "Breaking any single condition guarantees deadlock cannot occur.",
      difficulty: "easy",
      sourceReference: "OS Deadlocks & CPU Scheduling (Slide 5)",
      dueNow: false,
    },
    {
      topicName: "Deadlock Conditions & Avoidance",
      question: "Which Coffman condition is broken by imposing a global lock acquisition order?",
      answer: "Circular Wait.",
      explanation: "If resources are always requested in strictly increasing order, no cycle can form.",
      difficulty: "medium",
      sourceReference: "OS Deadlocks & CPU Scheduling (Slide 5)",
      dueNow: true,
    },
    {
      topicName: "CPU Scheduling Algorithms",
      question: "Which scheduling algorithm minimizes average waiting time but risks starvation?",
      answer: "Shortest Job First (SJF).",
      explanation: "Long CPU-bound jobs may starve if short jobs keep arriving.",
      difficulty: "medium",
      sourceReference: "OS Deadlocks & CPU Scheduling (Slide 12)",
      dueNow: false,
    },
  ];

  const insertedCards = await db
    .insert(flashcards)
    .values(
      flashcardSpecs.map((fc) => ({
        userId: user.id,
        topicId: topicIdsByName.get(fc.topicName) ?? null,
        question: fc.question,
        answer: fc.answer,
        explanation: fc.explanation,
        difficulty: fc.difficulty,
        sourceReference: fc.sourceReference,
      }))
    )
    .returning();

  await db.insert(revisionSchedule).values(
    insertedCards.map((card, idx) => {
      const dueNow = flashcardSpecs[idx].dueNow;
      return {
        userId: user.id,
        flashcardId: card.id,
        nextReviewAt: dueNow ? daysAgo(1) : daysFromNow(5 + idx),
        intervalDays: dueNow ? 1 : 6,
        easeFactor: dueNow ? 2.3 : 2.6,
        repetitions: dueNow ? 0 : 2,
        lastReviewedAt: dueNow ? null : daysAgo(2),
      };
    })
  );

  // ── 3. Seed 3 Assessments & 5 Ascending-Score Attempts + Diagnoses ───────
  const normTopicId = topicIdsByName.get("Normalization Forms (1NF–BCNF)")!;
  const indexTopicId = topicIdsByName.get("B+ Tree & Clustered Indexing")!;
  const lockTopicId = topicIdsByName.get("Two-Phase Locking & MVCC")!;
  const deadlockTopicId = topicIdsByName.get("Deadlock Conditions & Avoidance")!;

  const [a1, a2, a3] = await db
    .insert(assessments)
    .values([
      {
        userId: user.id,
        title: "DBMS Normalization Baseline",
        topicIds: [normTopicId, indexTopicId],
        difficulty: "medium",
        questionCount: 4,
        durationMinutes: 15,
        questionTypes: ["mcq", "true_false"],
        createdAt: daysAgo(16),
      },
      {
        userId: user.id,
        title: "Transactions & Indexing Practice",
        topicIds: [indexTopicId, lockTopicId],
        difficulty: "hard",
        questionCount: 4,
        durationMinutes: 15,
        questionTypes: ["mcq", "true_false"],
        createdAt: daysAgo(9),
      },
      {
        userId: user.id,
        title: "Full Systems & DBMS Review",
        topicIds: [normTopicId, indexTopicId, lockTopicId, deadlockTopicId],
        difficulty: "mixed",
        questionCount: 5,
        durationMinutes: 20,
        questionTypes: ["mcq", "true_false"],
        createdAt: daysAgo(2),
      },
    ])
    .returning();

  const a3Questions = await db
    .insert(questions)
    .values([
      {
        assessmentId: a3.id,
        topicId: normTopicId,
        type: "mcq",
        questionText: "Which normal form eliminates transitive dependencies?",
        options: ["1NF", "2NF", "3NF", "UNF"],
        correctAnswer: "3NF",
        explanation: "3NF removes transitive dependencies of non-prime attributes on candidate keys.",
        difficulty: "easy",
        sourceReference: "DBMS Normalization & Indexing (Page 3)",
        orderIndex: 0,
      },
      {
        assessmentId: a3.id,
        topicId: indexTopicId,
        type: "true_false",
        questionText: "A single database table can have multiple clustered indexes.",
        options: ["True", "False"],
        correctAnswer: "False",
        explanation: "A clustered index determines physical row order, so only one can exist per table.",
        difficulty: "easy",
        sourceReference: "DBMS Normalization & Indexing (Page 9)",
        orderIndex: 1,
      },
      {
        assessmentId: a3.id,
        topicId: lockTopicId,
        type: "mcq",
        questionText: "What does Strict 2PL prevent by holding exclusive locks until commit?",
        options: [
          "Cascading aborts",
          "Deadlocks completely",
          "Index fragmentation",
          "Buffer pool eviction",
        ],
        correctAnswer: "Cascading aborts",
        explanation: "Holding exclusive locks until commit prevents other transactions from reading uncommitted writes.",
        difficulty: "medium",
        sourceReference: "Transactions & Concurrency Control (Section 3)",
        orderIndex: 2,
      },
      {
        assessmentId: a3.id,
        topicId: deadlockTopicId,
        type: "mcq",
        questionText: "Ordering all resources globally breaks which Coffman condition?",
        options: [
          "Mutual Exclusion",
          "Hold and Wait",
          "No Preemption",
          "Circular Wait",
        ],
        correctAnswer: "Circular Wait",
        explanation: "Total ordering prevents cyclic lock wait chains.",
        difficulty: "medium",
        sourceReference: "OS Deadlocks & CPU Scheduling (Slide 5)",
        orderIndex: 3,
      },
      {
        assessmentId: a3.id,
        topicId: lockTopicId,
        type: "mcq",
        questionText: "How does MVCC prevent readers from blocking writers?",
        options: [
          "By disabling isolation",
          "By serving timestamped row snapshots",
          "By locking the entire table",
          "By dropping indexes",
        ],
        correctAnswer: "By serving timestamped row snapshots",
        explanation: "MVCC keeps multiple row versions so readers read consistent past snapshots.",
        difficulty: "hard",
        sourceReference: "Transactions & Concurrency Control (Section 3)",
        orderIndex: 4,
      },
    ])
    .returning();

  // 5 completed attempts showing upward progression: 58% -> 66% -> 75% -> 80% -> 88%
  const [att1, att2, att3, att4, att5] = await db
    .insert(quizAttempts)
    .values([
      {
        assessmentId: a1.id,
        userId: user.id,
        status: "completed",
        score: 58,
        totalQuestions: 4,
        correctCount: 2,
        startedAt: daysAgo(16),
        completedAt: daysAgo(16),
        timeSpentSeconds: 610,
      },
      {
        assessmentId: a1.id,
        userId: user.id,
        status: "completed",
        score: 66,
        totalQuestions: 4,
        correctCount: 3,
        startedAt: daysAgo(12),
        completedAt: daysAgo(12),
        timeSpentSeconds: 540,
      },
      {
        assessmentId: a2.id,
        userId: user.id,
        status: "completed",
        score: 75,
        totalQuestions: 4,
        correctCount: 3,
        startedAt: daysAgo(8),
        completedAt: daysAgo(8),
        timeSpentSeconds: 495,
      },
      {
        assessmentId: a3.id,
        userId: user.id,
        status: "completed",
        score: 80,
        totalQuestions: 5,
        correctCount: 4,
        startedAt: daysAgo(4),
        completedAt: daysAgo(4),
        timeSpentSeconds: 520,
      },
      {
        assessmentId: a3.id,
        userId: user.id,
        status: "completed",
        score: 88,
        totalQuestions: 5,
        correctCount: 4,
        startedAt: daysAgo(1),
        completedAt: daysAgo(1),
        timeSpentSeconds: 445,
      },
    ])
    .returning();

  // Populate student answers & cached diagnosis for the latest attempt (att5) and att4
  await db.insert(studentAnswers).values([
    {
      attemptId: att5.id,
      questionId: a3Questions[0].id,
      submittedAnswer: "3NF",
      isCorrect: true,
      scoreAwarded: 1,
      timeSpentSeconds: 32,
    },
    {
      attemptId: att5.id,
      questionId: a3Questions[1].id,
      submittedAnswer: "False",
      isCorrect: true,
      scoreAwarded: 1,
      timeSpentSeconds: 28,
    },
    {
      attemptId: att5.id,
      questionId: a3Questions[2].id,
      submittedAnswer: "Deadlocks completely",
      isCorrect: false,
      scoreAwarded: 0,
      timeSpentSeconds: 95,
    },
    {
      attemptId: att5.id,
      questionId: a3Questions[3].id,
      submittedAnswer: "Circular Wait",
      isCorrect: true,
      scoreAwarded: 1,
      timeSpentSeconds: 44,
    },
    {
      attemptId: att5.id,
      questionId: a3Questions[4].id,
      submittedAnswer: "By serving timestamped row snapshots",
      isCorrect: true,
      scoreAwarded: 1,
      timeSpentSeconds: 61,
    },
  ]);

  await db.insert(performanceAnalysis).values({
    attemptId: att5.id,
    userId: user.id,
    overallSummary:
      "Strong overall mastery (88%), with clear improvement in Normalization, Indexing, and Deadlock prevention. One evidence-backed misconception remains around Strict 2PL vs deadlock prevention.",
    topicBreakdown: [
      {
        topicId: normTopicId,
        topicName: "Normalization Forms",
        accuracy: 100,
        total: 1,
        correct: 1,
      },
      {
        topicId: indexTopicId,
        topicName: "Clustered Indexing",
        accuracy: 100,
        total: 1,
        correct: 1,
      },
      {
        topicId: deadlockTopicId,
        topicName: "Deadlock Avoidance",
        accuracy: 100,
        total: 1,
        correct: 1,
      },
      {
        topicId: lockTopicId,
        topicName: "2PL & MVCC",
        accuracy: 50,
        total: 2,
        correct: 1,
      },
    ],
    evidenceBasedWeaknesses: [
      {
        concept: "Strict 2PL vs Deadlock Prevention",
        evidenceQuestionIds: [a3Questions[2].id],
        misconceptionExplanation:
          "You selected 'Deadlocks completely' instead of 'Cascading aborts'. While Strict 2PL guarantees conflict serializability and prevents dirty reads/cascading aborts, holding locks longer can actually still permit deadlocks.",
        isEvidenceBacked: true,
        suggestedRevision:
          "Review Section 3 of Transactions & Concurrency Control comparing Strict 2PL guarantees with deadlock detection.",
      },
    ],
    recommendedActions: [
      "Review the 2 due flashcards on Strict 2PL and non-clustered indexes.",
      "Retake a targeted 5-question quiz on Concurrency Control to verify 100% mastery.",
    ],
  });

  // Also keep att1..att4 referenced cleanly so no unused var warnings
  void [att1, att2, att3, att4];

  // ── 4. Seed Personalized Study Plan (3 of 5 completed) ───────────────────
  await db.insert(studyPlans).values({
    userId: user.id,
    title: DEMO_PLAN_TITLE,
    dailyMinutesAvailable: 60,
    targetExamDate: daysFromNow(14),
    items: [
      {
        id: randomUUID(),
        topicName: "Normalization Forms (1NF–BCNF)",
        activity: "Revise 3NF vs BCNF decomposition examples",
        estimatedMinutes: 20,
        priority: "high",
        completed: true,
      },
      {
        id: randomUUID(),
        topicName: "B+ Tree & Clustered Indexing",
        activity: "Review clustered vs non-clustered leaf pointers",
        estimatedMinutes: 15,
        priority: "medium",
        completed: true,
      },
      {
        id: randomUUID(),
        topicName: "OS Deadlocks & CPU Scheduling",
        activity: "Practice Coffman conditions & Banker's Algorithm trace",
        estimatedMinutes: 20,
        priority: "medium",
        completed: true,
      },
      {
        id: randomUUID(),
        topicName: "Two-Phase Locking & MVCC",
        activity: "Clarify Strict 2PL vs deadlock prevention in notes",
        estimatedMinutes: 25,
        priority: "high",
        completed: false,
      },
      {
        id: randomUUID(),
        topicName: "Spaced Repetition",
        activity: "Complete all 5 due flashcards in Revision queue",
        estimatedMinutes: 10,
        priority: "low",
        completed: false,
      },
    ],
  });

  console.log("Demo seed completed successfully for:", email);
}

seedDemo()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("Demo seed failed:", err);
    process.exit(1);
  });
