# End-to-end tests

Specs here run against the dev server on port 4444 and read game state through
the dev-only probe (`src/lib/testProbe.ts`). How to run one is in the root
README.

## Device projects

| Project | Viewport | Input | Runs |
| --- | --- | --- | --- |
| `desktop` | Playwright default; specs set other sizes | mouse and keyboard, or `hasTouch` set by the spec | every spec except `touch-gameplay` |
| `mobile-portrait` | 390×844 | touch | `touch-gameplay` |
| `mobile-landscape` | 844×390 | touch | `touch-gameplay` |

## What runs on a pull request

The `e2e` job runs all three projects. The phone projects are kept to one spec,
so the matrix does not multiply: compact sizes (360×800, 667×375 and the others)
are set inside the specs that check layout. Full game journeys across pages run
nightly, or when `tests/journeys/` changes (`tests/journeys/README.md`).

The job takes about 10 minutes and is stopped at 20. Each run uploads
`darkmoon-e2e-diagnostics` (kept 14 days): `playwright-report/` is the browsable
report (`npx playwright show-report <path>`), and `test-results/` holds the JSON
report plus the screenshot, video and trace of each failed test.

## Checking on real phones

Browser emulation does not stand in for a device: it has no real touch hardware,
browser toolbars, safe areas, pointer capture quirks or phone GPU. Before calling
a mobile change done, try it on an iPhone (Safari) and an Android phone (Chrome),
in portrait and in landscape:

1. Open the deployed preview of the pull request and start Deathmatch.
2. Hold the move stick and drag the look stick together, then lift each one. The
   player stops when the finger lifts.
3. Hold Fire while moving. Firing stops on lift, and after switching apps and
   back.
4. Tap Jump, double-tap it for the jetpack, and hold Sprint while moving.
5. Rotate the phone mid-match. No control is clipped or under a notch or home
   bar.
6. Pause, resume and return to the menu.

Note the device, OS version, browser and result on the pull request.
