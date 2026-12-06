"use client";

import { useState } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  LabelList,
} from "recharts";
import {
  BrainCircuit,
  Loader2,
  AlertCircle,
  ShieldCheck,
  HelpCircle,
  ListChecks,
  BookOpen,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert } from "@/components/ui/alert";

export interface DiagnosisData {
  id: string;
  overallSummary: string;
  topicBreakdown: Array<{
    topicId: string;
    topicName: string;
    accuracy: number;
    total: number;
    correct: number;
  }>;
  evidenceBasedWeaknesses: Array<{
    concept: string;
    evidenceQuestionIds: string[];
    misconceptionExplanation: string;
    isEvidenceBacked: boolean;
    suggestedRevision: string;
  }>;
  recommendedActions: string[];
}

export function AttemptDiagnosisPanel({
  attemptId,
  initialAnalysis,
}: {
  attemptId: string;
  initialAnalysis: DiagnosisData | null;
}) {
  const [analysis, setAnalysis] = useState<DiagnosisData | null>(
    initialAnalysis
  );
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleGenerate() {
    setError(null);
    setIsLoading(true);
    try {
      const res = await fetch(`/api/attempts/${attemptId}/diagnosis`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to analyze performance.");
        return;
      }
      setAnalysis(data.analysis);
    } catch {
      setError("Network error while analyzing performance.");
    } finally {
      setIsLoading(false);
    }
  }

  if (!analysis) {
    return (
      <Card className="mb-8">
        <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="reading-width space-y-1">
            <CardTitle className="flex items-center gap-2 text-xl">
              <BrainCircuit className="h-5 w-5 text-primary" />
              Performance Diagnosis
            </CardTitle>
            <CardDescription className="text-base">
              Review topic-wise accuracy, evidence-backed misconceptions, and
              what to revise next for this attempt.
            </CardDescription>
          </div>
          <Button size="lg" onClick={handleGenerate} disabled={isLoading}>
            {isLoading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Analyzing...
              </>
            ) : (
              <>
                <BrainCircuit className="h-4 w-4" />
                Analyze Performance
              </>
            )}
          </Button>
        </CardHeader>
        {error && (
          <CardContent>
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <div>{error}</div>
            </Alert>
          </CardContent>
        )}
      </Card>
    );
  }

  return (
    <div className="mb-8 space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-xl">
            <BrainCircuit className="h-5 w-5 text-primary" />
            Performance Diagnosis
          </CardTitle>
          <CardDescription className="reading-width text-base text-foreground/90">
            {analysis.overallSummary}
          </CardDescription>
        </CardHeader>

        {analysis.topicBreakdown.length > 0 && (
          <CardContent className="space-y-3">
            <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Topic-Wise Accuracy (%)
            </p>
            <div className="h-68 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={analysis.topicBreakdown}
                  margin={{ top: 24, right: 16, left: 0, bottom: 20 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                  <XAxis
                    dataKey="topicName"
                    tick={{ fontSize: 12, fill: "var(--muted-foreground)" }}
                  />
                  <YAxis
                    domain={[0, 100]}
                    tick={{ fontSize: 12, fill: "var(--muted-foreground)" }}
                  />
                  <Tooltip
                    formatter={(value) => [`${value}%`, "Accuracy"]}
                    contentStyle={{
                      borderRadius: "12px",
                      border: "1px solid var(--border)",
                      backgroundColor: "var(--card)",
                      color: "var(--foreground)",
                      fontSize: "13px",
                    }}
                  />
                  <Bar
                    dataKey="accuracy"
                    fill="var(--chart-1)"
                    radius={[8, 8, 0, 0]}
                  >
                    <LabelList
                      dataKey="accuracy"
                      position="top"
                      formatter={(val) => `${val}%`}
                      style={{
                        fill: "var(--foreground)",
                        fontSize: "12px",
                        fontWeight: 700,
                      }}
                    />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        )}
      </Card>

      {analysis.evidenceBasedWeaknesses.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-xl">
              Identified Weaknesses &amp; Misconceptions
            </CardTitle>
            <CardDescription className="reading-width text-base">
              Separates misconceptions supported by your submitted answers from
              unanswered or low-evidence gaps.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {analysis.evidenceBasedWeaknesses.map((w, idx) => (
              <div
                key={idx}
                className="space-y-3 rounded-2xl border border-border bg-secondary/40 p-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="font-heading text-lg font-extrabold text-foreground">
                    {w.concept}
                  </h4>
                  {w.isEvidenceBacked ? (
                    <Badge variant="success">
                      <ShieldCheck className="h-3.5 w-3.5" />
                      Evidence-Backed
                    </Badge>
                  ) : (
                    <Badge variant="warning">
                      <HelpCircle className="h-3.5 w-3.5" />
                      Insufficient Evidence
                    </Badge>
                  )}
                </div>
                <p className="reading-width text-base leading-relaxed text-foreground">
                  {w.misconceptionExplanation}
                </p>
                <div className="flex items-start gap-2 rounded-xl border border-border bg-card p-3.5 text-sm text-muted-foreground">
                  <BookOpen className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  <div>
                    <strong className="text-foreground">
                      Suggested Revision:{" "}
                    </strong>
                    {w.suggestedRevision}
                  </div>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {analysis.recommendedActions.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <ListChecks className="h-5 w-5 text-primary" />
              Recommended Next Steps
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="reading-width list-disc space-y-2 pl-5 text-base text-foreground">
              {analysis.recommendedActions.map((action, idx) => (
                <li key={idx}>{action}</li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
