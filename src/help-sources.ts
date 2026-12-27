import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import type Anthropic from "@anthropic-ai/sdk";

export interface SourceFile {
  path: string;
  text: string;
}

const GLOSSARIES = ["contexts/gameplay/GLOSSARY.md", "contexts/players/GLOSSARY.md"];
const PASSAGE_BREAK = /\n\s*\n/;

/**
 * Citations stay off: with them on, Help copied source sentences beside its own explanation (go-game-domain ADR 0017).
 * One passage is one glossary entry or one test.
 */
export function toSourceDocument(title: string, text: string): Anthropic.DocumentBlockParam {
  const passages = text
    .split(PASSAGE_BREAK)
    .map((passage) => passage.trim())
    .filter((passage) => passage !== "")
    .map((passage) => ({ type: "text" as const, text: passage }));
  return {
    type: "document",
    source: { type: "content", content: passages },
    title,
  };
}

function domainPackageFolder(): string {
  const manifest = createRequire(import.meta.url).resolve("@pstephenwille/go-game-domain/package.json");
  return path.dirname(manifest);
}

/** The function's bundle holds a copy of the package's contexts folder, since the bundle has no node_modules. */
export function readGlossaries(folder = domainPackageFolder()): SourceFile[] {
  return GLOSSARIES.map((file) => ({
    path: file,
    text: readFileSync(path.join(folder, file), "utf8"),
  }));
}
