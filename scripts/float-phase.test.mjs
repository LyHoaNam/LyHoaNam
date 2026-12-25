// Run: node --test scripts/float-phase.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nextPhase, settled } from '../components/float-phase.ts';

const input = (changes = {}) => ({ lost: false, atTop: false, reducedMotion: false, jumped: false, drawerOpen: false, ...changes });

test('leaves when the character is lost from view', () => {
  assert.equal(nextPhase('seated', input({ lost: true })), 'leaving');
  assert.equal(nextPhase('seated', input()), 'seated');
});

test('a jump or reduced motion goes straight to floating', () => {
  assert.equal(nextPhase('seated', input({ lost: true, jumped: true })), 'floating');
  assert.equal(nextPhase('seated', input({ lost: true, reducedMotion: true })), 'floating');
});

test('comes back when the character is in view again', () => {
  assert.equal(nextPhase('floating', input()), 'returning');
  assert.equal(nextPhase('floating', input({ lost: true })), 'floating');
  assert.equal(nextPhase('floating', input({ reducedMotion: true })), 'seated');
});

test('reverses mid-flight', () => {
  assert.equal(nextPhase('leaving', input()), 'returning');
  assert.equal(nextPhase('returning', input({ lost: true })), 'leaving');
  assert.equal(nextPhase('leaving', input({ lost: true })), 'leaving');
  assert.equal(nextPhase('returning', input()), 'returning');
});

test('top of page always returns', () => {
  for (const phase of ['leaving', 'floating']) assert.equal(nextPhase(phase, input({ atTop: true, lost: true })), 'returning');
  assert.equal(nextPhase('returning', input({ atTop: true, lost: true })), 'returning');
  assert.equal(nextPhase('seated', input({ atTop: true, lost: true })), 'seated');
  assert.equal(nextPhase('floating', input({ atTop: true, lost: true, reducedMotion: true })), 'seated');
});

test('the skills drawer never changes the phase', () => {
  for (const phase of ['seated', 'leaving', 'floating', 'returning']) {
    for (const lost of [true, false]) assert.equal(nextPhase(phase, input({ lost, drawerOpen: true })), nextPhase(phase, input({ lost })));
  }
});

test('a finished move settles', () => {
  assert.equal(settled('leaving'), 'floating');
  assert.equal(settled('returning'), 'seated');
  assert.equal(settled('floating'), 'floating');
  assert.equal(settled('seated'), 'seated');
});
