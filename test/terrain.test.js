import assert from 'node:assert/strict';
import {test} from 'node:test';
import {dimensions,height,route,settings,terrainDetails} from '../src/rooms/decathlon/spatial/terrain/topography.js';
import {nearbyProduct} from '../src/rooms/decathlon/spatial/proximity.js';

test('each terrain route closes, stays inside the display and follows its surface',()=>{
  for(const id of Object.keys(settings)){
    const a=route(id,0),b=route(id,1),ys=[];
    assert.ok(Math.hypot(...a.map((value,i)=>value-b[i]))<1e-8);
    for(let i=0;i<300;i++){
      const [x,y,z]=route(id,i/300);
      assert.ok(Math.abs(x)<dimensions[0]/2-.16 && Math.abs(z)<dimensions[1]/2-.16);
      assert.ok(Math.abs(y-height(id,x,z)-.012)<1e-8);
      ys.push(y);
    }
    if(id==='distance')assert.ok(Math.max(...ys)-Math.min(...ys)>.20);
    assert.notEqual(terrainDetails(id,'Beginner'),terrainDetails(id,'Expert'));
  }
});

test('the simulator offers its own proximity tablet and clears it on departure',()=>{
  const dismissed=new Set();
  assert.equal(nearbyProduct([5.35,1.7,-4.13],[0,0,-1],null,dismissed)?.id,'terrain');
  assert.equal(nearbyProduct([5.35,1.7,-1],[0,0,-1],'terrain',dismissed),null);
});
