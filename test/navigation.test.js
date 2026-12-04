import { test } from 'node:test';
import assert from 'node:assert/strict';
import { roomPath, stops, walkable } from '../src/rooms/decathlon/spatial/layout.js';

test('guided routes connect all stations without crossing physical obstructions',()=>{
  for(const origin of Object.values(stops))for(const destination of Object.values(stops)) {
    const path=roomPath(origin.position,destination.position);
    assert.ok(path.length,origin.label+' to '+destination.label);
    assert.deepEqual(path.at(-1),destination.position);
    let previous=origin.position;
    for(const next of path) {
      for(let i=0;i<=100;i++) {
        const t=i/100;
        assert.ok(walkable(previous[0]+(next[0]-previous[0])*t,previous[2]+(next[2]-previous[2])*t));
      }
      previous=next;
    }
  }
  assert.equal(walkable(0,-3.3),false);
  assert.equal(walkable(9,0),false);
});
