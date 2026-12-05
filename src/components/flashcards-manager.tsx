"use client";

import { useState } from "react";
import {
  Sparkles,
  RotateCw,
  Pencil,
  Trash2,
  Check,
  X,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Layers,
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

export interface FlashcardItem {
  id: string;
  documentId: string | null;
  topicId: string | null;
  question: string;
  answer: string;
  explanation: string | null;
  difficulty: "easy" | "medium" | "hard";
  sourceReference: string | null;
  documentTitle: string | null;
  topicName: string | null;
}

export interface DocOption {
  id: string;
  title: string;
  topics: Array<{ id: string; name: string }>;
}

export function FlashcardsManager({
  initialFlashcards,
  documents,
}: {
  initialFlashcards: FlashcardItem[];
  documents: DocOption[];
}) {
  const [cards, setCards] = useState<FlashcardItem[]>(initialFlashcards);
  const [selectedDocId, setSelectedDocId] = useState(documents[0]?.id ?? "");
  const [selectedTopicId, setSelectedTopicId] = useState("");
  const [count, setCount] = useState(8);
  const [difficulty, setDifficulty] = useState<
    "mixed" | "easy" | "medium" | "hard"
  >("mixed");
  const [filterDocId, setFilterDocId] = useState("all");

  const [flippedIds, setFlippedIds] = useState<Set<string>>(new Set());
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState({
    question: "",
    answer: "",
    explanation: "",
    difficulty: "medium" as "easy" | "medium" | "hard",
  });

  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const activeDoc = documents.find((d) => d.id === selectedDocId);

  function toggleFlip(id: string) {
    setFlippedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function refreshCards() {
    const res = await fetch("/api/flashcards");
    if (res.ok) {
      const data = await res.json();
      setCards(data.flashcards);
    }
  }

  async function handleGenerate(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedDocId) {
      setError("Please select a processed document first.");
      return;
    }

    setError(null);
    setSuccess(null);
    setIsGenerating(true);

    try {
      const res = await fetch("/api/flashcards", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          documentId: selectedDocId,
          topicId: selectedTopicId || undefined,
          count,
          difficulty,
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Failed to generate flashcards.");
        return;
      }

      setSuccess(`Generated ${data.count} flashcards.`);
      await refreshCards();
    } catch {
      setError("Network error while generating flashcards.");
    } finally {
      setIsGenerating(false);
    }
  }

  function startEdit(card: FlashcardItem) {
    setEditingId(card.id);
    setEditForm({
      question: card.question,
      answer: card.answer,
      explanation: card.explanation ?? "",
      difficulty: card.difficulty,
    });
  }

  async function saveEdit(id: string) {
    setError(null);
    const res = await fetch(`/api/flashcards/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        question: editForm.question,
        answer: editForm.answer,
        explanation: editForm.explanation || null,
        difficulty: editForm.difficulty,
      }),
    });
    if (!res.ok) {
      const data = await res.json();
      setError(data.error || "Failed to update flashcard.");
      return;
    }
    setEditingId(null);
    await refreshCards();
  }

  async function handleDelete(id: string) {
    setError(null);
    const res = await fetch(`/api/flashcards/${id}`, { method: "DELETE" });
    if (res.ok) {
      setCards((prev) => prev.filter((c) => c.id !== id));
    }
  }

  const visibleCards =
    filterDocId === "all"
      ? cards
      : cards.filter((c) => c.documentId === filterDocId);

  return (
    <div className="space-y-8">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Sparkles className="h-5 w-5 text-primary" />
            Generate Smart Flashcards
          </CardTitle>
          <CardDescription>
            Create source-grounded flashcards from your processed study
            materials. All generated cards are editable and automatically
            scheduled for spaced repetition.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {documents.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Upload and process a document first to generate flashcards.
            </p>
          ) : (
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

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="space-y-2">
                  <Label htmlFor="docSelect">Document</Label>
                  <select
                    id="docSelect"
                    value={selectedDocId}
                    onChange={(e) => {
                      setSelectedDocId(e.target.value);
                      setSelectedTopicId("");
                    }}
                    className="flex h-9 w-full rounded-md border border-input bg-card px-3 text-sm"
                  >
                    {documents.map((doc) => (
                      <option key={doc.id} value={doc.id}>
                        {doc.title}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="topicSelect">Topic (Optional)</Label>
                  <select
                    id="topicSelect"
                    value={selectedTopicId}
                    onChange={(e) => setSelectedTopicId(e.target.value)}
                    className="flex h-9 w-full rounded-md border border-input bg-card px-3 text-sm"
                  >
                    <option value="">All Topics</option>
                    {activeDoc?.topics.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="difficultySelect">Difficulty</Label>
                  <select
                    id="difficultySelect"
                    value={difficulty}
                    onChange={(e) =>
                      setDifficulty(
                        e.target.value as "mixed" | "easy" | "medium" | "hard"
                      )
                    }
                    className="flex h-9 w-full rounded-md border border-input bg-card px-3 text-sm"
                  >
                    <option value="mixed">Mixed</option>
                    <option value="easy">Easy</option>
                    <option value="medium">Medium</option>
                    <option value="hard">Hard</option>
                  </select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="countSelect">Number of Cards</Label>
                  <select
                    id="countSelect"
                    value={count}
                    onChange={(e) => setCount(Number(e.target.value))}
                    className="flex h-9 w-full rounded-md border border-input bg-card px-3 text-sm"
                  >
                    <option value={4}>4 cards</option>
                    <option value={8}>8 cards</option>
                    <option value={12}>12 cards</option>
                    <option value={16}>16 cards</option>
                  </select>
                </div>
              </div>

              <div className="flex justify-end">
                <Button type="submit" disabled={isGenerating}>
                  {isGenerating ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Generating...
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-4 w-4" />
                      Generate Flashcards
                    </>
                  )}
                </Button>
              </div>
            </form>
          )}
        </CardContent>
      </Card>

      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold tracking-tight">
            Flashcard Deck ({visibleCards.length})
          </h2>
          {documents.length > 0 && (
            <select
              aria-label="Filter flashcards by document"
              value={filterDocId}
              onChange={(e) => setFilterDocId(e.target.value)}
              className="h-9 rounded-md border border-input bg-card px-3 text-sm"
            >
              <option value="all">All Documents</option>
              {documents.map((doc) => (
                <option key={doc.id} value={doc.id}>
                  {doc.title}
                </option>
              ))}
            </select>
          )}
        </div>

        {visibleCards.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12 text-center">
              <Layers className="mb-3 h-10 w-10 text-muted-foreground/50" />
              <p className="text-sm font-medium">No flashcards yet</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Generate flashcards from a processed document above.
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {visibleCards.map((card) => {
              const isFlipped = flippedIds.has(card.id);
              const isEditing = editingId === card.id;

              if (isEditing) {
                return (
                  <Card key={card.id} className="border-primary/40">
                    <CardContent className="space-y-3 p-5">
                      <div className="space-y-1">
                        <Label className="text-xs">Question</Label>
                        <Input
                          value={editForm.question}
                          onChange={(e) =>
                            setEditForm((f) => ({
                              ...f,
                              question: e.target.value,
                            }))
                          }
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">Answer</Label>
                        <Input
                          value={editForm.answer}
                          onChange={(e) =>
                            setEditForm((f) => ({
                              ...f,
                              answer: e.target.value,
                            }))
                          }
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">Explanation</Label>
                        <Input
                          value={editForm.explanation}
                          onChange={(e) =>
                            setEditForm((f) => ({
                              ...f,
                              explanation: e.target.value,
                            }))
                          }
                        />
                      </div>
                      <div className="flex items-center justify-between pt-2">
                        <select
                          value={editForm.difficulty}
                          onChange={(e) =>
                            setEditForm((f) => ({
                              ...f,
                              difficulty: e.target.value as
                                | "easy"
                                | "medium"
                                | "hard",
                            }))
                          }
                          className="h-8 rounded-md border border-input bg-card px-2 text-xs"
                        >
                          <option value="easy">Easy</option>
                          <option value="medium">Medium</option>
                          <option value="hard">Hard</option>
                        </select>
                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => setEditingId(null)}
                          >
                            <X className="h-3.5 w-3.5" />
                            Cancel
                          </Button>
                          <Button size="sm" onClick={() => saveEdit(card.id)}>
                            <Check className="h-3.5 w-3.5" />
                            Save
                          </Button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                );
              }

              return (
                <Card
                  key={card.id}
                  className="flex flex-col justify-between transition-shadow hover:shadow-sm"
                >
                  <CardContent className="space-y-3 p-5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant="outline">{card.difficulty}</Badge>
                        {card.topicName && (
                          <Badge variant="secondary">{card.topicName}</Badge>
                        )}
                      </div>
                      <div className="flex items-center gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7"
                          onClick={() => startEdit(card)}
                          aria-label="Edit flashcard"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 text-muted-foreground hover:text-destructive"
                          onClick={() => handleDelete(card.id)}
                          aria-label="Delete flashcard"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => toggleFlip(card.id)}
                      className="w-full cursor-pointer rounded-lg border border-border/70 bg-secondary/30 p-4 text-left transition-colors hover:bg-secondary/60"
                    >
                      <p className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                        {isFlipped ? "Answer" : "Question — click to flip"}
                      </p>
                      <p className="text-sm font-medium leading-relaxed text-foreground">
                        {isFlipped ? card.answer : card.question}
                      </p>
                      {isFlipped && card.explanation && (
                        <p className="mt-2 border-t border-border/60 pt-2 text-xs text-muted-foreground">
                          {card.explanation}
                        </p>
                      )}
                    </button>

                    <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                      <span className="truncate">
                        {card.sourceReference || card.documentTitle || "Source"}
                      </span>
                      <button
                        type="button"
                        onClick={() => toggleFlip(card.id)}
                        className="inline-flex cursor-pointer items-center gap-1 font-medium text-primary hover:underline"
                      >
                        <RotateCw className="h-3 w-3" />
                        {isFlipped ? "Show Question" : "Show Answer"}
                      </button>
                    </div>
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
