import React from 'react';
import {Box,ContactShade,Sign} from './RoomEnvironment.jsx';
import {RoundedStone} from './GalleryMaterials.jsx';
import {Target} from './Installations.jsx';
import {terrains} from '../engine.js';
import Landscape from './terrain/Landscape.jsx';
import Cyclist from './terrain/Cyclist.jsx';
import {settings,table} from './terrain/topography.js';

const ids=Object.keys(terrains), names=['Urban','Gravel','Forest','Distance'];
export function TerrainTable({terrain,motion,act,simulation,quality,tracker}){
  const accent=settings[terrain].accent;
  return <group position={[table[0],0,table[2]]}>
    <ContactShade at={[0,.012,0]} width={4.7} depth={3.45}/>
    <RoundedStone at={[0,.10,0]} size={[3.64,.19,2.35]} radius={.087} color="#557081" metal={.58}/>
    <RoundedStone at={[0,.32,0]} size={[3.50,.43,2.23]} radius={.16} color="#233f73" metal={.29}/>
    <RoundedStone at={[0,.57,0]} size={[4.08,.22,2.80]} radius={.103} color="#e7eef1" metal={.25}/>
    <Box at={[0,.49,1.403]} size={[3.86,.018,.01]} color="#83e9ff" glow/>
    <Box at={[0,.19,1.18]} size={[3.37,.022,.024]} color="#83e9ff" glow/>
    <group position={[0,table[1],0]}>
      <Landscape id={terrain} quality={quality} visibility={simulation.visibility}/>
      <Cyclist id={terrain} simulation={simulation} motion={motion} tracker={tracker}/>
    </group>
    <Sign at={[0,.38,1.415]} width={3.79} height={.17} title="SMART TERRAIN EXPERIENCE" sub="GRAVEL ENGINEERING · ILLUSTRATIVE SIMULATION" color={accent}/>
    {ids.map((id,i)=><group key={id} position={[(i-1.5)*.92,.687,1.309]}>
      <Sign at={[0,0,.025]} rotation={[-.80,0,0]} width={.81} height={.15} title={names[i]} color={id===terrain ? accent : '#dceaff'}/>
      <Target at={[0,.020,.029]} size={[.82,.15,.16]} action={()=>act('terrain','terrain',id)} label={names[i]}/>
    </group>)}
    <Target at={[0,.92,.89]} size={[3.6,.44,.64]} action={()=>act('terrain','terrain')} label="Terrain simulator"/>
  </group>;
}