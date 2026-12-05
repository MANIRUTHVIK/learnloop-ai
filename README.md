# LearnLoop AI

> **Don't just test what you know. Understand what you don't know, learn how to improve, and prove that you've improved.**

LearnLoop AI is an AI-powered personal learning and assessment platform that connects study notes, flashcards, quizzes, performance diagnosis, and revision into one continuous feedback loop:

**Upload → Understand → Learn → Assess → Diagnose → Improve → Retest**

---

## Problem Statement

Students commonly struggle with fragmented study workflows:
1. Large amounts of unstructured notes across PDFs, slides, and docs.
2. Manually creating flashcards and practice quizzes takes too much time.
3. Traditional quizzes show a score without explaining *why* mistakes happened or which concepts are weak.
4. No clear way to prioritize what to revise next or track improvement across attempts.

---

## Solution

LearnLoop AI turns uploaded study materials into a structured, adaptive learning cycle:
- **Document Intelligence:** Extracts text from `PDF`, `DOCX`, `PPTX`, `TXT`, and `MD` files, builds a structured outline of topics, subtopics, and key definitions, and indexes vector chunks for semantic retrieval.
- **Smart Flashcards & Spaced Revision:** Generates editable, source-grounded flashcards and schedules reviews using spaced repetition.
- **Assessment Engine:** Generates configurable quizzes (`MCQ`, `True/False`, `Short Answer`) with deterministic scoring for objective questions and criteria-based grading for short answers.
- **Evidence-Based Performance Diagnosis:** Breaks down topic-wise accuracy and distinguishes misconceptions backed by actual answer evidence from unanswered gaps.
- **Personalized Study Planner:** Creates prioritized revision plans based on weak topics, due flashcards, and available study time.
- **AI Tutor:** Answers questions grounded directly in your uploaded study materials with source citations.

---

## Tech Stack

- **Framework:** Next.js 16 (App Router) + TypeScript
- **UI & Charts:** Tailwind CSS, Lucide React, Recharts, React Hook Form + Zod
- **Database & Vector Search:** Neon PostgreSQL + `pgvector` + Drizzle ORM
- **AI & Orchestration:** Vercel AI SDK, LangChain.js, Google Gemini (primary + embeddings), Groq (fallback)
- **Deployment:** Vercel

---

## Local Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env` and fill in your `DATABASE_URL`, `AUTH_SECRET`, `SEED_USER_*`, `GOOGLE_GENERATIVE_AI_API_KEY`, and `GROQ_API_KEY`.
3. Push the database schema and seed your user:
   ```bash
   npm run db:push
   npm run db:seed
   ```
4. Start the development server:
   ```bash
   npm run dev
   ```
