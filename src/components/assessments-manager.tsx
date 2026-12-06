"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ClipboardCheck,
  Trash2,
  Clock,
  HelpCircle,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Play,
  Plus,
  Check,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Alert } from "@/components/ui/alert";

export interface AssessmentItem {
  id: string;
  title: string;
  difficulty: string;
  questionCount: number;
  durationMinutes: number;
  questionTypes: string[];
  createdAt: string;
  attemptCount: number;
  bestScore: number | null;
}

export interface TopicGroup {
  documentId: string;
  documentTitle: string;
  topics: Array<{ id: string; name: string }>;
}

const QUESTION_TYPE_OPTIONS = [
  { id: "mcq", label: "Multiple Choice (MCQ)" },
  { id: "true_false", label: "True / False" },
  { id: "short_answer", label: "Short Answer" },
] as const;

export function AssessmentsManager({
  initialAssessments,
  topicGroups,
}: {
  initialAssessments: AssessmentItem[];
  topicGroups: TopicGroup[];
}) {
  const [list, setList] = useState<AssessmentItem[]>(initialAssessments);
  const [title, setTitle] = useState("");
  const [selectedTopicIds, setSelectedTopicIds] = useState<string[]>([]);
  const [questionCount, setQuestionCount] = useState(10);
  const [difficulty, setDifficulty] = useState<
    "mixed" | "easy" | "medium" | "hard"
  >("mixed");
  const [durationMinutes, setDurationMinutes] = useState(15);
  const [questionTypes, setQuestionTypes] = useState<
    Array<"mcq" | "true_false" | "short_answer">
  >(["mcq", "true_false"]);

  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  function toggleTopic(topicId: string) {
    setSelectedTopicIds((prev) =>
      prev.includes(topicId)
        ? prev.filter((id) => id !== topicId)
        : [...prev, topicId]
    );
  }

  function toggleAllInDoc(topics: Array<{ id: string }>) {
    const ids = topics.map((t) => t.id);
    const allSelected = ids.every((id) => selectedTopicIds.includes(id));
    if (allSelected) {
      setSelectedTopicIds((prev) => prev.filter((id) => !ids.includes(id)));
    } else {
      setSelectedTopicIds((prev) => Array.from(new Set([...prev, ...ids])));
    }
  }

  function toggleQuestionType(type: "mcq" | "true_false" | "short_answer") {
    setQuestionTypes((prev) =>
      prev.includes(type) ? prev.filter((t) => t !== type) : [...prev, type]
    );
  }

  async function refreshList() {
    const res = await fetch("/api/assessments");
    if (res.ok) {
      const data = await res.json();
      setList(data.assessments);
    }
  }

  async function handleGenerate(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) {
      setError("Please enter an assessment title.");
      return;
    }
    if (selectedTopicIds.length === 0) {
      setError("Please select at least one topic.");
      return;
    }
    if (questionTypes.length === 0) {
      setError("Please select at least one question type.");
      return;
    }

    setError(null);
    setSuccess(null);
    setIsGenerating(true);

    try {
      const res = await fetch("/api/assessments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          topicIds: selectedTopicIds,
          questionCount,
          difficulty,
          durationMinutes,
          questionTypes,
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Failed to create assessment.");
        return;
      }

      setSuccess(
        `Created "${data.assessment.title}" with ${data.questionCount} questions.`
      );
      setTitle("");
      await refreshList();
    } catch {
      setError("Network error while creating assessment.");
    } finally {
      setIsGenerating(false);
    }
  }

  async function handleDelete(id: string) {
    const res = await fetch(`/api/assessments/${id}`, { method: "DELETE" });
    if (res.ok) {
      setList((prev) => prev.filter((a) => a.id !== id));
    }
  }

  return (
    <div className="space-y-8">
      <Card>
        <CardHeader>
          <CardTitle className="text-xl">Create Assessment</CardTitle>
          <CardDescription>
            Select topics from your study materials and configure your timed
            quiz. Objective questions are scored deterministically.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {topicGroups.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border bg-secondary/40 p-6 text-center">
              <p className="text-base font-bold text-foreground">
                No study topics available yet
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                Upload and process a document first to extract topics for
                assessments.
              </p>
              <Link
                href="/documents"
                className="mt-3 inline-block text-sm font-bold text-primary hover:underline"
              >
                Upload study notes →
              </Link>
            </div>
          ) : (
            <form onSubmit={handleGenerate} className="space-y-6">
              {error && (
                <Alert variant="destructive">
                  <AlertCircle className="h-4 w-4" />
                  <div>{error}</div>
                </Alert>
              )}
              {success && (
                <Alert className="border-success-border bg-success-bg text-success-text-soft">
                  <CheckCircle2 className="h-4 w-4 text-success" />
                  <div>{success}</div>
                </Alert>
              )}

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="space-y-1.5 sm:col-span-2 lg:col-span-1">
                  <Label htmlFor="assessmentTitle" className="font-bold">
                    Assessment Title
                  </Label>
                  <Input
                    id="assessmentTitle"
                    placeholder="e.g., DBMS Practice Quiz"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="qCount" className="font-bold">
                    Questions
                  </Label>
                  <Select
                    id="qCount"
                    value={questionCount}
                    onChange={(e) => setQuestionCount(Number(e.target.value))}
                  >
                    <option value={5}>5 questions</option>
                    <option value={10}>10 questions</option>
                    <option value={15}>15 questions</option>
                    <option value={20}>20 questions</option>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="diff" className="font-bold">
                    Difficulty
                  </Label>
                  <Select
                    id="diff"
                    value={difficulty}
                    onChange={(e) =>
                      setDifficulty(
                        e.target.value as "mixed" | "easy" | "medium" | "hard"
                      )
                    }
                  >
                    <option value="mixed">Mixed</option>
                    <option value="easy">Easy</option>
                    <option value="medium">Medium</option>
                    <option value="hard">Hard</option>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="duration" className="font-bold">
                    Duration
                  </Label>
                  <Select
                    id="duration"
                    value={durationMinutes}
                    onChange={(e) => setDurationMinutes(Number(e.target.value))}
                  >
                    <option value={10}>10 min</option>
                    <option value={15}>15 min</option>
                    <option value={20}>20 min</option>
                    <option value={30}>30 min</option>
                  </Select>
                </div>
              </div>

              <div className="space-y-2">
                <Label className="font-bold">Question Types</Label>
                <div className="flex flex-wrap gap-2.5">
                  {QUESTION_TYPE_OPTIONS.map((opt) => {
                    const checked = questionTypes.includes(opt.id);
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        role="checkbox"
                        aria-checked={checked}
                        onClick={() => toggleQuestionType(opt.id)}
                        className={`inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl border px-3.5 py-2 text-sm font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                          checked
                            ? "border-primary bg-accent text-accent-foreground"
                            : "border-outline bg-card text-foreground hover:bg-secondary"
                        }`}
                      >
                        <span
                          className={`flex h-4 w-4 items-center justify-center rounded border ${
                            checked
                              ? "border-primary bg-primary text-primary-foreground"
                              : "border-outline-strong bg-card"
                          }`}
                        >
                          {checked && <Check className="h-3 w-3" />}
                        </span>
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-3">
                <Label className="font-bold">
                  Select Topics ({selectedTopicIds.length} selected)
                </Label>
                <div className="grid gap-3 sm:grid-cols-2">
                  {topicGroups.map((group) => {
                    const allChecked =
                      group.topics.length > 0 &&
                      group.topics.every((t) =>
                        selectedTopicIds.includes(t.id)
                      );
                    return (
                      <div
                        key={group.documentId}
                        className="rounded-2xl border border-border bg-secondary/40 p-4"
                      >
                        <div className="mb-3 flex items-center justify-between gap-2">
                          <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                            {group.documentTitle}
                          </span>
                          <button
                            type="button"
                            onClick={() => toggleAllInDoc(group.topics)}
                            className="min-h-[36px] cursor-pointer px-2 text-xs font-bold text-primary hover:underline"
                          >
                            {allChecked ? "Clear" : "Select all"}
                          </button>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {group.topics.map((t) => {
                            const selected = selectedTopicIds.includes(t.id);
                            return (
                              <button
                                key={t.id}
                                type="button"
                                onClick={() => toggleTopic(t.id)}
                                className={`min-h-[36px] cursor-pointer rounded-xl border px-3 py-1.5 text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                                  selected
                                    ? "border-primary bg-primary text-primary-foreground"
                                    : "border-border bg-card text-foreground hover:bg-secondary"
                                }`}
                              >
                                {t.name}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="flex justify-end">
                <Button type="submit" size="lg" disabled={isGenerating}>
                  {isGenerating ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Creating Assessment...
                    </>
                  ) : (
                    <>
                      <Plus className="h-4 w-4" />
                      Create Assessment
                    </>
                  )}
                </Button>
              </div>
            </form>
          )}
        </CardContent>
      </Card>

      <div className="space-y-4">
        <h2 className="font-heading text-xl font-extrabold tracking-tight text-foreground">
          Saved Assessments ({list.length})
        </h2>

        {list.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12 text-center">
              <ClipboardCheck className="mb-3 h-10 w-10 text-subtle-text" />
              <p className="text-base font-bold text-foreground">
                No assessments created yet
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                Configure and create your first assessment above.
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4">
            {list.map((item) => (
              <Card key={item.id}>
                <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-heading text-lg font-extrabold text-foreground">
                        {item.title}
                      </h3>
                      <Badge variant="outline">{item.difficulty}</Badge>
                      {item.bestScore !== null && (
                        <Badge variant="success" className="tabular-nums">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Best: {Math.round(item.bestScore)}%
                        </Badge>
                      )}
                    </div>
                    <p className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground tabular-nums">
                      <span className="inline-flex items-center gap-1">
                        <HelpCircle className="h-4 w-4" />
                        {item.questionCount} questions
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-4 w-4" />
                        {item.durationMinutes} min
                      </span>
                      <span>
                        Types: {item.questionTypes.join(", ").toUpperCase()}
                      </span>
                      <span>Attempts: {item.attemptCount}</span>
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <Link href={`/assessments/${item.id}`}>
                      <Button variant="outline">
                        <Play className="h-4 w-4" />
                        Start Quiz
                      </Button>
                    </Link>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => handleDelete(item.id)}
                      aria-label={`Delete ${item.title}`}
                      className="text-muted-foreground hover:text-destructive"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
