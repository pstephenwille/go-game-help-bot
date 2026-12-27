import { describe, expect, test } from "vitest";
import { freshSources } from "../src/fresh-sources.ts";
import type { SourceBucket } from "../src/site-tests-bucket.ts";

const TEN_MINUTES = 10 * 60 * 1000;
const FIRST_QUESTION_AT = Date.parse("2026-12-27T09:00:00Z");
const glossary = { path: "contexts/gameplay/GLOSSARY.md", text: "**Pass**:\nA Move that places no Stone." };

interface ChangingBucket extends SourceBucket {
  landingText: string;
  isDown: boolean;
}

function siteBucket(): ChangingBucket {
  const bucket: ChangingBucket = {
    landingText: "A visitor sees an empty Board.",
    isDown: false,
    async listKeys() {
      if (bucket.isDown) throw new Error("The bucket is down");
      return ["site-tests/test/landing.test.tsx.txt"];
    },
    async read() {
      return bucket.landingText;
    },
  };
  return bucket;
}

describe("The sources Help answers from", () => {
  test("are the glossaries and then the text about the site, each titled with its path", async () => {
    const sources = freshSources(siteBucket(), "sources", [glossary], () => FIRST_QUESTION_AT);

    expect(await sources()).toMatchObject([
      { title: "contexts/gameplay/GLOSSARY.md", source: { content: [{ text: glossary.text }] } },
      { title: "test/landing.test.tsx", source: { content: [{ text: "A visitor sees an empty Board." }] } },
    ]);
  });

  describe("after the site's text changes", () => {
    async function sourcesAfter(milliseconds: number) {
      const bucket = siteBucket();
      let now = FIRST_QUESTION_AT;
      const sources = freshSources(bucket, "sources", [], () => now);
      await sources();
      bucket.landingText = "A visitor sees a lesson.";
      now = FIRST_QUESTION_AT + milliseconds;
      return sources();
    }

    test("stay as they were for ten minutes", async () => {
      expect(await sourcesAfter(TEN_MINUTES)).toMatchObject([{ source: { content: [{ text: "A visitor sees an empty Board." }] } }]);
    });

    test("have the new text once ten minutes have passed", async () => {
      expect(await sourcesAfter(TEN_MINUTES + 1)).toMatchObject([{ source: { content: [{ text: "A visitor sees a lesson." }] } }]);
    });
  });

  test("are read again for the next question when they couldn't be read", async () => {
    const bucket = siteBucket();
    const sources = freshSources(bucket, "sources", [], () => FIRST_QUESTION_AT);
    bucket.isDown = true;
    await expect(sources()).rejects.toThrow("The bucket is down");

    bucket.isDown = false;

    expect(await sources()).toHaveLength(1);
  });
});
