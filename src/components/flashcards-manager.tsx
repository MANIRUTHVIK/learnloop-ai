"use client";

import { useState } from "react";
import Link from "next/link";
import {
  RotateCw,
  Pencil,
  Trash2,
  Check,
  X,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Layers,
  Plus,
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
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
        setError(data.error || "Failed to create flashcards.");
        return;
      }

      setSuccess(`Created ${data.count} flashcards.`);
      await refreshCards();
    } catch {
      setError("Network error while creating flashcards.");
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
          <CardTitle className="text-xl">Create Flashcards</CardTitle>
          <CardDescription>
            Build editable flashcards grounded in your uploaded study notes. New
            cards are automatically added to your revision schedule.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {documents.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border bg-secondary/40 p-6 text-center">
              <p className="text-base font-bold text-foreground">
                No processed documents available
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                Upload study notes first to create flashcards from them.
              </p>
              <Link
                href="/documents"
                className="mt-3 inline-block text-sm font-bold text-primary hover:underline"
              >
                Upload study notes →
              </Link>
            </div>
          ) : (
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

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="space-y-1.5">
                  <Label htmlFor="docSelect" className="font-bold">
                    Document
                  </Label>
                  <Select
                    id="docSelect"
                    value={selectedDocId}
                    onChange={(e) => {
                      setSelectedDocId(e.target.value);
                      setSelectedTopicId("");
                    }}
                  >
                    {documents.map((doc) => (
                      <option key={doc.id} value={doc.id}>
                        {doc.title}
                      </option>
                    ))}
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="topicSelect" className="font-bold">
                    Topic (Optional)
                  </Label>
                  <Select
                    id="topicSelect"
                    value={selectedTopicId}
                    onChange={(e) => setSelectedTopicId(e.target.value)}
                  >
                    <option value="">All Topics</option>
                    {activeDoc?.topics.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="difficultySelect" className="font-bold">
                    Difficulty
                  </Label>
                  <Select
                    id="difficultySelect"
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
                  <Label htmlFor="countSelect" className="font-bold">
                    Number of Cards
                  </Label>
                  <Select
                    id="countSelect"
                    value={count}
                    onChange={(e) => setCount(Number(e.target.value))}
                  >
                    <option value={4}>4 cards</option>
                    <option value={8}>8 cards</option>
                    <option value={12}>12 cards</option>
                    <option value={16}>16 cards</option>
                  </Select>
                </div>
              </div>

              <div className="flex justify-end">
                <Button type="submit" size="lg" disabled={isGenerating}>
                  {isGenerating ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Creating Flashcards...
                    </>
                  ) : (
                    <>
                      <Plus className="h-4 w-4" />
                      Create Flashcards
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
          <h2 className="font-heading text-xl font-extrabold tracking-tight text-foreground">
            Flashcard Deck ({visibleCards.length})
          </h2>
          {documents.length > 0 && (
            <div className="w-full sm:w-64">
              <Select
                aria-label="Filter flashcards by document"
                value={filterDocId}
                onChange={(e) => setFilterDocId(e.target.value)}
              >
                <option value="all">All Documents</option>
                {documents.map((doc) => (
                  <option key={doc.id} value={doc.id}>
                    {doc.title}
                  </option>
                ))}
              </Select>
            </div>
          )}
        </div>

        {visibleCards.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12 text-center">
              <Layers className="mb-3 h-10 w-10 text-subtle-text" />
              <p className="text-base font-bold text-foreground">
                No flashcards yet
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                Create flashcards from a processed document above.
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-5 md:grid-cols-2">
            {visibleCards.map((card) => {
              const isFlipped = flippedIds.has(card.id);
              const isEditing = editingId === card.id;

              if (isEditing) {
                return (
                  <Card key={card.id} className="border-primary">
                    <CardContent className="space-y-3 p-6">
                      <div className="space-y-1.5">
                        <Label className="text-xs font-bold">Question</Label>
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
                      <div className="space-y-1.5">
                        <Label className="text-xs font-bold">Answer</Label>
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
                      <div className="space-y-1.5">
                        <Label className="text-xs font-bold">Explanation</Label>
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
                      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                        <div className="w-32">
                          <Select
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
                          >
                            <option value="easy">Easy</option>
                            <option value="medium">Medium</option>
                            <option value="hard">Hard</option>
                          </Select>
                        </div>
                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            variant="outline"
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
                <Card key={card.id} className="flex flex-col justify-between">
                  <CardContent className="space-y-4 p-6">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="outline">{card.difficulty}</Badge>
                        {card.topicName && (
                          <Badge variant="secondary">{card.topicName}</Badge>
                        )}
                      </div>
                      <div className="flex items-center gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => startEdit(card)}
                          aria-label="Edit flashcard"
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="text-muted-foreground hover:text-destructive"
                          onClick={() => handleDelete(card.id)}
                          aria-label="Delete flashcard"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => toggleFlip(card.id)}
                      className={`min-h-[140px] w-full cursor-pointer rounded-2xl border p-5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                        isFlipped
                          ? "border-primary/30 bg-accent/60"
                          : "border-border bg-background hover:bg-secondary/60"
                      }`}
                    >
                      <p className="mb-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                        {isFlipped ? "Answer" : "Question"}
                      </p>
                      <p className="reading-width text-base font-bold leading-relaxed text-foreground">
                        {isFlipped ? card.answer : card.question}
                      </p>
                      {isFlipped && card.explanation && (
                        <p className="mt-3 border-t border-border pt-3 text-sm leading-relaxed text-muted-foreground">
                          {card.explanation}
                        </p>
                      )}
                    </button>

                    <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                      <span className="inline-flex items-center gap-1.5 truncate">
                        <BookOpen className="h-3.5 w-3.5 shrink-0 text-primary" />
                        <span className="truncate">
                          {card.sourceReference ||
                            card.documentTitle ||
                            "Study material"}
                        </span>
                      </span>
                      <button
                        type="button"
                        onClick={() => toggleFlip(card.id)}
                        className="inline-flex min-h-[44px] shrink-0 cursor-pointer items-center gap-1.5 px-2 text-xs font-bold text-primary hover:underline"
                      >
                        <RotateCw className="h-3.5 w-3.5" />
                        {isFlipped ? "Show Question" : "Reveal Answer"}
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
