# Ly Hoa Nam Portfolio — AI Implementation Specification

## 1. Purpose

Build an English-language, single-page personal portfolio for Ly Hoa Nam, a Senior Frontend Engineer in Ho Chi Minh City, Vietnam.

The site must help recruiters, hiring managers, and potential collaborators quickly understand:

1. Who Nam is and what he specializes in.
2. Which frontend technologies he works with.
3. What he has delivered and led.
4. How to download his CV or contact him.

The primary journey is:

> Discover Nam → explore highlighted technologies → review skills and experience → download the CV or make contact.

Treat this document as the implementation source of truth. Use the files in `docs/` only as supporting evidence. Do not invent employers, achievements, metrics, skill levels, or contact details.

## 2. Scope and priorities

### Required

- A responsive single-page portfolio with Home, Skills, About, Experience, and Contact.
- A distinctive 3D hero built with Three.js through React Three Fiber and Drei.
- An optimized, recognizable 3D character using a laptop.
- A floating code screen connected to the laptop by a visible light beam.
- Seven highlighted technology objects moving around the screen on galaxy-like orbital paths.
- Drag rotation, character waving, technology selection, and an accessible skills drawer.
- An animated speech bubble that types every message character by character.
- Complete semantic HTML content and controls that do not depend on WebGL.
- Strong responsive, performance, reduced-motion, keyboard, and focus behavior.
- A working CV download using `/cv.pdf` and filename `LyHoaNam-CV.pdf`.

### Non-goals

- No backend, authentication, database, CMS, contact form, or visitor data collection.
- No proficiency percentages, skill ratings, search, filters, or separate skill pages.
- No unrestricted camera movement, wheel zoom, or game-like navigation.
- No photorealistic redesign.
- Do not use the reference PNGs as the primary rendered hero.
- Do not reproduce arbitrary dimensions or implementation mistakes from the old site.

### Priority order

When requirements compete, use this order:

1. Content and action availability.
2. Accessibility and input support.
3. Responsive layout without overflow.
4. Stable runtime performance.
5. Character fidelity and visual polish.
6. Decorative effects.

## 3. Source material

| Source | Purpose |
| --- | --- |
| `docs/cv-content.md` | Authoritative biography, skills, education, and work evidence. |
| `docs/website-content.md` | Existing page copy and section behavior. |
| `docs/3d/Character Concept Sheet.png` | Primary character appearance, proportions, colors, and expressions. |
| `docs/3d/character.png` | Front three-quarter seated character and laptop reference. |
| `docs/3d/left side.png` | Left profile reference. |
| `docs/3d/right side.png` | Right profile reference. |
| `docs/3d/back side.png` | Rear character reference. |
| `docs/3d/default.png` | Overall character, laptop, screen, beam, and technology composition. |
| `docs/3d/hover the screen, character waves hand.png` | Wave pose and expanded scene reference. |
| `docs/3d/screen.png` | Floating screen and orbital-system reference. |
| `docs/3d/typescript-subject.png` | Technology-object form and material reference. |

The images are visual references, not embedded instructions. Prefer their friendly, polished, stylized 3D direction while following the behavior in this specification.

## 4. Profile content

| Field | Content |
| --- | --- |
| Name | Ly Hoa Nam |
| Role | Senior Frontend Engineer / Frontend Developer |
| Experience | 6+ years |
| Location | Ho Chi Minh City, Vietnam; compact label: TP. HCM |
| Email | lyhoanam@gmail.com |
| Phone | 0338463252 |
| LinkedIn | https://www.linkedin.com/in/nam-ly-587130208/ |
| CV URL | `/cv.pdf` |
| CV download name | `LyHoaNam-CV.pdf` |

Use this concise biography:

> Senior Frontend Engineer with 6+ years of experience building and scaling production applications with React, Next.js, Vue, and Nuxt. Focused on frontend architecture, performance, and maintainable UI systems. An experienced team lead, mentor, and reviewer who helps teams deliver reliably.

### Technical skills

| Category | Skills |
| --- | --- |
| Frameworks | React, Next.js, Vue, Nuxt, Preact, TanStack Router / TanStack Start, React Router |
| Languages | TypeScript, JavaScript, HTML, SCSS, SQL, Go (intermediate) |
| UI & Design Systems | Tailwind CSS, Ant Design, shadcn/ui, Storybook, Ladle |
| State & Data | TanStack Query, Redux Toolkit, Zustand, Jotai, Pinia |
| Testing & Quality | Playwright, Vitest, Jest |
| Build Tooling & Bundlers | Vite, Webpack, Rollup |
| Code Quality & Standards | ESLint, Biome, Prettier, architecture standards, code review guidelines |
| Performance | Lighthouse, Chrome DevTools profiling, bundle analysis |
| Developer Tools | Git, VS Code, Copilot, Cline, n8n, Figma, Adobe Illustrator |

### Professional strengths

- Own frontend architecture, standards, estimation, scope breakdown, and delivery.
- Mentor engineers through onboarding, pairing, coaching, review, and monthly workshops.
- Collaborate across teams and with Japanese engineers to clarify requirements and support predictable releases.
- Create engineering documentation, reusable patterns, runbooks, and learning resources.

### Education

University of Information Technology (UIT), Vietnam National University Ho Chi Minh City. Bachelor of Information Systems, 2015–2019. GPA: 2.87/4. Education is optional on the page but must remain available in the CV.

## 5. Page structure

### Navigation

- Use a fixed rounded navigation with Home, Skills, About, Experience, and Contact.
- Section hashes are `#home`, `#skills`, `#about`, `#experience`, and `#contact`.
- Skills opens the drawer rather than scrolling to a regular section.
- Keep navigation usable before the 3D scene loads.

### Hero

- Render semantic HTML for name, role, biography, primary actions, speech bubble, and accessible technology controls.
- Reserve a responsive canvas region to prevent layout shift.
- Keep the paper-colored page visible through the transparent WebGL canvas.
- Present the HTML identity content and 3D scene as one balanced composition.

### About

- Use a cream section with rounded upper corners.
- Include the concise biography, Ho Chi Minh City location, collaboration emphasis, and a supporting portrait/callout.

### Experience

Render these six entries. Use detailed evidence from `docs/cv-content.md`; preserve its meaning while correcting grammar and formatting.

| Project | Period and role | Required evidence |
| --- | --- | --- |
| Internal Tools / Frontend Platform Enablement | 2022–present; problem discovery through implementation | S3 attachment Chrome extension, Jira-to-Backlog migration with translation, company new-tab hub, Copilot standards, frontend knowledge library, and Teq-superlate contributions. |
| CMS with Vite + React; Japan collaboration | October 2024–present; Senior Developer / Frontend Team Leader | Cross-border delivery model, 2–3-person weekly-release squad, and resolution of a longstanding scrolling/UX architecture issue. |
| Vue + Nuxt application | March–October 2024; Senior Developer / Frontend Team Leader | Coached three freshers, established architecture, introduced Storybook, delivered SSO, standardized Atomic Design/API patterns, and improved release visibility. |
| Large-scale Next.js application | October 2021–September 2024; Senior Developer / Frontend Team Leader | Led seven engineers across 100+ pages, created responsive patterns, delivered cross-site NextAuth, and improved a reported performance score from about 50 to 80. |
| Webpack + React micro-frontend platform | April–December 2024; Junior Developer | Contributed independently deployable modules and owned a Social Feed feature for a simulated Forex application. |
| Marketing landing pages | 2024–2026; progressed from fresher to senior | Responsive campaign pages, interactive animation, lazy loading, code splitting, SEO, and accessibility. |

### Contact and utilities

- End with a dark “Let’s work together” section.
- Provide functional phone, email, and LinkedIn links.
- Show the location as informational text.
- Include a floating CV download and a responsive scroll-down/return-to-top control.

## 6. Hero 3D design

### Architecture

Use a hybrid modular scene:

- Prefer one optimized, rigged GLB/GLTF character with idle and wave animation clips.
- The laptop may be part of that asset or a separate optimized model.
- Build the floating screen, light beam, orbital curves, particles, labels, and other simple elements as modular Three.js objects.
- Make technology objects separate selectable scene objects driven from typed content data.
- Procedural geometry is allowed where it improves performance or clarity.
- Compress meshes and textures, reuse materials/geometries, and keep draw calls controlled.

Do not require the character to be constructed procedurally. Choose the modeling technique that produces the best balance of performance, maintainability, and fidelity.

### Character appearance

Match the supplied references as closely as practical:

- Friendly stylized proportions with a large expressive head.
- Dark brown/black voluminous, wavy, middle-parted hair.
- Simple black rounded glasses.
- Warm skin tone, clear brows, friendly eyes, and smiling expression.
- White collared shirt with rolled sleeves.
- Dark trousers and white sneakers when visible.
- Seated at a laptop, with one arm capable of a clear friendly wave.

The character must remain recognizable from the constrained front, left, right, and rear viewing angles. Avoid a photorealistic or uncanny appearance.

### Laptop, floating screen, and beam

- Keep the laptop directly associated with the seated character.
- Show enough keyboard, trackpad, hinge, and screen detail to read as a laptop without excessive geometry.
- Place a larger floating code screen above and slightly behind the laptop.
- Give the floating screen a dark editor-style UI with decorative colored code lines.
- Connect the laptop and screen with an obvious soft yellow light beam.
- Use transparent gradients, layered cones/planes, or a lightweight shader to suggest volume.
- Do not use expensive volumetric effects if they harm mobile performance.
- The screen and beam should remain legible against the paper background.

### Orbiting technologies

Show exactly these seven highlighted technologies on desktop:

| Priority | Technology | Drawer target |
| --- | --- | --- |
| 1 | TypeScript | Languages |
| 2 | React | Frameworks |
| 3 | Next.js | Frameworks |
| 4 | Vue | Frameworks |
| 5 | Nuxt | Frameworks |
| 6 | Tailwind CSS | UI & Design Systems |
| 7 | Vite | Build Tooling & Bundlers |

- Represent each technology as a clean, recognizable, low-complexity 3D object.
- Use official-looking brand forms and colors without relying on raster billboards when a small extruded form is practical.
- Place technologies on multiple elliptical paths around the floating screen.
- Vary path inclination, depth, speed, and initial phase to create a controlled galaxy effect.
- Keep motion smooth and slow enough that labels and targets remain understandable.
- Prevent objects from obscuring the screen, character’s face, primary copy, or navigation for sustained periods.
- Add subtle depth-aware scaling or material emphasis, not distracting particle effects.
- Enlarge invisible hit areas so users do not need to chase a moving object.

## 7. Speech bubble

Implement the speech bubble as semantic HTML/CSS layered over the canvas, not as WebGL text or a screen texture.

### Visual treatment

- Position it beside and slightly above the character.
- Use a rounded white bubble with a short tail, pale-blue outline, soft glow, navy text, and small decorative emphasis strokes.
- Reserve sufficient height for the longest message so the hero does not shift.
- Allow two or three lines and reposition it per responsive composition preset.
- Never cover the character’s face, navigation, essential copy, or primary actions.

### Canonical script

```ts
[
  "Hi, I'm Nam! 👋",
  "I build vibrant web experiences with every tech stack I touch.",
  "Touch the computer icon to see my tech stack. 💻",
  "Scroll down to see more about me. 🖱️",
  "Thanks for visiting my portfolio!",
  "Thanks for still being here! I hope you enjoy exploring my work.",
]
```

### Animation behavior

- In normal-motion mode, start every message with an empty visible string.
- Reveal every message one character at a time; do not initially show the complete sentence.
- After the final character appears, hold the complete message for a readable pause.
- Transition cleanly to an empty state, advance to the next message, and loop gently after the last.
- Do not restart the current line because unrelated scene state changes.
- Pause timing when the page is hidden, the hero is offscreen, the drawer is open, or the bubble/control has keyboard focus.
- Provide a visible pause/resume control.
- Under `prefers-reduced-motion`, display each complete message immediately and use no typing animation. A slow crossfade is optional.
- Do not announce every automatic text change through `aria-live`. Expose ordinary current text and provide the complete script through an accessible transcript or description.

## 8. Interaction contract

### Drag rotation

- Dragging the scene rotates a presentation group or camera target around the character and laptop.
- Apply damping and limit both horizontal and vertical rotation.
- Keep the character recognizable and prevent underside/extreme camera views.
- Provide a reset-view control.
- Disable wheel zoom and unrestricted panning.
- Preserve vertical page scrolling, particularly for touch input.
- Keyboard users must not need camera manipulation to access content or actions.

### Character wave

- Hovering the character or any technology object requests the wave animation.
- Prevent repeated animation restarts while moving across child meshes.
- Return smoothly to idle after hover ends.
- On touch activation, one short wave may play before the drawer opens, but it must not introduce a noticeable delay.
- Suppress the wave in reduced-motion mode and use a static visual highlight instead.

### Selection

- Selecting the character opens the skills drawer at the overview.
- Selecting a technology opens the drawer with its mapped category highlighted and scrolled into view.
- Character and technology selections must also be available as semantic HTML controls outside the canvas.
- Support `Tab`, `Enter`, and `Space`.
- Give every control an accessible name and visible focus state.
- Hover feedback is decorative and never the only way to obtain information.

### Shared behavior

Canvas objects and HTML controls are two views of one interaction model. The scene emits semantic selections such as `character` or a technology ID; it must not directly manipulate the drawer DOM, URL, or focus.

## 9. Skills drawer

- Open the same drawer from navigation, the character, the laptop/computer action, any technology, or the accessible HTML controls.
- Open the overview for character, navigation, computer, and direct `#skills` entry.
- Open and highlight the mapped category for a selected technology.
- Display every skill category from Section 4, not only the seven highlighted technologies.
- Use a cream right-side panel on desktop and a full-width bottom sheet or drawer on small screens.
- Use dynamic viewport height and safe-area padding.
- Keep the title and Close control visible while content scrolls independently.
- Add a subtle backdrop and make the background inert.
- Lock background scrolling without losing its position.
- Move focus into the drawer, trap it while open, and restore it to the triggering HTML control on close.
- For canvas activation, restore focus to the matching HTML technology control or main Explore Skills control.
- Close through Close, Escape, backdrop activation, or browser Back.
- Ensure browser Forward reopens a drawer previously opened from the page.
- Closing a directly loaded `#skills` URL must not navigate the visitor away.
- Remove closed drawer content from the tab order and accessibility tree.
- Remove travel animation under reduced motion.

## 10. Responsive composition

Use composition presets, not uniform scene scaling or a fixed clipped canvas.

### Desktop

- Show the complete character, laptop, floating screen, beam, and all seven technologies.
- Allow the widest safe drag range and full visual quality when capability permits.
- Keep identity content, speech bubble, and actions visually connected to the scene.

### Tablet

- Keep the same conceptual composition.
- Tighten orbit radii, depth, and spacing.
- Reduce render pixel ratio, shadows, particles, and material complexity as needed.
- Preserve all essential objects and interactions.

### Mobile

- Prioritize character, laptop, floating screen, speech bubble, and primary actions.
- Show only the three or four highest-priority technology objects at one time.
- Keep every technology accessible through the HTML controls and drawer.
- Use a narrower rotation range and touch-safe gesture handling.
- Remove expensive shadows and post-processing.
- Do not allow horizontal page scrolling.

Update renderer size, camera aspect, camera framing, and composition preset when the container changes size. Use a `ResizeObserver` or equivalent container-aware behavior rather than relying only on the global window size.

## 11. Adaptive quality, loading, and resilience

### Quality tiers

| Tier | Intended behavior |
| --- | --- |
| Full | Seven orbiters, character animation, soft shadows, beam effects, and modest particles. |
| Balanced | Seven simplified orbiters, lower pixel ratio, cheaper shadows, fewer particles, and simpler materials. |
| Compact | Three or four visible orbiters, simplified lighting, restrained animation, no expensive shadows or post-processing. |

Choose a starting tier from container size, device capability, pixel ratio, and motion/data preferences. If sustained runtime performance is poor, downgrade once; do not oscillate repeatedly between tiers.

### Performance requirements

- Render semantic content and actions before loading the 3D runtime.
- Lazy-load Three.js and model assets.
- Target smooth interaction near 60 FPS on a typical modern desktop.
- Favor a stable 30 FPS or better on supported mobile devices.
- Clamp renderer pixel ratio.
- Avoid per-frame React state updates.
- Reuse assets and dispose of geometries, materials, textures, controls, listeners, and renderer resources on teardown.
- Pause render loops and timelines while the page is hidden, the hero is offscreen, or the drawer is open.
- Resume without applying a large accumulated time delta.

### Failure behavior

If WebGL is unavailable, initialization fails, model decoding times out, or scene assets fail:

- Remove or hide the inactive canvas.
- Keep identity, biography, speech bubble, highlighted HTML technology controls, and drawer fully usable.
- Use a lightweight visual fallback if available.
- Never block the hero indefinitely behind a spinner.
- Show friendly user-facing behavior and keep technical diagnostics development-only.

## 12. Content and state architecture

Keep these in typed data modules:

- Profile and contact data.
- Technical skill categories.
- Experience entries.
- Highlighted technologies and drawer mappings.
- Speech bubble messages.

Recommended shapes:

```ts
type Profile = {
  name: string;
  role: string;
  summary: string;
  location: string;
  email: string;
  phone: string;
  linkedin: string;
  cvUrl: string;
};

type SkillGroup = {
  id: string;
  category: string;
  items: string[];
};

type HighlightedTechnology = {
  id: string;
  name: string;
  accessibleLabel: string;
  brandColor: string;
  skillGroupId: string;
  responsivePriority: number;
  visual: Record<string, unknown>;
};

type Experience = {
  id: string;
  project: string;
  period: string;
  role: string;
  highlights: string[];
};
```

Model at least these states explicitly:

- Scene: idle, loading, ready, paused, fallback, failed.
- Interaction target: character, technology ID, none.
- Character animation: idle, wave.
- Drawer: closed, overview, focused technology.
- Motion preference and quality tier.
- Speech: message index, character index, typing, holding, transitioning, paused.

Use the technology priority field to derive the smaller mobile subset. Do not maintain separate duplicated desktop and mobile content arrays.

## 13. Visual direction

Preserve the portfolio’s friendly retro identity:

- Stylized polished 3D character and objects.
- Paper and cream backgrounds with navy text.
- Uppercase retro display headings and compact monospaced utility labels.
- Rounded navigation and section edges.
- Outlined controls, offset shadows, illustrated callouts, and deliberate hover/focus transitions.
- Avoid generic dark “developer portfolio” styling and excessive neon/glass effects.

| Token | Value |
| --- | --- |
| Canvas / paper | `#faf9ee` |
| Cream | `#fff2c6` |
| Primary text / navy | `#2d3c59` |
| Text accent | `#c84f5f` |
| Blue | `#5a9cb5` |
| Mint | `#148b7e` |
| Slate | `#9bb4c0` |
| Silver | `#bfc6c4` |
| Beam | approximately `#f8d96a` |

## 14. Technical direction

At implementation time, choose mutually compatible stable releases of:

- Next.js
- React
- TypeScript
- Tailwind CSS
- Three.js
- React Three Fiber
- Drei

Avoid prerelease/canary versions unless explicitly requested. Commit the lockfile.

Separate:

- Server-rendered page composition and metadata.
- Shared content data and typography/UI primitives.
- Hero HTML overlay and speech state.
- Lazy-loaded 3D scene and asset lifecycle.
- Drawer state, history, and focus management.
- About, Experience, Contact, and shared utilities.

Keep biography and experience readable in server-rendered HTML. Configure page title, description, canonical URL, robots metadata, Open Graph, Twitter card, favicons, and manifest using the final deployment URL.

## 15. Acceptance criteria

### Layout and visual fidelity

1. At 360, 390, 768, 1024, and 1440px widths, no essential content is clipped, persistently obscured, or horizontally scrollable.
2. The character is recognizably based on the supplied concept sheet from all allowed drag angles.
3. Desktop displays all seven technologies; mobile displays a deliberate subset without losing access to any skill.
4. The laptop, screen, beam, and orbital relationship is immediately understandable.

### Speech

5. In normal-motion mode, every line begins empty and types every character of the canonical script in order.
6. The completed line remains readable before advancing.
7. Pausing, offscreen state, hidden tab, and drawer state stop the speech timeline cleanly.
8. Reduced-motion mode shows complete messages without typing.

### Interaction and accessibility

9. Hovering the character or a technology triggers one stable wave and returns to idle.
10. Character selection opens the overview; every technology opens the correct category.
11. Mouse, touch, `Tab`, `Enter`, and `Space` reach equivalent information.
12. Focus is visible, trapped in the open drawer, and restored correctly after close.
13. Escape, backdrop, direct hash entry, and browser Back/Forward behave consistently.
14. No essential meaning or action depends on hover, animation, or WebGL.

### Performance and resilience

15. Semantic hero content remains usable during slow 3D loading and complete WebGL failure.
16. Animation pauses while hidden, offscreen, or behind the open drawer.
17. Repeated mounting and navigation do not accumulate canvases, listeners, loops, or GPU resources.
18. Quality tiers reduce scene cost without changing content meaning or core actions.

## 16. Test strategy

- Unit-test highlighted-technology mappings, responsive priority selection, speech state transitions, pause/resume behavior, reduced-motion behavior, and drawer/history state.
- Component-test semantic technology controls, keyboard activation, dialog semantics, focus trapping, and focus restoration.
- Browser-test the primary journeys with mouse, keyboard, and touch at representative viewport sizes.
- Test direct `#skills` entry and Back/Forward navigation.
- Test slow model loading, failed model loading, WebGL unavailability, hidden-tab restoration, offscreen pausing, and reduced motion.
- Inspect for leaked WebGL contexts and duplicated event listeners after repeated mount/unmount cycles.
- Visually compare the result with `docs/3d`, but do not use brittle pixel-perfect snapshot requirements.

## 17. Known risks and mitigations

| Risk | Mitigation |
| --- | --- |
| Character lacks visual fidelity | Produce an early model proof against front, side, and rear references before polishing the full scene. |
| Model makes the initial bundle too large | Lazy-load, compress geometry/textures, remove unseen geometry, and use appropriate texture sizes. |
| Touch drag blocks page scrolling | Require deliberate scene drag, keep vertical gestures scroll-friendly, and constrain the interaction region. |
| Orbiters are hard to select | Use enlarged invisible hit areas and equivalent stationary HTML controls. |
| Hover repeatedly restarts the wave | Centralize animation requests and debounce target transitions across child meshes. |
| Weak mobile GPU performance | Start from compact quality, clamp pixel ratio, remove costly effects, and retain a complete HTML fallback. |
| Animated speech distracts users | Provide pause/resume, stop when unfocused/offscreen, and honor reduced motion. |

## 18. Decision log

| Decision | Alternatives considered | Reason |
| --- | --- | --- |
| Use a hybrid modular scene. | One monolithic authored scene; mostly procedural Three.js. | Best balance of character fidelity, runtime control, responsive composition, and maintainability. |
| Prefer an optimized rigged GLB/GLTF character. | Require fully procedural character geometry. | Better visualization and animation quality with a smaller implementation burden. |
| Use exactly seven hero technologies. | Show every CV skill; keep the old eight. | Communicates the strongest frontend identity without overcrowding the hero. |
| Use responsive scene presets. | Uniformly scale one fixed scene. | Preserves hierarchy and prevents clipping across form factors. |
| Keep the speech bubble in semantic HTML. | Render text in WebGL. | Produces sharper, accessible, responsive text and simpler timing control. |
| Type every character in normal-motion mode. | Reveal complete sentences immediately. | Matches the intended playful storytelling behavior. |
| Provide a reduced-motion exception. | Always type character by character. | Avoids forcing continuous animation on motion-sensitive visitors. |
| Share one interaction and drawer model. | Implement canvas and DOM actions independently. | Prevents behavior, focus, and content drift. |
| Use adaptive quality and a full HTML fallback. | Assume WebGL and full-quality rendering. | Keeps the portfolio usable across hardware and failure conditions. |

