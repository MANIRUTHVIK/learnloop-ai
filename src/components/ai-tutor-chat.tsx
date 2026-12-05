"use client";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import {
  Send,
  Bot,
  User,
  BookOpen,
  Loader2,
  AlertCircle,
  Sparkles,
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

interface SourceRef {
  index: number;
  documentId: string;
  documentTitle: string;
  ref: string;
  similarity: number;
}

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  sources?: SourceRef[];
}

const STARTER_PROMPTS = [
  "Summarize the key concepts from my notes.",
  "Explain the most important definitions in simple terms.",
  "Give me 3 practice questions on these materials.",
];

export function AiTutorChat({
  documents,
}: {
  documents: Array<{ id: string; title: string }>;
}) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [selectedDocId, setSelectedDocId] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  async function sendMessage(text: string) {
    const trimmed = text.trim();
    if (!trimmed || isStreaming) return;

    setError(null);
    const userMsg: ChatMessage = {
      id: `u-${crypto.randomUUID()}`,
      role: "user",
      content: trimmed,
    };

    const nextHistory = [...messages, userMsg];
    const assistantId = `a-${crypto.randomUUID()}`;
    setMessages([
      ...nextHistory,
      { id: assistantId, role: "assistant", content: "" },
    ]);
    setInput("");
    setIsStreaming(true);

    try {
      const res = await fetch("/api/tutor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: nextHistory.map((m) => ({
            role: m.role,
            content: m.content,
          })),
          documentId: selectedDocId || undefined,
        }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || "Failed to get response from tutor.");
      }

      const rawSources = res.headers.get("X-Retrieved-Sources");
      let sources: SourceRef[] = [];
      if (rawSources) {
        try {
          sources = JSON.parse(atob(rawSources));
        } catch {
          sources = [];
        }
      }

      if (!res.body) {
        throw new Error("Empty response stream.");
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunkText = decoder.decode(value, { stream: true });
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId
              ? { ...m, content: m.content + chunkText, sources }
              : m
          )
        );
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Error communicating with tutor."
      );
      setMessages((prev) => prev.filter((m) => m.id !== assistantId));
    } finally {
      setIsStreaming(false);
    }
  }

  return (
    <Card className="flex h-[calc(100vh-9rem)] min-h-[500px] flex-col lg:h-[calc(100vh-5rem)]">
      <CardHeader className="border-b border-border py-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Bot className="h-5 w-5 text-primary" />
              AI Tutor
            </CardTitle>
            <CardDescription>
              Answers are grounded in your uploaded study materials with source
              citations.
            </CardDescription>
          </div>

          <select
            aria-label="Filter tutor by document"
            value={selectedDocId}
            onChange={(e) => setSelectedDocId(e.target.value)}
            className="h-9 rounded-md border border-input bg-card px-3 text-sm"
          >
            <option value="">All Study Materials</option>
            {documents.map((doc) => (
              <option key={doc.id} value={doc.id}>
                {doc.title}
              </option>
            ))}
          </select>
        </div>
      </CardHeader>

      <CardContent className="flex-1 overflow-y-auto p-5 space-y-4">
        {documents.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <BookOpen className="mb-3 h-10 w-10 text-muted-foreground/50" />
            <p className="text-sm font-medium">No processed documents yet</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Upload a study document first so the AI Tutor has material to
              reference.
            </p>
          </div>
        ) : messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <Sparkles className="mb-3 h-9 w-9 text-primary/70" />
            <p className="text-sm font-medium">
              Ask anything about your study materials
            </p>
            <p className="mt-1 max-w-md text-xs text-muted-foreground">
              Try one of these prompts or type your own question below:
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              {STARTER_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => void sendMessage(prompt)}
                  className="cursor-pointer rounded-full border border-border bg-secondary/50 px-3.5 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex gap-3 ${
                msg.role === "user" ? "justify-end" : "justify-start"
              }`}
            >
              {msg.role === "assistant" && (
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent text-accent-foreground">
                  <Bot className="h-4 w-4" />
                </div>
              )}

              <div
                className={`max-w-[80%] rounded-xl px-4 py-3 text-sm leading-relaxed ${
                  msg.role === "user"
                    ? "bg-primary text-primary-foreground"
                    : "border border-border bg-secondary/30 text-foreground"
                }`}
              >
                <div className="whitespace-pre-wrap">
                  {msg.content || (
                    <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      Searching notes &amp; thinking...
                    </span>
                  )}
                </div>

                {msg.sources && msg.sources.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-1.5 border-t border-border/60 pt-2.5">
                    {msg.sources.map((src) => (
                      <Link
                        key={`${src.index}-${src.documentId}`}
                        href={`/documents/${src.documentId}`}
                      >
                        <Badge
                          variant="outline"
                          className="cursor-pointer bg-card text-[11px] hover:bg-accent"
                        >
                          [{src.index}] {src.documentTitle} · {src.ref}
                        </Badge>
                      </Link>
                    ))}
                  </div>
                )}
              </div>

              {msg.role === "user" && (
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-secondary text-secondary-foreground">
                  <User className="h-4 w-4" />
                </div>
              )}
            </div>
          ))
        )}
        <div ref={bottomRef} />
      </CardContent>

      <div className="border-t border-border p-4">
        {error && (
          <Alert variant="destructive" className="mb-3">
            <AlertCircle className="h-4 w-4" />
            <div>{error}</div>
          </Alert>
        )}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendMessage(input);
          }}
          className="flex gap-2"
        >
          <input
            type="text"
            placeholder={
              documents.length === 0
                ? "Upload a document first..."
                : "Ask a question about your notes..."
            }
            disabled={documents.length === 0 || isStreaming}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            className="flex-1 rounded-lg border border-input bg-card px-3.5 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
          />
          <Button
            type="submit"
            disabled={documents.length === 0 || isStreaming || !input.trim()}
          >
            {isStreaming ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
            Send
          </Button>
        </form>
      </div>
    </Card>
  );
}
