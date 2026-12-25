# Floating Character Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** When the visitor scrolls past the hero, the character jumps into a small fixed window, really stands up while flying to the bottom-right corner, winks and waves, then floats there and reacts to each section until the visitor scrolls back up.

**Architecture:** The Blender generator gets leg bones and a `Hips` node that carries the whole body away from the chair and laptop. The clip builder adds `StandUp` and `Float` (and `FloatWave` if needed). On the page, a pure phase machine decides seated / leaving / floating / returning, and a second small fixed canvas (`FloatingCharacter`) shows the character while it is not seated. The hero scene hides its own character in that time.

**Tech Stack:** Blender 5.3 Python generator (`bpy`), Node + gltf-transform clip builder, three.js 0.180 / React Three Fiber 9 / drei 10, Next.js 16.5 (read `node_modules/next/dist/docs/` before page code, per `AGENTS.md`), plain CSS.

**Spec:** `docs/floating-character-design.md`

## Global Constraints

- No new runtime or dev dependencies. Pure logic is tested with Node's built-in runner (`node --test`, Node 26 strips TypeScript types).
- `Idle` and `Wave` must stay exactly as they look today; the seated rest pose is unchanged.
- Asset budgets from `scripts/verify-character.mjs` still hold: under 1,200,000 bytes, under 120,000 triangles, at most 40 draw calls.
- Rotation-only clips for every bone; translation is allowed on `Hips` only.
- Only one 3D scene draws at a time outside the hand-over (`StandUp` length, about 1.4 s).
- Reduced motion: no stand-up, no flight, no bob, no greeting; the floating character fades in already standing.
- No WebGL, or a lost context on the floating canvas: no floating character.
- Skills drawer open: floating character hidden.
- Every visible string goes through `t()` with a Vietnamese entry in `content/i18n/vi.ts`.
- The repo is public: no private notes in commits.

## Review Focus

- **Fast flick past the trigger and back while the character is in flight.** Expect it to reverse from where it is, never two characters and never none. Pinned in Task 4 (`reverses mid-flight`) and checked in Task 7.
- **Resize or rotate the phone while it floats.** Expect the corner and size to follow, and the hero layout switch (WIDE / TALL) not to bring back a seated copy. Checked in Task 7.
- **The floating canvas loses its WebGL context.** Expect the floating character and its pause button to disappear quietly, with the hero unchanged. Pinned in Task 5.
- **Keyboard focus lands in the hero while it floats** (`revealFocus` scrolls to the top). Expect a normal return: it flies back and sits down. Pinned in Task 4 (`top of page always returns`) and checked in Task 7.
- **The language is switched while a bubble is typing.** Expect the line to restart in the new language, not mix the two. Checked in Task 7.

---

### Task 0: Get the character build working again

Blender is not installed on this Mac now (`blender` not on PATH, no `bpy` in Python), so the generator cannot run. **Installing it is a download: ask the owner first** (Blender 5.3 for macOS from blender.org, about 400 MB, or `pip install bpy` matching Blender 5.3 in a venv under `art/character/.venv`, which `art/character/.gitignore` must ignore).

**Files:** Modify `art/character/README.md` (one line on the chosen install).

- [ ] **Step 1:** Install, after the owner agrees.
- [ ] **Step 2:** Rebuild the current asset unchanged:
  `blender --background --python art/character/build_character_v2.py && node scripts/build-character.mjs /tmp/baseline.glb && node scripts/verify-character.mjs /tmp/baseline.glb`
  Expected: `PASSED`, and byte size within 2% of `public/models/developer.glb`. If it is not reproducible, stop and report: later diffs would be meaningless.
- [ ] **Step 3:** Commit the README line.

### Task 1: Rig the legs and free the body from the furniture

**Files:**
- Modify: `art/character/build_character_v2.py` (`add_furniture`, `add_arms`, new `leg_table`, `leg_weights`)
- Modify: `scripts/verify-character.mjs` (new checks)
- Regenerate: `art/character/developer-v2.blend`, `public/models/developer.glb`

**Interfaces:**
- Produces (in the GLB): node `Hips` (parent of `Torso`, `Trousers`, `Shoes` and `DeveloperRig`), and in `DeveloperRig` the bones `Pelvis` (root of the legs; not named `Hips`, so node names stay unique), `Thigh.L/R`, `Shin.L/R`, `Foot.L/R`. The exporter turns `Thigh.L` into `ThighL`, as it does for `ShoulderL`. `Chair back`, `Chair seat`, `Laptop*`, keys and `LaptopScreenAnchor` stay outside `Hips`. `Trousers` and `Shoes` become skinned meshes.

- [ ] **Step 1: Write the failing checks** in `verify-character.mjs`:
  - nodes exist: `Hips`, `Pelvis`, `ThighL`, `ThighR`, `ShinL`, `ShinR`, `FootL`, `FootR`;
  - `get('Chair')` and every node whose name starts with `Laptop` have no `Hips` ancestor; `Torso`, `Trousers`, `Shoes` do;
  - `Trousers` and `Shoes` are skinned; their weights already fall under the existing "unnormalized vertex" loop;
  - rest-pose snapshot: world positions of `Head`, `WristL`, `WristR` and the lowest shoe vertex match the baseline from Task 0 within `.002`.
- [ ] **Step 2:** `node scripts/verify-character.mjs` → FAIL, "Missing node Hips".
- [ ] **Step 3:** Implement in the generator. Bones follow the trouser `chain` points already in `trousers()` (hip `(.36, -1.68, .05)`, knee `(.41, -1.71, .98)`, ankle `(.41, -2.66, .97)`, toe toward `+Z`), mirrored by side as `add_arms` does. `leg_weights(p)` follows the `arm_weights` pattern: hip-to-thigh ramp across the hip crease, thigh-to-shin ramp across the knee along `unit(thigh + shin)`, shoe fully `Foot`. Model the back of the thighs and the trouser seat as a finished surface (the seat used to hide it). Rest pose stays the seated pose.
- [ ] **Step 4:** Run the build chain from Task 0, Step 2, writing `public/models/developer.glb`. Expected: `PASSED`, budgets hold.
- [ ] **Step 5:** Run the site (`npm run dev`) and compare the hero with the poster: same seated look. Commit generator, verifier, `.blend`, `.glb`.

### Task 2: StandUp, Float and the standing wave

**Files:**
- Modify: `scripts/build-character.mjs` (`writeClip` gains `Hips` translation; new clips)
- Modify: `scripts/verify-character.mjs`
- Modify: `art/character/README.md` (runtime contract)

**Interfaces:**
- Produces: clips `StandUp` (≈1.4 s, play once, ends exactly on the first `Float` frame), `Float` (loop ≈4 s, seamless), and `FloatWave` (play once, starts and ends on the first `Float` frame) only if `Wave` looks wrong standing. `SitDown` is `StandUp` played with `timeScale = -1`.
- Contract change in the README: "Animate `Torso` and `Head`…" plus "`Hips` moves in `StandUp` and `Float`, the only translated node"; the blink line becomes "the same value per eye".

- [ ] **Step 1: Write the failing checks:**
  - clip names are exactly `Idle, Wave, StandUp, Float` (plus `FloatWave` if added);
  - only `Hips` channels may use `translation`;
  - every frame of `StandUp` at 60 fps: hand step under `.15` per frame; shoes never go below the rest floor (`minShoeY - .01`); shoe slide under `.03` while the heel is down (first half of the clip); knee never bends past its rest angle + 10°, never straighter than 175°;
  - end of `StandUp` equals the first `Float` frame (every bone within `.001` rad, `Hips` within `.001`);
  - `Float` first and last frames match (seamless);
  - standing pose: `Head` world y is at least `1.2` above its seated rest, hips above knees above feet;
  - `Idle` and `Wave` keyframes are byte-identical to the Task 1 asset.
- [ ] **Step 2:** Run the verifier → FAIL on the clip names.
- [ ] **Step 3:** Implement the clips with the existing `writeClip`, `ease` and `about` helpers: lean forward, hands lift off the keys, hips rise, knees straighten, settle; `Float` is a slow bob of `Hips` (a few hundredths) and a slight sway, arms loose at the sides, legs a little bent.
- [ ] **Step 4:** Rebuild and verify → `PASSED`. Look at the clips (a throwaway page or the Task 5 stage) and decide whether `FloatWave` is needed; if so add it with its own check and rerun.
- [ ] **Step 5:** Commit.

### Task 3: Model and eyes learn to stand, float and wink

**Files:**
- Modify: `components/developer-model.tsx`
- Modify: `components/character-eyes.tsx`

**Interfaces:**
- Produces on `DeveloperModel`: new props `furniture?: boolean` (default `true`; `false` hides chair and laptop nodes), `hidden?: boolean` (sets `visible = false` on the `Hips` node only, so the furniture stays in the hero). The `greet` control object grows to `CharacterControls = { greet(): void; standUp(): Promise<void>; sitDown(): Promise<void>; float(): void; wink(): void }`. `greet()` plays `FloatWave` (or `Wave`) when standing.
- `CharacterEyes` gets `wink: { wink: (side: "L" | "R") => void }`: closes one eye's lids and lashes over `BLINK.duration * 2`, and skips the automatic blink while it runs.
- With `reducedMotion`, `standUp()` jumps to the first `Float` frame and resolves at once; `float()` holds that frame without the bob.

- [ ] **Step 1:** Implement. Promises resolve on the mixer's `finished` event for that action; a new call cancels the previous one (cross-fade `FADE`).
- [ ] **Step 2:** `npm run typecheck` → passes.
- [ ] **Step 3:** In the dev site, from the browser console through a temporary `window` hook (removed before commit), call each control and confirm in a screenshot: stands, floats, sits back to the exact typing pose, winks one eye. Commit.

### Task 4: The phase machine

**Files:**
- Create: `components/float-phase.ts`
- Test: `scripts/float-phase.test.mjs` (imports `../components/float-phase.ts`; kept out of `tsc`)

**Interfaces:**
- `type FloatPhase = "seated" | "leaving" | "floating" | "returning"`
- `type FloatInput = { lost: boolean; atTop: boolean; reducedMotion: boolean; jumped: boolean; drawerOpen: boolean }`
- `nextPhase(phase: FloatPhase, input: FloatInput): FloatPhase`
- `settled(phase: FloatPhase): FloatPhase` — what a finished animation moves to (`leaving` → `floating`, `returning` → `seated`).
- `const FLOAT_MARGIN = 48` (px of hysteresis between leaving and coming back; used by Task 6).

- [ ] **Step 1: Write the failing tests** (`node:test`, `assert.equal`):
  - `seated` + `lost` → `leaving`; `seated` + `lost` + `jumped` → `floating`; `seated` + `lost` + `reducedMotion` → `floating`;
  - `floating` + not `lost` → `returning`; `floating` + not `lost` + `reducedMotion` → `seated`;
  - `reverses mid-flight`: `leaving` + not `lost` → `returning`; `returning` + `lost` → `leaving`;
  - `top of page always returns`: any phase + `atTop` → `returning` (or `seated` with reduced motion, or if already `seated`);
  - `drawerOpen` never changes the phase (hiding is the stage's job);
  - `settled("leaving") === "floating"`, `settled("returning") === "seated"`.
- [ ] **Step 2:** `node --test scripts/float-phase.test.mjs` → FAIL, module not found.
- [ ] **Step 3:** Implement as a small pure function, no imports.
- [ ] **Step 4:** Rerun → all pass. Commit.

### Task 5: The floating stage

**Files:**
- Create: `components/floating-character.tsx`, `components/character-lights.tsx`
- Create: `app/floating.css`
- Modify: `components/hero-scene.tsx` (use `CharacterLights`; accept `characterHidden: boolean`; expose `characterRect(): DOMRect` through `StageControls`)

**Interfaces:**
- Consumes: `CharacterControls` (Task 3), `FloatPhase`, `settled` (Task 4).
- `CharacterLights({ shadows }: { shadows: boolean })` — the three directional lights, ambient and hemisphere now inline in `SceneContents`, moved unchanged.
- `FloatingCharacter({ phase, startRect, paused, still, reducedMotion, hidden, onSettled, onPauseToggle, onHome, line }: { phase: FloatPhase; startRect: DOMRect | null; paused: boolean; still: boolean; reducedMotion: boolean; hidden: boolean; onSettled: (phase: FloatPhase) => void; onPauseToggle: () => void; onHome: () => void; line: number })`
- Sizes: 160 × 200 px over 620 px wide, 110 × 140 px below; `right: 1rem`; bottom clear of the last line of text (`bottom: max(1rem, env(safe-area-inset-bottom))`).

- [ ] **Step 1:** Build the stage: a fixed wrapper that, in `leaving`, starts at `startRect` and moves with a CSS transform to the corner over the `StandUp` length, while `standUp()` plays; then a greeting runs once (`wink("L")` and `greet()` together), then `float()`; `returning` does the reverse with `sitDown()`. Call `onSettled` when each ends. The canvas uses `frameloop="never"` when `paused` or `hidden`, `"demand"` when `still`. `furniture={false}`. The `SceneBoundary` and context-lost pattern from `character-stage.tsx`: on failure or a lost context, render nothing.
- [ ] **Step 2:** Controls: a 2.5 rem pause button beside the canvas (same icons as `.speech-toggle`), the character wrapped in a `button` named `t("Nam, floating. Say hello and go back to the top")`, which runs `greet()` then `onHome()`. The `SpeechBubble` sits on the content side with `aria-live="polite"`.
- [ ] **Step 3:** `npm run typecheck && npm run build` → both pass. Commit.

### Task 6: Wire it into the page

**Files:**
- Modify: `components/portfolio.tsx`, `components/character-stage.tsx`

**Interfaces:**
- Consumes: Tasks 4 and 5.
- Pause moves up: `CharacterStage` gets `manualPaused: boolean` and `onPauseToggle: () => void` props instead of its own state, so both stages share it.

- [ ] **Step 1: The trigger.** With the hero pinned: `lost` once the AI section's top rises above the character's knee line (from `characterRect()`, knee at about 78% down the rect). Unpinned: `lost` once the character rect's top passes `--header-space`. Use `FLOAT_MARGIN` in the other direction. `atTop` is `scrollY < 4`. `jumped` is true when the scroll moved more than one viewport in one frame or the page loaded with a section hash.
- [ ] **Step 2:** Feed `nextPhase` from a passive scroll listener (rAF-throttled), call `settled` from `onSettled`. Pass `characterHidden={phase !== "seated"}` to the hero, `hidden={drawer.open}` to the floating stage, `startRect` taken when entering `leaving`.
- [ ] **Step 3:** The hero's pause condition is unchanged; the floating stage pauses on `!pageVisible || drawer.open || manualPaused`.
- [ ] **Step 4:** `npm run typecheck && npm run build` → pass. Commit.

### Task 7: Section lines, translations and the browser checks

**Files:**
- Modify: `content/speech.ts` (new `sectionLines: Record<"ai" | "work" | "skills" | "people" | "contact", string>`), `content/i18n/vi.ts`, `components/portfolio.tsx` (pick the line with `observePassed` over the five sections at 40%).

Draft lines for the owner to approve before commit:

| Section | English | Vietnamese |
|---|---|---|
| ai | "This is how I build with AI." | "Đây là cách mình làm việc cùng AI." |
| work | "Some things I shipped." | "Vài dự án mình đã làm." |
| skills | "Tap an area for the full list." | "Chạm vào một nhóm để xem đủ." |
| people | "I like working with people too." | "Mình cũng thích làm việc cùng mọi người." |
| contact | "Say hi, I reply fast!" | "Nhắn mình nhé, mình trả lời nhanh!" |

- [ ] **Step 1:** Add the lines and translations; show the table to the owner; commit once approved.
- [ ] **Step 2:** Browser checks in the built site (`npm run build && npm start`), screenshots for each:
  - desktop 1440 × 900: scroll down slowly (stand-up visible with legs, wink and wave, then float); each section changes the line; scroll back (sits down at the laptop, the hero matches the poster framing);
  - fast flick down and back up mid-flight (Review Focus 1);
  - phone 375 × 812 (unpinned hero): same flow; resize to 812 × 375 while floating (Review Focus 2);
  - header link to Contact from the top: already floating, no stand-up;
  - reduced motion (emulated): fades in standing, no bob, no greeting;
  - open the skills drawer while floating: hidden; close: back;
  - Tab into the hero while floating: returns and sits (Review Focus 4);
  - switch language while a line is typing (Review Focus 5);
  - pause on the floating stage, scroll to top: hero is paused too;
  - Performance panel: while floating, only one canvas draws frames.
- [ ] **Step 3:** If the seated look changed at all, re-render `public/models/developer-poster.webp` as the README says. Commit.
