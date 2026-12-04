import * as core from "@actions/core";
import { spawnSync } from "node:child_process";

// Always release the access-token lease (post-if: always()).
export function runPost(): void {
  const bin = core.getState("bin");
  if (!bin || !process.env.NAGI_ACCESS_TOKEN) return;
  const r = spawnSync(bin, ["logout"], { stdio: "inherit" });
  if (r.error || r.status !== 0) {
    const why = r.error ? r.error.message : `exit ${r.status}`;
    core.setFailed(`nagi logout failed (${why}); the access-token seat may still be held`);
  }
}

if (process.env.NODE_ENV !== "test") runPost();
