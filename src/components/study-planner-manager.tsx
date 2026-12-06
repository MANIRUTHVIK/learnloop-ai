"use client";

import { useState } from "react";
import {
  CalendarClock,
  Trash2,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Clock,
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
import { Badge } from "@/components/ui/badge";
import { Alert } from "@/components/ui/alert";

export interface StudyPlanItem {
  id: string;
  topicName: string;
  activity: string;
  estimatedMinutes: number;
  priority: "high" | "medium" | "low";
  completed: boolean;
}

export interface StudyPlanRecord {
  id: string;
  title: string;
  dailyMinutesAvailable: number | null;
  targetExamDate: string | null;
  items: StudyPlanItem[];
  createdAt: string;
}

function PriorityBadge({
  priority,
}: {
  priority: StudyPlanItem["priority"];
}) {
  if (priority === "high") {
    return (
      <Badge variant="destructive">
        <AlertCircle className="h-3.5 w-3.5" />
        high priority
      </Badge>
    );
  }
  if (priority === "medium") {
    return (
      <Badge variant="warning">
        <Clock className="h-3.5 w-3.5" />
        medium priority
      </Badge>
    );
  }
  return (
    <Badge variant="secondary">
      <CheckCircle2 className="h-3.5 w-3.5" />
      low priority
    </Badge>
  );
}

export function StudyPlannerManager({
  initialPlans,
}: {
  initialPlans: StudyPlanRecord[];
}) {
  const [plans, setPlans] = useState<StudyPlanRecord[]>(initialPlans);
  const [title, setTitle] = useState("");
  const [dailyMinutes, setDailyMinutes] = useState(60);
  const [targetExamDate, setTargetExamDate] = useState("");

  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function refreshPlans() {
    const res = await fetch("/api/study-plans");
    if (res.ok) {
      const data = await res.json();
      setPlans(data.studyPlans);
    }
  }

  async function handleGenerate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setIsGenerating(true);

    try {
      const res = await fetch("/api/study-plans", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim() || undefined,
          dailyMinutesAvailable: dailyMinutes,
          targetExamDate: targetExamDate || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to create study plan.");
        return;
      }
      setSuccess(`Created "${data.studyPlan.title}".`);
      setTitle("");
      await refreshPlans();
    } catch {
      setError("Network error while creating study plan.");
    } finally {
      setIsGenerating(false);
    }
  }

  async function toggleItem(
    planId: string,
    itemId: string,
    completed: boolean
  ) {
    const res = await fetch(`/api/study-plans/${planId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ itemId, completed }),
    });
    if (res.ok) {
      const data = await res.json();
      setPlans((prev) =>
        prev.map((p) => (p.id === planId ? data.studyPlan : p))
      );
    }
  }

  async function handleDelete(planId: string) {
    const res = await fetch(`/api/study-plans/${planId}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setPlans((prev) => prev.filter((p) => p.id !== planId));
    }
  }

  return (
    <div className="space-y-8">
      <Card>
        <CardHeader>
          <CardTitle className="text-xl">Create Study Plan</CardTitle>
          <CardDescription>
            Build a prioritized revision schedule based on your weak topics, due
            flashcards, and daily available study time.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleGenerate} className="space-y-5">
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

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="planTitle" className="font-bold">
                  Plan Title (Optional)
                </Label>
                <Input
                  id="planTitle"
                  placeholder="e.g., Week 1 DBMS Revision"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="dailyMinutes" className="font-bold">
                  Daily Study Time (Minutes)
                </Label>
                <Input
                  id="dailyMinutes"
                  type="number"
                  min={15}
                  max={480}
                  value={dailyMinutes}
                  onChange={(e) => setDailyMinutes(Number(e.target.value))}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="examDate" className="font-bold">
                  Target Exam Date (Optional)
                </Label>
                <Input
                  id="examDate"
                  type="date"
                  value={targetExamDate}
                  onChange={(e) => setTargetExamDate(e.target.value)}
                />
              </div>
            </div>

            <div className="flex justify-end">
              <Button type="submit" size="lg" disabled={isGenerating}>
                {isGenerating ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Creating Plan...
                  </>
                ) : (
                  <>
                    <Plus className="h-4 w-4" />
                    Create Study Plan
                  </>
                )}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <div className="space-y-4">
        <h2 className="font-heading text-xl font-extrabold tracking-tight text-foreground">
          Your Study Plans ({plans.length})
        </h2>

        {plans.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12 text-center">
              <CalendarClock className="mb-3 h-10 w-10 text-subtle-text" />
              <p className="text-base font-bold text-foreground">
                No study plans yet
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                Create your first personalized study plan above.
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-6">
            {plans.map((plan) => {
              const completedCount = plan.items.filter((i) => i.completed).length;
              const progressPct = Math.round(
                (completedCount / (plan.items.length || 1)) * 100
              );

              return (
                <Card key={plan.id}>
                  <CardHeader className="space-y-4">
                    <div className="flex flex-row items-start justify-between gap-4">
                      <div>
                        <CardTitle className="text-xl">{plan.title}</CardTitle>
                        <CardDescription className="mt-1 flex flex-wrap items-center gap-3 tabular-nums">
                          <span>
                            {completedCount} of {plan.items.length} tasks done (
                            {progressPct}%)
                          </span>
                          {plan.dailyMinutesAvailable && (
                            <span>{plan.dailyMinutesAvailable} min/day</span>
                          )}
                        </CardDescription>
                      </div>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleDelete(plan.id)}
                        aria-label={`Delete ${plan.title}`}
                        className="text-muted-foreground hover:text-destructive"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>

                    <div
                      role="progressbar"
                      aria-valuenow={progressPct}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      className="h-2.5 w-full overflow-hidden rounded-full bg-secondary"
                    >
                      <div
                        className="h-full rounded-full bg-success transition-all duration-300"
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {plan.items.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        role="checkbox"
                        aria-checked={item.completed}
                        onClick={() =>
                          void toggleItem(plan.id, item.id, !item.completed)
                        }
                        className={`flex min-h-[56px] w-full cursor-pointer items-start gap-3.5 rounded-2xl border p-4 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                          item.completed
                            ? "border-success-border bg-success-bg/60"
                            : "border-border bg-card hover:bg-secondary/50"
                        }`}
                      >
                        <span
                          className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border transition-colors ${
                            item.completed
                              ? "border-success bg-success text-success-foreground"
                              : "border-outline-strong bg-card"
                          }`}
                        >
                          {item.completed && <Check className="h-4 w-4" />}
                        </span>
                        <div className="flex-1 space-y-2">
                          <p
                            className={`text-base font-bold ${
                              item.completed
                                ? "line-through text-muted-foreground"
                                : "text-foreground"
                            }`}
                          >
                            {item.topicName}: {item.activity}
                          </p>
                          <div className="flex flex-wrap items-center gap-2.5">
                            <PriorityBadge priority={item.priority} />
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground tabular-nums">
                              <Clock className="h-3.5 w-3.5" />
                              {item.estimatedMinutes} min
                            </span>
                          </div>
                        </div>
                      </button>
                    ))}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
