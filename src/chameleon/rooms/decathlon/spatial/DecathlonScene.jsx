import React, { useEffect, useRef, useState } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { renderingProfile } from '../../../core/rendering.js';
import SpatialReadout from './SpatialReadout.jsx';
import RoomNavigation from './RoomNavigation.jsx';
import RoomEnvironment from './RoomEnvironment.jsx';
import { ChameleonCore, EvolutionWall, ProductStation } from './Installations.jsx';
import TerrainInspection from './terrain/Inspection.jsx';
import {riderTracker} from './terrain/Cyclist.jsx';
import { TerrainTable } from './TerrainModels.jsx';
import CircularWorkshop from './CircularWorkshop.jsx';
import { entry } from './layout.js';


function ContextMonitor({onContextLoss}) {
  const gl=useThree(state=>state.gl);
  useEffect(()=>{
    const lost=()=>onContextLoss?.();
    gl.domElement.addEventListener('webglcontextlost',lost);
    return ()=>gl.domElement.removeEventListener('webglcontextlost',lost);
  },[gl,onContextLoss]);
  return null;
}

function AmbientRefresh({motion,quality}) {
  const invalidate=useThree(state=>state.invalidate);
  useEffect(()=>{
    if(motion)return;
    let timer;
    function sync(){
      clearInterval(timer);
      if(!document.hidden)timer=setInterval(invalidate,quality==='low'?67:42);
    }
    sync();
    document.addEventListener('visibilitychange',sync);
    return ()=>{clearInterval(timer);document.removeEventListener('visibilitychange',sync);};
  },[motion,quality,invalidate]);
  return null;
}
/** Mount as a child of the host React Three Fiber Canvas. */
export function DecathlonScene({
  active=true,initialCameraPosition=entry,preferences={},onInteract=()=>{},
  onContextLoss,productKind,terrainInspection=false,simulation={},point='',
  profile='Beginner',technical=false,terrain='gravel',lifecycle=0,workshopStep=0,archiveYear=2,exploded=false,
  command=null,direction:externalDirection,blocked=false,initialOrientation,controls:externalControls,onNearby,onLockChange,onLockError,
}) {
  const localDirection=useRef(null);
  const localControls=useRef({dismissed:new Set()});
  const direction=externalDirection ?? localDirection;
  const controls=externalControls ?? localControls.current;
  const motion=Boolean(preferences.motion);
  const tracker=useRef(null);
  if(!tracker.current) tracker.current=riderTracker();
  const color=productKind==='textile' ? '#b785ff' : productKind==='cycle' ? '#00d9ff' : '#c5f542';
  if(!active)return null;
  return <>
    <AmbientRefresh motion={motion} quality={preferences.quality}/>
    <ContextMonitor onContextLoss={onContextLoss}/>
    <RoomEnvironment accent={color} motion={motion} productKind={productKind} quality={preferences.quality}/>
    <ProductStation kind="textile" accent="#dfb5ff" active={productKind==='textile'} point={point} act={onInteract} motion={motion} technical={technical}/>
    <ProductStation kind="cycle" accent="#57e4ff" active={productKind==='cycle'} point={point} act={onInteract} motion={motion} technical={technical} exploded={exploded}/>
    <ChameleonCore accent={color} profile={profile} motion={motion} action={()=>onInteract('core','profile')}/>
    <EvolutionWall act={onInteract} selected={archiveYear}/>
    <TerrainTable terrain={terrain} motion={motion} act={onInteract} simulation={simulation} quality={preferences.quality} tracker={tracker.current}/>
    <CircularWorkshop productKind={productKind} stage={lifecycle} step={workshopStep} act={onInteract}/>
    <RoomNavigation active={active} initialPosition={initialCameraPosition} blocked={blocked} suspended={terrainInspection}
      reducedMotion={motion} command={command} direction={direction} controls={controls}
      initialOrientation={initialOrientation} onLockChange={onLockChange} onLockError={onLockError} onInteract={onInteract} sensitivity={preferences.sensitivity}/>
    {terrainInspection && <TerrainInspection view={simulation.view} reset={simulation.reset} motion={motion} tracker={tracker.current}/>}
    <SpatialReadout controls={controls} onNearby={onNearby} blocked={blocked}/>
  </>;
}

export default function StandaloneScene(props) {
  const profile=renderingProfile();
  const [software,setSoftware]=useState(false);
  const automatic=props.preferences?.quality==='auto' || !props.preferences?.quality;
  const low=props.preferences?.quality==='low' || (automatic && software);
  const preferences={...props.preferences,quality:low?'low':'standard'};
  return <Canvas camera={{position:entry,fov:59,near:.08,far:55}} dpr={automatic && software ? .82 : low ? 1 : profile.dpr}
    onCreated={({gl})=>{
      const ctx=gl.getContext();
      const debug=ctx.getExtension('WEBGL_debug_renderer_info');
      if(debug)setSoftware(/swiftshader|llvmpipe|software renderer/i.test(ctx.getParameter(debug.UNMASKED_RENDERER_WEBGL)));
    }}
    frameloop="demand" gl={{antialias:profile.antialias,alpha:false}}
    aria-label="Interactive Chameleon Lab interior">
    <DecathlonScene {...props} preferences={preferences}/>
  </Canvas>;
}
