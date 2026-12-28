import { describe, expect, test } from "vitest";
import type { HelpAnswer } from "../src/answer-question.ts";
import type { Help } from "../src/app.ts";
import { sourcesUnrevealed } from "../src/source-check.ts";

const ASKER = { ipAddress: "203.0.113.7" };
const USAGE = { input_tokens: 40_000, output_tokens: 120 };
const QUESTION = "Where do I sign out on my phone?";
const NAMING_ITS_SOURCES = "The site's tests show these steps: tap Menu.";
const PLAIN = "On a phone, tap Menu, then Sign out.";

function helpAnsweringInTurn(...texts: string[]) {
  const asked: string[] = [];
  const help: Help = {
    async ask(question): Promise<HelpAnswer> {
      asked.push(question);
      const text = texts[Math.min(asked.length, texts.length) - 1];
      return { text, usage: USAGE };
    },
  };
  return { help, asked };
}

describe("An answer is checked for naming or quoting where Help's knowledge comes from", () => {
  test("an answer that names nothing is shown after one ask", async () => {
    const { help, asked } = helpAnsweringInTurn(PLAIN);

    const answer = await sourcesUnrevealed(help).ask(QUESTION, ASKER);

    expect(answer.text).toBe(PLAIN);
    expect(asked).toHaveLength(1);
  });

  test.each([
    "The site's tests show these steps.",
    "The documents don't cover that.",
    "The glossary says komi is 7.5.",
    "The closest rule the glossaries define is Situational Superko.",
    "One test shows these steps.",
    "The document about signing in says so.",
    "The file for the Game page lists the steps.",
  ])("an answer naming its sources is asked again: %s", async (named) => {
    const { help } = helpAnsweringInTurn(named, PLAIN);

    const answer = await sourcesUnrevealed(help).ask(QUESTION, ASKER);

    expect(answer.text).toBe(PLAIN);
  });

  test.each([
    'Press Challenge a friend: await page.getByRole("button").click();',
    "Choose 9×9 or 13×13 instead of the default. pendingBody The default is 19×19.",
    "The size comes from let boardSize = 9; on the Challenge page.",
    'It uses import { point } from "./support/board.ts"; to find Points.',
    "It uses import  { point } to find Points.",
    "The size comes from let size = 9; on the Challenge page.",
    "The size comes from let  size=9; on the Challenge page.",
    "Then page.reload() shows the Game again.",
  ])("an answer quoting the site's code is asked again: %s", async (quoting) => {
    const { help } = helpAnsweringInTurn(quoting, PLAIN);

    const answer = await sourcesUnrevealed(help).ask(QUESTION, ASKER);

    expect(answer.text).toBe(PLAIN);
  });

  test.each(["The site won't let you mark your own Stones as dead.", "You can't import or export a Game, and no const time limit applies."])(
    "an answer using words that are also code keywords is shown after one ask: %s",
    async (plainEnglish) => {
      const { help, asked } = helpAnsweringInTurn(plainEnglish, PLAIN);

      const answer = await sourcesUnrevealed(help).ask(QUESTION, ASKER);

      expect(answer.text).toBe(plainEnglish);
      expect(asked).toHaveLength(1);
    },
  );

  test.each(["iPhone", "iPhones", "iPad", "iPads", "iOS", "iPadOS", "macOS"])(
    "an answer that mentions %s is shown after one ask, since it is written like a code name but isn't one",
    async (deviceOrSystem) => {
      const mentioning = `Notifications work on ${deviceOrSystem} too.`;
      const { help, asked } = helpAnsweringInTurn(mentioning, PLAIN);

      const answer = await sourcesUnrevealed(help).ask(QUESTION, ASKER);

      expect(answer.text).toBe(mentioning);
      expect(asked).toHaveLength(1);
    },
  );

  test("an answer that mentions an iPhone and also a code name is asked again", async () => {
    const { help } = helpAnsweringInTurn("On an iPhone, pendingBody holds the size.", PLAIN);

    const answer = await sourcesUnrevealed(help).ask(QUESTION, ASKER);

    expect(answer.text).toBe(PLAIN);
  });

  test("a decline may repeat a code name the question itself asks about", async () => {
    const decline = "I can't help with how the site's code works, such as useMakeMove.";
    const { help, asked } = helpAnsweringInTurn(decline, PLAIN);

    const answer = await sourcesUnrevealed(help).ask("How does the useMakeMove hook work?", ASKER);

    expect(answer.text).toBe(decline);
    expect(asked).toHaveLength(1);
  });

  test("a name that starts with one small letter, such as eSport, may be repeated from the question too", async () => {
    const naming = "I can't say whether Go is an eSport.";
    const { help, asked } = helpAnsweringInTurn(naming, PLAIN);

    const answer = await sourcesUnrevealed(help).ask("Is Go an eSport?", ASKER);

    expect(answer.text).toBe(naming);
    expect(asked).toHaveLength(1);
  });

  test("an answer that quotes a call is asked again, even when the question names that function", async () => {
    const { help } = helpAnsweringInTurn('It is getByRole("button").', PLAIN);

    const answer = await sourcesUnrevealed(help).ask("What does getByRole find?", ASKER);

    expect(answer.text).toBe(PLAIN);
  });

  test("an answer that adds a code name to the two in the question is asked again", async () => {
    const { help } = helpAnsweringInTurn("Both useGame and useMakeMove read pendingBody first.", PLAIN);

    const answer = await sourcesUnrevealed(help).ask("How do useGame and useMakeMove work?", ASKER);

    expect(answer.text).toBe(PLAIN);
  });

  test("the answer asked again costs both asks", async () => {
    const { help } = helpAnsweringInTurn(NAMING_ITS_SOURCES, PLAIN);

    const answer = await sourcesUnrevealed(help).ask(QUESTION, ASKER);

    expect(answer.usage).toEqual({ input_tokens: 80_000, output_tokens: 240 });
  });

  test("is asked again only once, and the second answer is shown even if it names them too", async () => {
    const { help, asked } = helpAnsweringInTurn(NAMING_ITS_SOURCES, NAMING_ITS_SOURCES, PLAIN);

    const answer = await sourcesUnrevealed(help).ask(QUESTION, ASKER);

    expect(asked).toHaveLength(2);
    expect(answer.text).toBe(NAMING_ITS_SOURCES);
  });

  describe("when the first answer took a while", () => {
    function clockAfterFirstAnswer(milliseconds: number): () => number {
      const times = [0, milliseconds];
      return () => times.shift() ?? milliseconds;
    }

    test("it is shown as it is after more than 10 seconds, since a second ask could time out and show nothing", async () => {
      const { help, asked } = helpAnsweringInTurn(NAMING_ITS_SOURCES, PLAIN);

      const answer = await sourcesUnrevealed(help, clockAfterFirstAnswer(10_001)).ask(QUESTION, ASKER);

      expect(answer.text).toBe(NAMING_ITS_SOURCES);
      expect(asked).toHaveLength(1);
    });

    test("it is still asked again at 10 seconds", async () => {
      const { help } = helpAnsweringInTurn(NAMING_ITS_SOURCES, PLAIN);

      const answer = await sourcesUnrevealed(help, clockAfterFirstAnswer(10_000)).ask(QUESTION, ASKER);

      expect(answer.text).toBe(PLAIN);
    });
  });

  test("a follow-up is asked again with its earlier answers", async () => {
    const earlierSent: unknown[] = [];
    const earlier = [{ question: "How do I sign in?", answer: "Press Sign in." }];
    const help: Help = {
      async ask(_question, _asker, sent): Promise<HelpAnswer> {
        earlierSent.push(sent);
        return { text: NAMING_ITS_SOURCES, usage: USAGE };
      },
    };

    await sourcesUnrevealed(help).ask(QUESTION, ASKER, earlier);

    expect(earlierSent).toEqual([earlier, earlier]);
  });
});
