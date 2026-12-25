# Developer character

Runtime asset: `../../public/models/developer.glb`. It is modelled on the design images in `docs/3d` (main reference: `character.png`).

| File | Purpose |
| --- | --- |
| `build_character_v2.py`, `sculpt.py` | Generator: sculpts every part, rigs the arms, bakes soft shading into vertex colours |
| `developer-v2.blend` | Generated Blender 5.3 scene, for viewing or manual edits |
| `developer-v2-export.glb` | Dense export, input of the runtime build (not in git) |
| `build_character.py`, `export_character.py`, `developer.blend`, `developer-export.glb` | Version 1, no longer used by the site |

## Rebuild

`build_character_v2.py` runs in Blender 5.3 or in any Python with the `bpy` package (on macOS: `brew install --cask blender`), and overwrites `developer-v2.blend`. From the repository root:

```sh
blender --background --python art/character/build_character_v2.py
node scripts/build-character.mjs
node scripts/verify-character.mjs
```

To use manual edits of `developer-v2.blend` instead, export it from Blender as `developer-v2-export.glb` (glTF binary, no animations, active vertex colour) and run the two Node scripts.

`build-character.mjs` writes the clips and `components/model-version.ts` (a hash of the model, put in its URL so browsers never keep an old model), simplifies the sculpt and applies meshopt. `verify-character.mjs` checks size, names, skin weights, the neck under head sway, and every frame of the wave including both cross-fades. After a visible change, render `public/models/developer-poster.webp` again: it is the still image for browsers without WebGL.

## Runtime contract

- Axes: +X right, +Y up, +Z towards the laptop. The origin is near the neck; there is no ground at zero.
- `Hips` > `Torso` > `TorsoPose` > `Head` > `HeadPose`. Animate `Torso` (breathing) and `Head` (sway up to 3°). `TorsoPose` and `HeadPose` hold fixed offsets, including the head's turn and tilt.
- `Hips` carries the whole body (torso, `DeveloperRig`, trousers, shoes). The chair and the laptop stay outside it. `StandUp`, `Float` and `FloatWave` move and turn `Hips`; it is the only node any clip translates.
- `EyeL`, `EyeR`: the whites. They stay still; their local x/y lie on the face.
  - `PupilL`, `PupilR`: iris, pupil and catchlight in one unlit mesh. Slide it from its authored position for gaze; `userData.gaze` = `[maxX, maxY, z drop per x]`.
  - `LidL`, `LidR`, `LashL`, `LashR`: morph target `Blink`, 0 open to 1 shut. Give the lid and lash of one eye the same value; a wink closes one eye only.
- Eye size is chosen with `EYE_STYLE` (`A` small, `B` medium, `C` default, `oval` solid black); set `CHARACTER_OUT` to another folder when trying one.
- Materials are named by part (`Skin`, `Hair`, `Shirt`, ...). Vertex colours contain the baked shading, so keep the materials. There are no textures.
- `DeveloperRig`: `Shoulder`, `Elbow`, `Twist`, `Wrist`, `Finger0-4` and `Tip0-4` for each side, and the legs: `Pelvis` > `Thigh` > `Shin` > `Foot` for each side. `L` is the waving hand, on the left of the picture. The legs are modelled seated, which is their rest pose.
- The hands are modelled open. The clips curl them onto the keys, and the file's resting pose is the first `Idle` frame.
- `Idle`: 4.8 second typing loop. `Wave`: 3.2 seconds, played once to the end, because it includes the return. Both drive the arms only.
- `StandUp`: 1.4 seconds, played once; it ends on the first `Float` frame, and played backwards it sits back down. `Float`: 4 second loop, standing, bobbing. `FloatWave`: 3.2 seconds, the wave from the standing pose, starting and ending on the first `Float` frame. These drive every bone and `Hips`, with the feet planted while getting up.
- `LaptopScreenAnchor`: upper centre of the laptop lid, where the light beam starts.
- The hero turns the model by about 20° to each side. The back is closed but is not detailed for close viewing.
