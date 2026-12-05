"use client";

import { useState, useRef } from "react";
import Link from "next/link";
import {
  UploadCloud,
  FileText,
  Trash2,
  RefreshCw,
  ExternalLink,
  AlertCircle,
  CheckCircle2,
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

function StatusBadge({ status }: { status: DocumentItem["processingStatus"] }) {
  switch (status) {
    case "completed":
      return <Badge variant="success">Processed</Badge>;
    case "processing":
      return <Badge variant="warning">Processing</Badge>;
    case "failed":
      return <Badge variant="destructive">Failed</Badge>;
    default:
      return <Badge variant="secondary">Pending</Badge>;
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
  const [isUploading, setIsUploading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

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
          <CardTitle className="flex items-center gap-2 text-lg">
            <UploadCloud className="h-5 w-5 text-primary" />
            Upload Study Material
          </CardTitle>
          <CardDescription>
            Supported formats: PDF, DOCX, PPTX, TXT, MD (max {maxSizeMb} MB).
            Content is automatically extracted, indexed, and organized into
            study topics.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleUpload} className="space-y-4">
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

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="file">Document File</Label>
                <Input
                  ref={fileInputRef}
                  id="file"
                  type="file"
                  accept=".pdf,.docx,.pptx,.txt,.md"
                  onChange={(e) => {
                    const f = e.target.files?.[0] ?? null;
                    setSelectedFile(f);
                    if (f && !title) {
                      setTitle(f.name.replace(/\.[^/.]+$/, ""));
                    }
                  }}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="title">Title (Optional)</Label>
                <Input
                  id="title"
                  type="text"
                  placeholder="e.g., DBMS Normalization Notes"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </div>
            </div>

            <div className="flex items-center justify-between pt-1">
              <p className="text-xs text-muted-foreground">
                {selectedFile
                  ? `Selected: ${selectedFile.name} (${formatBytes(selectedFile.size)})`
                  : "No file selected"}
              </p>
              <Button type="submit" disabled={isUploading || !selectedFile}>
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
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold tracking-tight">
            Your Study Materials ({docs.length})
          </h2>
        </div>

        {docs.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12 text-center">
              <FileText className="mb-3 h-10 w-10 text-muted-foreground/50" />
              <p className="text-sm font-medium">No documents uploaded yet</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Upload your first PDF, DOCX, PPTX, TXT, or MD file above to
                extract topics and build your knowledge base.
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4">
            {docs.map((doc) => {
              const isBusy = busyId === doc.id;
              return (
                <Card key={doc.id}>
                  <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          href={`/documents/${doc.id}`}
                          className="text-base font-semibold hover:text-primary hover:underline"
                        >
                          {doc.title}
                        </Link>
                        <StatusBadge status={doc.processingStatus} />
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {doc.originalFilename} · {formatBytes(doc.fileSize)}
                        {doc.pageCount ? ` · ${doc.pageCount} pages/slides` : ""}
                        {` · ${doc.topicCount} topics · ${doc.chunkCount} chunks`}
                      </p>
                      {doc.processingStatus === "failed" &&
                        doc.processingError && (
                          <p className="text-xs text-destructive">
                            Error: {doc.processingError}
                          </p>
                        )}
                    </div>

                    <div className="flex items-center gap-2">
                      {doc.processingStatus === "failed" && (
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={isBusy}
                          onClick={() => handleReprocess(doc.id)}
                        >
                          <RefreshCw
                            className={`h-3.5 w-3.5 ${isBusy ? "animate-spin" : ""}`}
                          />
                          Retry
                        </Button>
                      )}
                      <Link href={`/documents/${doc.id}`}>
                        <Button variant="outline" size="sm">
                          <ExternalLink className="h-3.5 w-3.5" />
                          View Outline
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
