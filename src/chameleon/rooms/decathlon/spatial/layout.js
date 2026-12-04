import {workshopBays} from '../circular.js';
export const entry = [0,1.70,8.7];
export const bounds = { x:8.45, z:10.3 };
export const stops = {
  overview:{ label:'Room overview', position:entry, target:[0,2.3,-3] },
  textile:{ label:'Textile Innovation Lab', position:[-4.05,1.70,2], target:[-3.42,1.73,-1.35] },
  gravel:{ label:'Gravel Engineering Lab', position:[4.15,1.70,2.25], target:[3.38,1.78,-1.4] },
  core:{ label:'Chameleon Core', position:[0,1.70,.15], target:[0,2.75,-3.1] },
  timeline:{ label:'Sports Evolution', position:[0,1.70,-6.65], target:[0,2.1,-10.25] },
  terrain:{ label:'Terrain simulator', position:[4.65,1.70,-3.7], target:[5.25,1.12,-7.15] },
  terrainApproach:{ label:'Approach terrain table', position:[5.35,1.70,-4.13], target:[5.35,1.02,-7.12] },
  circular:{ label:'Circular Sports Lab', position:[-4.75,1.70,-3.9], target:[-5.3,1.28,-7.25] },
};
export const workshopStops=Object.fromEntries(workshopBays.map(({id,title,x})=>[id,{label:title,position:[x,1.7,-4.66],target:[x,1.47,-7.1]}]));
const obstacles = [
  [-4.15,-1.3,2.3,1.55], [4.15,-1.3,2.45,1.55], [0,-3.3,1.55,1.52],
  [5.35,-7.12,2.02,1.52], [-4.74,-7.08,3.52,1.08],
  [-7.13,.72,.61,.51], [7.13,.72,.61,.51], [-7.45,5.1,.65,1.12], [7.45,5.1,.65,1.12],
];
const clearance = .29;

export function walkable(x,z) {
  return Math.abs(x)<bounds.x && Math.abs(z)<bounds.z &&
    !obstacles.some(([ox,oz,hx,hz]) => Math.abs(x-ox)<hx+clearance && Math.abs(z-oz)<hz+clearance);
}

export function clearSegment(a,b) {
  if(!walkable(a[0],a[2]) || !walkable(b[0],b[2])) return false;
  const dx=b[0]-a[0],dz=b[2]-a[2];
  function interval(start,delta,lo,hi) {
    if(!delta) return start>lo && start<hi ? [-Infinity,Infinity] : [Infinity,-Infinity];
    const near=(lo-start)/delta,far=(hi-start)/delta;
    return [Math.min(near,far),Math.max(near,far)];
  }
  return !obstacles.some(([x,z,hx,hz])=>{
    const [nearX,farX]=interval(a[0],dx,x-hx-clearance,x+hx+clearance);
    const [nearZ,farZ]=interval(a[2],dz,z-hz-clearance,z+hz+clearance);
    return Math.max(nearX,nearZ,0)<Math.min(farX,farZ,1);
  });
}
export function roomPath(start,end) {
  if(clearSegment(start,end)) return [end];
  const step=.25;
  const key=(x,z)=>x+':'+z;
  const queue=[];
  const visited=new Set();
  for(let x=Math.floor(start[0]/step)-3;x<=Math.ceil(start[0]/step)+3;x++) for(let z=Math.floor(start[2]/step)-3;z<=Math.ceil(start[2]/step)+3;z++) {
    const position=[x*step,start[1],z*step];
    if(Math.hypot(position[0]-start[0],position[2]-start[2])<=.8 && clearSegment(start,position)) {
      queue.push({x,z,position,parent:null});
      visited.add(key(x,z));
    }
  }
  let goal;
  for(let i=0;i<queue.length;i++) {
    const cell=queue[i];
    if(clearSegment(cell.position,end)) { goal=cell; break; }
    for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]) {
      const x=cell.x+dx,z=cell.z+dz,id=key(x,z),position=[x*step,start[1],z*step];
      if(visited.has(id) || !clearSegment(cell.position,position)) continue;
      visited.add(id);
      queue.push({x,z,position,parent:cell});
    }
  }
  if(!goal) return [];
  const route=[end];
  for(let node=goal;node;node=node.parent) route.unshift(node.position);
  const smooth=[];
  let last=start;
  for(let i=0;i<route.length;i++) {
    if(i===route.length-1 || !clearSegment(last,route[i+1])) {
      smooth.push(route[i]);
      last=route[i];
    }
  }
  return smooth;
}
