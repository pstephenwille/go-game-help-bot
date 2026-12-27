import { execFileSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import type { SourceFile } from "../src/help-sources.ts";

const TEXT_FILE = ".txt";

/** Has a go-game-fe clone write its text for Help, as its deploy does, so the answers are checked against the same text. */
export function writtenBySite(siteClone: string): SourceFile[] {
  const folder = mkdtempSync(path.join(tmpdir(), "site-text-"));
  execFileSync(process.execPath, [path.join(siteClone, "help-text/write-help-text-cli.ts"), folder], { stdio: "inherit" });
  return readdirSync(folder, { recursive: true, encoding: "utf8" })
    .filter((file) => file.endsWith(TEXT_FILE))
    .sort()
    .map((file) => ({ path: file.slice(0, -TEXT_FILE.length), text: readFileSync(path.join(folder, file), "utf8") }));
}
