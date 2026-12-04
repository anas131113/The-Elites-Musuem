import {test} from 'node:test';
import assert from 'node:assert/strict';
import {workshopAdvice,workshopBays,workshopSteps} from '../src/rooms/decathlon/circular.js';
import {roomPath,stops,walkable,workshopStops} from '../src/rooms/decathlon/spatial/layout.js';
import {nearbyProduct} from '../src/rooms/decathlon/spatial/proximity.js';

test('all workshop bays are reachable and provide their own proximity target',()=>{
  for(const [index,{id,x}] of workshopBays.entries()){
    const bay=workshopStops[id];
    assert.ok(walkable(bay.position[0],bay.position[2]));
    assert.ok(roomPath(stops.circular.position,bay.position).length);
    assert.equal(nearbyProduct([x,1.7,-4.66],[0,0,-1],null,new Set()).workshopIndex,index);
    assert.equal(walkable(x,-7),false);
  }
});
test('every workshop bay adapts instructions and demonstrations to textile equipment',()=>{
  for(let i=0;i<workshopBays.length;i++){
    assert.notEqual(workshopAdvice({kind:'textile'},{level:'Expert'},i),workshopAdvice({kind:'textile'},{level:'Beginner'},i));
    assert.doesNotMatch(workshopAdvice({kind:'textile'},{level:'Expert'},i),/chain|brakes|axle|rotor/);
    assert.notDeepEqual(workshopSteps({kind:'textile'},i),workshopSteps({kind:'cycle'},i));
  }
});