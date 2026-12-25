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
const rigWorld = new Quaternion().fromArray(node('DeveloperRig').getWorldRotation());
const hips = node('Hips');

// The seated clips only drive the arms. Body clips drive every bone and move Hips: pose() then also returns
// `hips: { position, rotation }` in model space.
function writeClip(name, duration, pose, { body = false } = {}) {
  const keys = body ? Object.keys(bones) : ARMS;
  const frames = Math.round(duration * FPS);
  const times = new Float32Array(frames + 1);
  const values = Object.fromEntries(keys.map((key) => [key, new Float32Array((frames + 1) * 4)]));
  const travel = new Float32Array((frames + 1) * 3), turn = new Float32Array((frames + 1) * 4);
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
const foreDown = new Vector3(.04, -.86, .5).normalize();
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
writeClip('StandUp', STAND, standUpPose, { body: true });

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
