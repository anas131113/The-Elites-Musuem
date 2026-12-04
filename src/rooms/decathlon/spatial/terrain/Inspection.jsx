import {useLayoutEffect,useRef} from 'react';
import {useFrame,useThree} from '@react-three/fiber';
import {Vector3} from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {table} from './topography.js';

const center=new Vector3(table[0],table[1]+.12,table[2]);
const poses={overview:[3.47,3.27,-4.42],top:[5.35,4.76,-7.08],side:[7.99,1.89,-4.82],follow:[3.69,2.64,-4.65]};
export default function TerrainInspection({view,reset,motion,tracker}){
  const {camera,gl,invalidate}=useThree();
  const width=useThree(state=>state.size.width);
  const height=useThree(state=>state.size.height);
  const control=useRef(null),transition=useRef(null);
  const aim=useRef(new Vector3()),destination=useRef(new Vector3());
  const chase=useRef(new Vector3());

  useLayoutEffect(()=>{
    const position=camera.position.clone(),orientation=camera.quaternion.clone(),oldOffset=camera.filmOffset,oldFov=camera.fov;
    const orbit=new OrbitControls(camera,gl.domElement);
    orbit.enabled=false;orbit.enablePan=false;orbit.enableDamping=!motion;orbit.dampingFactor=.17;
    orbit.minDistance=2.3;orbit.maxDistance=5.5;
    orbit.minAzimuthAngle=-.86;orbit.maxAzimuthAngle=.87;
    orbit.minPolarAngle=.009;orbit.maxPolarAngle=1.22;
    orbit.addEventListener('change',invalidate);
    control.current=orbit;
    aim.current.copy(center);
    return ()=>{
      orbit.removeEventListener('change',invalidate);orbit.dispose();control.current=null;
      camera.position.copy(position);camera.quaternion.copy(orientation);camera.updateMatrixWorld();
      camera.filmOffset=oldOffset;camera.fov=oldFov;camera.updateProjectionMatrix();
      invalidate();
    };
  },[camera,gl,invalidate,motion]);
  useLayoutEffect(()=>{
    camera.filmOffset=width>=1000 ? -6.2 : 0;
    camera.fov=Math.min(90,Math.max(59,59/Math.max(.66,width/height)));
    camera.updateProjectionMatrix();
    invalidate();
  },[camera,width,height,invalidate,motion]);
  useLayoutEffect(()=>{
    const orbit=control.current;
    if(!orbit)return;
    orbit.enabled=false;
    destination.current.set(...(poses[view]??poses.overview));
    transition.current={start:camera.position.clone(),look:camera.getWorldDirection(new Vector3()).multiplyScalar(3.5).add(camera.position),elapsed:0};
    invalidate();
  },[camera,view,reset,invalidate,motion]);
  useFrame((_,dt)=>{
    const orbit=control.current;
    if(!orbit)return;
    const moving=transition.current;
    const focus=view==='follow'?tracker.current:center;
    if(moving){
      moving.elapsed+=Math.min(dt,.12);
      const t=motion?1:Math.min(1,moving.elapsed/.67);
      const eased=t*t*(3-2*t);
      camera.position.lerpVectors(moving.start,destination.current,eased);
      aim.current.lerpVectors(moving.look,focus,eased);
      camera.lookAt(aim.current);
      if(t===1){
        transition.current=null;orbit.target.copy(aim.current);orbit.enabled=view!=='follow';
      }
      invalidate();
    } else if(view==='follow'){
      const rate=motion?1:1-Math.exp(-5*dt);
      chase.current.set(poses.follow[0]+(focus.x-center.x)*.35,poses.follow[1]+(focus.y-center.y)*.28,
        poses.follow[2]+(focus.z-center.z)*.25);
      camera.position.lerp(chase.current,rate);
      aim.current.lerp(focus,rate);
      camera.lookAt(aim.current);
    } else if(orbit.enabled)orbit.update();
  });
  return null;
}
