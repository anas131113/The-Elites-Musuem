import React from 'react';
import { Box, ContactShade, Sign } from './RoomEnvironment.jsx';
import { RoundedStone } from './GalleryMaterials.jsx';
import { Target } from './Installations.jsx';
import { ProductModel, Tube, Wheel } from '../models.jsx';
import { workshopBays, workshopDepth } from '../circular.js';

const metal='#a7b5c0', dark='#25374a', lime='#c9f681', orange='#ff924a';
const rack=[-.61,-.32,-.03,.26,.55];

function Bottle({at,color='#287c93',spray=false}) {
  return <group position={at}>
    <RoundedStone at={[0,.10,0]} size={[.105,.20,.073]} radius={.027} color={color} rough={.49}/>
    <Box at={[0,.10,.038]} size={[.087,.066,.004]} color="#ecf5ef" metal={0}/>
    <mesh position={[0,.215,0]}><cylinderGeometry args={[.021,.028,.05,16]}/><meshStandardMaterial color={dark}/></mesh>
    {spray ? <><Box at={[.025,.258,0]} size={[.106,.032,.044]} color={dark}/><Box at={[.047,.220,0]} size={[.014,.060,.018]} rotation={[0,0,-.36]} color={orange}/></> :
      <mesh position={[0,.259,0]}><cylinderGeometry args={[.007,.024,.07,16]}/><meshStandardMaterial color={orange}/></mesh>}
  </group>;
}
function Cloth({at,color='#5da8b0'}) {
  return <group position={at} rotation={[0,.16,0]}>
    {[0,.012,.024].map(y=><RoundedStone key={y} at={[0,y,0]} size={[.34,.018,.25]} radius={.008} color={color} rough={.96}/>)}
    {[-.12,-.08,-.04,0,.04,.08,.12].map(x=><Box key={x} at={[x,.034,0]} size={[.005,.003,.19]} color={color} rough={1}/>)}
  </group>;
}
function Tool({at,index}) {
  return <group position={at} rotation={[0,0,(index%2 ? .13 : -.1)]}>
    <Tube a={[0,-.22,0]} b={[0,.14,0]} r={.018} color={metal}/>
    {index%2 ? <>
      <Tube a={[0,.14,0]} b={[.083,.14,0]} r={.018} color={metal}/>
      <RoundedStone at={[0,-.17,0]} size={[.052,.15,.049]} radius={.02} color={orange}/>
    </> : <>
      <mesh position={[0,.14,0]}><torusGeometry args={[.046,.012,8,22,5.1]}/><meshStandardMaterial color={metal} metalness={.76}/></mesh>
      <mesh position={[0,-.217,0]}><torusGeometry args={[.032,.011,8,20]}/><meshStandardMaterial color={metal} metalness={.76}/></mesh>
    </>}
  </group>;
}
function Chain({step}) {
  return <group position={[-.21,1.03,.23]} rotation={[-Math.PI/2,0,0]}>
    {Array.from({length:24},(_,i)=>{
      const a=i*Math.PI/12;
      return <group key={i} position={[Math.cos(a)*.29,Math.sin(a)*.124,0]} rotation={[0,0,a+Math.PI/2]}>
        <Box at={[0,0,0]} size={[.071,.026,.021]} color={step ? '#a8b9c4' : '#726954'} metal={.8}/>
        <mesh><torusGeometry args={[.019,.006,6,10]}/><meshStandardMaterial color={metal} metalness={.8}/></mesh>
      </group>;
    })}
    {step>0 && <Box at={[step===1 ? -.22 : .21,.09,.05]} size={[.014,.24,.009]} color={lime} glow/>}
  </group>;
}
function SmallBike({at,scale=.30,finish}) {
  return <group position={at} scale={scale}><ProductModel miniature kind="cycle" finish={finish}/></group>;
}
function Recovery({step}) {
  return <group>
    {['RUBBER','METAL','TEXTILES'].map((label,i)=><group key={label} position={[(i-1)*.47,0,.16]}>
      <RoundedStone at={[0,.38,0]} size={[.41,.72,.53]} radius={.055} color={['#355873','#536b79','#568272'][i]}/>
      <Box at={[0,.74,0]} size={[.425,.06,.55]} color={step===i+1 ? lime : dark}/>
      <Box at={[0,.773,.02]} size={[.31,.006,.19]} color="#15232d"/>
      <Sign at={[0,.47,.273]} width={.37} height={.13} title={label} color={lime}/>
    </group>)}
    <group position={[-.52,1.33,-.25]} rotation={[0,.12,0]}>
      {[0,.075].map(z=><mesh key={z} position={[0,0,z]}><torusGeometry args={[.26,.041,11,48]}/><meshStandardMaterial color="#23282c" roughness={.92}/></mesh>)}
    </group>
    {[0,1,2].map(i=><Tube key={i} a={[-.12+i*.09,1.01,.04]} b={[.08+i*.09,1.29,-.22]} r={.036} color={metal}/>)}
    <Box at={[.32,.987,-.22]} size={[.82,.048,1.00]} color={metal} metal={.57}/>
    <Tube a={[-.52,1.52,-.66]} b={[-.52,1.52,-.15]} r={.025} color={metal}/>
    <Cloth at={[.44,1.02,.06]} color="#8ab3a8"/>
    <group position={[.49,1.15,-.21]} scale={.15}><ProductModel miniature kind="textile"/></group>
  </group>;
}

export default function CircularWorkshop({stage,step=0,act,productKind}) {
  const textile=productKind==="textile";
  return <group position={[0,0,workshopDepth]}>
    <ContactShade at={[-4.7,.011,0]} width={7.5} depth={3.25}/>
    <RoundedStone at={[-4.74,.05,-.05]} size={[7.02,.1,2.13]} radius={.035} color="#526d7c"/>
    <Box at={[-4.73,.104,.98]} size={[6.95,.012,.038]} color="#7bd8db" glow/>
    <RoundedStone at={[-4.74,2.60,-.88]} size={[7.02,.43,.29]} radius={.09} color="#1d3550"/>
    <Sign at={[-4.74,2.60,-.71]} width={5.65} height={.37} title="REPAIR & SECOND LIFE" sub="DECATHLON WORKSHOP 2046" color={lime}/>
    {workshopBays.map(({id,x,title,color},i)=>{
      const active=stage===i;
      const mark=active ? step : 0;
      const open=()=>act(id,'circular',i);
      return <group key={id} position={[x,0,0]}>
        <Box at={[0,1.42,-.77]} size={[1.68,2.65,.12]} color="#2a4457" metal={.43}/>
        <Box at={[0,2.32,-.52]} size={[1.66,.13,.55]} color={metal} metal={.65}/>
        <Box at={[0,2.241,-.405]} size={[1.51,.018,.14]} color={active ? color : '#ebf6ff'} glow/>
        <Sign at={[0,2.12,-.69]} width={1.61} height={.26} title={title.toUpperCase()} color={color}/>
        {i!==3 && <>
          <RoundedStone at={[0,.91,.01]} size={[1.60,.15,1.28]} radius={.06} color="#b5c4cb" metal={.46}/>
          <Box at={[0,.83,.63]} size={[1.5,.028,.026]} color={active ? color : '#6b8aa0'} glow={active}/>
          {[-.70,.70].map(side=><Box key={side} at={[side,.45,-.05]} size={[.09,.82,1.1]} color={dark}/>)}
          <RoundedStone at={[-.49,.43,-.05]} size={[.41,.63,.9]} radius={.048} color="#476279"/>
          {[.26,.43,.6].map(y=><Box key={y} at={[-.49,y,.408]} size={[.18,.024,.037]} color={metal}/>)}
        </>}
        {i===0 && <>
          <Box at={[0,1.59,-.65]} size={[1.36,.76,.045]} color="#617787" metal={.48}/>
          {rack.map((px,j)=><Tool key={px} at={[px,1.65,-.56]} index={j}/>)}
          <Chain step={textile ? 0 : mark}/>{textile && <group position={[-.32,1.19,.44]} scale={.17}><ProductModel miniature kind="textile" point={mark===2?"heel":mark===3?"cuff":undefined}/></group>}<Bottle at={[.59,1,.26]}/><Bottle at={[.43,1,-.07]} color="#e6a360" spray/>
          <Cloth at={[.49,1.005,.45]}/>
          <Box at={[-.47,1.025,-.23]} size={[.43,.045,.13]} color="#bc783f"/>
          {Array.from({length:10},(_,j)=><Box key={j} at={[-.65+j*.037,1.061,-.23]} size={[.014,.04,.11]} color="#403c39"/>)}
        </>}
        {i===1 && <>
          <Tube a={[-.55,.97,-.26]} b={[-.55,1.83,-.26]} r={.048} color={metal}/>
          <Tube a={[-.55,1.8,-.26]} b={[-.10,1.8,-.10]} r={.053} color={orange}/>
          <RoundedStone at={[-.10,1.80,-.10]} size={[.15,.12,.14]} radius={.03} color={mark===3 ? lime : dark}/>
          <SmallBike at={[-.03,1.47,-.18]} scale={.29}/>{textile && <group position={[-.15,1.17,.37]} scale={.14}><ProductModel miniature kind="textile" point={["","cuff","heel","toe"][mark]}/></group>}
          <group position={[.47,1.22,.22]} scale={.21}><Wheel miniature at={[0,0,0]} point={!textile && mark===1?'wheels':!textile && mark===2?'brakes':undefined}/></group>
          <RoundedStone at={[-.28,1.018,.39]} size={[.36,.052,.21]} radius={.02} color={orange}/>
          {[0,1,2].map(j=><group key={j} position={[-.5+j*.14,1.045,.24]} rotation={[-Math.PI/2,0,0]} scale={.49}><Tool at={[0,0,0]} index={j}/></group>)}
        </>}
        {i===2 && <>
          <Box at={[0,1.43,.55]} size={[.018,.93,.024]} color={metal}/>
          <Box at={[0,1.31,-.20]} size={[1.49,.068,.51]} color={metal} metal={.65}/>
          {[-.64,.64].map(x=><Box key={x} at={[x,1.14,-.46]} size={[.048,.29,.12]} color={metal}/>)}
          <mesh position={[0,1.44,-.02]}><boxGeometry args={[.012,.95,1.07]}/><meshPhysicalMaterial color="#c3e9f4" transparent opacity={.18} roughness={.14} depthWrite={false}/></mesh>
          {textile ? <group position={[-.38,1.55,-.17]} scale={.23}><ProductModel miniature kind="textile" point={mark===1?"heel":undefined}/></group> : <SmallBike at={[-.37,1.49,-.21]} scale={.145} finish="#76684e"/>}
          {textile ? <group position={[.37,1.55,-.17]} scale={.23}><ProductModel miniature kind="textile" point={mark===2?"toe":undefined}/></group> : <SmallBike at={[.37,1.49,-.21]} scale={.145} finish="#e5c9a0"/>}
          <Sign at={[-.38,1.20,.42]} width={.69} height={.20} title="BEFORE" sub="USED · ILLUSTRATIVE" color="#ffc184"/>
          <Sign at={[.38,1.20,.42]} width={.69} height={.20} title="AFTER" sub="SERVICED · ILLUSTRATIVE" color={lime}/>
          <Box at={[mark===1 ? -.39 : .39,1.348,.025]} size={[.64,.014,.26]} color={mark ? lime : '#596f77'} glow={Boolean(mark)}/>
        </>}
        {i===3 && <Recovery step={textile && mark ? 3 : mark}/>}
        <Target at={[0,1.35,.34]} size={[1.59,1.20,.77]} action={open} label={title}/>
      </group>;
    })}
  </group>;
}