import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient } from "@aws-sdk/lib-dynamodb";
import { describe, expect, test } from "vitest";
import { DailyQuestionStore } from "../src/daily-question-store.ts";
import { MonthlySpendStore } from "../src/monthly-spend-store.ts";
import { QuestionLogStore } from "../src/question-log-store.ts";

const NOTHING_LISTENS_HERE = "http://127.0.0.1:1";
const CONNECTION_REFUSED = { code: "ECONNREFUSED" };

const unreachableDatabase = DynamoDBDocumentClient.from(
  new DynamoDBClient({
    endpoint: NOTHING_LISTENS_HERE,
    region: "us-east-1",
    credentials: { accessKeyId: "local", secretAccessKey: "local" },
    maxAttempts: 1,
  }),
);
const dailyQuestions = new DailyQuestionStore(unreachableDatabase, "daily-questions");
const monthlySpend = new MonthlySpendStore(unreachableDatabase, "monthly-spend");
const questionLog = new QuestionLogStore(unreachableDatabase, "question-log", () => new Date("2026-12-22T10:00:00Z"));

describe("When the database can't be reached", () => {
  test("counting someone's question fails, and doesn't say that they reached today's limit", async () => {
    await expect(dailyQuestions.countIfUnder("asker", "2026-12-22", 20)).rejects.toMatchObject(CONNECTION_REFUSED);
  });

  test("reading the month's spending fails, and doesn't say that nothing was spent", async () => {
    await expect(monthlySpend.totalFor("2026-12")).rejects.toMatchObject(CONNECTION_REFUSED);
  });

  test("adding to the month's spending fails", async () => {
    await expect(monthlySpend.add("2026-12", 1500)).rejects.toMatchObject(CONNECTION_REFUSED);
  });

  test("keeping a question fails", async () => {
    const refused = { outcome: "refused", question: "Как отменить вызов?", refusedFor: "not-in-english" } as const;

    await expect(questionLog.keep(refused)).rejects.toMatchObject(CONNECTION_REFUSED);
  });
});
