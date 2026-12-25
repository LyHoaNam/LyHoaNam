# Workflow: replace the hero character with reference-matched 3D

## Expected result

Replace the current procedural character with a polished, fully three-dimensional character rendered through the existing Three.js / React Three Fiber scene. Match the images in `docs/3d` as closely as practical: appearance, seated pose, laptop proportions, lighting, and default composition. The result must hold up from the supplied side and rear views and support a friendly wave.

This document specifies the replacement work; editing it does not implement the model. Keep the existing Next.js, React, Three.js, R3F, and Drei stack. Use Blender to author detailed character geometry and export an optimized GLB; retain procedural geometry for simple scene elements. Reference PNGs are comparison material, not a substitute for the interactive 3D character.

## Sources and priority

Use the existing local references directly; no reference restoration or duplicate reference folder is needed.

| Reference | Use |
| --- | --- |
| [Character Concept Sheet](docs/3d/Character%20Concept%20Sheet.png) | Character identity, proportions, hair construction, clothing, palette, and expressions |
| [character.png](docs/3d/character.png) | Seated three-quarter pose, face detail, hands, and laptop |
| [left side.png](docs/3d/left%20side.png), [right side.png](docs/3d/right%20side.png), [back side.png](docs/3d/back%20side.png) | Profile, rear hair, shirt, chair, and seated anatomy |
| [default.png](docs/3d/default.png) | Default scene composition: character below-left, laptop in front, floating code screen above-right, connecting yellow beam |
| [Wave reference](docs/3d/hover%20the%20screen%2C%20character%20waves%20hand.png) | Raised open palm, smiling greeting, and supporting scene details |
| [screen.png](docs/3d/screen.png) | Floating editor screen, bevels, code-line treatment, beam, and orbital arrangement |
| [typescript-subject.png](docs/3d/typescript-subject.png) | Rounded blue technology object, raised white lettering, depth, and material finish |

Use the concept sheet for identity and the seated views for pose; use `default.png` for the default composition and the wave image for animation. Resolve differences between illustrations into one consistent model. Do not copy concept-sheet headings, annotations, or inconsistent logo labels into the scene.

The project specification (kept outside this repository) defines site behavior and the seven technology choices. Preserve TypeScript, React, Next.js, Vue, Nuxt, Tailwind CSS, and Vite from `content/portfolio.ts`, even where the illustrations show other logos.

## Current source and replacement boundaries

| File / component | Current implementation | Required change |
| --- | --- | --- |
| `components/hero-scene.tsx` — `Character` and its helpers | Procedural head, hair, face, shirt, arms, and hands | Replace with the authored character asset |
| Same file — `Laptop` | Separate procedural laptop | Replace with the matched laptop asset and align both hands to its keyboard |
| Same file — `FloatingScreen`, `Beam` | Procedural editor screen and fixed layered beam | Retain the modular approach; tune against references and connect beam endpoints to scene anchors |
| Same file — `SceneContents`, `HeroScene` | One shared canvas, limited group drag, reset control, hover state, lighting, and responsive quality | Integrate the asset and refine framing, interactions, and lifecycle handling |
| `components/portfolio.tsx` | Dynamic scene loading, speech bubble, HTML technology controls, drawer, visibility and reduced-motion state | Preserve this integration and add model-error recovery where needed |
| `content/portfolio.ts` | Profile, technologies, responsive priorities, and drawer mappings | Reuse existing content and actions |
| `app/globals.css` | Hero layout and controls | Change only what model framing or accessible interaction requires |

The source already has drag rotation and procedural waving. Hover on the character, laptop, or a technology currently controls a repeating wave; `FloatingScreen` has no hover handler. The replacement must add the screen trigger and produce a complete greeting with a smooth return to typing.

All scene objects already share one canvas. Keep that arrangement; there is no need for cross-canvas projection or a second tech-stack laptop.

## Visual requirements

- Match the large expressive head, soft cheeks and jaw, warm skin, black oval eyes, thick brows, rounded black glasses, and open smile with visible teeth and tongue.
- Model dark brown, middle-parted hair as broad, layered, tapering locks. Match the side and rear volume; avoid uniform tubes or disconnected blobs.
- Match the white collared shirt, buttons, rolled cuffs, shoulder slope, bent elbows, and natural wrist transitions. Include dark trousers and chair surfaces visible in the reference views; add shoes only if exposed by the final framing.
- Rest both hands convincingly on the laptop. Use connected anatomy and distinct fingers that remain credible during the wave.
- Match the silver laptop's thickness, hinge, keyboard, trackpad, and dark code display. In the default composition its lid back faces the viewer; rotated views must reveal the correct interior.
- Use soft warm lighting, gentle contact shadows, restrained reflections, and distinct skin, cloth, hair, plastic, and metal materials. Validate the finish in the browser, since Blender shading will not transfer identically.
- Fit the character and screen to the existing hero area without shrinking the character into a small mascot or covering surrounding content. Keep decorative objects subordinate to the face and laptop.

## Implementation workflow

### 1. Build and compare the static model

Inspect the current source and all references before modeling. Establish fixed default, front, left, right, and rear review views. Create the seated character and laptop in Blender, then refine silhouette, face, hair, clothing, and hands in that order.

Compare renders beside the relevant reference at the same subject scale and similar camera angle. Check head-to-shoulder ratio, hair silhouette, face angle, laptop size, arm placement, and occupied frame area. Refine visible mismatches before spending time on animation or small props. Use manual mesh refinement when scripting alone cannot produce the required shapes.

Save the editable `.blend`. If using Python scripts, verify Blender can run them and render successfully; preserve manual edits instead of rebuilding over them. Keep only scripts actually needed to reproduce or export the asset.

### 2. Validate the asset in R3F

Export a static GLB candidate and load it in a temporary review view using the existing renderer. Compare its browser appearance with the references, including side and rear views. Fix framing, normals, glasses, material colors, shadows, and intersections before integrating it into the hero.

Use this minimal proposed asset structure:

```text
art/character/developer.blend
public/models/developer.glb
docs/3d/reviews/default.png
docs/3d/reviews/left.png
docs/3d/reviews/right.png
docs/3d/reviews/back.png
docs/3d/reviews/wave.png
docs/3d/reviews/comparison.md
```

Keep original references unchanged. Save actual browser screenshots in `docs/3d/reviews` and record remaining differences in `comparison.md`. The paths above are deliverables to create, not existing assets.

### 3. Add the wave and replace the source character

Rig the shoulder, elbow, wrist, and fingers. Provide an `Idle` typing/rest pose and a `Wave` clip that lifts an open palm beside the face and returns naturally. Prevent the hand, cuff, or arm from intersecting the head or laptop.

Load the reviewed GLB into `SceneContents`, replacing `Character` and the old `Laptop` together. Keep the character and laptop aligned under a common transform. Retain the floating screen, technology objects, and existing selection callbacks.

- Hovering the floating screen, character, laptop, or technology requests one greeting. Moving between child meshes must not restart or stack it; pointer leave must not snap the arm back.
- Preserve character/laptop selection opening the skills overview and technology selection opening its mapped category. Provide equivalent keyboard/touch actions without depending on hover.
- Keep constrained drag and Reset view. Handle pointer capture, cancellation, and a drag threshold so rotating does not accidentally open the drawer. Preserve vertical touch scrolling.
- Honor reduced motion with a static pose, and pause animation while hidden, offscreen, or behind the drawer. Resume without a large time jump.
- Anchor the soft yellow beam to the laptop and floating screen within their shared coordinate system so it stays attached during rotation and responsive repositioning.
- Preserve dynamic loading and usable HTML content. Add a bounded loading/error fallback for missing or corrupt model assets; WebGL fallback alone does not handle model-loading errors.

Export only runtime geometry, materials, textures, rig, and needed anchors. Use `LaptopScreenAnchor` for the laptop endpoint and a corresponding floating-screen anchor in the R3F scene. Verify `Idle` and `Wave` clip names after export, include required textures, and document root orientation, scale, and origin. Exclude authoring cameras, studio lights, and review-only geometry from the GLB.

### 4. Remove unnecessary code and verify

After the replacement works, remove the superseded procedural character and laptop code, including unused `LegacyCharacter`, `HairWave`, and character-only geometry helpers. Check references before deleting shared colors, imports, materials, or utilities. Remove temporary review routes and unused candidate assets after retaining final comparison evidence.

Keep the reference images, portfolio content, speech bubble, CV/contact controls, drawer, and responsive technology access. Avoid dependency changes and unrelated site redesign. Retain only scene decoration that supports the reference composition without crowding it.

Run `npm run typecheck` and `npm run build`, then verify in the browser:

- Default, side, rear, and wave views resemble the supplied references; document remaining visual gaps honestly.
- At 360, 390, 768, 1024, and 1440px widths, the character, laptop, and screen remain readable without clipping essential UI.
- Hover, repeated entry, drag, reset, touch, keyboard, drawer selection, and reduced motion behave correctly.
- Loading failure leaves all portfolio content and actions usable; pause/resume works across visibility changes.
- Asset size, draw calls, and observed desktop/mobile performance are recorded; optimize geometry, textures, and shadow cost where needed.

Deliver the integrated R3F character, editable model, exported GLB, browser comparison images, and a short verification record. Successful loading alone is insufficient: the main acceptance criterion is close visual resemblance to `docs/3d` in the actual browser scene.
