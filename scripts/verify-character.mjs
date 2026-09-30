import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { AnimationMixer, Vector3 } from 'three';
const bytes = readFileSync(new URL('../public/models/developer.glb', import.meta.url));
const json = JSON.parse(bytes.subarray(20, 20 + bytes.readUInt32LE(12)));
assert.equal(bytes.readUInt32LE(0), 0x46546c67);
assert.deepEqual(json.animations.map(a => a.name).sort(), ['Idle', 'Wave']);
assert(!json.cameras?.length && !json.extensions?.KHR_lights_punctual);
assert(!json.images?.some(image => image.uri), 'External textures must be bundled');
const asset = await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '');
assert(asset.scene.getObjectByName('LaptopScreenAnchor'));
let weightedVertices = 0;
asset.scene.traverse(mesh => {
  if (!mesh.isSkinnedMesh) return;
  const weights = mesh.geometry.attributes.skinWeight;
  for (let i = 0; i < weights.count; i++) {
    const sum = weights.getX(i) + weights.getY(i) + weights.getZ(i) + weights.getW(i);
    assert(Math.abs(sum - 1) < .001, `Unnormalized vertex ${i} on ${mesh.name}: ${sum}`);
    weightedVertices++;
  }
});
const mixer = new AnimationMixer(asset.scene);
const wave = asset.animations.find(clip => clip.name === 'Wave');
const hand = asset.scene.getObjectByName('WristL');
assert(hand, 'Left wrist bone is required');
const action = mixer.clipAction(wave).play();
const pose = time => { mixer.setTime(time); asset.scene.updateMatrixWorld(true); return hand.getWorldPosition(new Vector3()); };
const rest = pose(0), raised = pose(1.3), end = pose(wave.duration - .001);
assert(raised.y > rest.y + 1, 'Wave must lift the hand');
assert(end.distanceTo(rest) < .02, 'Wave must return to rest');
assert(raised.x < -1.2, 'Raised hand must clear the head');
console.log(JSON.stringify({ bytes: bytes.length, triangles: json.meshes.reduce((n,m) => n+m.primitives.reduce((n,p)=>n+json.accessors[p.indices].count/3,0),0), primitives: json.meshes.reduce((n,m)=>n+m.primitives.length,0), weightedVertices, waveDuration: wave.duration, clips: json.animations.map(a=>a.name) }, null, 2));
mixer.stopAllAction(); mixer.uncacheRoot(asset.scene);
