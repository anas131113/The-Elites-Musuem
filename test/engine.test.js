import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { describeProduct, fitMatches, personalize } from '../src/rooms/decathlon/engine.js';

function fixture(name) {
  return JSON.parse(readFileSync(new URL('../src/rooms/decathlon/data/' + name + '.json',import.meta.url)));
}

test('sponsor categories resolve to different modules and hotspots', () => {
  const bike = describeProduct(fixture('velo'));
  const socks = describeProduct(fixture('chaussettes'));
  assert.deepEqual(bike.modules,['terrain','fit','workshop','specs']);
  assert.deepEqual(socks.modules,['fit','materials','care']);
  assert.match(bike.points.find(point => point.id === 'drive').technical,/SRAM APEX/i);
  assert.ok(socks.sizeLabels.includes('39/42'));
  assert.throws(() => describeProduct(null),/Invalid product/);
});

test('sizing preserves sponsor boundaries and avoids claiming unknown fits', () => {
  const bike = describeProduct(fixture('velo'));
  const socks = describeProduct(fixture('chaussettes'));
  assert.deepEqual(fitMatches(bike.ranges,173).map(x => x.label),['S','M']);
  assert.deepEqual(fitMatches(bike.ranges,211),[]);
  assert.deepEqual(fitMatches(socks.ranges,40).map(x => x.label),['39/42']);
  assert.deepEqual(fitMatches(socks.ranges,NaN),[]);
});

test('experience, priorities, activity and terrain change the output', () => {
  const bike = describeProduct(fixture('velo'));
  const beginner = personalize(bike,{level:'Beginner',priority:'Comfort',activity:'Gravel riding'},'urban');
  const expert = personalize(bike,{level:'Expert',priority:'Technical knowledge',activity:'Touring'},'distance');
  const circular = personalize(bike,{level:'Expert',priority:'Sustainability',activity:'Gravel riding'},'forest');
  assert.equal(beginner.modules[0],'fit');
  assert.equal(expert.modules[0],'specs');
  assert.equal(circular.modules[0],'workshop');
  assert.ok(beginner.recommendations.some(([title]) => title === 'Visibility lights'));
  assert.ok(expert.recommendations.some(([title]) => title === 'Frame bag'));
  assert.notEqual(beginner.text,expert.text);
});
