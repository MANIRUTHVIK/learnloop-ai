"use client";

import { useState } from "react";
import {
  CalendarClock,
  Sparkles,
  Trash2,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Clock,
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
        setError(data.error || "Failed to generate study plan.");
        return;
      }
      setSuccess(`Generated "${data.studyPlan.title}".`);
      setTitle("");
      await refreshPlans();
    } catch {
      setError("Network error while generating study plan.");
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
          <CardTitle className="flex items-center gap-2 text-lg">
            <Sparkles className="h-5 w-5 text-primary" />
            Generate Personalized Study Plan
          </CardTitle>
          <CardDescription>
            Adapts to your recent quiz diagnoses, weak topics, pending
            flashcards, and available study time.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleGenerate} className="space-y-4">
            {error && (
              <Alert variant="destructive">
                <AlertCircle className="h-4 w-4" />
                <div>{error}</div>
              </Alert>
            )}
            {success && (
              <Alert className="border-emerald-200 bg-emerald-50 text-emerald-800">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                <div>{success}</div>
              </Alert>
            )}

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-2">
                <Label htmlFor="planTitle">Plan Title (Optional)</Label>
                <Input
                  id="planTitle"
                  placeholder="e.g., Week 1 DBMS Revision"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="dailyMinutes">Daily Study Time (Minutes)</Label>
                <Input
                  id="dailyMinutes"
                  type="number"
                  min={15}
                  max={480}
                  value={dailyMinutes}
                  onChange={(e) => setDailyMinutes(Number(e.target.value))}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="examDate">Target Exam Date (Optional)</Label>
                <Input
                  id="examDate"
                  type="date"
                  value={targetExamDate}
                  onChange={(e) => setTargetExamDate(e.target.value)}
                />
              </div>
            </div>

            <div className="flex justify-end">
              <Button type="submit" disabled={isGenerating}>
                {isGenerating ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Generating Plan...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" />
                    Generate Study Plan
                  </>
                )}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <div className="space-y-4">
        <h2 className="text-lg font-semibold tracking-tight">
          Your Study Plans ({plans.length})
        </h2>

        {plans.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12 text-center">
              <CalendarClock className="mb-3 h-10 w-10 text-muted-foreground/50" />
              <p className="text-sm font-medium">No study plans yet</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Generate your first adaptive study plan above.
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
                  <CardHeader className="flex flex-row items-start justify-between gap-4">
                    <div>
                      <CardTitle className="text-lg">{plan.title}</CardTitle>
                      <CardDescription className="mt-1 flex flex-wrap items-center gap-3">
                        <span>
                          Progress: {completedCount}/{plan.items.length} (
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
                  </CardHeader>
                  <CardContent className="space-y-2.5">
                    {plan.items.map((item) => (
                      <label
                        key={item.id}
                        className={`flex cursor-pointer items-start justify-between gap-3 rounded-lg border p-3.5 transition-colors ${
                          item.completed
                            ? "border-emerald-200 bg-emerald-50/40"
                            : "border-border bg-card hover:bg-secondary/30"
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          <input
                            type="checkbox"
                            checked={item.completed}
                            onChange={(e) =>
                              toggleItem(plan.id, item.id, e.target.checked)
                            }
                            className="mt-1 h-4 w-4 accent-primary"
                          />
                          <div>
                            <p
                              className={`text-sm font-medium ${
                                item.completed
                                  ? "line-through text-muted-foreground"
                                  : "text-foreground"
                              }`}
                            >
                              {item.topicName}: {item.activity}
                            </p>
                            <div className="mt-1.5 flex items-center gap-2">
                              <Badge
                                variant={
                                  item.priority === "high"
                                    ? "destructive"
                                    : item.priority === "medium"
                                      ? "warning"
                                      : "secondary"
                                }
                              >
                                {item.priority} priority
                              </Badge>
                              <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                                <Clock className="h-3 w-3" />
                                {item.estimatedMinutes} min
                              </span>
                            </div>
                          </div>
                        </div>
                      </label>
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
