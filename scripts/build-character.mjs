// Turns the Blender export of art/character/build_character_v2.py into the runtime asset. Repeatable:
//   node scripts/build-character.mjs [source.glb] [output.glb]
// 1. writes the Idle and Wave clips from the rest pose with rotations only, so bone pivots never move
// 2. simplifies the dense sculpt (exact normals and baked shading are kept) and compresses with meshopt
import { statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, KHRMaterialsUnlit } from '@gltf-transform/extensions';
import { dedup, meshopt, prune, simplifyPrimitive, weldPrimitive } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import { MathUtils, Matrix4, Quaternion, Vector3 } from 'three';

const path = (relative) => fileURLToPath(new URL(relative, import.meta.url));
const source = process.argv[2] ?? path('../art/character/developer-v2-export.glb');
const output = process.argv[3] ?? path('../public/models/developer.glb');

await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const document = await io.read(source);
const root = document.getRoot();
const node = (name) => {
  const found = root.listNodes().find((item) => item.getName() === name);
  if (!found) throw new Error(`Source is missing the node ${name}`);
  return found;
};

/* ---------- Animation ---------- */

const FPS = 30;
const PARENT = { Elbow: 'Shoulder', Twist: 'Elbow', Wrist: 'Twist' };
for (let i = 0; i < 5; i++) { PARENT[`Finger${i}`] = 'Wrist'; PARENT[`Tip${i}`] = `Finger${i}`; }
const bones = {};
for (const side of ['L', 'R']) for (const name of ['Shoulder', ...Object.keys(PARENT)]) {
  const bone = node(`${name}.${side}`);
  const world = new Matrix4().fromArray(bone.getWorldMatrix());
  bones[`${name}.${side}`] = {
    node: bone,
    origin: new Vector3().setFromMatrixPosition(world),
    world: new Quaternion().setFromRotationMatrix(new Matrix4().extractRotation(world)),
    parent: PARENT[name] ? `${PARENT[name]}.${side}` : null,
  };
}
const rigWorld = new Quaternion().fromArray(node('DeveloperRig').getWorldRotation());

function writeClip(name, duration, pose) {
  const frames = Math.round(duration * FPS);
  const times = new Float32Array(frames + 1);
  const values = Object.fromEntries(Object.keys(bones).map((key) => [key, new Float32Array((frames + 1) * 4)]));
  const previous = {};
  for (let frame = 0; frame <= frames; frame++) {
    times[frame] = frame / FPS;
    // pose() returns model-space rotations away from rest; anything absent follows its parent.
    const deltas = pose(frame / FPS);
    const delta = (key) => deltas[key] ?? (bones[key].parent ? delta(bones[key].parent) : new Quaternion());
    for (const [key, bone] of Object.entries(bones)) {
      const world = delta(key).clone().multiply(bone.world);
      const parentWorld = bone.parent ? delta(bone.parent).clone().multiply(bones[bone.parent].world) : rigWorld.clone();
      const local = parentWorld.invert().multiply(world).normalize();
      if (previous[key] && previous[key].dot(local) < 0) local.set(-local.x, -local.y, -local.z, -local.w);
      previous[key] = local;
      local.toArray(values[key], frame * 4);
    }
  }
  const buffer = root.listBuffers()[0];
  const input = document.createAccessor().setType('SCALAR').setArray(times).setBuffer(buffer);
  const animation = document.createAnimation(name);
  for (const [key, bone] of Object.entries(bones)) {
    const sampler = document.createAnimationSampler().setInput(input).setInterpolation('LINEAR')
      .setOutput(document.createAccessor().setType('VEC4').setArray(values[key]).setBuffer(buffer));
    animation.addSampler(sampler).addChannel(document.createAnimationChannel().setSampler(sampler).setTargetNode(bone.node).setTargetPath('rotation'));
  }
}

const ease = (from, to, time) => MathUtils.smootherstep(time, from, to);
const about = (axis, angle) => new Quaternion().setFromAxisAngle(axis, angle);
const X = new Vector3(1, 0, 0), Y = new Vector3(0, 1, 0);

// The hand is modelled open. This curls one finger onto the keys; `open` 1 is the modelled palm.
const FAN = [-15, -5, 4, 13].map(MathUtils.degToRad);
function curl(deltas, side, hand, finger, open = 0, lift = 0) {
  const mirror = side === 'L' ? 1 : -1, shut = 1 - open;
  const thumb = finger === 4;
  const base = hand.clone().multiply(about(Y, (thumb ? -.45 : -.75 * FAN[finger]) * mirror * shut)).multiply(about(X, (thumb ? .22 : -.06 - lift) * shut));
  deltas[`Finger${finger}.${side}`] = base;
  // Bend around the finger's own width, which follows the fan.
  const across = new Vector3(1, 0, 0).applyQuaternion(about(Y, thumb ? .7 * mirror : FAN[finger] * mirror));
  deltas[`Tip${finger}.${side}`] = base.clone().multiply(about(across, (thumb ? .25 : 1.0) * shut));
}

// Idle: light typing. Every tap is periodic in the clip length, so the loop has no seam.
const IDLE = 4.8;
writeClip('Idle', IDLE, (time) => {
  const deltas = {};
  for (const [handIndex, side] of ['L', 'R'].entries()) {
    const wrist = about(X, Math.sin((time / IDLE) * Math.PI * 4 + handIndex * 2.1) * .022);
    deltas[`Wrist.${side}`] = wrist;
    for (let finger = 0; finger < 5; finger++) {
      const wave = Math.sin((time / IDLE) * Math.PI * 2 * (5 + (finger % 2)) + finger * 1.9 + handIndex * 2.6);
      curl(deltas, side, wrist, finger, 0, finger < 4 ? .2 * Math.max(0, wave) ** 3 : 0);
    }
  }
  return deltas;
});

// Wave: raise to the outside of the head, three swings led by the forearm, exact return to rest.
const direction = (a, b) => new Vector3().subVectors(bones[b].origin, bones[a].origin).normalize();
const upperRest = direction('Shoulder.L', 'Elbow.L');
const foreRest = direction('Elbow.L', 'Wrist.L');
const upperUp = new Vector3(-.92, -.30, .32).normalize();
const foreUp = new Vector3(-.42, .92, .08).normalize();
const viewer = new Vector3(-.5, .05, .85).normalize(); // the model is turned, so this is towards the camera
const frame = (along, towards) => {
  const side = new Vector3().crossVectors(along, towards).normalize();
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(along, new Vector3().crossVectors(side, along), side));
};
// The bend of the elbow barely changes: the whole arm turns in the shoulder, so the sleeve keeps its shape.
const shoulderTurn = frame(upperUp, foreUp).multiply(frame(upperRest, foreRest).invert());
const elbowBend = new Quaternion().setFromUnitVectors(foreRest.clone().applyQuaternion(shoulderTurn), foreUp).multiply(shoulderTurn).premultiply(shoulderTurn.clone().invert());
const flat = (vector, axis) => vector.clone().addScaledVector(axis, -vector.dot(axis)).normalize();
const palmNow = flat(new Vector3(0, -1, 0).applyQuaternion(shoulderTurn.clone().multiply(elbowBend)), foreUp);
const palmGoal = flat(viewer, foreUp);
const palmTurn = Math.atan2(new Vector3().crossVectors(palmNow, palmGoal).dot(foreUp), palmNow.dot(palmGoal));
const WAVE = 3.2;
writeClip('Wave', WAVE, (time) => {
  const upper = ease(.04, .84, time) * (1 - ease(2.40, 3.14, time));
  const fore = ease(.10, .90, time) * (1 - ease(2.36, 3.06, time));
  const swing = ease(.78, 1.04, time) * (1 - ease(2.28, 2.6, time));
  const phase = ((time - .80) / .56) * Math.PI * 2;
  const shoulder = new Quaternion().slerp(shoulderTurn, upper);
  const bent = shoulder.clone().multiply(new Quaternion().slerp(elbowBend, fore));
  const elbow = about(palmGoal, Math.sin(phase) * .19 * swing).multiply(bent);
  const along = foreRest.clone().applyQuaternion(elbow);
  const twist = about(along, palmTurn * fore * .5).multiply(elbow);
  const straight = about(along, palmTurn * fore).multiply(elbow);
  // The hand trails the forearm a little; rigid hands look mechanical.
  const wrist = about(new Vector3(0, -1, 0).applyQuaternion(straight), Math.sin(phase - .9) * .15 * swing).multiply(straight);
  const deltas = { 'Shoulder.L': shoulder, 'Elbow.L': elbow, 'Twist.L': twist, 'Wrist.L': wrist };
  for (let finger = 0; finger < 5; finger++) {
    curl(deltas, 'L', wrist, finger, fore);
    curl(deltas, 'R', new Quaternion(), finger);
  }
  return deltas;
});

// Outside any clip the hands should type as well, so the first Idle frame becomes the resting pose.
for (const channel of root.listAnimations()[0].listChannels()) channel.getTargetNode().setRotation(channel.getSampler().getOutput().getElement(0, []));

/* ---------- Weight ---------- */

const count = () => root.listMeshes().flatMap((mesh) => mesh.listPrimitives()).reduce((sum, item) => sum + item.getIndices().getCount() / 3, 0);
// Lit, the flat iris catches the key light as one grey sheet, so it stays unlit; its catchlight is painted.
for (const item of root.listMaterials()) if (item.getName() === 'Iris') item.setExtension('KHR_materials_unlit', document.createExtension(KHRMaterialsUnlit).createUnlit());
await document.transform(prune({ keepLeaves: true }));
const before = count();
// Share of triangles kept per mesh; anything unlisted is already light.
const KEEP = { Skin: .15, Hair: .195, Shirt: .12, Collar: .5, ArmL: .17, ArmR: .17, SleeveL: .12, SleeveR: .12, CuffL: .7, CuffR: .7, Trousers: .08, Shoes: .14, Chair: .035, Tongue: .3, 'EyeL catchlight': .15, 'EyeR catchlight': .15 };
for (const item of root.listNodes()) {
  const ratio = KEEP[item.getName()];
  for (const primitive of item.getMesh()?.listPrimitives() ?? []) {
    for (const semantic of primitive.listSemantics()) if (/^(TEXCOORD|TANGENT)/.test(semantic)) primitive.setAttribute(semantic, null);
    weldPrimitive(primitive);
    if (ratio) simplifyPrimitive(primitive, { simplifier: MeshoptSimplifier, ratio, error: /^(Shirt|Hair|Sleeve.)$/.test(item.getName()) ? .0010 : .002 });
  }
}
const after = count();
await document.transform(dedup(), prune({ keepLeaves: true }), meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 14, quantizeNormal: 10, quantizeColor: 8 }));
await io.write(output, document);
console.log(JSON.stringify({ output, bytes: statSync(output).size, trianglesBefore: before, trianglesAfter: after, draws: root.listNodes().reduce((sum, item) => sum + (item.getMesh()?.listPrimitives().length ?? 0), 0), palmTurn }));
