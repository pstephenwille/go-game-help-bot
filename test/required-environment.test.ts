import { afterEach, describe, expect, test, vi } from "vitest";
import { requiredEnvironment } from "../src/lambda/required-environment.ts";

const NAME = "SOURCES_BUCKET";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("A setting that Help needs to start", () => {
  test("is read from the environment", () => {
    vi.stubEnv(NAME, "go-game-dev-sources");

    expect(requiredEnvironment(NAME)).toBe("go-game-dev-sources");
  });

  test.each([
    ["missing", undefined],
    ["empty", ""],
  ])("stops Help from starting when it is %s, and the error names it", (_situation, value) => {
    vi.stubEnv(NAME, value);

    expect(() => requiredEnvironment(NAME)).toThrow("The environment variable SOURCES_BUCKET is not set");
  });
});
