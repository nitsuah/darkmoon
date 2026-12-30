# Journeys

Nightly "AI user" journeys: the happy paths a player takes, run by `.github/workflows/journeys.yml` through the shared harness in `nitsuah/.github` (contract: `journeys/STANDARD.md`). Failures become deduplicated `bot:journey` issues; `BUGS.md` lives on the `bot/journeys` branch. No AI runs in CI.

- `FEATURE_MATRIX.md` maps each shipped feature to the test that protects it.
- `journey.ts` is the vendored `step()` helper. `darkmoon.ts` is the fixture: first-run tutorial skipped, web fonts blocked, `pageErrors()` for uncaught exceptions. Import `step` from it, not from `journey.ts`, so a failure report names the step.
- `game.ts` has the player actions and state checks (open solo, start a round, fire, pause, resume, end, back to menu). Use them instead of new selectors or fixed sleeps.
- A failed journey attaches `diagnostics.txt`: the journey, browser project, last step, page errors, console errors and failed requests (`diagnostics.ts`).
- Journeys run against `npm run build` + `vite preview`, so the real production bundle is what's tested.
- Journeys are tagged `@feature:<id>` with ids from `promo/spots.json`. `step(..., { docs: '<id>' })` also writes `<dir>/<id>.png` when `DOCS_SCREENSHOTS=<dir>` is set.
- Only DOM-only steps get a visual baseline. The WebGL canvas is never baselined (software rendering is not pixel-stable), so canvas steps use `{ screenshot: false }` and assert behaviour instead. The existing `e2e/` suite keeps the gameplay checks.

## Add a journey

1. Add a `test()` to the spec that fits (`play`, `rounds`, `settings`), tagged `@feature:<id>` with an id from `promo/spots.json`.
2. Import `test`, `expect`, `step` and `pageErrors` from `darkmoon.ts`, and use the player actions in `game.ts`. Wrap each player action in `step()` and assert what the player would see change.
3. Pass `{ screenshot: false }` to steps on the 3D canvas. For a new DOM step, generate its baseline with the command below.
4. Add or update the feature's row in `FEATURE_MATRIX.md`.
5. Soak it: `CI=true`, `--retries 0 --repeat-each 3`.

## Run and update baselines

Baselines are Linux-only. Always use the Playwright image (same version as `@playwright/test`):

```sh
docker run --rm -v "$PWD:/w" -w /w mcr.microsoft.com/playwright:v1.66.1-jammy \
  sh -c "npm ci && npm run test:journeys -- --update-snapshots"
```

Drop `--update-snapshots` to check. CI sets `CI=true`, where a missing baseline fails. Soak new journeys with `CI=true ... --retries 0 --repeat-each 3`.

## Evidence from a run

Every run of the Journeys workflow, passing or failing, uploads one artifact named `journeys-report`, kept 14 days. Download it from the run's page (Actions → Journeys → the run → Artifacts), or with `gh run download <run-id> -n journeys-report`, and unzip it.

- `journeys-report/html/`: the browsable report. Open it with `npx playwright show-report journeys-report/html`. Each test shows its feature tag, browser project, a screenshot per step and its attachments.
- `journeys-report/report.json`: what the shared harness reads.
- `test-results/journeys/`: one folder per test. The deathmatch round in `rounds.spec.ts` always has a video; a failed test also has a video, a screenshot, `diagnostics.txt` (last step, page and console errors, failed requests) and `trace.zip`, opened with `npx playwright show-trace <path>`.

The journeys talk only to the local preview server and use no accounts, so the evidence holds no credentials.
