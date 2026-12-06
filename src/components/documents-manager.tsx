"use client";

import { useState, useRef } from "react";
import Link from "next/link";
import {
  UploadCloud,
  FileText,
  Trash2,
  RefreshCw,
  ArrowRight,
  AlertCircle,
  CheckCircle2,
  Clock,
  Loader2,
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

export interface DocumentItem {
  id: string;
  title: string;
  originalFilename: string;
  mimeType: string;
  fileSize: number;
  pageCount: number | null;
  processingStatus: "pending" | "processing" | "completed" | "failed";
  processingError: string | null;
  createdAt: string;
  topicCount: number;
  chunkCount: number;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function getFileExt(filename: string): string {
  const parts = filename.split(".");
  return parts.length > 1 ? parts[parts.length - 1].toUpperCase() : "FILE";
}

function StatusBadge({ status }: { status: DocumentItem["processingStatus"] }) {
  switch (status) {
    case "completed":
      return (
        <Badge variant="success">
          <CheckCircle2 className="h-3.5 w-3.5" />
          Processed
        </Badge>
      );
    case "processing":
      return (
        <Badge variant="warning">
          <Clock className="h-3.5 w-3.5" />
          Processing
        </Badge>
      );
    case "failed":
      return (
        <Badge variant="destructive">
          <AlertCircle className="h-3.5 w-3.5" />
          Failed
        </Badge>
      );
    default:
      return (
        <Badge variant="secondary">
          <Clock className="h-3.5 w-3.5" />
          Pending
        </Badge>
      );
  }
}

export function DocumentsManager({
  initialDocuments,
  maxSizeMb,
}: {
  initialDocuments: DocumentItem[];
  maxSizeMb: number;
}) {
  const [docs, setDocs] = useState<DocumentItem[]>(initialDocuments);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  function selectFile(file: File | null) {
    setSelectedFile(file);
    if (file && !title) {
      setTitle(file.name.replace(/\.[^/.]+$/, ""));
    }
  }

  async function refreshDocuments() {
    const res = await fetch("/api/documents");
    if (res.ok) {
      const data = await res.json();
      setDocs(data.documents);
    }
  }

  async function handleUpload(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedFile) {
      setError("Please select a file to upload.");
      return;
    }

    setError(null);
    setSuccess(null);
    setIsUploading(true);

    try {
      const formData = new FormData();
      formData.append("file", selectedFile);
      if (title.trim()) {
        formData.append("title", title.trim());
      }

      const res = await fetch("/api/documents", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Upload failed. Please try again.");
        await refreshDocuments();
        return;
      }

      setSuccess(
        `Processed "${data.title}" (${data.topicCount} topics, ${data.chunkCount} chunks).`
      );
      setSelectedFile(null);
      setTitle("");
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
      await refreshDocuments();
    } catch {
      setError("Network error while uploading document. Please retry.");
    } finally {
      setIsUploading(false);
    }
  }

  async function handleReprocess(id: string) {
    setError(null);
    setSuccess(null);
    setBusyId(id);
    try {
      const res = await fetch(`/api/documents/${id}/reprocess`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Reprocessing failed.");
      } else {
        setSuccess(
          `Reprocessed document (${data.topicCount} topics, ${data.chunkCount} chunks).`
        );
      }
      await refreshDocuments();
    } catch {
      setError("Network error while reprocessing.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(id: string, docTitle: string) {
    setError(null);
    setSuccess(null);
    setBusyId(id);
    try {
      const res = await fetch(`/api/documents/${id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const data = await res.json();
        setError(data.error || "Failed to delete document.");
        return;
      }
      setDocs((prev) => prev.filter((d) => d.id !== id));
      setSuccess(`Deleted "${docTitle}".`);
    } catch {
      setError("Network error while deleting document.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-8">
      <Card>
        <CardHeader>
          <CardTitle className="text-xl">Upload Study Material</CardTitle>
          <CardDescription>
            Supported formats: PDF, DOCX, PPTX, TXT, MD (max {maxSizeMb} MB).
            Content is extracted and organized into topics for flashcards,
            quizzes, and tutoring.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleUpload} className="space-y-5">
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

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                const dropped = e.dataTransfer.files?.[0] ?? null;
                selectFile(dropped);
              }}
              onClick={() => fileInputRef.current?.click()}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  fileInputRef.current?.click();
                }
              }}
              className={`flex min-h-[132px] cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-6 text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                isDragging
                  ? "border-primary bg-accent/60"
                  : "border-outline bg-secondary/40 hover:border-primary hover:bg-secondary/80"
              }`}
            >
              <input
                ref={fileInputRef}
                id="file"
                type="file"
                accept=".pdf,.docx,.pptx,.txt,.md"
                className="sr-only"
                onChange={(e) => selectFile(e.target.files?.[0] ?? null)}
              />
              <UploadCloud className="mb-2 h-8 w-8 text-primary" />
              {selectedFile ? (
                <div className="space-y-1">
                  <p className="text-base font-bold text-foreground">
                    {selectedFile.name}
                  </p>
                  <p className="text-xs font-semibold text-muted-foreground tabular-nums">
                    {formatBytes(selectedFile.size)} · Click or drop to replace
                  </p>
                </div>
              ) : (
                <div className="space-y-1">
                  <p className="text-base font-bold text-foreground">
                    Drop a file here, or click to browse
                  </p>
                  <p className="text-sm text-muted-foreground">
                    PDF, DOCX, PPTX, TXT, or MD up to {maxSizeMb} MB
                  </p>
                </div>
              )}
            </div>

            <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
              <div className="flex-1 space-y-1.5">
                <Label htmlFor="title" className="font-bold">
                  Title (Optional)
                </Label>
                <Input
                  id="title"
                  type="text"
                  placeholder="e.g., DBMS Normalization Notes"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </div>

              <Button
                type="submit"
                size="lg"
                disabled={isUploading || !selectedFile}
                className="w-full sm:w-auto"
              >
                {isUploading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Extracting &amp; Indexing...
                  </>
                ) : (
                  <>
                    <UploadCloud className="h-4 w-4" />
                    Upload &amp; Process
                  </>
                )}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <div className="space-y-4">
        <h2 className="font-heading text-xl font-extrabold tracking-tight text-foreground">
          Your Study Materials ({docs.length})
        </h2>

        {docs.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12 text-center">
              <FileText className="mb-3 h-10 w-10 text-subtle-text" />
              <p className="text-base font-bold text-foreground">
                No documents uploaded yet
              </p>
              <p className="mt-1 max-w-md text-sm text-muted-foreground">
                Drop your first PDF, DOCX, PPTX, TXT, or MD file above to
                extract topics and build your study deck.
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4">
            {docs.map((doc) => {
              const isBusy = busyId === doc.id;
              const ext = getFileExt(doc.originalFilename);
              return (
                <Card key={doc.id}>
                  <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-start gap-4">
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-border bg-secondary font-mono text-xs font-bold text-foreground">
                        {ext}
                      </div>

                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Link
                            href={`/documents/${doc.id}`}
                            className="font-heading text-lg font-extrabold text-foreground hover:text-primary hover:underline"
                          >
                            {doc.title}
                          </Link>
                          <StatusBadge status={doc.processingStatus} />
                        </div>
                        <p className="text-sm text-muted-foreground tabular-nums">
                          {doc.originalFilename} · {formatBytes(doc.fileSize)}
                          {doc.pageCount
                            ? ` · ${doc.pageCount} pages/slides`
                            : ""}
                          {` · ${doc.topicCount} topics`}
                        </p>
                        {doc.processingStatus === "failed" &&
                          doc.processingError && (
                            <p className="flex items-center gap-1.5 text-xs font-semibold text-destructive">
                              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                              <span>{doc.processingError}</span>
                            </p>
                          )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {doc.processingStatus === "failed" && (
                        <Button
                          variant="outline"
                          disabled={isBusy}
                          onClick={() => handleReprocess(doc.id)}
                        >
                          <RefreshCw
                            className={`h-4 w-4 ${isBusy ? "animate-spin" : ""}`}
                          />
                          Retry
                        </Button>
                      )}
                      <Link href={`/documents/${doc.id}`}>
                        <Button variant="outline">
                          <span>View Outline</span>
                          <ArrowRight className="h-4 w-4" />
                        </Button>
                      </Link>
                      <Button
                        variant="ghost"
                        size="icon"
                        disabled={isBusy}
                        onClick={() => handleDelete(doc.id, doc.title)}
                        aria-label={`Delete ${doc.title}`}
                        className="text-muted-foreground hover:text-destructive"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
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
