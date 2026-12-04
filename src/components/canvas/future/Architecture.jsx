import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBox, Text } from '@react-three/drei';
import { BoxGeometry, Matrix4 } from 'three';
import { inkMaterial } from '../nightMode';
import { palette, signageFont } from './materials';

const cube = new BoxGeometry();

export function Solid({ at, size, color = palette.titanium, rotation, children, bevel = false }) {
    const material = inkMaterial(color);
    if (bevel) return <RoundedBox position={at} args={size} radius={0.045} smoothness={2} rotation={rotation} material={material}>{children}</RoundedBox>;
    return <mesh position={at} scale={size} rotation={rotation} material={material} geometry={cube} />;
}

function Panels({ items, color }) {
    const matrices = useMemo(() => items.map(([x,y,z,w,h,d]) =>
        new Matrix4().makeScale(w,h,d).setPosition(x,y,z)), [items]);
    return <instancedMesh key={items.length} ref={(mesh) => {
        if (!mesh) return;
        matrices.forEach((matrix,index) => mesh.setMatrixAt(index,matrix));
        mesh.instanceMatrix.needsUpdate = true;
        mesh.computeBoundingSphere();
    }} args={[cube,inkMaterial(color),items.length]} />;
}

export function CorridorDeck({ start, end, width = 7, height = 3.5 }) {
    const center = (start + end) / 2;
    const length = start - end;
    const y = height / 2;
    const stations = useMemo(() => {
        const result = [];
        for (let z = Math.floor(start / 4) * 4; z > end; z -= 4) result.push(z);
        return result;
    }, [start, end]);
    if (length <= 0) return null;
    return <group>
        <Solid at={[0,-y-.06,center]} size={[width,.12,length]} color={palette.titanium} />
        <Solid at={[0,y+.06,center]} size={[width,.12,length]} color={palette.navy} />
        <Solid at={[0,-y+.003,center]} size={[2.75,.006,length]} color={palette.slate} />
        {[-1,1].map((side) => <group key={side}>
            <Solid at={[side*1.42,-y+.008,center]} size={[.035,.01,length]} color={palette.cyan}/>
            <Solid at={[side*(width/2-.22),y-.09,center]} size={[.42,.22,length]} color={palette.silver}/>
            <Solid at={[side*1.55,y-.014,center]} size={[.09,.026,length]} color={palette.white}/>
        </group>)}
        <Panels color={palette.silver} items={stations.map((z)=>[0,-y+.008,z,width,.012,.025])}/>
        <Panels color={palette.titanium} items={stations.map((z)=>[0,y-.09,z,width,.18,.14])}/>
        <Panels color={palette.white} items={stations.map((z)=>[0,y-.018,z-1.7,1.15,.025,2.65])}/>
    </group>;
}

export function WallPanel({ width }) {
    const bays = Math.max(1,Math.floor(width/1.5));
    const pitch = width / bays;
    return <group>
        <Solid at={[0,0,-.08]} size={[width,3.5,.16]} color={palette.navy}/>
        <Panels color={palette.titanium} items={Array.from({length:bays},(_,i)=>[
            -width/2+(i+.5)*pitch,.45,.025,Math.max(.03,pitch-.045),2.32,.09,
        ])}/>
        <Solid at={[0,-1.18,.045]} size={[width,.54,.10]} color={palette.slate}/>
        <Solid at={[0,-.87,.10]} size={[width,.035,.05]} color={palette.silver}/>
        <Solid at={[0,1.39,.105]} size={[width,.027,.034]} color={palette.cyan}/>
        <Panels color={palette.navy} items={Array.from({length:bays},(_,i)=>[
            -width/2+(i+.5)*pitch,-1.16,.11,pitch*.62,.17,.04,
        ])}/>
        <Panels color={palette.silver} items={Array.from({length:bays*3},(_,i)=>[
            -width/2+(Math.floor(i/3)+.5)*pitch,-1.20+i%3*.040,.135,pitch*.53,.012,.016,
        ])}/>
    </group>;
}

export function Gateway({ width, height, center = -.2, depth = .08, twin = false }) {
    const edge = width/2+.11;
    const signal = useRef();
    useFrame(({camera})=>{
        if (!signal.current) return;
        const position = signal.current.getWorldPosition(signal.current.userData.position ??= camera.position.clone());
        const close = camera.position.distanceToSquared(position) < 30;
        signal.current.scale.setScalar(close ? 1 : .58);
    });
    return <group position={[0,center,depth]}>
        {[-1,1].map((side)=><group key={side}>
            <Solid at={[side*edge,0,0]} size={[.19,height,.19]} bevel />
            <Solid at={[side*(edge-.055),.15,.10]} size={[.035,height*.66,.045]} color={palette.cyan}/>
        </group>)}
        <Solid at={[0,height/2+.08,0]} size={[width+.41,.24,.22]} bevel/>
        <Solid at={[0,height/2+.06,.125]} size={[width*.76,.045,.04]} color={palette.slate}/>
        <group ref={signal} position={[edge+.18,-.22,.15]}>
            <Solid at={[0,0,0]} size={[.19,.34,.10]} color={palette.navy} bevel/>
            <Solid at={[0,.052,.06]} size={[.10,.075,.025]} color={twin?palette.violet:palette.cyan}/>
        </group>
    </group>;
}

export function Wayfinding({ at, label, subtitle, rotation, size = .27 }) {
    return <group position={at} rotation={rotation}>
        <Solid at={[0,0,-.03]} size={[Math.max(1.2,label.length*size*.86,subtitle.length*size*.31),size*2.5,.07]} color={palette.navy} bevel/>
        <Text font={signageFont} position={[0,size*.29,.019]} fontSize={size} material={inkMaterial(palette.white)} anchorX="center" anchorY="middle">{label}</Text>
        <Text font={signageFont} position={[0,-size*.58,.019]} fontSize={size*.46} material={inkMaterial(palette.cyan)} anchorX="center" anchorY="middle">{subtitle}</Text>
    </group>;
}
