import assert from 'node:assert/strict';
import {test} from 'node:test';
import {nearbyProduct} from '../src/rooms/decathlon/spatial/proximity.js';

const front = [0,0,-1];
test('proximity uses separate entry, interaction and departure thresholds', () => {
  const dismissed = new Set();
  assert.equal(nearbyProduct([4.15,1.7,3.32],front,null,dismissed),null);
  assert.equal(nearbyProduct([4.15,1.7,3.32],front,'gravel',dismissed).id,'gravel');
  assert.equal(nearbyProduct([4.15,1.7,2.6],front,null,dismissed).interactive,false);
  assert.equal(nearbyProduct([4.15,1.7,1.8],front,'gravel',dismissed).interactive,true);
  assert.equal(nearbyProduct([4.15,1.7,4],front,'gravel',dismissed),null);
});
test('dismissal lasts until departure and occluded or rear-facing stations stay hidden', () => {
  const dismissed = new Set(['textile']);
  assert.equal(nearbyProduct([-4.15,1.7,2.1],front,null,dismissed),null);
  nearbyProduct([-4.15,1.7,4.4],front,null,dismissed);
  assert.equal(nearbyProduct([-4.15,1.7,2.1],front,null,dismissed).id,'textile');
  assert.equal(nearbyProduct([-4.15,1.7,2.1],[0,0,1],null,dismissed),null);
  assert.equal(nearbyProduct([-4.15,1.7,-2.7],[0,0,1],null,dismissed),null);
});
