# Developer character

`developer.blend` is the editable Blender 4.5 master; `../../public/models/developer.glb` is the runtime asset. Open the master for further mesh or rig editing. Original reference PNGs remain in `docs/3d`.

## Export an edited master

Run from the repository root, replacing `blender` with your Blender executable:

```sh
blender --background art/character/developer.blend --python art/character/export_character.py
node scripts/verify-character.mjs
```

The export script does not regenerate geometry or overwrite the master. Save manual edits in Blender before exporting. Authoring lights and camera are excluded from the GLB; the runtime uses its existing R3F lighting.

`build_character.py` records the initial authoring construction. It refuses to overwrite an existing master unless passed `-- --rebuild`. That explicit rebuild discards manual edits, so normally use the export command above. The generator was executed and its Cycles render inspected; it is not an untested modeling recipe.

## Runtime contract

- glTF axes: +X right, +Y up, +Z toward the laptop/front. Blender uses +Z up and -Y forward. The exporter performs this conversion.
- Origin: center of the seated torso near the neck/shoulder region; no ground-origin assumption. Model dimensions are stylized scene units (approximately 5.5 units tall), not anatomical meters.
- Character, chair, trousers, shoes and laptop share the same authored coordinate system. The R3F placement transform is in `components/developer-model.tsx`.
- `LaptopScreenAnchor` is an empty at the upper center of the laptop display. The R3F beam resolves both anchors into its parent space every frame.
- `DeveloperRig` contains shoulder, elbow, wrist, and five finger bones on each side.
- `Idle`: subtle typing/rest loop. `Wave`: 3.1333 seconds including lift and complete return. Play once, do not trim off its return.
- Materials are embedded metallic/roughness materials; no image textures or external texture URLs are required.
- Static meshes are batched by material; connected hand meshes are decimated before skinning.

Browser evidence and honest visual limitations are recorded in `docs/3d/reviews/comparison.md`.
