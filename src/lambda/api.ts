import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient } from "@aws-sdk/lib-dynamodb";
import { handle } from "hono/aws-lambda";
import { answerQuestion, conversationOf } from "../answer-question.ts";
import { createApp, type Help } from "../app.ts";
import { claudeModel } from "../claude-model.ts";
import { dailyLimited } from "../daily-limit.ts";
import { DailyQuestionStore } from "../daily-question-store.ts";
import { freshSources } from "../fresh-sources.ts";
import { readGlossaries } from "../help-sources.ts";
import { MonthlySpendStore } from "../monthly-spend-store.ts";
import { QuestionLogStore } from "../question-log-store.ts";
import { scopeChecked } from "../scope-check.ts";
import { sourcesUnrevealed } from "../source-check.ts";
import { spendCapped } from "../spend-cap.ts";
import { requiredEnvironment } from "./required-environment.ts";
import { s3SourceBucket } from "./s3-source-bucket.ts";

const sourcesBucketName = requiredEnvironment("SOURCES_BUCKET");
const sourcesBucket = s3SourceBucket(sourcesBucketName);
const bundleFolder = requiredEnvironment("LAMBDA_TASK_ROOT");
const model = claudeModel();
const database = DynamoDBDocumentClient.from(new DynamoDBClient());
const spend = new MonthlySpendStore(database, requiredEnvironment("MONTHLY_SPEND_TABLE"));
const dailyQuestions = new DailyQuestionStore(database, requiredEnvironment("DAILY_QUESTIONS_TABLE"));
const now = () => new Date();
const questionLog = new QuestionLogStore(database, requiredEnvironment("QUESTION_LOG_TABLE"), now);

const helpSources = freshSources(sourcesBucket, sourcesBucketName, readGlossaries(bundleFolder), Date.now);

const answering: Help = {
  ask: async (question, _asker, earlier = []) => answerQuestion(model, await helpSources(), conversationOf(earlier, question)),
};
const help = dailyLimited(spendCapped(scopeChecked(sourcesUnrevealed(answering), model), spend, now), dailyQuestions, now);

export const handler = handle(createApp(help, requiredEnvironment("SIGNING_KEY"), questionLog));
