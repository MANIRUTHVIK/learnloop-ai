import Link from "next/link";
import {
  LayoutDashboard,
  FolderOpen,
  Layers,
  ClipboardCheck,
  Bot,
  ArrowRight,
  HelpCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";

export default function NotFoundPage() {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <header className="sticky top-0 z-50 w-full border-b border-border bg-card">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-8">
          <Link
            href="/dashboard"
            className="font-heading text-xl font-extrabold tracking-tight text-foreground"
          >
            LearnLoop <span className="text-primary">AI</span>
          </Link>

          <Link
            href="/dashboard"
            className="inline-flex min-h-[44px] items-center rounded-xl px-3 text-sm font-bold text-primary transition-colors hover:bg-secondary"
          >
            Dashboard
          </Link>
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center px-6 py-16 sm:px-8">
        <div className="mx-auto w-full max-w-3xl text-center">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-primary/20 bg-accent px-3.5 py-1.5 text-xs font-bold text-accent-foreground">
            <HelpCircle className="h-3.5 w-3.5" />
            <span>404 · Page Not Found</span>
          </div>

          <h1 className="mb-4 font-heading text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">
            We couldn&apos;t find that page
          </h1>
          <p className="mx-auto mb-8 max-w-xl text-base text-muted-foreground">
            The study material, quiz, or link you&apos;re looking for may have
            been moved or doesn&apos;t exist.
          </p>

          <div className="mb-14 flex flex-wrap items-center justify-center gap-4">
            <Link href="/dashboard">
              <Button size="lg">
                <LayoutDashboard className="h-4 w-4" />
                <span>Back to Dashboard</span>
              </Button>
            </Link>
            <Link href="/documents">
              <Button variant="outline" size="lg">
                <FolderOpen className="h-4 w-4" />
                <span>Browse Documents</span>
              </Button>
            </Link>
          </div>

          <div className="grid grid-cols-1 gap-5 text-left md:grid-cols-3">
            <Link
              href="/flashcards"
              className="group rounded-2xl border border-border bg-card p-5 transition-colors hover:border-outline-strong"
            >
              <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-accent text-primary">
                <Layers className="h-5 w-5" />
              </div>
              <div className="mb-1 flex items-center justify-between">
                <h2 className="font-heading text-base font-extrabold text-foreground">
                  Smart Flashcards
                </h2>
                <ArrowRight className="h-4 w-4 text-muted-foreground transition-colors group-hover:text-primary" />
              </div>
              <p className="text-sm text-muted-foreground">
                Review due decks and keep your spaced repetition on track.
              </p>
            </Link>

            <Link
              href="/assessments"
              className="group rounded-2xl border border-border bg-card p-5 transition-colors hover:border-outline-strong"
            >
              <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-success-soft text-success-text-soft">
                <ClipboardCheck className="h-5 w-5" />
              </div>
              <div className="mb-1 flex items-center justify-between">
                <h2 className="font-heading text-base font-extrabold text-foreground">
                  Assessments
                </h2>
                <ArrowRight className="h-4 w-4 text-muted-foreground transition-colors group-hover:text-primary" />
              </div>
              <p className="text-sm text-muted-foreground">
                Test your mastery with timed quizzes and instant feedback.
              </p>
            </Link>

            <Link
              href="/tutor"
              className="group rounded-2xl border border-border bg-card p-5 transition-colors hover:border-outline-strong"
            >
              <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-secondary text-primary">
                <Bot className="h-5 w-5" />
              </div>
              <div className="mb-1 flex items-center justify-between">
                <h2 className="font-heading text-base font-extrabold text-foreground">
                  AI Tutor
                </h2>
                <ArrowRight className="h-4 w-4 text-muted-foreground transition-colors group-hover:text-primary" />
              </div>
              <p className="text-sm text-muted-foreground">
                Ask questions grounded directly in your uploaded study notes.
              </p>
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
