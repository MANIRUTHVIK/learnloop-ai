import Link from "next/link";
import {
  BookOpen,
  LayoutDashboard,
  FolderOpen,
  Layers,
  ClipboardCheck,
  Bot,
  ArrowRight,
} from "lucide-react";

export default function NotFoundPage() {
  return (
    <div className="flex min-h-screen flex-col bg-[#faf8ff] text-[#131b2e]">
      <header className="sticky top-0 z-50 w-full border-b border-[#c7c4d8]/60 bg-white shadow-xs">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-8">
          <Link
            href="/dashboard"
            className="flex items-center gap-2.5 text-lg font-semibold tracking-tight text-[#131b2e]"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#4f46e5] text-white">
              <BookOpen className="h-4 w-4" />
            </span>
            <span>LearnLoop AI</span>
          </Link>

          <Link
            href="/dashboard"
            className="rounded-lg px-3 py-1.5 text-sm font-semibold text-[#3525cd] transition-colors hover:bg-[#f2f3ff]"
          >
            Dashboard
          </Link>
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center px-6 py-16 sm:px-8">
        <div className="mx-auto w-full max-w-3xl text-center">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full bg-[#e2dfff] px-3.5 py-1.5 text-xs font-semibold text-[#3525cd]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#4f46e5]" />
            <span>404 · Page Not Found</span>
          </div>

          <h1 className="mb-4 text-3xl font-bold tracking-tight text-[#131b2e] sm:text-4xl">
            We couldn&apos;t find that page
          </h1>
          <p className="mx-auto mb-8 max-w-xl text-base text-[#464555]">
            The study material, quiz, or link you&apos;re looking for may have
            been moved or doesn&apos;t exist.
          </p>

          <div className="mb-14 flex flex-wrap items-center justify-center gap-4">
            <Link
              href="/dashboard"
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#4f46e5] px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#3525cd]"
            >
              <LayoutDashboard className="h-4 w-4" />
              <span>Back to Dashboard</span>
            </Link>
            <Link
              href="/documents"
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#c7c4d8] bg-white px-5 py-2.5 text-sm font-semibold text-[#131b2e] transition-colors hover:border-[#777587] hover:bg-[#f2f3ff]"
            >
              <FolderOpen className="h-4 w-4" />
              <span>Browse Documents</span>
            </Link>
          </div>

          <div className="grid grid-cols-1 gap-6 text-left md:grid-cols-3">
            <Link
              href="/flashcards"
              className="group rounded-xl border border-[#c7c4d8]/70 bg-white p-5 transition-all duration-150 hover:border-[#777587] hover:shadow-md"
            >
              <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-lg bg-[#e2dfff] text-[#3525cd]">
                <Layers className="h-5 w-5" />
              </div>
              <div className="mb-1 flex items-center justify-between">
                <h2 className="text-sm font-semibold text-[#131b2e]">
                  Smart Flashcards
                </h2>
                <ArrowRight className="h-4 w-4 text-[#464555] transition-colors group-hover:text-[#3525cd]" />
              </div>
              <p className="text-xs leading-relaxed text-[#464555]">
                Review due decks and keep your spaced repetition streak on
                track.
              </p>
            </Link>

            <Link
              href="/assessments"
              className="group rounded-xl border border-[#c7c4d8]/70 bg-white p-5 transition-all duration-150 hover:border-[#777587] hover:shadow-md"
            >
              <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-lg bg-[#6cf8bb]/60 text-[#006c49]">
                <ClipboardCheck className="h-5 w-5" />
              </div>
              <div className="mb-1 flex items-center justify-between">
                <h2 className="text-sm font-semibold text-[#131b2e]">
                  Assessments
                </h2>
                <ArrowRight className="h-4 w-4 text-[#464555] transition-colors group-hover:text-[#3525cd]" />
              </div>
              <p className="text-xs leading-relaxed text-[#464555]">
                Test your mastery with adaptive quizzes and instant feedback.
              </p>
            </Link>

            <Link
              href="/tutor"
              className="group rounded-xl border border-[#c7c4d8]/70 bg-white p-5 transition-all duration-150 hover:border-[#777587] hover:shadow-md"
            >
              <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-lg bg-[#eaedff] text-[#3525cd]">
                <Bot className="h-5 w-5" />
              </div>
              <div className="mb-1 flex items-center justify-between">
                <h2 className="text-sm font-semibold text-[#131b2e]">
                  AI Tutor
                </h2>
                <ArrowRight className="h-4 w-4 text-[#464555] transition-colors group-hover:text-[#3525cd]" />
              </div>
              <p className="text-xs leading-relaxed text-[#464555]">
                Ask questions grounded directly in your uploaded study notes.
              </p>
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
