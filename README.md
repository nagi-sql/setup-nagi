# setup-nagi

Set up nagi SQL in your GitHub Actions workflow: installs the `nagi` CLI from
[`nagi-sql/nagi-sql`](https://github.com/nagi-sql/nagi-sql) releases and,
optionally, runs it.

## Usage

```yaml
- uses: actions/checkout@v4
- uses: nagi-sql/setup-nagi@v1
- run: nagi lint --error-on-warnings
```

With a Crew access token (no resource limit):

```yaml
- uses: nagi-sql/setup-nagi@v1
  env:
    NAGI_ACCESS_TOKEN: ${{ secrets.NAGI_ACCESS_TOKEN }}
- run: nagi check
```

## Login / logout

- `NAGI_ACCESS_TOKEN` set: `nagi login` runs right after install, and
  `nagi logout` runs in the action's post step to release the token's seat.
  The post step runs even when the job fails or is cancelled. If logout fails,
  the post step fails so the leaked seat is visible.
- `NAGI_ACCESS_TOKEN` not set (or empty): free usage; neither login nor logout runs.
- Set the token in the `env:` of the `uses:` step itself so the post step sees it.
- Secrets are not passed to fork PRs, so those run as free users.

## Versions

A setup-nagi release matches one nagi version: `setup-nagi@v0.3.0` installs nagi 0.3.0 unless `version` is given. The moving tags (`v0`, `v0.3`) follow the newest matching release, so the installed nagi changes with them. Pin `version:` (or the full tag) for fully reproducible installs. Only stable nagi versions get a setup-nagi release.

## Inputs

| Name | Default | Description |
| --- | --- | --- |
| `version` | the nagi version this setup-nagi release matches | nagi version (`0.1.0`, `v0.1.0-alpha.1`), or `latest` for the newest stable release. |
| `repository` | `nagi-sql/nagi-sql` | Release source. |

## Outputs

`version` (installed version) and `path` (directory containing `nagi`).

## Notes

- Supported runners: Linux x64/arm64, macOS x64/arm64, Windows x64.
- Release assets (`nagi-sql-cli-<version>-<target>.tar.gz` / `.zip`; `nagi-<version>-<target>.tar.gz` / `.zip` up to 0.1.0) are published to the public `nagi-sql/nagi-sql` releases, tagged `v<version>`.

## License

This action is released under the [MIT License](LICENSE). The nagi SQL CLI that it installs is a separate product under its own license (see the license file in the downloaded archive).
