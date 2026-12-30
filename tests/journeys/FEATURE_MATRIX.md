# Feature coverage matrix

Which automated test protects each shipped feature. Feature ids are those in
`promo/spots.json`; `[shipped]` status is in `docs/FEATURES.md`. Update this
table when a feature ships or a test moves.

Journeys (`tests/journeys/`) run against the production build, nightly and when
the journeys change. `e2e/` and unit tests (`src/**/__tests__`) run on every
pull request.

| Feature | Journey | Also covered by |
| --- | --- | --- |
| Landing page, start solo (`solo-practice`) | `play.spec.ts`: starts a solo round from the landing page | `src/__tests__/Home.test.tsx` |
| Tag (`solo-practice`) | `rounds.spec.ts`: round of tag with a bot as it | `gameManager.core.test.ts`, `bots.tagging.test.tsx` |
| Deathmatch (`deathmatch`) | `rounds.spec.ts`: deathmatch round | `e2e/aim-fire.spec.ts`, `e2e/kill-score.spec.ts` |
| Capture the Flag (`capture-the-flag`) | `rounds.spec.ts`: capture the flag (start, pause, results). Carrying and scoring the flag: see below | `gameManager.ctf.test.ts` |
| Shooting Gallery (`shooting-gallery`) | `rounds.spec.ts`: shoots in the gallery; `play.spec.ts`: debug view | `ShootingGalleryMode.test.ts`, `gameManager.gallery.test.ts` |
| Pause, resume, results, back to menu | each round in `rounds.spec.ts` | `PauseMenu.test.tsx` |
| Theme toggle and persistence (`theme-and-ui`) | `settings.spec.ts` | `ThemeContext.test.tsx` |
| Desktop controls (`desktop-controls`) | firing and Esc in `rounds.spec.ts` | `e2e/movement.spec.ts`, `e2e/pointer-lock.spec.ts`, `e2e/input-modes.spec.ts`, `e2e/input-fallback.spec.ts` |
| Mobile controls (`mobile-controls`) | none: journeys run on desktop | `e2e/touch-input.spec.ts`, `e2e/mobile-layout.spec.ts`, `MobileControls.integration.test.tsx` |
| Weapons, reload, reticle (`weapons-and-reload`) | none | `e2e/aim-reticle.spec.ts`, `e2e/aim-fire.spec.ts`, `WeaponManager.test.ts` |
| Tutorial and help | none: journeys skip the first-run tutorial | `Tutorial.test.tsx`, `HelpModal.test.tsx` |
| Quality settings | `play.spec.ts`: opens the utility menu | `QualitySettings.test.tsx` |
| Movement feel (`smooth-movement`) | none | `movement.integration.test.ts`, `e2e/movement.spec.ts` |
| Bots (`bot-angular-spread`, `bot-line-of-sight`, `bot-jumping`) | none | `useBotAI*.test.*`, `useBotCombat.test.tsx`, `botMovement.test.ts` |
| Server and networking (`server-and-networking`) | none: no shipped page uses it yet | `server.*.test.ts` |
| Grenade hold-to-throw, tracer beams, hit direction, score warning, auto-restart | none | unit tests only where they exist; no end-to-end check |
| 3D scene, performance (`scene-3d`, `performance`) | canvas presence only | `e2e/first-load-performance.spec.ts` |

## Not automated

- **Scoring a flag, winning a round:** needs driving the player across the map,
  which the production build gives no way to do reliably. The rules are unit
  tested.
- **Look and feel of the 3D canvas:** software rendering is not pixel-stable.
- **Grenade throws, tracer beams, hit direction, score warning, auto-restart:**
  brief canvas effects or end-of-match timing that the production build gives no
  way to trigger on demand.
- **Real touch devices and pointer lock feel:** need a person.

## Not shipped

Multiplayer tag and tournaments are planned. They have no tests here, and no
placeholder tests.
