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
} from "recharts";
import {
  BrainCircuit,
  Sparkles,
  Loader2,
  AlertCircle,
  ShieldCheck,
  HelpCircle,
  ListChecks,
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
        setError(data.error || "Failed to generate diagnosis.");
        return;
      }
      setAnalysis(data.analysis);
    } catch {
      setError("Network error while generating diagnosis.");
    } finally {
      setIsLoading(false);
    }
  }

  if (!analysis) {
    return (
      <Card className="mb-6 border-primary/20 bg-accent/20">
        <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2 text-lg">
              <BrainCircuit className="h-5 w-5 text-primary" />
              AI Performance Diagnosis
            </CardTitle>
            <CardDescription>
              Analyze topic-wise accuracy, evidence-backed misconceptions, and
              targeted revision steps for this attempt.
            </CardDescription>
          </div>
          <Button onClick={handleGenerate} disabled={isLoading}>
            {isLoading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Diagnosing...
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                Generate Diagnosis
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
          <CardTitle className="flex items-center gap-2 text-lg">
            <BrainCircuit className="h-5 w-5 text-primary" />
            AI Performance Diagnosis
          </CardTitle>
          <CardDescription>{analysis.overallSummary}</CardDescription>
        </CardHeader>

        {analysis.topicBreakdown.length > 0 && (
          <CardContent className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Topic-Wise Accuracy (%)
            </p>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={analysis.topicBreakdown}
                  margin={{ top: 10, right: 16, left: 0, bottom: 20 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis
                    dataKey="topicName"
                    tick={{ fontSize: 12, fill: "#64748b" }}
                  />
                  <YAxis
                    domain={[0, 100]}
                    tick={{ fontSize: 12, fill: "#64748b" }}
                  />
                  <Tooltip
                    formatter={(value) => [`${value}%`, "Accuracy"]}
                    contentStyle={{
                      borderRadius: "8px",
                      border: "1px solid #e2e8f0",
                      fontSize: "12px",
                    }}
                  />
                  <Bar
                    dataKey="accuracy"
                    fill="#4338ca"
                    radius={[6, 6, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        )}
      </Card>

      {analysis.evidenceBasedWeaknesses.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Identified Weaknesses &amp; Misconceptions
            </CardTitle>
            <CardDescription>
              Distinguishes misconceptions backed by your answer evidence from
              unanswered/insufficient-evidence gaps.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {analysis.evidenceBasedWeaknesses.map((w, idx) => (
              <div
                key={idx}
                className="rounded-lg border border-border bg-secondary/20 p-4 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-sm font-semibold">{w.concept}</h4>
                  {w.isEvidenceBacked ? (
                    <Badge variant="success" className="gap-1">
                      <ShieldCheck className="h-3 w-3" />
                      Evidence-Backed
                    </Badge>
                  ) : (
                    <Badge variant="warning" className="gap-1">
                      <HelpCircle className="h-3 w-3" />
                      Insufficient Evidence
                    </Badge>
                  )}
                </div>
                <p className="text-xs leading-relaxed text-foreground">
                  {w.misconceptionExplanation}
                </p>
                <p className="text-xs text-muted-foreground">
                  <strong className="text-foreground">Suggested Revision: </strong>
                  {w.suggestedRevision}
                </p>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {analysis.recommendedActions.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <ListChecks className="h-4 w-4 text-primary" />
              Recommended Next Steps
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="list-disc space-y-1.5 pl-5 text-sm text-foreground">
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
