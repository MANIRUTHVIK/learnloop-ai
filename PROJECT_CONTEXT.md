# LearnLoop AI — Project Context

> **Central Idea:** *Don't just test what you know. Understand what you don't know, learn how to improve, and prove that you've improved.*
> **Core Learning Loop:** `Upload → Understand → Learn → Assess → Diagnose → Improve → Retest`

---

## 1. Project Overview

| Attribute | Value |
|---|---|
| **Working Name** | LearnLoop AI |
| **Project Type** | AI-powered Personal Learning and Assessment Platform |
| **Project Stage** | MVP / Portfolio Prototype |
| **Primary User** | Individual student (single-user application; 1 user created manually in DB, accessed via a Sign-In page) |
| **Target Audience** | College students, competitive examination aspirants, self-learners |
| **Deployment Goal** | Cloud-hosted demonstration (Vercel) |
| **Budget Goal** | ₹0 using free tiers wherever possible (check quotas & terms before deployment) |

### Problem Statement
1. Students struggle to organize large amounts of study material.
2. Creating flashcards and practice questions manually is time-consuming.
3. Traditional quizzes give scores without explaining underlying weaknesses.
4. Students don't know which topics to prioritize.
5. No structured way to track improvement across multiple attempts.
6. Revision is inconsistent and not personalized.

### Business Objectives & Success Criteria
- Functional end-to-end AI learning application connecting notes, quizzes, performance reports, and revision.
- Practical implementation of **RAG** (Retrieval-Augmented Generation) with source-grounded answers.
- Structured AI output generation validated with **Zod**.
- Multi-provider AI integration with **Gemini → Groq** fallback.
- Evidence-based AI performance diagnosis (distinguishing evidence-based misconceptions from assumptions).
- Adaptive learning, spaced-repetition flashcard scheduling, and historical progress tracking.

---

## 2. Authentication & User Model

- **Single-User Prototype:** No public sign-up / registration flow, no multi-user/classroom/teacher features.
- **Sign-In Page:** A `/login` (or `/signin`) page will protect the application using **Custom Email + Password** authentication with `scrypt`/`bcrypt` password hashing and an **HTTP-only signed session cookie**.
- **Manual User Creation:** One user record will be seeded/created manually in the PostgreSQL `users` table (e.g., via seed script or direct DB insert).

---

## 3. Functional Requirements (Modules 1–10)

### Module 1: Document Management
- **Supported Formats:** `PDF`, `DOCX`, `PPTX`, `TXT`, `MD` (images and audio are out of scope for MVP).
- **Max File Size:** Configurable, initially **4 MB** (Vercel Hobby serverless body limit).
- **Storage & Upload Flow (Neon PostgreSQL Only for MVP):**
  - No external object storage (no R2/S3) for MVP: original binary files are not persisted; extracted text, metadata, chunks, topics, and `pgvector` embeddings are stored in **Neon PostgreSQL** via Drizzle ORM.
  - Frontend uploads file to Next.js API route → Backend validates filename, MIME type, extension, and size → Extracts text in-memory → Persists metadata & extracted text → Triggers chunking, topic extraction, and embedding generation.
- **Capabilities:** Extract text while preserving document and page/section references, view extracted content, and delete uploaded documents (cascading chunks, topics, etc. from DB).

### Module 2: Document Processing & Topic Extraction
- Extract, clean, and normalize text from uploaded documents.
- Split content into meaningful chunks (preserving page/section metadata).
- Identify topics and subtopics to form a structured knowledge outline per document.
- Extract important definitions and concepts.
- **Embeddings (Independent of LLM Router):**
  - Use **Gemini embeddings (768 dimensions)** exclusively (Groq has no embedding API).
  - Retry with exponential backoff on `429`, `503`, and transient network errors.
  - Store in **Neon PostgreSQL** (`pgvector` 768-dim column); use the exact same model & dimensions at ingestion and query time.
  - Persist and reuse embeddings for unchanged chunks; if Gemini embeddings remain unavailable after retries, pause ingestion and report a clear error rather than storing incomplete vectors.

### Module 3: Smart Flashcard Generator
- Generate flashcards from uploaded study material.
- **Fields:** Question/concept, Answer, Related topic, Difficulty level, Source document reference, Optional explanation.
- **Capabilities:** Editable and reusable flashcards.

### Module 4: AI Assessment Generator
- **Configuration:** Topic selection, Number of questions, Difficulty level, Question type, Assessment duration.
- **Initial Question Types:** Multiple-choice (MCQ), True/False, Short-answer.
- **Question Fields:** Question text, Answer options (where applicable), Correct answer or grading criteria, Explanation, Topic association, Difficulty level, Source reference.
- All generated questions must be validated against a **Zod** schema.

### Module 5: Quiz Engine
- Start assessment, display questions, select/enter answers, timer functionality, question navigation, submission.
- **Scoring:**
  - Objective questions (MCQ, True/False): **Deterministic** scoring using stored correct answers (never AI-scored).
  - Short-answer questions: AI evaluation using defined grading criteria and source material evidence.
- Results page with explanations.

### Module 6: AI Performance Diagnosis (Key Differentiator)
- Analyze: Overall accuracy, Topic-wise accuracy, Difficulty-wise performance, Incorrect answers, Repeated mistakes across attempts, Misconceptions supported by answer evidence, Time spent per question (supporting signal).
- Explain: Which concepts are weak, which questions reveal the weakness, why answers were incorrect, what to revise, and which practice questions would help.
- **Strict Rule:** Distinguish evidence-based misconceptions from assumptions. A low score alone is not sufficient evidence to diagnose why a mistake was made.

### Module 7: Personalized Study Planner
- Inputs: Weak topics, previous assessment results, available study time, target exam date (optional), revision history, pending flashcards & practice.
- **Recommendation Fields:** Topic to revise, Suggested activity, Estimated duration, Priority, Completion status.

### Module 8: Adaptive Learning
- Repeated mistakes trigger targeted practice.
- Improved topics receive fewer basic questions; difficult concepts get additional explanations.
- Previously weak concepts reappear in future assessments.
- Flashcards scheduled for revision using a simple **spaced-repetition** algorithm initially.

### Module 9: RAG-Based AI Tutor
- Natural-language Q&A grounded in uploaded study materials (explanations, comparisons, summaries, practice questions).
- Retrieve relevant chunks via pgvector → construct prompt → stream grounded answer with source document references.
- Avoid presenting unsupported information as if it came from the uploaded material.

### Module 10: Dashboard & Progress Tracking
- Display: Uploaded documents, Available flashcards, Completed assessments, Overall performance, Topic-wise strengths & weaknesses, Recent learning activity, Pending revisions, Study-plan progress.

---

## 4. Non-Functional Requirements

- **Performance:** Efficient document processing, streaming AI responses, avoid redundant AI calls, cache generated materials, paginate large question/flashcard collections.
- **Reliability:** Gemini → Groq fallback for transient errors (`429`, `503`, retryable network failures/timeouts). Do **not** fall back on invalid API keys, malformed requests, programming errors, or invalid user input. Validate all structured outputs with Zod. Never lose quiz attempts; show clear retry messages if both providers fail.
- **Data Integrity:** PostgreSQL foreign keys and constraints; preserve original source references and assessment history.
- **Security:** Server-side env vars only for API keys and DB credentials; private R2 storage with signed URLs or server-side downloads; strict file type/size validation.

---

## 5. Technical Stack & Architecture

| Layer | Technology |
|---|---|
| **Frontend** | Next.js (App Router) + TypeScript (TypeScript-first) |
| **UI & Styling** | Tailwind CSS + customized `shadcn/ui` (light theme default), Lucide React, Recharts, React Hook Form + Zod |
| **Backend** | Next.js Route Handlers, Server Actions, Server-side services |
| **Primary AI Provider (LLM)** | Google Gemini API |
| **Fallback AI Provider (LLM)** | Groq API (Chat & content generation fallback only) |
| **Embeddings Provider** | Google Gemini Embeddings (`768` dimensions, retry/backoff, independent of LLM router) |
| **AI Orchestration** | LangChain.js (loading, splitting, embeddings, retrieval, RAG) |
| **AI UI / Streaming** | Vercel AI SDK |
| **Structured Validation** | Zod |
| **Database** | Neon PostgreSQL |
| **Vector Search** | `pgvector` (PostgreSQL extension, 768-dim vector column) |
| **ORM & Migrations** | Drizzle ORM + Drizzle Kit (raw SQL via Drizzle for pgvector similarity queries) |
| **Cloud File Storage** | None for MVP (extracted text & metadata stored in Neon PostgreSQL; external object storage can be added later) |
| **Deployment** | Vercel (Hobby free tier) |

### Architecture Flow
```text
                  LEARNLOOP AI
                       |
              Next.js + TypeScript
                       |
              Application Backend
                       |
        +--------------+--------------+
        |              |              |
   Documents       Learning       AI Tutor
   Management      Engine         Interface
        |              |              |
        +--------------+--------------+
                       |
                  AI Service
                       |
                 AI Router
                       |
              +--------+--------+
              |                 |
            Gemini             Groq
           Primary           Fallback
              |                 |
              +--------+--------+
                       |
               Zod Validation
                       |
             LangChain.js / RAG
                       |
             Neon PostgreSQL
                  + pgvector
       (Metadata, Extracted Text & Vectors)
```

---

## 6. Proposed Database Schema (PostgreSQL + Drizzle ORM)

All tables use UUID primary keys, foreign keys, timestamps, and appropriate indexes.

| Table | Responsibility |
|---|---|
| `users` | Single-user profile, credentials, and settings (manually seeded) |
| `documents` | Uploaded document metadata, status, and R2 object keys |
| `topics` | Extracted topics and subtopics linked to documents |
| `document_chunks` | Extracted text chunks, page/section metadata, and `pgvector` embeddings |
| `flashcards` | Generated learning cards (editable, linked to topic & source document) |
| `assessments` | Assessment configurations (topics, difficulty, count, duration) |
| `questions` | Assessment questions, options, correct answers/criteria, explanations |
| `quiz_attempts` | Assessment attempt records, scores, timing, status |
| `student_answers` | Submitted answers, correctness, time spent |
| `performance_analysis` | AI-generated evidence-based diagnosis |
| `study_plans` | Personalized study plans and recommendations |
| `revision_schedule` | Spaced-repetition scheduling for flashcards/topics |

---

## 7. MVP Development Phases

1. **Phase 1 — Foundation:** Initialize Next.js + TypeScript, Neon PostgreSQL + `pgvector`, Drizzle ORM & Drizzle Kit, Cloudflare R2, Gemini & Groq clients, AI provider router, and manual-user Sign-In flow.
2. **Phase 2 — Document Intelligence:** Document upload, file validation, text extraction, chunking, topic extraction, embedding generation, vector storage.
3. **Phase 3 — Learning Material Generation:** Flashcard generation, structured question generation, Zod validation, DB persistence.
4. **Phase 4 — Assessment Engine:** Assessment creation, quiz UI, timer, answer submission, deterministic objective scoring, AI short-answer grading, results page.
5. **Phase 5 — Learning Intelligence:** Topic-wise performance analysis, evidence-based weakness diagnosis, mistake analysis, personalized study plan, targeted practice recommendations.
6. **Phase 6 — AI Tutor & Revision:** RAG Q&A with source citations, flashcard revision UI, spaced-repetition scheduling, historical progress tracking.
7. **Phase 7 — Polish & Deployment:** Dashboard, error handling, loading states, UI refinement, testing, Vercel deployment.

---

## 8. Out of Scope (Initial Prototype)

- Multi-user accounts / self-registration / user management
- Teacher & classroom dashboards, collaborative learning, live classrooms
- Mobile apps
- Image OCR for handwritten notes; audio recording & transcription; voice agents
- Payment gateways & subscriptions
- Complex enterprise administration & advanced analytics infrastructure
