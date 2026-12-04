import React from 'react';
import { Box } from './RoomEnvironment.jsx';
import { RoundedStone } from './GalleryMaterials.jsx';
import { ProductModel, Tube, Wheel } from '../models.jsx';

export default function ArchiveArtifact({index}) {
  if(index===0)return <group>
    <RoundedStone at={[-.42,.28,0]} size={[.32,.62,.11]} radius={.05} color="#e7ebed"/>
    <Box at={[-.42,.42,.061]} size={[.25,.24,.008]} color="#55757e"/>
    <mesh position={[-.42,.12,.065]}><circleGeometry args={[.10,30]}/><meshBasicMaterial color="#718397"/></mesh>
    <RoundedStone at={[.32,.13,0]} size={[.34,.18,.18]} radius={.063} color="#e3e7e5"/>
    <Box at={[.32,.13,.093]} size={[.24,.11,.006]} color="#c97955"/>
  </group>;
  if(index===1)return <group>
    <group position={[0,.29,0]} scale={.33}><Wheel miniature at={[0,0,0]}/></group>
    <Box at={[.48,.15,.08]} size={[.27,.29,.028]} rotation={[0,0,-.13]} color="#eacc83"/>
  </group>;
  if(index===2)return <group>
    <group position={[-.23,.30,0]} scale={.22}><ProductModel miniature kind="cycle"/></group>
    <group position={[.61,.31,.10]} scale={.24}><ProductModel miniature kind="textile"/></group>
  </group>;
  if(index===3)return <group>
    <RoundedStone at={[0,.30,.02]} size={[.68,.57,.09]} radius={.065} color="#546c80"/>
    <Box at={[0,.31,.074]} size={[.54,.40,.01]} color="#203248"/>
    {[.22,.31,.40].map(y=><Box key={y} at={[.05,y,.081]} size={[.29,.021,.006]} color="#b1f188" glow/>)}
    <Tube a={[-.48,.04,.07]} b={[-.43,.48,.07]} r={.037} color="#c3b7ae"/>
  </group>;
  return <group position={[0,.27,.03]} rotation={[.26,0,0]}>
    {[-.23,0,.23].map((x,i)=><group key={x} position={[x,0,0]}>
      <RoundedStone at={[0,0,0]} size={[.21,.48,.11]} radius={.05} color={['#77bdbe','#a49ccc','#e2b187'][i]} rough={.82}/>
      {[-.15,-.07,.01,.09,.17].map(y=><Box key={y} at={[0,y,.059]} size={[.16,.017,.014]} color="#e2eff1"/>)}
    </group>)}
  </group>;
}