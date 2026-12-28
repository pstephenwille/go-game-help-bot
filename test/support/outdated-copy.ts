import type { DynamoDBDocumentClient } from "@aws-sdk/lib-dynamodb";

/**
 * DynamoDB may answer from a copy that lacks the last change, unless a read asks
 * for the latest. DynamoDB Local never does, so this answers as if nothing was saved.
 */
export function answerFromOutdatedCopy(database: DynamoDBDocumentClient): void {
  database.middlewareStack.add(
    (next, { commandName }) =>
      async (request) => {
        const asksForLatest = "ConsistentRead" in request.input && request.input.ConsistentRead;
        return commandName === "GetItemCommand" && !asksForLatest ? { response: undefined, output: { $metadata: {} } } : next(request);
      },
    { step: "initialize" },
  );
}
