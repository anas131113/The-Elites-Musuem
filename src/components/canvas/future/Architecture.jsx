import { Text } from '@react-three/drei';
import { BoxGeometry, MeshStandardMaterial } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { inkMaterial } from '../nightMode';
import { palette, signageFont } from './materials';

const cube=new BoxGeometry();
const rounded = new Map();
const finishes = new Map();
function finish(color, surface) {
    if(!surface) return inkMaterial(color);
    const key=color+surface;
    if(!finishes.has(key)) {
        const material=new MeshStandardMaterial({color, emissive:color, emissiveIntensity:.42,
            metalness:surface==='metal'?.55:.14, roughness:surface==='metal'?.33:.69});
        material.defines.NO_NIGHT_2046='';
        finishes.set(key,material);
    }
    return finishes.get(key);
}
function roundedGeometry(size) {
    const key=size.join(':');
    if(!rounded.has(key)) rounded.set(key,new RoundedBoxGeometry(...size,2,Math.min(.12,...size.map(v=>v*.22))));
    return rounded.get(key);
}

export function Solid({ at, size, color=palette.titanium, rotation, bevel=false, surface }) {
    return <mesh position={at} rotation={rotation} scale={bevel?undefined:size} material={finish(color,surface)}
        geometry={bevel?roundedGeometry(size):cube} dispose={null}/>;
}

export function Halo({ radius, at, color = palette.titanium, tilt=[-Math.PI/2,0,0], thickness=.025 }) {
    return <mesh position={at} rotation={tilt} material={inkMaterial(color)}>
        <torusGeometry args={[radius,thickness,7,48]}/>
    </mesh>;
}

export function Wayfinding({ at,label,subtitle,rotation,size=.27,accent=palette.titanium }) {
    return <group position={at} rotation={rotation}>
        <Solid at={[0,0,-.03]} size={[Math.max(1.2,label.length*size*.83,subtitle.length*size*.31),size*2.6,.07]} color={palette.navy} bevel/>
        <Text font={signageFont} position={[0,size*.29,.019]} fontSize={size} material={inkMaterial(palette.white)} anchorX="center" anchorY="middle">{label}</Text>
        <Text font={signageFont} position={[0,-size*.58,.019]} fontSize={size*.46} material={inkMaterial(accent)} anchorX="center" anchorY="middle">{subtitle}</Text>
    </group>;
}
