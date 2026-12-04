import * as fs from "node:fs";
import * as path from "node:path";

// package.json holds "0.0.0" until the first release; release.yml sets it to the matching nagi version.
export const UNRELEASED_VERSION = "0.0.0";

/** The nagi version this setup-nagi release matches (read at runtime, so no rebuild is needed). */
export function defaultNagiVersion(actionDir: string): string {
  const packageJsonPath = path.resolve(actionDir, "..", "package.json");
  const { version } = JSON.parse(fs.readFileSync(packageJsonPath, "utf8")) as { version?: unknown };
  if (typeof version !== "string" || !version.trim()) {
    throw new Error(`Unable to determine the default nagi version from ${packageJsonPath}`);
  }
  return version.trim();
}
