import { createHash } from "crypto";
import { RecursiveCharacterTextSplitter } from "@langchain/textsplitters";
import type { ExtractedSection } from "./extract";

export interface DocumentChunkInput {
  chunkIndex: number;
  content: string;
  contentHash: string;
  pageNumber: number | null;
  sectionTitle: string | null;
}

const splitter = new RecursiveCharacterTextSplitter({
  chunkSize: 1000,
  chunkOverlap: 150,
});

export async function chunkDocumentSections(
  sections: ExtractedSection[]
): Promise<DocumentChunkInput[]> {
  const chunks: DocumentChunkInput[] = [];
  let chunkIndex = 0;

  for (const section of sections) {
    const splitTexts = await splitter.splitText(section.text);
    for (const rawContent of splitTexts) {
      const content = rawContent.trim();
      if (!content) continue;
      const contentHash = createHash("sha256").update(content).digest("hex");
      chunks.push({
        chunkIndex: chunkIndex++,
        content,
        contentHash,
        pageNumber: section.pageNumber,
        sectionTitle: section.sectionTitle,
      });
    }
  }

  return chunks;
}
