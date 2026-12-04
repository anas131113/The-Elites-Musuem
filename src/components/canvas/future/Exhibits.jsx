import { useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Text } from '@react-three/drei';
import { MeshStandardMaterial, Vector3 } from 'three';
import { inkMaterial } from '../nightMode';
import { Solid } from './Architecture';
import { palette as p, signageFont } from './materials';
import { prefersReducedMotion } from '../../../config/theme2046';

const brushedTitanium = new MeshStandardMaterial({
    color: p.titanium, roughness: .42, metalness: .40, emissive: p.slate, emissiveIntensity: .65,
    defines: { NO_NIGHT_2046: '' },
});

function cylinder(at, args, color, rotation) {
    const material = typeof color === 'string' ? inkMaterial(color) : color;
    return <mesh position={at} rotation={rotation} material={material}><cylinderGeometry args={args}/></mesh>;
}

function ring(at, radius, color, rotation = [Math.PI/2,0,0], tube = .018) {
    return <mesh position={at} rotation={rotation} material={inkMaterial(color)}><torusGeometry args={[radius,tube,8,44]}/></mesh>;
}

export function Artifact({ kind }) {
    if (kind === 'satellite') return <group rotation={[.08,-.25,-.18]}>
        {cylinder([0,0,0],[.16,.18,.45,12],p.silver)}
        {cylinder([0,.27,0],[.26,.09,.10,16],p.titanium)}
        {cylinder([0,.40,0],[.015,.022,.23,8],p.cyan)}
        {[-1,1].map((side)=><group key={side} position={[side*.45,0,0]}>
            <Solid at={[0,0,0]} size={[.56,.06,.30]} color={p.navy}/>
            {[0,1,2,3].map((i)=><Solid key={i} at={[-.20+i*.13,.033,0]} size={[.105,.01,.25]} color={i%2?p.violet:p.slate}/>)}
        </group>)}
    </group>;

    if (kind === 'processor') return <group rotation={[.35,.4,0]}>
        <Solid at={[0,0,0]} size={[.92,.12,.72]} color={p.slate} bevel/>
        <Solid at={[0,.09,0]} size={[.61,.11,.46]} color={p.silver} bevel/>
        <Solid at={[0,.16,0]} size={[.37,.08,.30]} color={p.navy} bevel/>
        {ring([0,.21,0],.11,p.violet)}
        {[-1,1].map((side)=><group key={side}>{Array.from({length:7},(_,i)=>
            <Solid key={i} at={[-.36+i*.12,.068,side*.29]} size={[.026,.025,.12]} color={p.cyan}/>)}</group>)}
    </group>;

    if (kind === 'drone') return <group>
        <Solid at={[0,0,0]} size={[.43,.17,.63]} color={p.titanium} bevel/>
        <Solid at={[0,.095,-.055]} size={[.25,.055,.32]} color={p.navy} bevel/>
        <Solid at={[0,-.06,.32]} size={[.15,.1,.08]} color={p.cyan}/>
        {[-1,1].flatMap((x)=>[-1,1].map((z)=><group key={x+':'+z} position={[x*.40,.01,z*.24]}>
            <Solid at={[-x*.14,-.025,-z*.06]} size={[.34,.08,.06]} rotation={[0,-x*z*.28,0]} color={p.silver}/>
            {ring([0,0,0],.13,p.slate)}
            {cylinder([0,0,0],[.04,.04,.065,10],p.silver)}
            <Solid at={[0,.015,0]} size={[.22,.018,.026]} color={p.cyan}/>
        </group>))}
    </group>;

    if (kind === 'scanner') return <group>
        {ring([0,0,0],.40,p.silver,[0,0,0],.08)}
        {ring([0,0,.07],.32,p.violet,[0,0,0])}
        <Solid at={[0,-.31,.20]} size={[.33,.09,.69]} color={p.titanium} bevel/>
        <Solid at={[.40,.12,.13]} size={[.09,.22,.06]} color={p.navy}/>
        <Solid at={[.4,.15,.17]} size={[.05,.075,.025]} color={p.cyan}/>
    </group>;

    return <group>
        {ring([0,0,0],.43,p.silver,[.32,0,.12],.035)}
        {ring([0,0,.055],.34,p.violet,[.32,0,.12])}
        <Solid at={[0,0,0]} size={[.20,.18,.60]} color={p.titanium} bevel/>
        {[-1,1].map((side)=><group key={side}>
            <Solid at={[side*.34,0,0]} size={[.36,.072,.14]} color={p.slate}/>
            {cylinder([side*.36,0,0],[.075,.075,.32,12],p.navy,[Math.PI/2,0,0])}
        </group>)}
        <Solid at={[0,0,.33]} size={[.12,.11,.05]} color={p.cyan}/>
    </group>;
}

const exhibits = [
    {year:'2006', name:'Connected World', kind:'satellite', detail:'Digital networks expand'},
    {year:'2016', name:'Intelligent Revolution', kind:'processor', detail:'AI and automation accelerate'},
    {year:'2026', name:'Autonomous Era', kind:'drone', detail:'Robotics and autonomous systems'},
    {year:'2036', name:'Next Frontier', kind:'scanner', detail:'Speculative medical scanner'},
    {year:'2046', name:'Future of Humanity', kind:'habitat', detail:'Speculative orbital habitat'},
];

function HoverModel({ kind, radius = 0, seed = 0 }) {
    const ref = useRef();
    const position = useRef(new Vector3());
    useFrame(({ camera, clock },delta)=>{
        if (!ref.current || prefersReducedMotion()) return;
        ref.current.getWorldPosition(position.current);
        if (camera.position.distanceToSquared(position.current)>180) return;
        ref.current.rotation.y += delta*.32;
        ref.current.position.y = Math.sin(clock.elapsedTime*1.4+seed)*.05;
    });
    return <group ref={ref} scale={radius || 1}><Artifact kind={kind}/></group>;
}

function Label({ exhibit, at, detail = false }) {
    return <group position={at}>
        <Text font={signageFont} fontSize={.13} material={inkMaterial(p.white)} anchorX="center">{exhibit.year + '  '+exhibit.name.toUpperCase()}</Text>
        {detail && <Text font={signageFont} position={[0,-.18,0]} fontSize={.092} material={inkMaterial(p.cyan)} anchorX="center">{exhibit.detail}</Text>}
    </group>;
}

export function Showcase({ at, rotation, exhibit }) {
    const position = useRef(new Vector3());
    const indicator = useRef();
    const [info,setInfo] = useState(false);
    useFrame(({camera})=>{
        if (!indicator.current) return;
        indicator.current.getWorldPosition(position.current);
        indicator.current.scale.x = camera.position.distanceToSquared(position.current)<18 ? 1 : .44;
    });
    return <group position={at} rotation={rotation}>
        <Solid at={[0,0,-.025]} size={[2.15,1.54,.14]} color={p.silver} bevel/>
        <Solid at={[0,0,.055]} size={[1.96,1.34,.05]} color={p.navy} bevel/>
        {[-1,1].map((s)=><Solid key={s} at={[s*.99,0,.19]} size={[.15,1.45,.36]} bevel/>)}
        <Solid at={[0,-.54,.24]} size={[1.79,.13,.42]} color={p.slate} bevel/>
        <group position={[0,.02,.32]}><HoverModel kind={exhibit.kind} radius={.70}/></group>
        <group ref={indicator} position={[0,.58,.105]}><Solid at={[0,0,0]} size={[1.76,.025,.03]} color={p.cyan}/></group>
        <Label exhibit={exhibit} at={[0,-.42,.46]} detail={info}/>
        <mesh position={[0,.05,.56]} raycast={() => null}>
            <planeGeometry args={[1.74,.94]}/>
            <meshBasicMaterial color={p.cyan} transparent opacity={.045} depthWrite={false}/>
        </mesh>
        <mesh position={[0,0,.68]} onClick={(event)=>{event.stopPropagation();setInfo((current)=>!current);}}>
            <planeGeometry args={[1.85,1.25]}/><meshBasicMaterial transparent opacity={0} depthWrite={false}/>
        </mesh>
    </group>;
}

export function CorridorShowcases({ start, clip }) {
    const placements = [
        [1,-9,0],[-1,-25,1],[1,-42,2],[-1,-57,3],[1,-72,4],
    ];
    return placements.filter(([,offset])=>start+offset+1.15<=clip).map(([side,offset,index])=>
        <Showcase key={index} at={[side*3.43,.14,start+offset]} rotation={[0,-side*Math.PI/2,0]} exhibit={exhibits[index]}/>);
}

export function HumanityTimeline({ position }) {
    const rotor = useRef();
    const [active,setActive] = useState(null);
    useFrame(({clock},delta)=>{
        if(!rotor.current || prefersReducedMotion()) return;
        rotor.current.rotation.y += delta*.25;
        rotor.current.position.y = Math.sin(clock.elapsedTime*.95)*.045;
    });
    return <group position={position}>
        {cylinder([0,.105,0],[.94,1.04,.21,48],p.navy)}
        {cylinder([0,.24,0],[.84,.90,.12,48],brushedTitanium)}
        <pointLight position={[.25,1.05,.54]} color={p.cyan} intensity={3} distance={2.4} />
        {ring([0,.31,0],.75,p.cyan)}
        {ring([0,.02,0],1.16,p.slate,[Math.PI/2,0,0],.026)}
        {cylinder([0,.87,0],[.27,.39,1.10,10],p.slate)}
        {cylinder([0,1.12,0],[.13,.14,1.52,10],p.cyan)}
        {cylinder([0,2.06,0],[.36,.25,.16,14],p.titanium)}
        {ring([0,3.19,0],.80,p.slate,[Math.PI/2,0,0],.075)}
        {ring([0,3.13,0],.70,p.violet)}
        {[-1,1].map((side)=><Solid key={side} at={[side*.64,3.21,0]} size={[.11,.39,.16]} color={p.silver}/>)}
        <group ref={rotor}>
            {ring([0,1.04,0],.68,p.violet,[.98,0,.46])}
            {ring([0,1.37,0],.56,p.cyan,[1.24,0,-.27])}
            {ring([0,1.78,0],.42,p.silver,[1.40,0,.48],.025)}
        </group>
        {exhibits.map((item,index)=>{
            const angle = Math.PI*(.18+index*.16);
            return <group key={item.year} position={[Math.cos(angle)*.83,.81+(index%2)*.61,Math.sin(angle)*.55]}>
                <group position={[0,.17,0]}><HoverModel kind={item.kind} radius={.26} seed={index}/></group>
                <mesh onClick={(event)=>{event.stopPropagation();setActive((current)=>current===index?null:index);}}>
                    <boxGeometry args={[.32,.27,.24]}/><meshBasicMaterial transparent opacity={0} depthWrite={false}/>
                </mesh>
                <Solid at={[0,-.14,.12]} size={[.44,.15,.025]} color={p.navy}/>
                <Text font={signageFont} position={[0,-.14,.14]} fontSize={.115} material={inkMaterial(active===index?p.cyan:p.white)} anchorX="center">{item.year}</Text>
            </group>;
        })}
        <Solid at={[0,2.21,.30]} size={[2.85,.45,.075]} color={p.navy} bevel/>
        <Text font={signageFont} position={[0,2.32,.35]} material={inkMaterial(p.white)} fontSize={.20} anchorX="center">THE HUMANITY TIMELINE</Text>
        <Text font={signageFont} position={[0,2.09,.47]} fontSize={.10} material={inkMaterial(p.cyan)} anchorX="center">{active===null?'2006 – 2046  /  HISTOIRE ET PROSPECTIVE':exhibits[active].detail}</Text>
    </group>;
}
