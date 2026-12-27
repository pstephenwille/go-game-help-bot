import { isLearnedFrom, type SourceFile } from "./help-sources.ts";
import { digestedSiteTests } from "./site-test-digest.ts";

export interface SourceBucket {
  listKeys(prefix: string): Promise<string[]>;
  read(key: string): Promise<string>;
}

export const SITE_TESTS_PREFIX = "site-tests/";
const FINISHED_TEXT = ".txt";

export async function readSiteTestsFromBucket(bucket: SourceBucket, bucketName: string): Promise<SourceFile[]> {
  const keys = (await bucket.listKeys(SITE_TESTS_PREFIX)).filter((key) => isLearnedFrom(key.slice(SITE_TESTS_PREFIX.length))).sort();
  if (keys.length === 0) {
    throw new Error(`${bucketName} has no site tests under ${SITE_TESTS_PREFIX}: deploy go-game-fe to upload them`);
  }
  return Promise.all(
    keys.map(async (key) => ({
      path: key.slice(SITE_TESTS_PREFIX.length),
      text: await bucket.read(key),
    })),
  );
}

/** go-game-fe is taking over the conversion of its tests (go-game-domain #213), so Help converts them only until finished text arrives. */
export async function readSiteText(bucket: SourceBucket, bucketName: string): Promise<SourceFile[]> {
  const finishedKeys = (await bucket.listKeys(SITE_TESTS_PREFIX)).filter((key) => key.endsWith(FINISHED_TEXT)).sort();
  if (finishedKeys.length === 0) return digestedSiteTests(await readSiteTestsFromBucket(bucket, bucketName));
  return Promise.all(
    finishedKeys.map(async (key) => ({
      path: key.slice(SITE_TESTS_PREFIX.length, -FINISHED_TEXT.length),
      text: await bucket.read(key),
    })),
  );
}
