import React,{useRef} from 'react';
import {useFrame} from '@react-three/fiber';
import {Vector3} from 'three';
import {Tube} from '../../models.jsx';
import {route,table} from './topography.js';

function Wheel({at,tireRef}){
  return <group ref={tireRef} position={[at,0,0]}>
    <mesh><torusGeometry args={[.056,.005,8,28]}/><meshStandardMaterial color="#1b2328" roughness={.83}/></mesh>
    <mesh><torusGeometry args={[.049,.0026,6,26]}/><meshStandardMaterial color="#9eafbf" metalness={.65}/></mesh>
    {Array.from({length:6},(_,i)=>{
      const angle=i*Math.PI/3;
      return <Tube key={i} a={[0,0,0]} b={[Math.sin(angle)*.05,Math.cos(angle)*.05,0]} r={.0008} color="#8d9ba7"/>;
    })}
  </group>;
}
export default function Cyclist({id,simulation,motion,tracker}){
  const root=useRef(null),front=useRef(null),rear=useRef(null),crank=useRef(null);
  const legs=useRef([]);
  const progress=useRef({t:.09,key:null,spin:0});
  const navy='#203646',bronze='#f6b66d';
  useFrame((_,raw)=>{
    if(!root.current)return;
    const p=progress.current;
    const key=id+':'+(simulation.restart??0);
    if(p.key!==key){p.key=key;p.t=.09;p.spin=0;}
    const old=route(id,p.t);
    if(simulation.playing && !motion)p.t=(p.t+Math.min(raw,.16)*.083*(simulation.speed??1))%1;
    const a=route(id,p.t),b=route(id,p.t+.003);
    root.current.position.set(a[0],a[1]+.061,a[2]);
    root.current.rotation.set(0,-Math.atan2(b[2]-a[2],b[0]-a[0]),Math.atan2(b[1]-a[1],Math.hypot(b[0]-a[0],b[2]-a[2])),'YXZ');
    p.spin-=Math.hypot(a[0]-old[0],a[1]-old[1],a[2]-old[2])/.061;
    const spin=p.spin;
    front.current.rotation.z=rear.current.rotation.z=spin;
    crank.current.rotation.z=spin*.35;
    for(const [index,side] of [-1,1].entries()){
      const angle=spin*.35+index*Math.PI;
      const foot=[-.012+Math.cos(angle)*.015,.010+Math.sin(angle)*.015,side*.012];
      const knee=[.003+Math.cos(angle)*.010,.049+Math.sin(angle)*.012,side*.013];
      const hip=[-.034,.079,side*.010];
      poseLimb(legs.current[index*2],hip,knee);
      poseLimb(legs.current[index*2+1],knee,foot);
    }
    tracker.current.set(a[0]+table[0],a[1]+table[1]+.10,a[2]+table[2]);
  });
  return <group ref={root} position={[0,.13,0]}>
    <Wheel at={-.080} tireRef={rear}/><Wheel at={.080} tireRef={front}/>
    <Tube a={[-.08,0,0]} b={[-.029,.054,0]} r={.0035} color={bronze}/>
    <Tube a={[-.08,0,0]} b={[-.012,.004,0]} r={.0035} color={bronze}/>
    <Tube a={[-.029,.054,0]} b={[.053,.060,0]} r={.004} color={bronze}/>
    <Tube a={[-.029,.054,0]} b={[-.012,.004,0]} r={.004} color={bronze}/>
    <Tube a={[-.012,.004,0]} b={[.053,.060,0]} r={.004} color={bronze}/>
    <Tube a={[.053,.060,0]} b={[.08,0,0]} r={.004} color={navy}/>
    <Tube a={[.053,.060,0]} b={[.060,.080,0]} r={.003} color={navy}/>
    <Tube a={[.060,.080,-.020]} b={[.060,.080,.020]} r={.003} color={navy}/>
    <Tube a={[-.029,.054,0]} b={[-.037,.076,0]} r={.003} color={navy}/>
    <group ref={crank} position={[-.012,.004,0]}>
      <Tube a={[-.016,0,0]} b={[.016,0,0]} r={.002} color="#bac7cb"/>
    </group>
    <Tube a={[-.035,.078,0]} b={[.023,.129,0]} r={.014} color="#ef7750"/>
    <Tube a={[.018,.126,.010]} b={[.060,.081,.017]} r={.006} color="#c39a72"/>
    <Tube a={[.018,.126,-.010]} b={[.060,.081,-.017]} r={.006} color="#c39a72"/>
    {[0,1,2,3].map(i=><mesh key={i} ref={node=>{legs.current[i]=node;}}>
      <cylinderGeometry args={[.006,.007,1,8]}/><meshStandardMaterial color={navy} roughness={.87}/>
    </mesh>)}
    <mesh position={[.038,.141,0]} scale={[1.2,.91,1]}><sphereGeometry args={[.014,12,8]}/><meshStandardMaterial color="#eef5e6" roughness={.6}/></mesh>
  </group>;
}
const limbAxis=new Vector3(0,1,0),limbStart=new Vector3(),limbDirection=new Vector3();
function poseLimb(mesh,a,b){
  limbStart.set(...a);
  limbDirection.set(...b).sub(limbStart);
  mesh.scale.y=limbDirection.length();
  mesh.position.copy(limbStart).addScaledVector(limbDirection,.5);
  mesh.quaternion.setFromUnitVectors(limbAxis,limbDirection.normalize());
}
export function riderTracker(){return {current:new Vector3(...table)};}
