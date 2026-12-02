### Baronia gameplay and avatar update

This is a replacement-file patch, not a standalone game. The supplied originals were not modified. The game's Turkish interface is preserved.

#### Installation

1. Back up the existing game folder. Finish active matches before updating all players to the same files.
2. Extract this ZIP into the existing game's root (the directory containing `index.html` and `game.html`), preserving the `js/` and `css/` paths. Replace all nine source files together.
3. Keep all other original files, assets and existing dependencies. No new dependency or build step is required. The HTML includes versioned references for the changed scripts and styles; refresh both lobby and game pages after replacing them.
4. Start a new match to use collision-resolved pawn colors. Existing saved matches intentionally retain their previous colors and avatar data. No save deletion or data migration is needed.

#### Replacement files

- `index.html`
- `game.html`
- `css/lobby.css`
- `css/game.css`
- `js/avatar.js`
- `js/lobby.js`
- `js/engine.js`
- `js/game.js`
- `js/board3d.js`

Paths follow the script/style references in the supplied HTML. This archive contains only these nine files and this README; it does not contain dependencies, credentials, unchanged source files or test fixtures.

#### Changes and compatibility

- The central 3D die and the small HUD die activate the same guarded roll action as the original **Zar At** button. The HUD die is now a native button, supporting click, tap, Enter and Space, with Turkish accessible labels and gold hover/focus cues. Eligibility checks cover turn ownership, bots/bankruptcy, phase, animation, open menus, pending actions and disconnected guests. Existing pending-request protection and authoritative engine validation remain in use. Canvas raycasting ignores camera drags, canceled gestures and secondary pointers; deck and tile interactions are retained.
- Pawn/tie choices expand from 8 to 16 colors; suit choices expand from 6 to 12. Every original option remains. At new-match creation, distinct valid selections are retained. Identical selections are resolved in stable roster order, selecting unused palette colors with maximum minimum RGB distance from assigned colors, without taking a later player's distinct selection. Beyond the available palette, least-used colors are reused deterministically; unique colors are not promised for arbitrary player counts. The existing UI still limits rooms to 8 players. Player-card left borders identify the assigned pawn color; personal portrait/tie selections are not overwritten.
- Six editable costume combinations: Boğaz Kaptanı, Saray Baronu, İstanbul Efendisi, Galata Dedektifi, Moda Galası and Zümrüt Yatırımcı. Each has a preview and selected-state indication. These combine existing suit, hair/headwear, eyewear and facial-expression fields. Skin tone, body type and pawn/tie color are preserved. No new avatar schema, geometry or network message format is introduced.
- Colors are assigned by the authoritative new-game creation path and remain in the existing `player.color` field. Clients render that state rather than resolving colors independently. Existing state version and save keys are unchanged. Presets save as ordinary legacy avatar fields. `avatar.js` must load before `engine.js`, as it already does in the supplied game HTML.

#### Verification performed

- `node --check` passed for all eight supplied JavaScript files; `git diff --check` passed.
- **10 targeted Node tests passed**, covering retained options; empty/missing-avatar input; case-insensitive collisions; reserved selections; deterministic colors; 16 unique colors and balanced 48-player overflow; engine/JSON persistence without changing input profiles; old saved-color retention; all six presets and manual overrides; mocked network serialization; roll eligibility and pending-action guards; failed-send recovery; 3D click/tap routing; ignored drag/cancel/secondary-pointer gestures; retained tile/deck routing.
- Local Chromium browser checks on the actual pages: all six presets applied and persisted, skin/body/pawn color retained, focus retained after preset selection, manual suit override saved, 16 pawn and 12 suit swatches present.
- Local game with eight identical preferred pawn colors produced eight distinct state colors and matching player-card borders. A real mouse click on the 3D die caused one authoritative move. Enter, Space, the original roll button and the HUD die were exercised; repeated/mixed activations did not produce additional rolls. Successive local turns were exercised.

#### Limits and pre-existing issue

- No public deployment was made. Live PeerJS host/guest play, reconnect behavior across real devices, physical touchscreen use and screen-reader use were not verified. Network compatibility was checked by data-shape inspection and mocked serialization only; touch routing by synthetic pointer tests.
- This was a narrow source patch, not a renderer redesign. No GPU visual/performance benchmark or whole-game regression suite was run. Local software-rendered browser speed is not representative of a player's device. Existing materials, lighting and scene composition were left intact.
- The uploaded HTML references `assets/icon.svg`, which was not among the supplied assets (only `icon.png` was supplied). The existing missing logo was observed in the local browser; this unrelated asset reference was not replaced. Keep your existing `assets/icon.svg` when installing this patch if your full project has it.
