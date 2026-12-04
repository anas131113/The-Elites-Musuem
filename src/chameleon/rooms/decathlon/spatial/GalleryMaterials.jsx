import React, { useEffect, useMemo } from 'react';
import { useThree } from '@react-three/fiber';
import { CanvasTexture, PMREMGenerator, RepeatWrapping, SRGBColorSpace, Shape } from 'three';
import { RoomEnvironment as StudioEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export function StudioReflections({enabled}) {
  const {scene, gl, invalidate} = useThree();
  useEffect(() => {
    if (!enabled) return;
    const previous = scene.environment;
    const previousIntensity = scene.environmentIntensity;
    const studio = new StudioEnvironment();
    const pmrem = new PMREMGenerator(gl);
    const map = pmrem.fromScene(studio, .06, .1, 80);
    scene.environment = map.texture;
    scene.environmentIntensity = .52;
    studio.dispose(); pmrem.dispose(); invalidate();
    return () => {
      if (scene.environment === map.texture) {
        scene.environment = previous;
        scene.environmentIntensity = previousIntensity;
      }
      map.dispose();
    };
  }, [enabled, gl, scene, invalidate]);
  return null;
}

export function RoundedStone({at, size, color, radius=.12, metal=.13, rough=.33, rotation}) {
  const [w,h,d] = size;
  const geometry = useMemo(() => new RoundedBoxGeometry(w,h,d,3,radius), [w,h,d,radius]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return <mesh position={at} rotation={rotation} geometry={geometry} castShadow receiveShadow>
    <meshPhysicalMaterial color={color} metalness={metal} roughness={rough} clearcoat={.24} clearcoatRoughness={.32}/>
  </mesh>;
}

const curve = new Shape()
  .moveTo(-8.8,3.7).quadraticCurveTo(-8.8,5.39,-7.2,5.39)
  .lineTo(7.2,5.39).quadraticCurveTo(8.8,5.39,8.8,3.7)
  .lineTo(8.5,3.7).quadraticCurveTo(8.5,5.06,7.2,5.06)
  .lineTo(-7.2,5.06).quadraticCurveTo(-8.5,5.06,-8.5,3.7).closePath();
const extrusion = {steps:1,depth:.26,bevelEnabled:true,bevelThickness:.035,bevelSize:.035,bevelSegments:2,curveSegments:20};

export function Cove({z}) {
  return <mesh position={[0,0,z]}><extrudeGeometry args={[curve,extrusion]}/>
    <meshStandardMaterial color="#e5dfd6" metalness={.3} roughness={.36}/>
  </mesh>;
}

function terrazzo() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#aaa89f'; ctx.fillRect(0,0,256,256);
  let seed = 217;
  const rand = () => ((seed = (Math.imul(1664525,seed)+1013904223) >>> 0) / 4294967296);
  for (let i = 0; i < 5700; i++) {
    const tone = 130 + Math.floor(rand()*72);
    ctx.fillStyle = 'rgba('+tone+','+tone+','+(tone-4)+',.34)';
    const s = rand() > .97 ? 2.8 : 1.05;
    ctx.fillRect(rand()*256,rand()*256,s,s*.74);
  }
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.wrapS = map.wrapT = RepeatWrapping;
  map.repeat.set(9, 11);
  map.anisotropy = 4;
  return map;
}

export function GalleryFloor() {
  const map = useMemo(terrazzo, []);
  useEffect(() => () => map.dispose(), [map]);
  return <mesh rotation={[-Math.PI/2,0,0]} receiveShadow>
    <planeGeometry args={[18,22]}/>
    <meshPhysicalMaterial color="#dedbd4" map={map} roughness={.3} metalness={.08} clearcoat={.38}
      clearcoatRoughness={.29} bumpMap={map} bumpScale={.014}/>
  </mesh>;
}

export function GlassFin({at, rotation}) {
  return <group position={at} rotation={rotation}>
    <mesh position={[0,1.14,0]} renderOrder={3}><boxGeometry args={[.026,1.95,1.22]}/>
      <meshPhysicalMaterial color="#b9ddf1" transparent opacity={.19} roughness={.13} metalness={.16}
        clearcoat={1} depthWrite={false}/>
    </mesh>
    <RoundedStone at={[0,.12,0]} size={[.13,.20,1.27]} radius={.035} color="#7a8490" metal={.65}/>
    <RoundedStone at={[0,2.12,0]} size={[.042,.055,1.24]} radius={.015} color="#c4dbe3" metal={.65}/>
  </group>;
}
