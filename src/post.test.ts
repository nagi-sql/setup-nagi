import { beforeEach, describe, expect, it, vi } from "vitest";

const core = vi.hoisted(() => ({ getState: vi.fn(), setFailed: vi.fn() }));
const cp = vi.hoisted(() => ({ spawnSync: vi.fn() }));
vi.mock("@actions/core", () => core);
vi.mock("node:child_process", () => cp);

import { runPost } from "./post";

describe("runPost", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.NAGI_ACCESS_TOKEN = "na_secret";
    core.getState.mockReturnValue("/cache/nagi");
    cp.spawnSync.mockReturnValue({ status: 0 });
  });

  it("logs out when login state exists", () => {
    runPost();
    expect(cp.spawnSync).toHaveBeenCalledWith("/cache/nagi", ["logout"], expect.anything());
    expect(core.setFailed).not.toHaveBeenCalled();
  });

  it("does nothing for free usage (no state)", () => {
    core.getState.mockReturnValue("");
    runPost();
    expect(cp.spawnSync).not.toHaveBeenCalled();
  });

  it("does nothing without the token", () => {
    delete process.env.NAGI_ACCESS_TOKEN;
    runPost();
    expect(cp.spawnSync).not.toHaveBeenCalled();
  });

  it("fails the step when logout fails", () => {
    cp.spawnSync.mockReturnValue({ status: 1 });
    runPost();
    expect(core.setFailed).toHaveBeenCalledWith(expect.stringContaining("logout failed"));
  });
});
