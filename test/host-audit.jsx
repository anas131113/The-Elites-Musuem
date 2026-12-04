import React, {useEffect, useState} from 'react';
import {createRoot} from 'react-dom/client';
import {Canvas, useThree} from '@react-three/fiber';
import {DecathlonScene} from '../src/rooms/decathlon/spatial/DecathlonScene.jsx';

const entry=[0,1.7,8.7];
const preferences={motion:true,quality:'low'};
function HostCamera({active}){
  const camera=useThree(state=>state.camera);
  const invalidate=useThree(state=>state.invalidate);
  useEffect(()=>{
    if(active){
      document.body.dataset.cameraOwner='decathlon-ready';
      return;
    }
    camera.position.set(2.2,3.4,7);
    camera.lookAt(0,1,0);
    document.body.dataset.cameraOwner='host';
    invalidate();
  },[active,camera,invalidate]);
  return null;
}
function TestMuseum(){
  const [active,setActive]=useState(false);
  return <>
    <button onClick={()=>setActive(true)}>Mount Decathlon</button>
    <button onClick={()=>setActive(false)}>Unmount Decathlon</button>
    <div style={{width:900,height:580}}><Canvas frameloop="demand">
      <HostCamera active={active}/>
      <DecathlonScene active={active} initialCameraPosition={entry} preferences={preferences}
        onLockChange={locked=>{document.body.dataset.cameraOwner=locked?'decathlon':'available';}}/>
    </Canvas></div>
  </>;
}
createRoot(document.getElementById('root')).render(<TestMuseum/>);
