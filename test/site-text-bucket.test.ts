import { describe, expect, test } from "vitest";
import { readSiteText, type SourceBucket } from "../src/site-text-bucket.ts";

function bucketHolding(objects: Record<string, string>): SourceBucket {
  return {
    async listKeys(prefix) {
      return Object.keys(objects).filter((key) => key.startsWith(prefix));
    },
    async read(key) {
      return objects[key];
    },
  };
}

describe("What Help reads about the site", () => {
  test("is the text that go-game-fe's deploy wrote, unchanged and named after the test it came from, in order", async () => {
    const bucket = bucketHolding({
      "site-tests/test/landing.test.tsx.txt": "A visitor sees an empty Board.",
      "site-tests/e2e/two-players.spec.ts.txt": "Two Players play a Game.",
    });

    expect(await readSiteText(bucket, "go-game-help-bot-sources")).toEqual([
      { path: "e2e/two-players.spec.ts", text: "Two Players play a Game." },
      { path: "test/landing.test.tsx", text: "A visitor sees an empty Board." },
    ]);
  });

  test("leaves out anything else in the bucket, such as test code", async () => {
    const bucket = bucketHolding({
      "site-tests/test/landing.test.tsx.txt": "A visitor sees an empty Board.",
      "site-tests/test/landing.test.tsx": 'test("a visitor sees an empty Board")',
      "notes/readme.txt": "unrelated",
    });

    const texts = await readSiteText(bucket, "go-game-help-bot-sources");

    expect(texts.map((text) => text.path)).toEqual(["test/landing.test.tsx"]);
  });

  test("can't be read before go-game-fe has uploaded any, saying so", async () => {
    const reading = readSiteText(bucketHolding({}), "go-game-help-bot-sources");

    await expect(reading).rejects.toThrow("go-game-help-bot-sources has no text about the site under site-tests/: deploy go-game-fe to upload it");
  });
});
