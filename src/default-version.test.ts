import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { defaultNagiVersion } from "./default-version";

function actionWith(pkg: unknown): string {
  const root = mkdtempSync(path.join(tmpdir(), "setup-nagi-"));
  mkdirSync(path.join(root, "dist"));
  writeFileSync(path.join(root, "package.json"), JSON.stringify(pkg));
  return path.join(root, "dist");
}

describe("defaultNagiVersion", () => {
  it("reads the version of package.json next to dist/", () => {
    expect(defaultNagiVersion(actionWith({ version: " 1.2.3 " }))).toBe("1.2.3");
  });
  it("fails without a version", () => {
    expect(() => defaultNagiVersion(actionWith({}))).toThrow(/default nagi version/);
  });
});
