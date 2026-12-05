import path from "path";

export const DEFAULT_MAX_FILE_SIZE_BYTES = 4 * 1024 * 1024; // 4 MB (Vercel Hobby safe)

export function getMaxDocumentSizeBytes(): number {
  const configuredMb = Number(process.env.MAX_DOCUMENT_SIZE_MB);
  if (Number.isFinite(configuredMb) && configuredMb > 0) {
    return Math.floor(configuredMb * 1024 * 1024);
  }
  return DEFAULT_MAX_FILE_SIZE_BYTES;
}

export const ALLOWED_DOCUMENT_TYPES: Record<string, string[]> = {
  ".pdf": ["application/pdf"],
  ".docx": [
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ],
  ".pptx": [
    "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  ],
  ".txt": ["text/plain"],
  ".md": ["text/markdown", "text/plain"],
};

export function validateDocumentFile(params: {
  filename: string;
  mimeType: string;
  fileSize: number;
}): { valid: true; ext: string } | { valid: false; error: string } {
  const ext = path.extname(params.filename).toLowerCase();
  const allowedMimes = ALLOWED_DOCUMENT_TYPES[ext];

  if (!allowedMimes) {
    return {
      valid: false,
      error: `Unsupported file extension "${ext || "unknown"}". Allowed: PDF, DOCX, PPTX, TXT, MD.`,
    };
  }

  if (params.mimeType && !allowedMimes.includes(params.mimeType)) {
    return {
      valid: false,
      error: `MIME type "${params.mimeType}" does not match extension "${ext}".`,
    };
  }

  const maxSize = getMaxDocumentSizeBytes();
  if (params.fileSize <= 0 || params.fileSize > maxSize) {
    const maxMb = Math.round(maxSize / (1024 * 1024));
    return {
      valid: false,
      error: `File size must be between 1 byte and ${maxMb} MB.`,
    };
  }

  return { valid: true, ext };
}
