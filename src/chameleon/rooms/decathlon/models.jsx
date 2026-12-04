import React, { useLayoutEffect, useRef } from 'react';
import { CatmullRomCurve3, Matrix4, Path, Quaternion, Shape, Vector3 } from 'three';
import KnitPair from './spatial/KnitModel.jsx';

const rear = [-1.55,0,0], front = [1.55,0,0];
const crank = [-.33,-.13,0], seat = [-.63,1.02,0], head = [.95,1.14,0], headBase = [1.07,.65,0];
const frameColor = '#dfc7a6', dark = '#242930', alloy = '#b7c8e4';
const angles = Array.from({length:24}, (_, index) => index * Math.PI / 12);
const miniatureAngles=angles.filter((_,index)=>index%2===0);

export function Tube({ a,b,r,tip=r,color=frameColor }) {
  const v = new Vector3(...a);
  const axis = new Vector3(...b).sub(v);
  const rotation = new Quaternion().setFromUnitVectors(new Vector3(0,1,0),axis.clone().normalize());
  return <mesh position={v.addScaledVector(axis,.5)} quaternion={rotation}>
    <cylinderGeometry args={[tip,r,axis.length(),20]}/><meshPhysicalMaterial color={color} metalness={color===dark ? .24 : .56} roughness={.29} clearcoat={.4} clearcoatRoughness={.27}/>
  </mesh>;
}
function Ring({ r,w,color,position=[0,0,0],segments=64 }) {
  return <mesh position={position}><torusGeometry args={[r,w,9,segments]}/><meshStandardMaterial color={color} metalness={.3} roughness={.42}/></mesh>;
}
function Spokes({miniature=false}) {
  const spokeAngles=miniature ? miniatureAngles : angles;
  const instances=useRef(null);
  useLayoutEffect(()=>{
    const matrix=new Matrix4();
    const axis=new Vector3(0,1,0);
    const rotation=new Quaternion();
    const scale=new Vector3();
    spokeAngles.forEach((angle,index)=>{
      const a=new Vector3(.045*Math.cos(angle+.6),.045*Math.sin(angle+.6),index%2 ? .09 : -.09);
      const b=new Vector3(.82*Math.cos(angle),.82*Math.sin(angle),0);
      const direction=b.sub(a);
      scale.set(1,direction.length(),1);
      rotation.setFromUnitVectors(axis,direction.normalize());
      a.addScaledVector(direction,scale.y*.5);
      instances.current.setMatrixAt(index,matrix.compose(a,rotation,scale));
    });
    instances.current.instanceMatrix.needsUpdate=true;
    instances.current.computeBoundingSphere();
  },[spokeAngles]);
  return <instancedMesh ref={instances} args={[undefined,undefined,spokeAngles.length]}>
    <cylinderGeometry args={[.006,.006,1,7]}/><meshStandardMaterial color={alloy} metalness={.46} roughness={.35}/>
  </instancedMesh>;
}
const rotor = new Shape();
rotor.absarc(0,0,.173,0,Math.PI*2,false);
const rotorCenter = new Path();
rotorCenter.absarc(0,0,.054,0,Math.PI*2,true);
rotor.holes.push(rotorCenter);
for(let i=0;i<10;i++){
  const phase=i*Math.PI/5;
  const hole=new Path();
  hole.absarc(.132*Math.cos(phase),.132*Math.sin(phase),.017,0,Math.PI*2,true);
  rotor.holes.push(hole);
}
const rotorDepth={depth:.015,bevelEnabled:false,curveSegments:22};

function Knobs({radius, mode, at=[0,0,0], color}) {
  const mesh=useRef(null);
  const count=mode==='tire' ? 112 : 42;
  useLayoutEffect(()=>{
    const matrix=new Matrix4(),rotation=new Quaternion(),position=new Vector3(),scale=new Vector3(1,1,1);
    const axis=new Vector3(0,0,1);
    for(let i=0;i<count;i++){
      const angle=i*2*Math.PI/count;
      position.set(radius*Math.cos(angle),radius*Math.sin(angle),mode==='tire' ? (i%2 ? .025 : -.025) : 0);
      rotation.setFromAxisAngle(axis,angle+(mode==='tire' ? (i%2 ? .31 : -.31) : 0));
      mesh.current.setMatrixAt(i,matrix.compose(position,rotation,scale));
    }
    mesh.current.instanceMatrix.needsUpdate=true;
    mesh.current.computeBoundingSphere();
  },[count,mode,radius]);
  return <instancedMesh ref={mesh} position={at} args={[undefined,undefined,count]}>
    <boxGeometry args={mode==='tire' ? [.022,.034,.045] : [.025,.012,.019]}/>
    <meshStandardMaterial color={color} metalness={mode==='tire' ? .04 : .64} roughness={mode==='tire' ? .92 : .32}/>
  </instancedMesh>;
}
function CurvedPart({points,r,color=dark}) {
  const path=new CatmullRomCurve3(points.map(p=>new Vector3(...p)));
  return <mesh><tubeGeometry args={[path,30,r,12,false]}/>
    <meshPhysicalMaterial color={color} roughness={.37} metalness={.33} clearcoat={.3}/></mesh>;
}
export function Wheel({ at, point, miniature=false }) {
  return <group position={at}>
    <Ring r={.91} w={.074} color="#15191d" segments={miniature?36:64}/>{!miniature && <Knobs radius={.977} mode="tire" color="#242624"/>}<Ring r={.876} w={.02} position={[0,0,.065]} color="#ae8766"/>
    <Ring r={.837} w={.04} color={point==="wheels" ? "#42cee9" : "#343d48"}/><mesh position={[0,0,.094]}><extrudeGeometry args={[rotor,rotorDepth]}/><meshStandardMaterial color={point==="brakes" ? "#71edff" : alloy} metalness={.79} roughness={.31}/></mesh>
    <Tube a={[0,0,-.13]} b={[0,0,.13]} r={.06} color={alloy}/>
    <Spokes miniature={miniature}/>
  </group>;
}
function Bike({ exploded, point, finish=frameColor, miniature=false }) {
  const shift = exploded ? .35 : 0;
  const bar = [[1.13,1.38,0],[1.24,1.37,.26],[1.39,1.26,.29],[1.41,1.11,.28],[1.29,1.03,.27]];
  return <group>
    <Wheel at={[rear[0]-shift,0,0]} point={point} miniature={miniature}/><Wheel at={[front[0]+shift,0,0]} point={point} miniature={miniature}/>
    <Tube a={seat} b={head} r={.059} tip={.085} color={point==="frame" ? "#63e8ff" : finish}/><Tube a={seat} b={crank} r={.066} tip={.086} color={finish}/><Tube a={headBase} b={crank} r={.119} tip={.080} color={finish}/><Tube a={head} b={headBase} r={.091} tip={.111} color={finish}/>
    {[-.105,.105].map(z => <group key={z}>
      <Tube a={[rear[0],0,z]} b={seat} r={.034}/><Tube a={[rear[0],0,z]} b={[crank[0],crank[1],z]} r={.042}/>
      <CurvedPart points={[[1.04,.79,z],[1.20,.47,z*1.22],[1.42,.15,z*1.12],[front[0],0,z]]} r={.045}/>
    </group>)}
    <Tube a={seat} b={[-.76,1.33,0]} r={.043} color={dark}/>
    <mesh position={[-.77,1.39,0]} scale={[.23,.045,.13]}><sphereGeometry args={[1,20,10]}/><meshStandardMaterial color={dark}/></mesh>
    <Tube a={head} b={[.91,1.34,0]} r={.051} color={dark}/><Tube a={[.91,1.34,0]} b={bar[0]} r={.046} color={dark}/>
    {[-1,1].map(side => <group key={side} scale={[1,1,side]}>
      <CurvedPart points={bar} r={.033}/>
    </group>)}
    <group position={[0,0,shift]}>
      <Ring r={.211} w={.017} color={point==="drive" ? "#65e3f5" : alloy} position={[crank[0],crank[1],.16]}/><Knobs radius={.225} mode="gear" at={[crank[0],crank[1],.16]} color={point==="drive" ? "#65e3f5" : "#5c6972"}/>
      {[.064,.073,.082,.095,.106,.118].map((radius,i)=><Ring key={radius} r={radius} w={.008} color={alloy} position={[rear[0],0,.11+i*.016]}/>)}<mesh position={[-1.42,-.16,.16]}><boxGeometry args={[.106,.14,.10]}/><meshStandardMaterial color="#262b32" roughness={.46}/></mesh>
      <Tube a={[-1.55,.1,.16]} b={[-.3,.08,.16]} r={.012} color={alloy}/>
      <Tube a={[-1.55,-.1,.16]} b={[-.33,-.34,.16]} r={.012} color={alloy}/>
      <Tube a={[-.33,-.13,.17]} b={[-.46,-.37,.27]} r={.033} color={dark}/>
      <Tube a={[-.46,-.37,.23]} b={[-.46,-.37,.43]} r={.036} color={dark}/><mesh position={[-.46,-.38,.34]}><boxGeometry args={[.19,.045,.16]}/><meshStandardMaterial color={dark}/></mesh>
    </group>
  </group>;
}

export const positions = {
  cycle:{ frame:[.13,.92,.18], drive:[-.34,-.25,.24], brakes:[1.56,.17,.13], wheels:[-1.88,.46,.09] },
  textile:{ cuff:[.05,1.07,.54], heel:[-.32,-.45,.54], toe:[1.05,-.64,.54], sole:[.48,-.83,.48] },
};
export function ProductModel({ kind, exploded, point, finish, miniature }) {
  if (kind === 'cycle') return <Bike exploded={exploded} point={point} finish={finish} miniature={miniature}/>;
  if (kind !== 'textile') return null;
  return <KnitPair point={point} miniature={miniature}/>;
}
