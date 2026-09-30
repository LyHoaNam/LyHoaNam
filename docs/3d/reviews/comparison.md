# Character replacement verification

Reviewed September 14–16, 2026 with Blender 4.5.13 LTS and the desktop application's Chromium browser. These PNGs are actual browser screenshots, not substituted reference images or Blender renders.

## Result and visual acceptance

The authored Blender character and laptop replace the procedural versions in the shared R3F canvas. The editable master, GLB, arm/finger rig, Idle/Wave clips, anchored beam, model-error fallback, and semantic controls are implemented.

**Close visual resemblance is not yet fully achieved.** This is a functional, editable approximation; it should not be described as a finished reference-matched sculpt. The current geometry is simpler than the supplied illustrations:

- The side-view fringe projects too far forward/upward; the rear has fewer and longer locks than the reference's overlapping layers.
- The head is rounder and the body shorter. The hero includes the full seated legs/shoes rather than the reference's tighter waist-up desk composition.
- The white shirt lacks convincing cloth folds and soft seam transitions. Shoulder/cuff volumes and the palm/thumb silhouette remain simplified.
- The face has the requested eyes, brows, glasses, smile, teeth, and tongue, but less cheek definition and softer skin shading are still needed.
- The keyboard, trackpad, hinge, and interior code display are present. The final default correctly exposes the metal lid back; side views expose the interior.
- Desktop decorations and code lines are less detailed than the reference. The seven technology choices remain sourced from the existing content module.

Further sculpting, cloth refinement and lighting work are required before claiming the workflow's main visual acceptance criterion is met. No manual sculpting pass was completed; geometry was authored and iterated through the tested Blender Python generator.

## Browser evidence

| View | Browser image | Reference |
| --- | --- | --- |
| Hero composition | [default.png](default.png) | [default reference](../default.png) |
| Front | [front.png](front.png) | [concept sheet](../Character%20Concept%20Sheet.png) |
| Left | [left.png](left.png) | [left reference](../left%20side.png) |
| Right | [right.png](right.png) | [right reference](../right%20side.png) |
| Rear | [back.png](back.png) | [rear reference](../back%20side.png) |
| Fixed wave pose | [wave.png](wave.png) | [wave reference](../hover%20the%20screen%2C%20character%20waves%20hand.png) |
| Live greeting | [hero-wave.png](hero-wave.png) | Same wave reference |
| Missing GLB | [model-failure.png](model-failure.png) | Functional failure check |

The isolated review views used a perspective camera at `[0, .4, 9]`, 43° vertical FOV, the same scene lighting, and model yaw of 0°, -90°, +90°, or 180°. The wave screenshot holds the exported clip at 1.3 seconds. The temporary review route and instrumentation were removed after capture.

## Verification

- `npm run typecheck` and `npm run build`: pass after removing the temporary review route and diagnostic instrumentation. Production routes are `/` and `/_not-found`.
- `node scripts/verify-character.mjs`: passes GLB parsing, embedded-resource checks, exact clip names, anchor presence, normalized skin weights, hand lift/clearance, and complete rest return.
- Blender generation, master save, GLB export, and Cycles render executed successfully.
- Browser: floating-screen entry and the Say hello control trigger the greeting. One-shot completion returns to idle. Mouse drag rotates without opening a drawer; Reset view restores the default angle.
- Keyboard: Enter on TypeScript opens Languages; Tab stays in the drawer; Escape closes it and restores focus to `tech-typescript`.
- Drawer pause: observed frame count stayed at 625 across separate reads. Resume restored rendering.
- Reduced-motion scene prop: greeting control disabled, pose remained Idle. Explicit paused prop held frame count at 723 across separate reads. Disabling both resumed the greeting. This was a component harness test, not an OS preference toggle.
- Missing-model test: temporarily removed GLB, reloaded, observed friendly fallback, and successfully opened the skills drawer through TypeScript. The GLB was restored afterward.
- The 15-second loading timeout and corrupt-asset error path are implemented but not independently fault-injected.
- Responsive screenshots: [360](mobile-360.png), [390](mobile-390.png), [768](tablet-768.png), [1024](desktop-1024.png), [1440](default.png). Measured document scroll width equals viewport width at all five sizes after fixes. Camera distance responds to container aspect ratio; the medium-width right-edge clipping found during review was corrected.
- Physical touch/pointer-cancellation behavior, OS hidden-tab transitions, and long-running GPU leak tests were not independently verified. Vertical touch scrolling is preserved with `touch-action: pan-y` and vertical-gesture cancellation in the drag handler.

## Asset and observed performance

| Metric | Result |
| --- | --- |
| GLB size | 3,817,304 bytes (3.64 MiB) |
| Model primitives / draw calls | 28 |
| Model triangles | 112,238 |
| Weighted vertices | 34,866 |
| Wave duration | 3.1333 seconds |
| Full desktop scene | 87–88 calls; approximately 134,700 triangles; observed 60 FPS |
| Compact scene | 68 calls; 130,594 triangles; observed 60 FPS |
| Mobile measurement scope | Narrow viewport on the same desktop GPU; **not a physical mobile-device benchmark** |

No dependencies were added or upgraded. Desktop contact shadows are baked once; compact mode omits them. Animation deltas are clamped to 50 ms and use local elapsed time, preventing accumulated-time jumps after a pause. Model materials and geometry remain shared through the GLTF cache; each mounted skeleton and mixer are cleaned up separately.
