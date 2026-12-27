import type { SourceFile } from "./help-sources.ts";

export interface SourceBucket {
  listKeys(prefix: string): Promise<string[]>;
  read(key: string): Promise<string>;
}

const SITE_TEXT_PREFIX = "site-tests/";
const TEXT_FILE = ".txt";

/** Each text says in plain English what one of go-game-fe's test files shows about the site. go-game-fe writes it (go-game-domain ADR 0016). */
export async function readSiteText(bucket: SourceBucket, bucketName: string): Promise<SourceFile[]> {
  const keys = (await bucket.listKeys(SITE_TEXT_PREFIX)).filter((key) => key.endsWith(TEXT_FILE)).sort();
  if (keys.length === 0) {
    throw new Error(`${bucketName} has no text about the site under ${SITE_TEXT_PREFIX}: deploy go-game-fe to upload it`);
  }
  return Promise.all(
    keys.map(async (key) => ({
      path: key.slice(SITE_TEXT_PREFIX.length, -TEXT_FILE.length),
      text: await bucket.read(key),
    })),
  );
}
