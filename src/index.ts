import * as core from "@actions/core";
import * as tc from "@actions/tool-cache";
import { execFileSync } from "node:child_process";
import * as os from "node:os";
import * as path from "node:path";
import { defaultNagiVersion, UNRELEASED_VERSION } from "./default-version";

const VERSION_RE = /^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?(\+[0-9A-Za-z.-]+)?$/;

export function zigTarget(platform: string, arch: string): string {
  const targets: Record<string, string> = {
    "linux-x64": "x86_64-linux-musl",
    "linux-arm64": "aarch64-linux-musl",
    "darwin-x64": "x86_64-macos",
    "darwin-arm64": "aarch64-macos",
    "win32-x64": "x86_64-windows",
  };
  const target = targets[`${platform}-${arch}`];
  if (!target) throw new Error(`Unsupported runner: ${platform}-${arch}`);
  return target;
}

/** Compares the core (major.minor.patch) of two versions; prerelease and build metadata are ignored. */
export function compareCoreVersion(a: string, b: string): number {
  const core = (v: string) => v.split(/[-+]/)[0].split(".").map(Number);
  const [x, y] = [core(a), core(b)];
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] < y[i] ? -1 : 1;
  return 0;
}

/** Release archive name: `nagi-<v>-<target>` before 0.1.1, `nagi-sql-cli-<v>-<target>` from 0.1.1 (prereleases judged by core version). */
export function archiveName(version: string, target: string, windows: boolean): string {
  const prefix = compareCoreVersion(version, "0.1.1") < 0 ? "nagi" : "nagi-sql-cli";
  return `${prefix}-${version}-${target}.${windows ? "zip" : "tar.gz"}`;
}

async function latestVersion(repo: string): Promise<string> {
  // /releases/latest redirects to /releases/tag/v<version>; no API call needed.
  const res = await fetch(`https://github.com/${repo}/releases/latest`, { redirect: "manual" });
  const m = /\/releases\/tag\/v?([^/?#]+)$/.exec(res.headers.get("location") ?? "");
  if (!m) throw new Error(`Unable to resolve the latest nagi release of ${repo} (HTTP ${res.status})`);
  return decodeURIComponent(m[1]);
}

async function install(): Promise<{ version: string; dir: string; bin: string }> {
  const repo = core.getInput("repository") || "nagi-sql/nagi-sql";
  const windows = os.platform() === "win32";
  const target = zigTarget(os.platform(), os.arch());

  let version = core.getInput("version").trim();
  if (!version) {
    // Omitted: install the nagi version that matches this setup-nagi release.
    version = defaultNagiVersion(__dirname);
    if (version === UNRELEASED_VERSION) {
      core.warning("This setup-nagi checkout has no release version; installing the latest nagi.");
      version = "latest";
    }
  }
  version = version.replace(/^v/, "");
  if (version === "latest") version = await latestVersion(repo);
  if (!VERSION_RE.test(version)) throw new Error(`Invalid nagi version: ${version}`);

  const exe = windows ? "nagi.exe" : "nagi";
  let dir = tc.find("nagi", version, target);
  if (dir) {
    core.info(`Using cached nagi ${version}`);
  } else {
    const asset = archiveName(version, target, windows);
    const archive = await tc.downloadTool(`https://github.com/${repo}/releases/download/v${version}/${asset}`);
    // Unix archive layout: <stage>/{nagi,LICENSE}; the Windows zip is flat.
    const extracted = windows
      ? await tc.extractZip(archive)
      : await tc.extractTar(archive, undefined, ["xz", "--strip-components=1"]);
    dir = await tc.cacheDir(extracted, "nagi", version, target);
  }
  return { version, dir, bin: path.join(dir, exe) };
}

export async function run(): Promise<void> {
  try {
    const { version, dir, bin } = await install();
    core.addPath(dir);
    core.setOutput("version", version);
    core.setOutput("path", dir);
    core.info(`nagi installed: ${execFileSync(bin, ["-V"], { encoding: "utf8" }).trim()}`);

    const accessToken = process.env.NAGI_ACCESS_TOKEN;
    if (!accessToken) return; // free user: no login/logout
    core.setSecret(accessToken);
    // Save state BEFORE logging in so post releases the lease even if login fails part-way.
    core.saveState("bin", bin);
    execFileSync(bin, ["login"], { stdio: "inherit" });
  } catch (error) {
    core.setFailed(error instanceof Error ? error.message : "An unexpected error occurred");
  }
}

if (process.env.NODE_ENV !== "test") void run();
