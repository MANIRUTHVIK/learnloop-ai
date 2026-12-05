import { createHash } from "crypto";
import { extractText } from "unpdf";
import mammoth from "mammoth";
import JSZip from "jszip";

export interface ExtractedSection {
  pageNumber: number | null;
  sectionTitle: string | null;
  text: string;
}

export interface ExtractedDocument {
  fullText: string;
  contentHash: string;
  pageCount: number;
  sections: ExtractedSection[];
}

function normalizeText(input: string): string {
  return input
    .replace(/\r\n/g, "\n")
    .replace(/\u0000/g, "")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function decodeXmlEntities(text: string): string {
  return text
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");
}

function splitMarkdownSections(text: string): ExtractedSection[] {
  const lines = text.split("\n");
  const sections: ExtractedSection[] = [];
  let currentTitle: string | null = null;
  let buffer: string[] = [];

  for (const line of lines) {
    const headingMatch = line.match(/^#{1,3}\s+(.+)$/);
    if (headingMatch) {
      const content = normalizeText(buffer.join("\n"));
      if (content) {
        sections.push({ pageNumber: null, sectionTitle: currentTitle, text: content });
      }
      currentTitle = headingMatch[1].trim();
      buffer = [line];
    } else {
      buffer.push(line);
    }
  }

  const trailing = normalizeText(buffer.join("\n"));
  if (trailing) {
    sections.push({ pageNumber: null, sectionTitle: currentTitle, text: trailing });
  }

  return sections.length > 0
    ? sections
    : [{ pageNumber: null, sectionTitle: null, text: normalizeText(text) }];
}

export async function extractDocumentText(
  buffer: Buffer,
  ext: string
): Promise<ExtractedDocument> {
  const normalizedExt = ext.toLowerCase();
  let sections: ExtractedSection[] = [];
  let pageCount = 1;

  if (normalizedExt === ".pdf") {
    const result = await extractText(new Uint8Array(buffer), {
      mergePages: false,
    });
    const pages = Array.isArray(result.text) ? result.text : [String(result.text)];
    pageCount = result.totalPages || pages.length || 1;
    sections = pages
      .map((pageText, idx) => ({
        pageNumber: idx + 1,
        sectionTitle: `Page ${idx + 1}`,
        text: normalizeText(pageText),
      }))
      .filter((s) => s.text.length > 0);
  } else if (normalizedExt === ".docx") {
    const result = await mammoth.extractRawText({ buffer });
    const text = normalizeText(result.value || "");
    if (text) {
      sections = [{ pageNumber: null, sectionTitle: null, text }];
    }
  } else if (normalizedExt === ".pptx") {
    const zip = await JSZip.loadAsync(buffer);
    const slideEntries = Object.keys(zip.files)
      .map((name) => {
        const match = name.match(/^ppt\/slides\/slide(\d+)\.xml$/i);
        return match ? { name, slideNumber: Number(match[1]) } : null;
      })
      .filter((item): item is { name: string; slideNumber: number } => item !== null)
      .sort((a, b) => a.slideNumber - b.slideNumber);

    pageCount = slideEntries.length || 1;

    for (const slide of slideEntries) {
      const xml = await zip.files[slide.name].async("text");
      const matches = Array.from(xml.matchAll(/<a:t[^>]*>([\s\S]*?)<\/a:t>/g));
      const slideText = normalizeText(
        matches.map((m) => decodeXmlEntities(m[1])).join(" ")
      );
      if (slideText) {
        sections.push({
          pageNumber: slide.slideNumber,
          sectionTitle: `Slide ${slide.slideNumber}`,
          text: slideText,
        });
      }
    }
  } else if (normalizedExt === ".md") {
    const raw = normalizeText(buffer.toString("utf-8"));
    if (raw) {
      sections = splitMarkdownSections(raw);
    }
  } else if (normalizedExt === ".txt") {
    const raw = normalizeText(buffer.toString("utf-8"));
    if (raw) {
      sections = [{ pageNumber: null, sectionTitle: null, text: raw }];
    }
  } else {
    throw new Error(`Unsupported file extension: ${ext}`);
  }

  const fullText = sections.map((s) => s.text).join("\n\n").trim();
  if (!fullText) {
    throw new Error(
      "No readable text could be extracted from this document. If it is a scanned PDF, OCR is not supported in the MVP."
    );
  }

  const contentHash = createHash("sha256").update(fullText).digest("hex");

  return {
    fullText,
    contentHash,
    pageCount,
    sections,
  };
}
