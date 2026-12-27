import type Anthropic from "@anthropic-ai/sdk";
import { type SourceFile, toSourceDocument } from "./help-sources.ts";
import { readSiteText, type SourceBucket } from "./site-tests-bucket.ts";

/** A warm container rereads the sources this often, so a go-game-fe deploy reaches Help within minutes. */
const FRESH_FOR_MILLISECONDS = 10 * 60 * 1000;

type SourceDocuments = Promise<Anthropic.DocumentBlockParam[]>;

export function freshSources(siteBucket: SourceBucket, siteBucketName: string, glossaries: SourceFile[], now: () => number): () => SourceDocuments {
  let loaded: { documents: SourceDocuments; loadedAt: number } | undefined;

  async function load(): SourceDocuments {
    const siteText = await readSiteText(siteBucket, siteBucketName);
    return [...glossaries, ...siteText].map((source) => toSourceDocument(source.path, source.text));
  }

  return () => {
    if (!loaded || now() - loaded.loadedAt > FRESH_FOR_MILLISECONDS) {
      const documents = load();
      documents.catch(() => {
        loaded = undefined;
      });
      loaded = { documents, loadedAt: now() };
    }
    return loaded.documents;
  };
}
