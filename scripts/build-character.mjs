// Turns the Blender export of art/character/build_character_v2.py into the runtime asset. Repeatable:
//   node scripts/build-character.mjs [source.glb] [output.glb]
// 1. writes the Idle and Wave clips from the rest pose with rotations only, so bone pivots never move
// 2. simplifies the dense sculpt (exact normals and baked shading are kept) and compresses with meshopt
import { createHash } from 'node:crypto';
import { readFileSync, statSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, KHRMaterialsUnlit } from '@gltf-transform/extensions';
import { dedup, meshopt, prune, simplifyPrimitive, weldPrimitive } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import { MathUtils, Matrix4, Quaternion, Vector3 } from 'three';

const modelHash = (bytes) => createHash('sha256').update(bytes).digest('hex').slice(0, 12);
const path = (relative) => fileURLToPath(new URL(relative, import.meta.url));
const source = process.argv[2] ?? path('../art/character/developer-v2-export.glb');
const output = process.argv[3] ?? path('../public/models/developer.glb');
const versionFile = path('../components/model-version.ts');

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

/* ---------- Laptop ---------- */

// The export has one mesh per material. The laptop needs two moving parts, so its pieces go under `Laptop` (the base) and
// `LaptopLid`, which turns about the hinge. Both pivots keep the authored place as their rest.
const LAPTOP = new Vector3(.23, -1.31, 1.71);
const HINGE = new Vector3(.306, -1.2, 2.192), HINGE_TURN = MathUtils.degToRad(9);
const HINGE_AXIS = new Vector3(Math.cos(HINGE_TURN), 0, -Math.sin(HINGE_TURN));
const LID_SHUT = MathUtils.degToRad(-101.5);
const laptop = document.createNode('Laptop').setTranslation(LAPTOP.toArray());
const lid = document.createNode('LaptopLid').setTranslation(HINGE.clone().sub(LAPTOP).toArray());
{
  // The aluminium is one mesh holding three separate plates; the lid is the only one that reaches above the keyboard.
  const metal = node('Aluminium'), [plates] = metal.getMesh().listPrimitives();
  const position = plates.getAttribute('POSITION'), indices = plates.getIndices().getArray();
  const group = Int32Array.from({ length: position.getCount() }, (_, i) => i);
  const find = (i) => { while (group[i] !== i) i = group[i] = group[group[i]]; return i; };
  const same = new Map();
  for (let i = 0; i < group.length; i++) {
    const key = position.getElement(i, []).map((value) => value.toFixed(4)).join();
    if (same.has(key)) group[find(i)] = find(same.get(key)); else same.set(key, i);
  }
  for (let i = 0; i < indices.length; i += 3) { group[find(indices[i])] = find(indices[i + 1]); group[find(indices[i + 1])] = find(indices[i + 2]); }
  const top = {};
  for (let i = 0; i < group.length; i++) top[find(i)] = Math.max(top[find(i)] ?? -Infinity, position.getElement(i, [])[1]);
  const split = [[], []];
  for (let i = 0; i < indices.length; i += 3) split[top[find(indices[i])] > -1 ? 1 : 0].push(...indices.slice(i, i + 3));
  if (!split[1].length || !split[0].length) throw new Error('The laptop lid could not be told apart from its base');
  const buffer = root.listBuffers()[0];
  const part = (list) => plates.clone().setIndices(document.createAccessor().setType('SCALAR').setArray(new Uint32Array(list)).setBuffer(buffer));
  const lidMetal = document.createNode('Aluminium lid').setMesh(document.createMesh('Aluminium lid').addPrimitive(part(split[1])));
  metal.setMesh(document.createMesh('Aluminium').addPrimitive(part(split[0])));
  for (const item of [metal, node('Keys')]) laptop.addChild(item.setTranslation(LAPTOP.clone().negate().toArray()));
  for (const item of [lidMetal, node('Screen'), node('Code blue'), node('Code green'), node('Code gold'), node('Code coral')]) lid.addChild(item.setTranslation(HINGE.clone().negate().toArray()));
  laptop.addChild(lid);
  root.listScenes()[0].addChild(laptop);
}

/* ---------- Animation ---------- */

const FPS = 30;
const PARENT = { Elbow: 'Shoulder', Twist: 'Elbow', Wrist: 'Twist' };
for (let i = 0; i < 5; i++) { PARENT[`Finger${i}`] = 'Wrist'; PARENT[`Tip${i}`] = `Finger${i}`; }
const bones = {};
const bone = (key, parent) => {
  const item = node(key);
  const world = new Matrix4().fromArray(item.getWorldMatrix());
  bones[key] = {
    node: item,
    origin: new Vector3().setFromMatrixPosition(world),
    world: new Quaternion().setFromRotationMatrix(new Matrix4().extractRotation(world)),
    parent,
  };
};
for (const side of ['L', 'R']) for (const name of ['Shoulder', ...Object.keys(PARENT)]) bone(`${name}.${side}`, PARENT[name] ? `${PARENT[name]}.${side}` : null);
const ARMS = Object.keys(bones);
bone('Pelvis', null);
for (const side of ['L', 'R']) {
  bone(`Thigh.${side}`, 'Pelvis');
  bone(`Shin.${side}`, `Thigh.${side}`);
  bone(`Foot.${side}`, `Shin.${side}`);
}
// Typing needs the full arm to reach the keys; hanging at that length, the hands would pass the knees. So the body clips
// also shorten the arm: these are the shares of each bone's length left when standing. The skin closes up inside the
// long blends of arm_weights(), so it does not fold.
const SHORT_ARM = { Elbow: .78, Twist: .62, Wrist: .62 };
const rigWorld = new Quaternion().fromArray(node('DeveloperRig').getWorldRotation());
const hips = node('Hips');

// The seated clips only drive the arms. Body clips drive every bone and move Hips: pose() then also returns
// `hips: { position, rotation }` in model space, `short: { L, R }`, how far each arm is shortened (0 to 1),
// and `laptop: { centre, rotation, scale, shut }` (scale 0: no laptop; shut 0 to 1).
function writeClip(name, duration, pose, { body = false } = {}) {
  const keys = body ? Object.keys(bones) : ARMS;
  const frames = Math.round(duration * FPS);
  const times = new Float32Array(frames + 1);
  const values = Object.fromEntries(keys.map((key) => [key, new Float32Array((frames + 1) * 4)]));
  const travel = new Float32Array((frames + 1) * 3), turn = new Float32Array((frames + 1) * 4);
  const stretch = body ? Object.keys(SHORT_ARM).flatMap((name) => ['L', 'R'].map((side) => ({
    node: bones[`${name}.${side}`].node, rest: bones[`${name}.${side}`].node.getTranslation(), side, left: SHORT_ARM[name], values: new Float32Array((frames + 1) * 3),
  }))) : [];
  const prop = { centre: new Float32Array((frames + 1) * 3), rotation: new Float32Array((frames + 1) * 4), scale: new Float32Array((frames + 1) * 3), lid: new Float32Array((frames + 1) * 4) };
  const previous = {};
  for (let frame = 0; frame <= frames; frame++) {
    times[frame] = frame / FPS;
    // pose() returns model-space rotations away from rest; anything absent follows its parent.
    const deltas = pose(frame / FPS);
    if (body) {
      deltas.hips.position.toArray(travel, frame * 3);
      const rotation = deltas.hips.rotation.clone();
      if (previous.hips && previous.hips.dot(rotation) < 0) rotation.set(-rotation.x, -rotation.y, -rotation.z, -rotation.w);
      previous.hips = rotation;
      rotation.toArray(turn, frame * 4);
      const item = deltas.laptop ?? NO_LAPTOP;
      item.centre.toArray(prop.centre, frame * 3);
      const held = item.rotation.clone();
      if (previous.laptop && previous.laptop.dot(held) < 0) held.set(-held.x, -held.y, -held.z, -held.w);
      previous.laptop = held;
      held.toArray(prop.rotation, frame * 4);
      prop.scale.fill(item.scale, frame * 3, frame * 3 + 3);
      about(HINGE_AXIS, LID_SHUT * item.shut).toArray(prop.lid, frame * 4);
      for (const { rest, side, left, values: moved } of stretch) moved.set(rest.map((value) => value * lerp(1, left, deltas.short[side])), frame * 3);
    }
    const delta = (key) => deltas[key] ?? (bones[key].parent ? delta(bones[key].parent) : new Quaternion());
    for (const key of keys) {
      const bone = bones[key];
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
  const channel = (target, path, type, array) => {
    const sampler = document.createAnimationSampler().setInput(input).setInterpolation('LINEAR')
      .setOutput(document.createAccessor().setType(type).setArray(array).setBuffer(buffer));
    animation.addSampler(sampler).addChannel(document.createAnimationChannel().setSampler(sampler).setTargetNode(target).setTargetPath(path));
  };
  for (const key of keys) channel(bones[key].node, 'rotation', 'VEC4', values[key]);
  if (body) {
    channel(hips, 'translation', 'VEC3', travel);
    channel(hips, 'rotation', 'VEC4', turn);
    channel(laptop, 'translation', 'VEC3', prop.centre);
    channel(laptop, 'rotation', 'VEC4', prop.rotation);
    channel(laptop, 'scale', 'VEC3', prop.scale);
    channel(lid, 'rotation', 'VEC4', prop.lid);
    for (const { node: target, values: moved } of stretch) channel(target, 'translation', 'VEC3', moved);
  }
}

const ease = (from, to, time) => MathUtils.smootherstep(time, from, to);
const about = (axis, angle) => new Quaternion().setFromAxisAngle(axis, angle);
const X = new Vector3(1, 0, 0), Y = new Vector3(0, 1, 0), Z = new Vector3(0, 0, 1);
const NO_LAPTOP = { centre: LAPTOP, rotation: new Quaternion(), scale: 0, shut: 0 };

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
// The waving arm for a time and how far it is raised; FloatWave reuses it from the standing pose.
function waveArm(time, upper, fore, swing) {
  const phase = ((time - .80) / .56) * Math.PI * 2;
  const shoulder = new Quaternion().slerp(shoulderTurn, upper);
  const bent = shoulder.clone().multiply(new Quaternion().slerp(elbowBend, fore));
  const elbow = about(palmGoal, Math.sin(phase) * .19 * swing).multiply(bent);
  const along = foreRest.clone().applyQuaternion(elbow);
  const twist = about(along, palmTurn * fore * .5).multiply(elbow);
  const straight = about(along, palmTurn * fore).multiply(elbow);
  // The hand trails the forearm a little; rigid hands look mechanical.
  const wrist = about(new Vector3(0, -1, 0).applyQuaternion(straight), Math.sin(phase - .9) * .15 * swing).multiply(straight);
  return { 'Shoulder.L': shoulder, 'Elbow.L': elbow, 'Twist.L': twist, 'Wrist.L': wrist };
}
const waveUpper = (time) => ease(.04, .84, time) * (1 - ease(2.40, 3.14, time));
const waveFore = (time) => ease(.10, .90, time) * (1 - ease(2.36, 3.06, time));
const waveSwing = (time) => ease(.78, 1.04, time) * (1 - ease(2.28, 2.6, time));
writeClip('Wave', WAVE, (time) => {
  const fore = waveFore(time);
  const deltas = waveArm(time, waveUpper(time), fore, waveSwing(time));
  const wrist = deltas['Wrist.L'];
  for (let finger = 0; finger < 5; finger++) {
    curl(deltas, 'L', wrist, finger, fore);
    curl(deltas, 'R', new Quaternion(), finger);
  }
  return deltas;
});

/* ---------- Getting up and floating ---------- */
// Model space: +Y up, +Z towards the laptop. The body is lifted by Hips; the legs are solved so the feet stay planted.

const mirror = (q) => new Quaternion(q.x, -q.y, -q.z, q.w);
const lerp = (a, b, t) => a + (b - a) * t;

// Arms hanging at the sides, a little bent, palms towards the legs.
const upperDown = new Vector3(-.13, -1, -.06).normalize();
const foreDown = new Vector3(.04, -.8, .6).normalize();
const armDown = (() => {
  const shoulder = frame(upperDown, foreDown).multiply(frame(upperRest, foreRest).invert());
  const elbow = new Quaternion().setFromUnitVectors(foreRest.clone().applyQuaternion(shoulder), foreDown).multiply(shoulder);
  const palm = flat(new Vector3(0, -1, 0).applyQuaternion(elbow), foreDown);
  const goal = flat(new Vector3(1, 0, .2), foreDown);
  const angle = Math.atan2(new Vector3().crossVectors(palm, goal).dot(foreDown), palm.dot(goal));
  return { 'Shoulder.L': shoulder, 'Elbow.L': elbow, 'Twist.L': about(foreDown, angle * .5).multiply(elbow), 'Wrist.L': about(foreDown, angle).multiply(elbow) };
})();
// `amount` 0 is the typing rest, 1 hanging; `swing` turns the whole arm forward a little.
function arms(deltas, amount, swing = 0, skipLeft = false) {
  deltas.short = { L: amount, R: amount };
  for (const side of ['L', 'R']) {
    if (side === 'L' && skipLeft) continue;
    const forward = about(X, -swing * (side === 'L' ? 1 : -1) * .5 - swing * .5);
    for (const name of ['Shoulder', 'Elbow', 'Twist', 'Wrist']) {
      const pose = side === 'L' ? armDown[`${name}.L`] : mirror(armDown[`${name}.L`]);
      deltas[`${name}.${side}`] = forward.clone().multiply(new Quaternion().slerp(pose, amount));
    }
    for (let finger = 0; finger < 5; finger++) curl(deltas, side, deltas[`Wrist.${side}`], finger, .55 * amount);
  }
}

// Two-bone leg in the frame of Hips, aimed so the ankle reaches its planted rest place.
const PIVOT = bones['Pelvis'].origin.clone();
function legs(deltas, rotation, position, planted = true) {
  const inverse = rotation.clone().invert();
  for (const side of ['L', 'R']) {
    const hip = bones[`Thigh.${side}`].origin, knee = bones[`Shin.${side}`].origin, ankle = bones[`Foot.${side}`].origin;
    const thigh = knee.distanceTo(hip), shin = ankle.distanceTo(knee);
    const target = planted.isVector3 ? planted : ankle.clone().sub(position).applyQuaternion(inverse);
    const reach = new Vector3().subVectors(target, hip);
    const distance = Math.min(reach.length(), (thigh + shin) * .9995);
    const along = reach.normalize();
    const pole = new Vector3(0, .15, 1).normalize().applyQuaternion(inverse);
    const side_ = pole.addScaledVector(along, -pole.dot(along)).normalize();
    const a = (thigh * thigh - shin * shin + distance * distance) / (2 * distance);
    const bend = hip.clone().addScaledVector(along, a).addScaledVector(side_, Math.sqrt(Math.max(thigh * thigh - a * a, 0)));
    const foot = hip.clone().addScaledVector(along, distance);
    deltas[`Thigh.${side}`] = new Quaternion().setFromUnitVectors(new Vector3().subVectors(knee, hip).normalize(), new Vector3().subVectors(bend, hip).normalize());
    deltas[`Shin.${side}`] = new Quaternion().setFromUnitVectors(new Vector3().subVectors(ankle, knee).normalize(), new Vector3().subVectors(foot, bend).normalize());
    // The foot keeps its rest orientation in the world, flat on the floor.
    deltas[`Foot.${side}`] = inverse.clone();
  }
}
// Hips placed so the pelvis sits at `centre` after turning by `rotation`.
const place = (rotation, centre) => ({ rotation, position: centre.clone().sub(PIVOT.clone().applyQuaternion(rotation)) });

const STAND = 1.4;
const LEG = bones['Shin.L'].origin.distanceTo(bones['Thigh.L'].origin) + bones['Foot.L'].origin.distanceTo(bones['Shin.L'].origin);
const FEET = bones['Foot.L'].origin;
const UPRIGHT = new Vector3(0, FEET.y + Math.sqrt((LEG * .993) ** 2 - (FEET.x - bones['Thigh.L'].origin.x) ** 2), FEET.z - .02);
function standUpPose(time) {
  const lean = .42 * ease(0, .5, time) * (1 - ease(.7, STAND, time));
  const centre = new Vector3(0, lerp(PIVOT.y, UPRIGHT.y, ease(.38, STAND, time)), lerp(PIVOT.z, UPRIGHT.z, ease(.12, 1.1, time)));
  const hipsPose = place(about(X, lean), centre);
  const deltas = { hips: hipsPose };
  arms(deltas, ease(0, .75, time));
  legs(deltas, hipsPose.rotation, hipsPose.position);
  return deltas;
}

/* ---------- Hands that reach ---------- */

// Smooth curve through [time, ...numbers] keys, at rest at both ends.
function curve(keys) {
  const slope = (i, k) => i === 0 || i === keys.length - 1 ? 0 : (keys[i + 1][k] - keys[i - 1][k]) / (keys[i + 1][0] - keys[i - 1][0]);
  return (time) => {
    const last = keys.length - 1;
    if (time <= keys[0][0]) return keys[0].slice(1);
    if (time >= keys[last][0]) return keys[last].slice(1);
    const i = keys.findIndex((key) => key[0] > time) - 1, span = keys[i + 1][0] - keys[i][0], u = (time - keys[i][0]) / span;
    const u2 = u * u, u3 = u2 * u;
    return keys[i].slice(1).map((value, n) => (2 * u3 - 3 * u2 + 1) * value + (u3 - 2 * u2 + u) * span * slope(i, n + 1) + (3 * u2 - 2 * u3) * keys[i + 1][n + 1] + (u3 - u2) * span * slope(i + 1, n + 1));
  };
}
const point = (keys) => { const at = curve(keys); return (time) => new Vector3(...at(time)); };

// Bends one arm so its wrist is at `wrist` with the hand turned by `hand` (both in model space), elbow towards `pole`.
function reach(deltas, side, wrist, hand, pole, open = .7) {
  const back = deltas.hips.rotation.clone().invert(), local = (vector) => vector.clone().sub(deltas.hips.position).applyQuaternion(back);
  const mirrored = side === 'L' ? 1 : -1, short = deltas.short[side];
  const shoulderAt = bones[`Shoulder.${side}`].origin, elbowAt = bones[`Elbow.${side}`].origin, wristAt = bones[`Wrist.${side}`].origin;
  const upper = elbowAt.distanceTo(shoulderAt) * lerp(1, SHORT_ARM.Elbow, short), fore = wristAt.distanceTo(elbowAt) * lerp(1, SHORT_ARM.Wrist, short);
  const along = local(wrist).sub(shoulderAt);
  const distance = MathUtils.clamp(along.length(), Math.abs(upper - fore) + .02, (upper + fore) * .985);
  along.normalize();
  const out = flat(new Vector3(pole.x * mirrored, pole.y, pole.z).applyQuaternion(back), along);
  const a = (upper * upper - fore * fore + distance * distance) / (2 * distance);
  const upperTo = along.clone().multiplyScalar(a).addScaledVector(out, Math.sqrt(Math.max(upper * upper - a * a, 0)));
  const foreTo = along.clone().multiplyScalar(distance).sub(upperTo).normalize();
  upperTo.normalize();
  const upperFrom = new Vector3().subVectors(elbowAt, shoulderAt).normalize(), foreFrom = new Vector3().subVectors(wristAt, elbowAt).normalize();
  const shoulder = frame(upperTo, foreTo).multiply(frame(upperFrom, foreFrom).invert());
  const elbow = new Quaternion().setFromUnitVectors(foreFrom.clone().applyQuaternion(shoulder), foreTo).multiply(shoulder);
  const palm = back.clone().multiply(hand);
  // The forearm takes half of the hand's roll, as a real one does.
  const roll = palm.clone().multiply(elbow.clone().invert());
  if (roll.w < 0) roll.set(-roll.x, -roll.y, -roll.z, -roll.w);
  const angle = 2 * Math.atan2(roll.x * foreTo.x + roll.y * foreTo.y + roll.z * foreTo.z, roll.w);
  deltas[`Shoulder.${side}`] = shoulder;
  deltas[`Elbow.${side}`] = elbow;
  deltas[`Twist.${side}`] = about(foreTo, angle * .5).multiply(elbow);
  deltas[`Wrist.${side}`] = palm;
  for (let finger = 0; finger < 5; finger++) curl(deltas, side, palm, finger, open);
}
const ARM_PARTS = ['Shoulder', 'Elbow', 'Twist', 'Wrist', ...[0, 1, 2, 3, 4].flatMap((i) => [`Finger${i}`, `Tip${i}`])];
// Moves the arms of `deltas` towards those of `other` by `amount`.
function blendArms(deltas, other, amount, sides = ['L', 'R']) {
  if (amount <= 0) return;
  for (const side of sides) for (const name of ARM_PARTS) deltas[`${name}.${side}`] = deltas[`${name}.${side}`].clone().slerp(other[`${name}.${side}`], amount);
}
const hanging = (amount, base) => { const pose = { hips: base.hips }; arms(pose, amount); return pose; };

// Where the hands hold the closed laptop: flat against its two sides.
const deskTurn = about(Y, HINGE_TURN);
const gripOffset = (side) => new Vector3(side === 'L' ? -1 : 1, .02, -.42).applyQuaternion(deskTurn);
const gripTurn = (side) => deskTurn.clone().multiply(about(Z, side === 'L' ? Math.PI / 2 : -Math.PI / 2));
const grip = (item, side) => ({ wrist: gripOffset(side).applyQuaternion(item.rotation).add(item.centre), hand: item.rotation.clone().multiply(gripTurn(side)) });
// Where the hands push the lid: on its top edge, wherever it is.
const LID_TOP = new Vector3(.4, .02, 2.56);
function onLid(shut, side) {
  const edge = LID_TOP.clone().addScaledVector(HINGE_AXIS, side === 'L' ? -.42 : .42).sub(HINGE).applyQuaternion(about(HINGE_AXIS, LID_SHUT * shut)).add(HINGE);
  return { wrist: edge.add(new Vector3(0, .17, -.5)), hand: about(X, .12) };
}
// Between the keys and the lid's top edge the hands swing back towards the chest, or the fingers would pass through the lid.
function keysToLid(shut, side, amount) {
  const from = bones[`Wrist.${side}`].origin, to = onLid(shut, side), over = new Vector3(side === 'L' ? -.45 : .45, -.1, 1.0);
  const wrist = from.clone().multiplyScalar((1 - amount) ** 2).addScaledVector(over, 2 * amount * (1 - amount)).addScaledVector(to.wrist, amount ** 2);
  return { wrist, hand: new Quaternion().slerp(to.hand, amount) };
}
const mix = (a, b, amount) => ({ wrist: a.wrist.clone().lerp(b.wrist, amount), hand: a.hand.clone().slerp(b.hand, amount) });
const OUT = new Vector3(-.7, -1, -.35);

// StandUp: shuts the laptop, gets up with it and throws it away, up and to the right of the picture.
const THROW = 1.22, STANDUP = 2.15;
const tossCentre = point([[.62, ...LAPTOP.toArray()], [.88, .12, -.85, 1.95], [1.05, .0, -.72, 1.95], [THROW, .7, .0, 2.45], [1.45, 2.6, 2.1, 2.9], [2.05, 8.6, 5.0, 4.9]]);
const tossTurn = curve([[.62, 0, 0], [.9, -.3, .1], [1.05, -.45, .35], [THROW, -.5, -.3], [1.34, -.74, -1.1], [1.55, -1.3, -4.2], [2.05, -2.8, -11.5]]);
function tossed(time) {
  const [pitch, rollTurn] = tossTurn(time);
  return { centre: tossCentre(time), rotation: about(Z, rollTurn).multiply(about(X, pitch)), scale: 1 - .75 * ease(1.3, 1.9, time) - .25 * ease(1.8, 2.05, time), shut: ease(.24, .66, time) };
}
writeClip('StandUp', STANDUP, (time) => {
  const deltas = standUpPose(MathUtils.clamp((time - .48) / 1.2, 0, 1) * STAND);
  deltas.short = { L: ease(.65, 1.95, time), R: ease(.65, 1.95, time) };
  const typing = hanging(0, deltas);
  const item = tossed(time), held = tossed(Math.min(time, THROW));
  deltas.laptop = item;
  held.centre.add(new Vector3(.12, .22, .06).multiplyScalar(ease(THROW, THROW + .25, time)));
  for (const side of ['L', 'R']) {
    const at = mix(keysToLid(item.shut, side, ease(0, .36, time)), grip(held, side), ease(.6, .84, time));
    reach(deltas, side, at.wrist, at.hand, OUT, .8);
  }
  blendArms(deltas, typing, 1 - ease(0, .08, time));
  blendArms(deltas, hanging(1, deltas), ease(1.35, 2.0, time));
  return deltas;
}, { body: true });

// Hands resting on the thighs: where SitDown ends and Fetch begins.
const lap = (side) => ({ wrist: new Vector3(side === 'L' ? -.42 : .42, -1.27, .6), hand: about(Y, side === 'L' ? .22 : -.22) });

// SitDown: back into the chair, with empty hands.
const SITDOWN = 1.25;
writeClip('SitDown', SITDOWN, (time) => {
  const deltas = standUpPose(STAND * (1 - time / SITDOWN));
  const short = 1 - ease(.15, 1.1, time);
  deltas.short = { L: short, R: short };
  for (const side of ['L', 'R']) {
    const at = lap(side);
    // Over the thighs, not through them.
    const lifted = 1 - ease(.55, SITDOWN, time);
    at.wrist.add(new Vector3(side === 'L' ? -.2 : .2, .42, .22).multiplyScalar(lifted));
    reach(deltas, side, at.wrist, at.hand, OUT, .75);
  }
  blendArms(deltas, hanging(1, deltas), 1 - ease(.12, .85, time));
  return deltas;
}, { body: true });

// Fetch: takes a new laptop from behind the chair, puts it down, opens it and types. Ends on the typing pose.
const FETCH = 2.6, PUT = 1.28;
const fetchWrist = point([[.05, -.42, -1.27, .6], [.3, -1.05, -.95, .1], [.52, -1.22, -.98, -.62], [.74, -1.42, -.62, -.22], [.98, -1.2, -.6, .75], [PUT, ...grip({ centre: LAPTOP, rotation: new Quaternion() }, 'L').wrist.toArray()]]);
const fetchCentre = point([[.45, -.4, -1.3, -1.35], [.6, -.75, -1.05, -1.2], [.78, -1.82, -.5, -.3], [1.0, -.62, -.62, 1.2], [PUT, ...LAPTOP.toArray()]]);
const fetchTurns = [[.5, about(X, -1.45)], [.8, about(Z, 1.15).multiply(about(Y, .5))], [1.02, about(Z, .4).multiply(about(Y, .15))], [PUT, new Quaternion()]];
function fetched(time) {
  let rotation = fetchTurns[0][1].clone();
  for (let i = 1; i < fetchTurns.length; i++) rotation.slerp(fetchTurns[i][1], MathUtils.smoothstep(time, fetchTurns[i - 1][0], fetchTurns[i][0]));
  return { centre: fetchCentre(time), rotation, scale: ease(.3, .72, time), shut: 1 - ease(1.52, 2.02, time) };
}
writeClip('Fetch', FETCH, (time) => {
  const turn = -.3 * ease(.08, .5, time) * (1 - ease(.62, 1.15, time));
  const hipsPose = place(about(Y, turn).multiply(about(X, .1 * ease(.7, 1.05, time) * (1 - ease(1.2, 1.6, time)))), PIVOT);
  const deltas = { hips: hipsPose, short: { L: 0, R: 0 }, laptop: fetched(time) };
  legs(deltas, hipsPose.rotation, hipsPose.position);
  const item = deltas.laptop;
  for (const side of ['L', 'R']) {
    const held = grip(item, side), rest = lap(side);
    let at;
    if (side === 'L') {
      const backwards = about(Y, Math.PI * .8).multiply(about(X, .3));
      at = { wrist: fetchWrist(time), hand: rest.hand.clone().slerp(backwards, ease(.12, .5, time)).slerp(held.hand, ease(.6, 1.1, time)) };
      at.wrist.lerp(held.wrist, ease(.9, PUT, time));
    } else at = mix(rest, held, ease(.82, 1.2, time));
    at = mix(at, keysToLid(item.shut, side, 1 - ease(1.98, FETCH - .04, time)), ease(1.28, 1.6, time));
    reach(deltas, side, at.wrist, at.hand, side === 'L' ? OUT.clone().lerp(new Vector3(-1, .35, -.5), ease(0, .32, time) * (1 - ease(.7, 1.1, time))) : OUT, .8);
  }
  blendArms(deltas, hanging(0, deltas), ease(FETCH - .1, FETCH, time));
  deltas.short = { L: 0, R: 0 };
  return deltas;
}, { body: true });

// Float: the standing body bobs and sways as one, legs and feet hanging with it.
const FLOAT = 4;
const standingLegs = standUpPose(STAND);
function floatPose(time, { skipLeft = false } = {}) {
  const wave = Math.sin((time / FLOAT) * Math.PI * 2);
  const rotation = about(new Vector3(0, 0, 1), .025 * wave).multiply(about(X, .015 * Math.sin((time / FLOAT) * Math.PI * 4)));
  const hipsPose = place(rotation, UPRIGHT.clone().add(new Vector3(0, .035 * wave, 0)));
  const deltas = { hips: hipsPose };
  for (const key of Object.keys(standingLegs)) if (/^(Thigh|Shin|Foot)/.test(key)) deltas[key] = standingLegs[key];
  arms(deltas, 1, .06 * Math.sin((time / FLOAT) * Math.PI * 2 + .4) - .06 * Math.sin(.4), skipLeft);
  return deltas;
}
writeClip('Float', FLOAT, floatPose, { body: true });

// FloatWave: the seated wave's arm, raised from the hanging arm instead of the keyboard.
writeClip('FloatWave', WAVE, (time) => {
  const deltas = floatPose(0, { skipLeft: true });
  const raise = waveUpper(time), fore = waveFore(time);
  const up = waveArm(time, 1, 1, waveSwing(time));
  for (const name of ['Shoulder', 'Elbow', 'Twist', 'Wrist']) deltas[`${name}.L`] = armDown[`${name}.L`].clone().slerp(up[`${name}.L`], name === 'Shoulder' ? raise : Math.min(raise, fore));
  for (let finger = 0; finger < 5; finger++) curl(deltas, 'L', deltas['Wrist.L'], finger, Math.max(.55, fore));
  return deltas;
}, { body: true });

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
// The model is cached for a day under a fixed name, so its URL carries a hash of its bytes: a new model gets a new URL.
if (!process.argv[3]) writeFileSync(versionFile, `// Written by scripts/build-character.mjs: a hash of public/models/developer.glb, so browsers fetch each new model.\nexport const MODEL_VERSION = "${modelHash(readFileSync(output))}";\n`);
console.log(JSON.stringify({ output, bytes: statSync(output).size, trianglesBefore: before, trianglesAfter: after, draws: root.listNodes().reduce((sum, item) => sum + (item.getMesh()?.listPrimitives().length ?? 0), 0), palmTurn }));
