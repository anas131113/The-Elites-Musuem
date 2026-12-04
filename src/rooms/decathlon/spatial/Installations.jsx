import React, { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Color } from 'three';
import ArchiveArtifact from './ArchiveArtifacts.jsx';
import { RoundedStone } from './GalleryMaterials.jsx';
import { ProductModel, positions } from '../models.jsx';
import { Box, ContactShade, Disk, LightRing, Sign, palette } from './RoomEnvironment.jsx';

export function Target({at=[0,0,0],size,action,label,children,precise=false}) {
  const canvas=useThree(state=>state.gl.domElement);
  const signal=useRef(null);
  const hover=event=>{
    event.stopPropagation();
    canvas.style.cursor='pointer';
    if(signal.current)signal.current.visible=true;
  };
  const leave=()=>{
    canvas.style.cursor='';
    if(signal.current)signal.current.visible=false;
  };
  useEffect(()=>()=>{canvas.style.cursor='';},[canvas]);
  return <group position={at}>
    <group ref={signal} visible={false}><LightRing at={[0,-size[1]/2+.018,0]} radius={Math.max(.18,size[0]*.52)} color={palette.lime}/></group>
    <mesh name={label} userData={{exhibitAction:action,precise}} onPointerOver={hover} onPointerOut={leave} onClick={event=>{
      event.stopPropagation();
      if(event.delta<6) action();
    }}>
      <boxGeometry args={size}/><meshBasicMaterial transparent opacity={0} depthWrite={false}/>
    </mesh>
    {children}
  </group>;
}

function Terminal({at,title,sub,accent,action}) {
  return <group position={at}>
    <Box at={[0,.2,0]} size={[.95,.4,.75]} color="#3b4e73"/>
    <Box at={[0,.62,-.09]} size={[.26,.88,.29]} color="#a6b9d8" rotation={[-.14,0,0]}/>
    <Box at={[0,1.13,0]} size={[1.12,.62,.15]} color="#26385b" rotation={[-.24,0,0]}/>
    <Sign at={[0,1.14,.08]} rotation={[-.24,0,0]} width={1.04} height={.53} title={title} sub={sub} color={accent}/>
    <Target at={[0,1.06,.14]} size={[1.15,.71,.31]} action={action} label={title}/>
  </group>;
}

function Specimen({textile,active,accent,motion,action}) {
  const drum=useRef(null);
  useFrame((_,dt)=>{
    if(active && !motion && drum.current)drum.current.rotation.z+=dt*.36;
  });
  return <group position={[textile?-1.26:1.28,1.41,-.82]}>
    <mesh rotation={[0,0,Math.PI/2]}><cylinderGeometry args={[.48,.48,.105,48]}/>
      <meshStandardMaterial color="#9daec8" metalness={.57} roughness={.32}/></mesh>
    <Target at={[0,0,.32]} size={[.95,.95,.4]} action={action} label={textile ? "Knit sample" : "Geometry station"}/>
    <group ref={drum} position={[0,0,.16]}>
      {Array.from({length:9},(_,i)=><mesh key={i} rotation={[0,.13*i,.42*i]} position={[0,0,.008*i]}>
        {textile ? <torusGeometry args={[.15+i*.038,.014,6,40]}/> : <torusGeometry args={[.15+i*.034,.012,5,12]}/>}
        <meshBasicMaterial color={i%3 ? accent : palette.orange}/>
      </mesh>)}
    </group>
  </group>;
}

function FrameGeometry() {
  return <group position={[0,0,.08]}>
    <Box at={[0,-.01,0]} size={[3.1,.018,.018]} glow color="#7df5ff"/>
    <Box at={[-1.55,.37,0]} size={[.023,.77,.021]} glow color="#7df5ff"/>
    <Box at={[1.55,.37,0]} size={[.023,.77,.021]} glow color="#7df5ff"/>
    <Box at={[.16,.96,0]} size={[1.71,.022,.019]} rotation={[0,0,.077]} glow color="#c5f542"/>
  </group>;
}
export function ProductStation({kind,active,point,accent,act,exploded,motion,technical}) {
  const textile=kind==='textile';
  const x=textile ? -4.15 : 4.15;
  const z=-1.3;
  const id=textile ? 'textile' : 'gravel';
  const button=(panel,detail)=>()=>act(id,panel,detail);
  return <group position={[x,0,z]}>
    <ContactShade at={[0,.014,0]} width={5.8} depth={4.7}/>
    <RoundedStone at={[0,.16,0]} size={[4.6,.32,2.98]} radius={.145} color={textile ? '#e4dad6' : '#bec9d2'}/>
    <Disk at={[0,.32,-.12]} radius={1.39} height={.34} color={textile?'#7451a2':'#4a629b'}/>
    <LightRing at={[0,.50,-.12]} radius={1.34} color={active ? accent : textile ? '#c4a7f8' : '#a4c4e5'}/>
    <mesh rotation={[-Math.PI/2,0,0]} position={[0,.498,-.12]} scale={[1,.65,1]}>
      <circleGeometry args={[1.27,48]}/><meshBasicMaterial color="#253352" transparent opacity={.24} depthWrite={false}/>
    </mesh>
    <RoundedStone at={[0,1.78,-1.42]} size={[4.55,3.35,.18]} radius={.085} color={active ? (textile ? '#826479' : '#33567c') : (textile ? '#927b87' : '#526880')} metal={.34}/>
    {[-2.21,2.21].map(side=><Box key={side} at={[side,1.78,-1.27]} size={[.055,3.15,.08]} color={accent} glow={active}/>)}
    <Sign at={[0,3.01,-1.32]} width={4.18} height={.65}
      title={textile ? 'TEXTILE INNOVATION' : 'GRAVEL ENGINEERING'}
      sub={textile ? 'ARTENGO RS 100  /  COMFORT & KNIT' : 'VAN RYSEL GRVL AF  /  MIXED SURFACES'} color={accent}/>
    <Sign at={[0,.95,-1.32]} width={4.1} height={.39}
      title={active ? (technical ? 'TECHNICAL ARCHIVE' : textile ? 'CUSHIONING ZONES' : 'FRAME & COMPONENTS') : 'SELECT EXHIBIT'}
      sub="REPRESENTATIVE MODEL  /  CLICK TO INSPECT" color={accent}/>
    <group position={[0,textile ? 1.38 : 1.36,0]} scale={textile ? .88 : .83}>
      <ProductModel kind={kind} exploded={!textile && exploded} point={active ? point : undefined}/>
      {!textile && active && point==="frame" && <FrameGeometry/>}
      <Target at={[0,.22,0]} size={textile ? [2.8,2.55,.9] : [4.95,2.5,.45]} action={button('product')} label={textile ? 'Sports socks' : 'Gravel bicycle'}/>
      {Object.entries(positions[kind]).map(([key,p])=><group position={[p[0],p[1],p[2]+.24]} key={key}>
        <mesh><sphereGeometry args={[point===key && active ? .088 : .061,12,8]}/><meshBasicMaterial color={point===key && active ? palette.lime : accent}/></mesh>
        <Target precise size={[.39,.36,.29]} action={button('component',key)} label={key}/>
      </group>)}
    </group>
    <Specimen textile={textile} active={active} accent={accent} motion={motion} action={button(textile ? "materials" : "component",textile ? undefined : "frame")}/>
    <Terminal at={[textile?-2.98:2.98,0,2.02]} title="SIZE GUIDE" sub="OPEN FIT TERMINAL" accent={accent} action={button('fit')}/>
    <Sign at={[0,.59,1.51]} width={2.68} height={.33} title={textile ? 'RS 100' : 'GRVL AF'}
      sub={textile ? 'SPORT SOCKS' : 'GRAVEL BICYCLE'} color={accent}/>
  </group>;
}

export function ChameleonCore({accent,profile,motion,action}) {
  const rotor=useRef(null);
  const surface=useRef(null);
  const color=useRef(new Color());
  useFrame((_,dt)=>{
    if(!rotor.current || !surface.current)return;
    if(!motion)rotor.current.rotation.y+=dt*(profile==='Expert' ? .52 : .26);
    const desired=color.current.set(accent);
    surface.current.color.lerp(desired,motion ? 1 : 1-Math.exp(-5*dt));
    surface.current.emissive.copy(surface.current.color);
  });
  return <group position={[0,0,-3.3]}>
    <ContactShade at={[0,.014,0]} width={4.3} depth={4.3}/>
    <Disk at={[0,.16,0]} radius={1.51} height={.32} color="#536d9f"/>
    <Disk at={[0,.34,0]} radius={1.28} height={.10} color="#c5d8e9"/>
    <LightRing at={[0,.397,0]} radius={1.2} color={accent}/>
    <LightRing at={[0,.01,0]} radius={1.72} color={accent}/>
    <group position={[0,2.13,0]} ref={rotor}>
      <mesh><icosahedronGeometry args={[.66,2]}/><meshStandardMaterial ref={surface} color="#00d9ff" emissive="#00d9ff" emissiveIntensity={.38} metalness={.37} roughness={.27} flatShading/></mesh>
      <mesh><icosahedronGeometry args={[.76,2]}/><meshBasicMaterial color="#f1f8ff" wireframe transparent opacity={.26}/></mesh>
      {[.33,1.04,1.8].map((tilt,i)=><mesh key={tilt} rotation={[tilt,.7*i,.3*i]}>
        <torusGeometry args={[.88+i*.17,i===1?.022:.034,8,66]}/><meshBasicMaterial color={i===1?palette.orange:accent}/>
      </mesh>)}
    </group>
    <Box at={[0,4.43,0]} size={[.13,1.28,.13]} color="#e6f4ff" glow/>
    <Sign at={[0,.76,1.45]} width={2.58} height={.52} title="CHAMELEON CORE" sub={profile.toUpperCase()+'  /  SET VISITOR PROFILE'} color={accent}/>
    <Target at={[0,1.6,0]} size={[2.87,2.82,3.02]} action={action} label="Chameleon Core"/>
  </group>;
}

const yearMarks=[['2006','SHOE SENSOR TRACKS PACE'],['2022','FIRST GRAVEL WORLDS · VENETO'],['2026','GRAVEL BIKE AND TENNIS KNIT'],['2036','FICTION · REPAIR PASSPORT'],['2046','FICTION · ADAPTIVE KNIT']];

export function EvolutionWall({act,selected}) {
  return <group position={[0,0,-10.48]}>
    <Box at={[0,2.2,.035]} size={[16.7,2.23,.20]} color="#546eaa"/>
    <Box at={[0,1.49,.19]} size={[16.05,.035,.07]} color="#00d9ff" glow/>
    {yearMarks.map(([year,sub],i)=>{
      const x=(i-2)*3.13;
      const color=i===selected ? '#c5f542' : i>2 ? '#f3bdff' : '#adf4ff';
      return <group key={year} position={[x,2.26,.19]}>
        <Box at={[0,0,-.025]} size={[2.89,1.58,.22]} color="#b8c6d9"/>
        <Box at={[0,.08,.13]} size={[2.72,1.22,.055]} color="#1b2f43"/>
        <Box at={[0,-.31,.42]} size={[2.65,.07,.64]} color="#b3c5cd" metal={.65}/>
        <group position={[0,-.25,.49]}><ArchiveArtifact index={i}/></group>
        <Sign at={[0,-.58,.50]} width={2.60} height={.32} title={year} sub={sub} color={color}/>
        <Target at={[0,0,.12]} size={[2.72,1.4,.90]} action={()=>act('timeline','timeline',i)} label={year}/>
      </group>;
    })}
    <Sign at={[0,.84,.15]} width={5.05} height={.48} title="SPORTS EVOLUTION" sub="CHOOSE AN ARCHIVE YEAR" color={palette.cyan}/>
  </group>;
}
