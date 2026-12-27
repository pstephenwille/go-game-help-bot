import { describe, expect, test } from "vitest";
import { readSiteTestsFromBucket, readSiteText, type SourceBucket } from "../src/site-tests-bucket.ts";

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

describe("The site's tests, as go-game-fe's deploy uploaded them to Help's bucket", () => {
  test("are read by their path in go-game-fe, in order", async () => {
    const bucket = bucketHolding({
      "site-tests/test/landing.test.tsx": 'test("a visitor sees an empty Board")',
      "site-tests/e2e/two-players.spec.ts": 'test("two Players play a Game")',
    });

    expect(await readSiteTestsFromBucket(bucket, "go-game-help-bot-sources")).toEqual([
      {
        path: "e2e/two-players.spec.ts",
        text: 'test("two Players play a Game")',
      },
      {
        path: "test/landing.test.tsx",
        text: 'test("a visitor sees an empty Board")',
      },
    ]);
  });

  test("leave out anything else in the bucket", async () => {
    const bucket = bucketHolding({
      "site-tests/test/landing.test.tsx": 'test("a visitor sees an empty Board")',
      "notes/readme.txt": "unrelated",
    });

    const sources = await readSiteTestsFromBucket(bucket, "go-game-help-bot-sources");

    expect(sources.map((source) => source.path)).toEqual(["test/landing.test.tsx"]);
  });

  test("leave out the site's test of Help itself, whose made-up answers describe nothing", async () => {
    const bucket = bucketHolding({
      "site-tests/test/landing.test.tsx": 'test("a visitor sees an empty Board")',
      "site-tests/test/help.test.tsx": 'const ANSWER = "Yes. On Your Games, press Cancel Challenge next to it.";',
    });

    const sources = await readSiteTestsFromBucket(bucket, "go-game-help-bot-sources");

    expect(sources.map((source) => source.path)).toEqual(["test/landing.test.tsx"]);
  });

  test("can't be read before go-game-fe has uploaded any, saying so", async () => {
    const reading = readSiteTestsFromBucket(bucketHolding({}), "go-game-help-bot-sources");

    await expect(reading).rejects.toThrow("go-game-help-bot-sources has no site tests under site-tests/: deploy go-game-fe to upload them");
  });
});

describe("What Help reads about the site", () => {
  const landingTest = 'test("a visitor sees an empty Board", async () => {});';

  test("is the finished text that go-game-fe wrote, unchanged and named after the test it came from", async () => {
    const bucket = bucketHolding({
      "site-tests/test/landing.test.tsx.txt": "A visitor sees an empty Board.",
      "site-tests/e2e/two-players.spec.ts.txt": "Two Players play a Game.",
    });

    expect(await readSiteText(bucket, "go-game-help-bot-sources")).toEqual([
      { path: "e2e/two-players.spec.ts", text: "Two Players play a Game." },
      { path: "test/landing.test.tsx", text: "A visitor sees an empty Board." },
    ]);
  });

  test("is only the finished text while go-game-fe's test files are still there too", async () => {
    const bucket = bucketHolding({
      "site-tests/test/landing.test.tsx": landingTest,
      "site-tests/test/landing.test.tsx.txt": "The finished text.",
    });

    expect(await readSiteText(bucket, "go-game-help-bot-sources")).toEqual([{ path: "test/landing.test.tsx", text: "The finished text." }]);
  });

  test("is converted from go-game-fe's test files until it has uploaded finished text", async () => {
    const bucket = bucketHolding({ "site-tests/test/landing.test.tsx": landingTest });

    expect(await readSiteText(bucket, "go-game-help-bot-sources")).toEqual([
      { path: "test/landing.test.tsx", text: "A visitor sees an empty Board." },
    ]);
  });
});
