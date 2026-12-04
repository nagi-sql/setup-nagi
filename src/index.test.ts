import { beforeEach, describe, expect, it, vi } from "vitest";

const core = vi.hoisted(() => ({
  getInput: vi.fn(),
  addPath: vi.fn(),
  setOutput: vi.fn(),
  setSecret: vi.fn(),
  saveState: vi.fn(),
  setFailed: vi.fn(),
  info: vi.fn(),
  warning: vi.fn(),
}));
const tc = vi.hoisted(() => ({
  find: vi.fn(),
  cacheDir: vi.fn(),
  extractTar: vi.fn(),
  extractZip: vi.fn(),
}));
const cp = vi.hoisted(() => ({ execFileSync: vi.fn() }));

vi.mock("@actions/core", () => core);
vi.mock("@actions/tool-cache", () => tc);
vi.mock("node:child_process", () => cp);
const dv = vi.hoisted(() => ({ defaultNagiVersion: vi.fn(), UNRELEASED_VERSION: "0.0.0" }));
vi.mock("./default-version", () => dv);

import { run, zigTarget } from "./index";

describe("zigTarget", () => {
  it.each([
    ["linux", "x64", "x86_64-linux-musl"],
    ["linux", "arm64", "aarch64-linux-musl"],
    ["darwin", "x64", "x86_64-macos"],
    ["darwin", "arm64", "aarch64-macos"],
    ["win32", "x64", "x86_64-windows"],
  ])("%s-%s", (p, a, t) => expect(zigTarget(p, a)).toBe(t));

  it("rejects unsupported runners", () => {
    expect(() => zigTarget("win32", "arm64")).toThrow(/Unsupported/);
  });
});

describe("run", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    delete process.env.NAGI_ACCESS_TOKEN;
    core.getInput.mockImplementation((n: string) => (n === "version" ? "0.1.0" : ""));
    tc.find.mockReturnValue("/cache/nagi");
    cp.execFileSync.mockReturnValue("nagi 0.1.0\n");
  });

  it("does not log in without NAGI_ACCESS_TOKEN", async () => {
    await run();
    expect(core.setFailed).not.toHaveBeenCalled();
    expect(core.addPath).toHaveBeenCalledWith("/cache/nagi");
    expect(core.saveState).not.toHaveBeenCalled();
    expect(cp.execFileSync.mock.calls.some((c) => c[1]?.[0] === "login")).toBe(false);
  });

  it("treats an empty token as free usage", async () => {
    process.env.NAGI_ACCESS_TOKEN = "";
    await run();
    expect(core.saveState).not.toHaveBeenCalled();
  });

  it("saves state then logs in with NAGI_ACCESS_TOKEN", async () => {
    process.env.NAGI_ACCESS_TOKEN = "na_secret";
    await run();
    expect(core.setSecret).toHaveBeenCalledWith("na_secret");
    expect(core.saveState).toHaveBeenCalledWith("bin", expect.stringContaining("nagi"));
    const login = cp.execFileSync.mock.calls.find((c) => c[1]?.[0] === "login");
    expect(login).toBeTruthy();
    expect(core.saveState.mock.invocationCallOrder[0]).toBeLessThan(
      cp.execFileSync.mock.invocationCallOrder[cp.execFileSync.mock.calls.indexOf(login!)],
    );
  });

  it("keeps state saved when login fails", async () => {
    process.env.NAGI_ACCESS_TOKEN = "na_secret";
    cp.execFileSync.mockImplementation((_b: string, args: string[]) => {
      if (args[0] === "login") throw new Error("login failed");
      return "nagi 0.1.0\n";
    });
    await run();
    expect(core.saveState).toHaveBeenCalled();
    expect(core.setFailed).toHaveBeenCalledWith("login failed");
  });

  it("installs the version matching this release when version is omitted", async () => {
    core.getInput.mockReturnValue("");
    dv.defaultNagiVersion.mockReturnValue("0.3.0");
    await run();
    expect(core.setFailed).not.toHaveBeenCalled();
    expect(tc.find).toHaveBeenCalledWith("nagi", "0.3.0", expect.any(String));
  });

  it("falls back to latest while unreleased (0.0.0)", async () => {
    core.getInput.mockReturnValue("");
    dv.defaultNagiVersion.mockReturnValue("0.0.0");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ status: 302, headers: { get: () => "https://github.com/nagi-sql/nagi-sql/releases/tag/v0.4.0" } }));
    await run();
    expect(core.warning).toHaveBeenCalled();
    expect(tc.find).toHaveBeenCalledWith("nagi", "0.4.0", expect.any(String));
    vi.unstubAllGlobals();
  });

  it("rejects an invalid version", async () => {
    core.getInput.mockImplementation((n: string) => (n === "version" ? "1.0; rm" : ""));
    await run();
    expect(core.setFailed).toHaveBeenCalledWith(expect.stringContaining("Invalid nagi version"));
  });
});
