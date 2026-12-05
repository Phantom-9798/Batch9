# TEAM PHANTOM — Professional UI build

## Included deployable pages
- `index.html` — root app shell
- `intro.html` — login/signup page (from the supplied login HTML)
- `login.html` — backward-compatible redirect to `intro.html`
- `classroom.html` — cadet dashboard
- `batch-mode.html` — deployment mode and downloads
- `subjects.html` — subject selection
- `lectures.html` — lecture console and in-page tactical player
- `downloadedplayer.html` — downloaded lecture player
- `assets/css/phantom-pro.css` — shared professional visual theme

## Deployment
Upload the contents of this folder to the same Vercel project/root directory. Keep the file names exactly as listed. `index.html` opens `intro.html` in the app shell. All pages must remain in the same directory level, and `assets/css/phantom-pro.css` must remain at the listed path.

## What was changed
- Added a shared dark navy / aviation-blue / restrained gold design layer.
- Replaced the star/bubble canvas visually with a subtle tactical grid and radar-ring background.
- Improved panel, card, lecture-row, form-control, sidebar and mobile styling.
- Preserved supplied HTML content, Firebase client logic, batch labels, lecture data, player controls, quiz UI and other page functions.
- Removed the unreliable browser-side DevTools/debugger auto-logout trap. It is not real access control and can falsely log out legitimate users. Server-side authentication, database rules and per-video authorization are the actual security controls.
- On `lectures.html`, kept `phantomNavigate` and page-exit cleanup while removing the browser-inspection and blanket link-blocking traps.

## Important items to verify before production
1. The supplied `classroom.html` calls `player.html` for the free-lecture watch action, but no `player.html` source was included in the seven uploaded files. That specific free-lecture Watch action still needs the original `player.html` or a confirmed replacement. I have not invented a substitute player because that could break video source handling. Please upload that missing page to complete the integration.
2. The supplied `lectures.html` contains its own in-page player and downloaded-player navigation. Those paths were retained.
3. Firebase web config values are visible in browser code by design; Firestore Security Rules and backend authorization must protect data. Do not put bot tokens, private signing secrets, service-account JSON or other server secrets in HTML/JS.
4. The current uploaded frontend uses a custom local/session token pattern in places. This visual pass does not replace that with Firebase ID-token backend authentication. If you deploy the hardened Python API from the separate backend work, the frontend API calls must be integrated with its bearer-token requirements before relying on those protected endpoints.
5. Please test login, registration, batch selection, lecture playback, notes, downloads, test series, logout and mobile layout with a test account before publishing.

## Original backups
`original-files/` contains the seven uploaded source text files unchanged for rollback/reference.

## Defence Command Interface redesign

The current build uses a new presentation system in:
- `assets/css/phantom-pro.css` — shared dark navy / olive / aviation-blue design system and responsive component styling.
- `assets/js/phantom-ui.js` — presentation-only accessibility and UI bootstrap; it does not handle authentication, Firestore, routing, batch data, or video playback.

The existing page-specific JavaScript, Firebase integration, page IDs, inline event handlers, batch identifiers, and navigation behavior are intentionally retained. No JSON configuration was introduced because the current app does not need a new data/config schema; adding one would create unnecessary migration risk. Original supplied source files remain in `original-files/`.

## V4 interaction and lecture-player update
- Interaction hover, focus and click feedback now use a red glow; the gold starfield is unchanged.
- TEAM PHANTOM branding and secondary labels have brighter contrast and stronger highlight treatment.
- The in-page lecture player is positioned above the lecture list in normal document flow. The page can scroll naturally while the player remains in the page.
- Automatic fullscreen triggers were removed from the lecture watch flow. Fullscreen is user-initiated, and exiting fullscreen returns to the inline player instead of closing it.
- Added a Mark as Completed control below the player and a completion indicator on the matching lecture row.
- Completion state is currently stored in localStorage per signed-in cadet on that browser/device. Cross-device sync is not enabled; it requires a reviewed Firestore schema and matching Security Rules.
- Added `data/phantom-ui-config.json`, consumed by the shared UI bootstrap for presentation/player configuration. It is a public client-side config file, not a place for secrets or private access data.

## Architecture and security scope
- The current root remains a same-origin iframe shell. It keeps the root address stable and avoids a top-level browser navigation, but it is not yet a fully rebuilt component-based SPA. The current V4 JSON file controls shared UI settings only; live batches, curriculum and cadet data remain in their existing Firestore/backend paths. Moving all of those into a new JSON schema would require a deliberate migration and security-rule review.
- This package does not claim to make DevTools, browser inspection or third-party capture tools undetectable. Client-side blocking cannot provide that guarantee. Real protection must be enforced by backend authentication, per-user/per-batch authorization, private stream resolution, short-lived access grants, rate limits and correctly configured database/storage rules.
- The hardened backend/frontend bearer-token integration remains a separate deployment task. Do not treat this frontend ZIP alone as production-complete video security.


## V4.2 player separation
- Lecture Watch actions now route to `player.html`; already-downloaded lectures continue to route to `downloadedplayer.html`.
- The lecture page now uses a lightweight download-only controller; playback is handled by the dedicated player page.
- Player fullscreen is manual only. Exiting fullscreen returns to the normal player view and does not navigate away.
- Starfield visual effects are disabled on `player.html` and `downloadedplayer.html`.
- Classroom course buttons and Batch Mode live/vault cards have scoped accent colors.


## V4.3 update (2026-12-05)
- Player fullscreen exit no longer navigates back; only explicit Back to Classes / Back controls navigate away.
- Player stage now participates in normal document flow instead of acting as a fixed full-screen overlay. The page can scroll to the full controls, lecture details, technical logger, and footer.
- Added a responsive Technical Logger panel showing lecture, detected player engine, display mode, and session state.
- Classroom sidebar actions and welcome popup actions have distinct colours.
- Batch-mode header actions have separate colours.
- Subject titles use a rotating readable accent palette.
- TEAM PHANTOM wordmark is wider and brighter yellow-orange, with a subtle sunrise edge-light in the page background.
- Existing data, Firebase flows, lecture routing, and video source logic are otherwise retained.

Validation performed: 19 inline scripts and shared JS syntax-checked; ZIP integrity checked. Live browser playback / fullscreen testing remains necessary on the deployed site.


## V4.4 update
- Unified TEAM PHANTOM wordmark with a wider condensed font and soft yellow/red/orange gradient across the top brand headings and player brand labels.
- Added a centered Mark as Completed action beneath Tactical Dossier on player.html. It uses the same per-cadet localStorage key as lectures.html, so the lecture list reflects the completed state when the cadet returns.
- Kept lecture titles white.
- Enabled the main fullscreen control for Google Drive and NexaShield modes instead of marking it disabled; browser/provider fullscreen permissions still apply.
- Applied distinct Back and Logout button colours on Lectures and Subjects pages.
- Player and Downloaded Player continue to omit the starfield canvas/animation.
