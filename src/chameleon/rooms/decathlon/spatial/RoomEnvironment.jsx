import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { CanvasTexture, Color, SRGBColorSpace } from 'three';

import { Cove, GalleryFloor, GlassFin, RoundedStone, StudioReflections } from "./GalleryMaterials.jsx";

export const palette={ice:'#edf7ff',silver:'#b8c6d9',blue:'#3643ba',cyan:'#00d9ff',orange:'#ff7139',lime:'#c5f542',violet:'#a855f7',indigo:'#151b46'};

export function Box({at,size,color='#edf7ff',metal=.22,rough=.45,glow=false,rotation,children}) {
  return <mesh position={at} rotation={rotation}>
    <boxGeometry args={size}/>
    {glow ? <meshBasicMaterial color={color}/> : <meshStandardMaterial color={color} metalness={metal} roughness={rough}/>}
    {children}
  </mesh>;
}

export function Disk({at,radius,height,color,metal=.38}) {
  return <mesh position={at}><cylinderGeometry args={[radius,radius,height,56]}/>
    <meshStandardMaterial color={color} metalness={metal} roughness={.32}/></mesh>;
}

export function LightRing({at,radius,color,thickness=.023}) {
  return <mesh position={at} rotation={[-Math.PI/2,0,0]}>
    <torusGeometry args={[radius,thickness,8,72]}/><meshBasicMaterial color={color}/>
  </mesh>;
}

export function Sign({at,rotation,width=2,height=.65,title,sub,color='#00d9ff',dark=true}) {
  const texture=useMemo(()=>{
    const canvas=document.createElement('canvas');
    canvas.width=1024;canvas.height=384;
    const ctx=canvas.getContext('2d');
    ctx.fillStyle=dark ? '#121d39' : '#f2f7fc';ctx.fillRect(0,0,1024,384);
    ctx.fillStyle=color;ctx.fillRect(0,0,16,384);
    ctx.globalAlpha=.28;ctx.fillRect(56,84,910,2);ctx.fillRect(56,310,910,2);ctx.globalAlpha=1;
    ctx.fillStyle=dark ? '#f3f8ff' : '#132149';
    ctx.font='bold 113px system-ui';ctx.fillText(title,57,232,895);
    ctx.fillStyle=dark ? color : '#34436a';ctx.font='600 35px system-ui';
    if(sub)ctx.fillText(sub,60,290,890);
    const map=new CanvasTexture(canvas);
    map.colorSpace=SRGBColorSpace;map.anisotropy=4;
    return map;
  },[title,sub,color,dark]);
  useEffect(()=>()=>texture.dispose(),[texture]);
  return <mesh position={at} rotation={rotation}><planeGeometry args={[width,height]}/>
    <meshBasicMaterial map={texture} toneMapped={false}/></mesh>;
}

function ArchitectureWall({side}) {
  const angle=side*Math.PI/2;
  const x=side*8.88;
  return <group>
    <Box at={[x,2.8,0]} size={[.24,5.6,22]} color="#cbd6e6"/>
    {[-7.55,-3.73,.1,3.93,7.76].map((z,i)=><group key={z}>
      <Box at={[x-side*.23,2.86,z]} size={[.22,4.68,3.69]} color={i%2 ? '#e8f0fb' : '#aebcda'}/>
      <Box at={[x-side*.37,2.9,z-1.66]} size={[.2,4.66,.085]} color="#6276a1"/>
      <Box at={[x-side*.42,4.92,z]} size={[.12,.07,3.4]} color={i%2 ? '#00d9ff' : '#ecf7ff'} glow/>
      {i%2===0 && <Box at={[x-side*.39,1.39,z]} size={[.18,1.28,3.11]} color={side<0 ? '#7756b4' : '#355fc2'}/>}
    </group>)}
    <Box at={[x-side*.4,.32,0]} size={[.72,.52,22]} color="#3c4e78"/>
    <Sign at={[x-side*.37,3.75,4.25]} rotation={[0,-angle,0]} width={3.12} height={1.0}
      title={side<0 ? 'MATERIALS' : 'ENGINEERING'} sub={side<0 ? 'ARTENGO / TEXTILE RESEARCH' : 'VAN RYSEL / GRAVEL RESEARCH'} color={side<0 ? '#e9c4ff' : '#72e8ff'}/>
  </group>;
}

function CeilingRibbon({side,accent,active}) {
  const x=side*4.2;
  return <group position={[x,4.75,-.65]}>
    <mesh rotation={[-Math.PI/2,0,0]} scale={[1.28,1.00,1]}>
      <torusGeometry args={[1.52,.095,9,60]}/><meshStandardMaterial color="#9baed0" metalness={.58} roughness={.32}/>
    </mesh>
    <mesh position={[0,-.078,0]} rotation={[-Math.PI/2,0,0]} scale={[1.24,1,1]}>
      <torusGeometry args={[1.50,.021,7,64]}/><meshBasicMaterial color={active ? accent : '#edf7ff'}/>
    </mesh>
    <mesh rotation={[-Math.PI/2,0,0]} scale={[1.22,.99,1]}>
      <circleGeometry args={[1.43,59]}/><meshStandardMaterial color={accent} transparent opacity={active ? .18 : .08} depthWrite={false} metalness={.45}/>
    </mesh>
    {[-.75,.75].map(z=><Box key={z} at={[0,.25,z]} size={[.045,.54,.045]} color="#7085ae"/>)}
  </group>;
}

export function ContactShade({at,width,depth}) {
  const texture=useMemo(()=>{
    const canvas=document.createElement('canvas');
    canvas.width=128;canvas.height=128;
    const context=canvas.getContext('2d');
    const fade=context.createRadialGradient(64,64,9,64,64,64);
    fade.addColorStop(0,'rgba(20,26,63,.57)');fade.addColorStop(.57,'rgba(24,34,77,.30)');fade.addColorStop(1,'rgba(32,45,85,0)');
    context.fillStyle=fade;context.fillRect(0,0,128,128);
    return new CanvasTexture(canvas);
  },[]);
  useEffect(()=>()=>texture.dispose(),[texture]);
  return <mesh position={at} rotation={[-Math.PI/2,0,0]} renderOrder={1}><planeGeometry args={[width,depth]}/>
    <meshBasicMaterial map={texture} transparent depthWrite={false}/></mesh>;
}
export default function RoomEnvironment({accent,motion,productKind,quality}) {
  const tint=useRef(null);
  const lamp=useRef(null);
  const target=useMemo(()=>new Color(accent),[accent]);
  const invalidate=useThree(state=>state.invalidate);
  useEffect(()=>{invalidate();},[target,invalidate]);
  useFrame((_,dt)=>{
    if(!tint.current || !lamp.current)return;
    if(motion) {tint.current.color.copy(target);lamp.current.color.copy(target);return;}
    const difference=Math.abs(tint.current.color.r-target.r)+Math.abs(tint.current.color.g-target.g)+Math.abs(tint.current.color.b-target.b);
    if(difference<.001)return;
    tint.current.color.lerp(target,1-Math.exp(-4*dt));
    lamp.current.color.copy(tint.current.color);
    invalidate();
  });
  return <>
    <color attach="background" args={['#becde9']}/>
    <StudioReflections enabled={quality!=="low"}/>
    <ambientLight intensity={.19}/>
    <hemisphereLight args={['#f3f9ff','#8f8b87',.8]}/>
    <directionalLight color="#f4f8ff" position={[0,6,3]} intensity={1.7}/>
    <pointLight ref={lamp} position={[0,3.85,-3]} color="#b1e7ff" intensity={31} distance={12}/>
    <pointLight position={[-5,3.0,-1]} color="#ffc3a4" intensity={22} distance={8}/>
    <pointLight position={[5,3,-2]} color="#7bbdff" intensity={22} distance={8}/>
    <GalleryFloor/>
    <Sign at={[0,.018,3.28]} rotation={[-Math.PI/2,0,0]} width={2.52} height={.61}
      title="←  WORKSHOP     TERRAIN  →" sub="SPORTS EVOLUTION AHEAD" color="#63a7b7"/>
    {[-1.45,1.45].map(x=><group key={x}>
      <Box at={[x,.017,1.37]} size={[.18,.034,16.3]} color="#465980"/>
      <Box at={[x,.037,1.37]} size={[.041,.008,16.3]} color={x<0 ? '#eac8ff' : palette.cyan} glow/>
    </group>)}
    <Box at={[0,5.62,0]} size={[18,.34,22]} color="#6b747e" metal={.36}/>
    {[-8.6,-5.65,-2.7,.25,3.2,6.15,9.1].map(z=><group key={z}>
      <Cove z={z}/>
      <Box at={[0,5.1,z]} size={[14.0,.025,.15]} color="#edf7ff" glow/>
      {[-1,1].map(side=><group key={side}>
        <Box at={[side*5.15,5.07,z]} size={[3.48,.05,.31]} color={side<0 ? '#fed9c9' : '#97eaff'} glow/>
      </group>)}
    </group>)}
    <mesh position={[0,5.12,-3.2]} rotation={[-Math.PI/2,0,0]}>
      <torusGeometry args={[2.3,.14,10,80]}/><meshBasicMaterial ref={tint} color="#b1e7ff"/>
    </mesh>
    <CeilingRibbon side={-1} accent="#e0abff" active={productKind==="textile"}/><CeilingRibbon side={1} accent="#00d9ff" active={productKind==="cycle"}/>
    <GlassFin at={[-6.28,0,-2.02]}/><GlassFin at={[6.28,0,-2.02]}/>
    <ArchitectureWall side={-1}/><ArchitectureWall side={1}/>
    <Box at={[0,2.75,-10.94]} size={[18,5.5,.24]} color="#26334b"/>
    <Box at={[0,2.75,10.94]} size={[18,5.5,.24]} color="#c7d6e8"/>
    <RoundedStone at={[0,4.29,-10.68]} size={[17.40,1.68,.24]} color="#313c82" radius={.20}/>
    <Sign at={[0,4.24,-10.53]} width={9.6} height={1.32} title="CHAMELEON LAB" sub="2046  /  THE FUTURE OF SPORT ADAPTS TO YOU." color="#c5f542"/>
    <Sign at={[0,3.34,10.77]} rotation={[0,Math.PI,0]} width={7.4} height={1.6} title="DECATHLON" sub="CHAMELEON LAB  /  2046" color="#00d9ff"/>
    {[-7.45,7.45].map(x=><group key={x}>
      <RoundedStone at={[x,.26,5.1]} size={[1.15,.51,2.05]} color="#4c596a" radius={.18} metal={.42}/>
      <RoundedStone at={[x,.57,5.1]} size={[1.30,.20,2.22]} color={x<0 ? '#977376' : '#3b5880'} radius={.095} rough={.72}/>
      <Box at={[x,.31,5.1]} size={[1.24,.05,2.2]} color="#f3f8ff" glow/>
    </group>)}
  </>;
}
