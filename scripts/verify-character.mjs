// Checks the runtime character. Usage: node scripts/verify-character.mjs [file.glb]
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { AnimationMixer, Box3, LoopOnce, MathUtils, Vector3 } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

const file = process.argv[2] ?? fileURLToPath(new URL('../public/models/developer.glb', import.meta.url));
const failures = [];
const check = (condition, message) => { if (!condition) failures.push(message); };
const bytes = readFileSync(file);
// The page asks for the model by this hash (components/model-version.ts); a stale one would serve browsers a cached old model.
if (!process.argv[2]) {
  const version = readFileSync(fileURLToPath(new URL('../components/model-version.ts', import.meta.url)), 'utf8').match(/MODEL_VERSION = "(\w+)"/)?.[1];
  check(version === createHash('sha256').update(bytes).digest('hex').slice(0, 12), `components/model-version.ts (${version}) does not match the model: run node scripts/build-character.mjs`);
}
const json = JSON.parse(bytes.subarray(20, 20 + bytes.readUInt32LE(12)));
const triangles = json.meshes.flatMap((mesh) => mesh.primitives).reduce((sum, item) => sum + json.accessors[item.indices].count / 3, 0);
check(bytes.readUInt32LE(0) === 0x46546c67, 'Not a GLB file');
check(String(json.animations.map((item) => item.name).sort()) === 'Fetch,Float,FloatWave,Idle,SitDown,StandUp,Wave', 'Expected exactly the Idle, Wave, StandUp, SitDown, Fetch, Float and FloatWave clips');
check(!json.cameras?.length && !json.extensions?.KHR_lights_punctual, 'Studio cameras or lights were exported');
check(!json.images?.some((image) => image.uri), 'External textures must be bundled');
check(bytes.length < 1_200_000, `Asset is ${bytes.length} bytes, budget is 1200000`);
check(triangles < 120_000, `Asset has ${triangles} triangles, budget is 120000`);
const draws = json.nodes.reduce((sum, item) => sum + (item.mesh === undefined ? 0 : json.meshes[item.mesh].primitives.length), 0);
check(draws <= 40, `Asset has ${draws} draw calls, budget is 40`);
// Bones only rotate, so their pivots never move; only Hips and the laptop may also travel, and the body clips shorten the arms.
const hipsIndex = json.nodes.findIndex((item) => item.name === 'Hips');
const laptopIndex = json.nodes.findIndex((item) => item.name === 'Laptop');
check(json.animations.every((clip) => clip.channels.every((channel) => channel.target.path === 'rotation' || (channel.target.node === laptopIndex && !/^(Idle|Wave)$/.test(clip.name)) || (channel.target.path === 'translation' && (channel.target.node === hipsIndex || (/^(StandUp|SitDown|Fetch|Float|FloatWave)$/.test(clip.name) && /^(Elbow|Twist|Wrist)/.test(json.nodes[channel.target.node].name)))))), 'Clips may only rotate bones, move Hips and the laptop, and shorten the standing arms');

const { scene, animations } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  .parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '');
const get = (name) => scene.getObjectByName(name);
for (const name of ['LaptopScreenAnchor', 'Laptop', 'LaptopLid', 'Aluminium_lid', 'Head', 'HeadPose', 'Torso', 'EyeL', 'EyeR', 'PupilL', 'PupilR', 'LidL', 'LidR', 'LashL', 'LashR', 'Skin', 'Hair', 'Glasses', 'Mouth', 'Teeth', 'Shirt', 'Collar', 'ArmL', 'ArmR', 'SleeveL', 'SleeveR', 'CuffL', 'CuffR', 'ShoulderL', 'ElbowL', 'WristL', 'WristR']) check(get(name), `Missing node ${name}`);
// The body moves as one under Hips; the chair and the laptop stay behind.
for (const name of ['Hips', 'Pelvis', 'ThighL', 'ThighR', 'ShinL', 'ShinR', 'FootL', 'FootR']) check(get(name), `Missing node ${name}`);
const underHips = (node) => { for (let item = node?.parent; item; item = item.parent) if (item.name === 'Hips') return true; return false; };
for (const name of ['Torso', 'Trousers', 'Shoes', 'DeveloperRig']) check(underHips(get(name)), `${name} must be under Hips`);
for (const name of ['Chair', 'Aluminium', 'Keys', 'Screen', 'Code_blue', 'Code_green', 'Code_gold', 'Code_coral', 'LaptopScreenAnchor']) check(get(name) && !underHips(get(name)), `${name} must stay outside Hips`);
for (const name of ['Trousers', 'Shoes']) check(get(name)?.isSkinnedMesh, `${name} must be skinned to the legs`);
// The seated rest pose is the one the hero was designed around.
{
  scene.updateMatrixWorld(true);
  const REST = { Head: [0, .1, 0], WristL: [-.42, -1.065, 1.24], WristR: [.42, -1.065, 1.24] };
  for (const [name, expected] of Object.entries(REST)) {
    const actual = get(name)?.getWorldPosition(new Vector3());
    check(actual && actual.distanceTo(new Vector3(...expected)) < .002, `${name} moved from its seated rest`);
  }
  const shoes = get('Shoes'), position = shoes?.geometry.attributes.position;
  let lowest = Infinity;
  for (let i = 0; position && i < position.count; i++) lowest = Math.min(lowest, shoes.localToWorld(shoes.getVertexPosition(i, new Vector3())).y);
  check(Math.abs(lowest - -2.9349) < .002, `Shoes moved from their seated rest: lowest point ${lowest.toFixed(4)}`);
}
for (const side of ['L', 'R']) {
  check(get(`Pupil${side}`)?.userData.gaze?.length === 3, `Pupil${side} has no gaze limits`);
  for (const part of ['Lid', 'Lash']) {
    let blinks = false;
    get(part + side)?.traverse((node) => { blinks ||= node.morphTargetDictionary?.Blink !== undefined; });
    check(blinks, `${part}${side} has no Blink morph target`);
  }
}
scene.traverse((mesh) => {
  if (!mesh.isSkinnedMesh) return;
  const weights = mesh.geometry.attributes.skinWeight;
  check(!mesh.skeleton.bones.some((bone) => bone.name === 'neutral_bone'), `${mesh.name} has vertices without a bone`);
  for (let i = 0; i < weights.count; i++) {
    const sum = weights.getX(i) + weights.getY(i) + weights.getZ(i) + weights.getW(i);
    if (Math.abs(sum - 1) > .02) { check(false, `Unnormalized vertex ${i} on ${mesh.name}: ${sum}`); break; }
  }
});

/* ---------- Every frame of the arm, including both transitions ---------- */

const points = (name, step = 1) => {
  const mesh = get(name), position = mesh.geometry.attributes.position, result = [];
  for (let i = 0; i < position.count; i += step) result.push(mesh.localToWorld(mesh.getVertexPosition(i, new Vector3())));
  return result;
};
const gap = (from, to) => {
  let best = Infinity;
  for (const a of from) for (const b of to) best = Math.min(best, a.distanceToSquared(b));
  return Math.sqrt(best);
};
const mixer = new AnimationMixer(scene);
const clip = (name) => animations.find((item) => item.name === name);
const idle = mixer.clipAction(clip('Idle'));
const wave = mixer.clipAction(clip('Wave')).setLoop(LoopOnce, 1);
wave.clampWhenFinished = true;
const bones = ['ShoulderL', 'ElbowL', 'WristL'].map(get);
scene.updateMatrixWorld(true);
const restPositions = bones.map((bone) => bone.position.clone());
const restWrist = get('WristL').getWorldPosition(new Vector3());
// The forearm starts deep inside the cuff and the arm is one mesh, so only these can come apart.
const cuffGap = () => gap(points('ArmL', 3), points('CuffL', 3));
const restGap = cuffGap();
const headPoints = ['Skin', 'Hair', 'Glasses'].flatMap((name) => points(name, 9));
const handVertices = (() => {
  const mesh = get('ArmL'), { skinIndex, skinWeight } = mesh.geometry.attributes, forearm = ['ElbowL', 'TwistL'].map((name) => mesh.skeleton.bones.findIndex((bone) => bone.name === name));
  const result = [];
  for (let i = 0; i < skinIndex.count; i += 3) {
    let weight = 0;
    for (let k = 0; k < 4; k++) if (forearm.includes(skinIndex.getComponent(i, k))) weight += skinWeight.getComponent(i, k);
    if (weight < .5) result.push(i);
  }
  return result;
})();
const hand = () => handVertices.map((i) => get('ArmL').localToWorld(get('ArmL').getVertexPosition(i, new Vector3())));
const worst = { pivotDrift: 0, elbowGap: 0, handStep: 0, headClearance: Infinity };
const at = {};
const record = (key, value, time, better = Math.max) => { if (better(worst[key], value) === value && worst[key] !== value) { worst[key] = value; at[key] = +time.toFixed(3); } };
const lateral = [];
let highest = -Infinity, frames = 0, last;

const FPS = 60, FADE = .18, START = 1;
idle.play();
let fading = false, returned = false;
mixer.addEventListener('finished', () => { wave.fadeOut(FADE); idle.reset().fadeIn(FADE).play(); returned = true; });
for (let time = 0; time < START + clip('Wave').duration + 1; time += 1 / FPS) {
  if (!fading && time >= START) { fading = true; idle.fadeOut(FADE); wave.reset().fadeIn(FADE).play(); }
  mixer.update(1 / FPS);
  scene.updateMatrixWorld(true);
  frames++;
  bones.forEach((bone, index) => record('pivotDrift', bone.position.distanceTo(restPositions[index]), time));
  if (frames % 4 === 0) record('elbowGap', cuffGap(), time);
  const wrist = get('WristL').getWorldPosition(new Vector3());
  if (last) record('handStep', wrist.distanceTo(last), time);
  last = wrist;
  highest = Math.max(highest, wrist.y);
  if (wrist.y > restWrist.y + 1.3) {
    record('headClearance', gap(hand(), headPoints), time, Math.min);
    lateral.push(wrist.x - get('ElbowL').getWorldPosition(new Vector3()).x);
  }
}
let swings = 0, anchor = lateral[0], heading = 0;
for (const value of lateral) {
  if (Math.abs(value - anchor) > .2) { const next = Math.sign(value - anchor); if (next !== heading) { heading = next; swings++; } anchor = value; }
  else if (heading && Math.sign(value - anchor) === heading) anchor = value;
}
check(returned, 'Wave never finished');
check(worst.pivotDrift < .005, `Arm pivots leave their joints by ${worst.pivotDrift.toFixed(3)} at ${at.pivotDrift}s`);
check(worst.elbowGap < restGap + .02, `Forearm leaves the sleeve by ${worst.elbowGap.toFixed(3)} at ${at.elbowGap}s`);
check(worst.handStep < .15, `Hand jumps ${worst.handStep.toFixed(3)} in one frame at ${at.handStep}s`);
check(worst.headClearance > .3, `Raised hand is ${worst.headClearance.toFixed(3)} from the head at ${at.headClearance}s`);
check(highest > restWrist.y + 1.4, 'Wave must lift the hand');
check(swings >= 4, `Wave has ${swings} direction changes, expected at least 4`);
check(last.distanceTo(restWrist) < .03, 'Wave must return to rest');

// Head sway and breathing must not open the neck: no head vertex near the collar may leave it.
const collar = points('Collar', 2);
const neckGap = (sway) => {
  const head = get('Head');
  head.rotation.z = sway;
  scene.updateMatrixWorld(true);
  const neck = points('Skin', 3).filter((point) => point.y < .2 && point.y > -.1);
  const farthest = Math.max(...collar.filter((point) => point.y > 0 && Math.hypot(point.x, point.z) < .42).map((point) => gap([point], neck)));
  head.rotation.z = 0;
  return farthest;
};
const neck = [-3, 0, 3].map((degrees) => neckGap(degrees * Math.PI / 180));
check(Math.max(...neck) - neck[1] < .03, `Head sway opens the collar by ${(Math.max(...neck) - neck[1]).toFixed(3)}`);
check(Math.min(...points('Skin', 3).map((point) => point.y)) < -.25, 'The neck must continue below the collar');

/* ---------- Getting up and floating ---------- */

// The seated clips were approved as they are; the body clips must not change them.
const bytesOf = (array) => new Uint8Array(array.buffer, array.byteOffset, array.byteLength);
const fingerprint = (name) => {
  const hash = createHash('sha256');
  for (const track of clip(name).tracks) hash.update(track.name).update(bytesOf(track.times)).update(bytesOf(track.values));
  return hash.digest('hex').slice(0, 16);
};
const SEATED = { Idle: 'ea9dbde6660be152', Wave: '51e304c147975b84' };
for (const [name, expected] of Object.entries(SEATED)) check(fingerprint(name) === expected, `${name} changed: ${fingerprint(name)}`);

const bodyReport = {};
{
const BODY = ['Hips', 'Pelvis', 'Head', 'ShoulderL', 'ShoulderR', 'ElbowL', 'ElbowR', 'WristL', 'WristR', 'ThighL', 'ThighR', 'ShinL', 'ShinR', 'FootL', 'FootR'];
const solo = new AnimationMixer(scene);
const sample = (name, time) => {
  solo.stopAllAction();
  const action = solo.clipAction(clip(name));
  action.reset().play();
  action.time = time;
  solo.update(0);
  scene.updateMatrixWorld(true);
  return Object.fromEntries(BODY.map((item) => [item, get(item).getWorldPosition(new Vector3())]));
};
const apart = (a, b) => Math.max(...BODY.map((item) => a[item].distanceTo(b[item])));
const kneeAngle = (side, pose) => {
  const up = new Vector3().subVectors(pose[`Thigh${side}`], pose[`Shin${side}`]).normalize();
  const down = new Vector3().subVectors(pose[`Foot${side}`], pose[`Shin${side}`]).normalize();
  return MathUtils.radToDeg(up.angleTo(down));
};
const seated = sample('Idle', 0);
const restShoes = points('Shoes', 7);
const body = { handStep: 0, shoeSlide: 0, lowestShoe: Infinity, kneeMin: Infinity, kneeMax: 0 };
let previousPose;
const standUp = clip('StandUp').duration;
for (let time = 0; time <= standUp + 1e-6; time += 1 / 60) {
  const pose = sample('StandUp', Math.min(time, standUp));
  for (const side of ['L', 'R']) {
    if (previousPose) body.handStep = Math.max(body.handStep, pose[`Wrist${side}`].distanceTo(previousPose[`Wrist${side}`]));
    const angle = kneeAngle(side, pose);
    body.kneeMin = Math.min(body.kneeMin, angle);
    body.kneeMax = Math.max(body.kneeMax, angle);
  }
  const shoes = points('Shoes', 7);
  shoes.forEach((point, index) => {
    body.shoeSlide = Math.max(body.shoeSlide, point.distanceTo(restShoes[index]));
    body.lowestShoe = Math.min(body.lowestShoe, point.y);
  });
  previousPose = pose;
}
const standing = sample('StandUp', standUp);
const floatStart = sample('Float', 0);
check(body.handStep < .22, `StandUp moves a hand ${body.handStep.toFixed(3)} in one frame`);
check(body.shoeSlide < .03, `Shoes slide ${body.shoeSlide.toFixed(3)} while getting up`);
check(body.lowestShoe > -2.9349 - .01, `Shoes sink to ${body.lowestShoe.toFixed(3)}`);
check(body.kneeMin > 60 && body.kneeMax < 178, `Knees bend between ${body.kneeMin.toFixed(1)} and ${body.kneeMax.toFixed(1)} degrees`);
check(standing.Head.y > seated.Head.y + .85, `Standing raises the head only ${(standing.Head.y - seated.Head.y).toFixed(3)}`);
for (const side of ['L', 'R']) check(standing.Pelvis.y > standing[`Shin${side}`].y && standing[`Shin${side}`].y > standing[`Foot${side}`].y, `Standing ${side} leg is not upright`);
check(standing[`WristL`].y < standing.ShoulderL.y - .6 && standing[`WristR`].y < standing.ShoulderR.y - .6, 'Standing arms must hang down');
check(apart(standing, floatStart) < .002, `StandUp ends ${apart(standing, floatStart).toFixed(4)} away from Float`);
const float = clip('Float').duration;
check(apart(floatStart, sample('Float', float)) < .002, 'Float does not loop seamlessly');

// The laptop: shut before it is lifted, held by both hands until the throw, gone while standing, new after Fetch.
const laptopAt = (name, time) => { sample(name, time); const item = get('Laptop'); return { size: item.scale.x, centre: item.getWorldPosition(new Vector3()), shut: 2 * Math.acos(Math.min(1, Math.abs(get('LaptopLid').quaternion.w))), wrists: ['L', 'R'].map((side) => item.worldToLocal(get(`Wrist${side}`).getWorldPosition(new Vector3()))) }; };
const sitDown = clip('SitDown').duration, fetch = clip('Fetch').duration;
check(apart(sample('SitDown', 0), floatStart) < .002, 'SitDown must start on the Float pose');
check(apart(sample('SitDown', sitDown), sample('Fetch', 0)) < .002, 'Fetch must start where SitDown ends');
check(apart(sample('Fetch', fetch), sample('StandUp', 0)) < .002, 'Fetch must end on the typing pose');
check(laptopAt('StandUp', 0).shut < .01 && laptopAt('StandUp', .7).shut > 1.7, 'StandUp must shut the laptop');
const holding = laptopAt('StandUp', .9).wrists;
let slip = 0;
for (let time = .86; time <= 1.22; time += .02) laptopAt('StandUp', time).wrists.forEach((wrist, index) => { slip = Math.max(slip, wrist.distanceTo(holding[index])); });
check(slip < .12, `The laptop slips ${slip.toFixed(3)} in the hands before the throw`);
const thrown = laptopAt('StandUp', 1.7).centre.sub(laptopAt('StandUp', 1.22).centre);
check(thrown.x > 1 && thrown.y > 1, 'The laptop must fly up and to the right');
for (const [name, time] of [['StandUp', standUp], ['Float', 1], ['FloatWave', 1], ['SitDown', .6], ['Fetch', 0]]) check(laptopAt(name, time).size < .001, `No laptop may show in ${name} at ${time}s`);
const placed = laptopAt('Fetch', fetch), typed = laptopAt('Idle', 0);
check(placed.size > .999 && placed.shut < .01 && placed.centre.distanceTo(typed.centre) < .002, 'Fetch must leave the open laptop at its place');
for (const name of ['SitDown', 'Fetch']) {
  let step = 0, before;
  for (let time = 0; time <= clip(name).duration + 1e-6; time += 1 / 60) { const pose = sample(name, Math.min(time, clip(name).duration)); if (before) step = Math.max(step, apart(pose, before)); before = pose; }
  check(step < .2, `${name} jumps ${step.toFixed(3)} in one frame`);
}
let floatStep = 0, previousFloat = floatStart;
for (let time = 1 / 60; time <= float; time += 1 / 60) { const pose = sample('Float', time); floatStep = Math.max(floatStep, apart(pose, previousFloat)); previousFloat = pose; }
check(floatStep < .02, `Float jumps ${floatStep.toFixed(3)} in one frame`);
const floatWave = clip('FloatWave').duration;
check(apart(sample('FloatWave', 0), floatStart) < .002 && apart(sample('FloatWave', floatWave), floatStart) < .002, 'FloatWave must start and end on the Float pose');
let raised = -Infinity;
for (let time = 0; time <= floatWave; time += 1 / 30) raised = Math.max(raised, sample('FloatWave', time).WristL.y);
check(raised > floatStart.Head.y, 'FloatWave must lift the hand above the head pivot');
// The floating window frames FLOATING_BOX (components/character-frame.ts): the standing figure must fit inside it.
const FRAME = new Box3(new Vector3(-2.9, -3, -1), new Vector3(1.7, 3.65, 2.75));
const reach = new Box3();
for (const name of ['Float', 'FloatWave']) {
  solo.stopAllAction();
  const action = solo.clipAction(clip(name)); action.setLoop(LoopOnce); action.clampWhenFinished = true; action.reset().play();
  for (let time = 0; time <= clip(name).duration + 1e-6; time += clip(name).duration / 40) {
    solo.setTime(time); scene.updateMatrixWorld(true);
    get('Hips').traverse((item) => { if (item.isMesh && item.visible) reach.union(new Box3().setFromObject(item, true)); });
  }
}
check(FRAME.containsBox(reach), `Floating figure reaches ${reach.min.toArray().map((v) => v.toFixed(2))} to ${reach.max.toArray().map((v) => v.toFixed(2))}, outside the floating frame`);
solo.stopAllAction();
Object.assign(bodyReport, { body, slip, floatStep, raised, rise: standing.Head.y - seated.Head.y, reach: [...reach.min.toArray(), ...reach.max.toArray()] });
}

console.log(JSON.stringify({ file, bytes: bytes.length, triangles, draws, neck, frames, waveDuration: clip('Wave').duration, restGap, worst, worstAt: at, swings, highest, ...bodyReport }, (key, value) => typeof value === 'number' ? +value.toFixed(4) : value, 2));
if (failures.length) { console.error(`FAILED\n- ${failures.join('\n- ')}`); process.exit(1); }
console.log('PASSED');
