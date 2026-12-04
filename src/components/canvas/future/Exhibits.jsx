import { useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Text } from '@react-three/drei';
import { CatmullRomCurve3, MeshStandardMaterial, TubeGeometry, Vector3 } from 'three';
import { inkMaterial } from '../nightMode';
import { Halo, Solid, Wayfinding } from './Architecture';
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

const helix = (phase) => new TubeGeometry(new CatmullRomCurve3(Array.from({length:33},(_,i)=>{
    const a=i/32*Math.PI*4+phase;
    return new Vector3(Math.cos(a)*.31,i/32*1.36-.68,Math.sin(a)*.31);
})),44,.035,7,false);
const dnaRails=[helix(0),helix(Math.PI)];

function Sphere({ at, radius, color }) {
    return <mesh position={at} material={inkMaterial(color)}><sphereGeometry args={[radius,18,12]}/></mesh>;
}

function RoboticArm() {
    const elbow=useRef();
    useFrame(({clock})=>{
        if(elbow.current && !prefersReducedMotion()) elbow.current.rotation.z=-.42+Math.sin(clock.elapsedTime*.8)*.24;
    });
    return <group position={[-.26,-.67,0]}>
        {cylinder([0,.07,0],[.21,.29,.16,18],p.navy)}
        {cylinder([0,.18,0],[.13,.20,.10,14],'#ffb570')}
        <Solid at={[.11,.46,0]} size={[.19,.52,.20]} rotation={[0,0,-.4]} color="#ef795c" surface="metal" bevel/>
        {cylinder([.22,.70,0],[.135,.135,.24,16],p.silver,[Math.PI/2,0,0])}
        <group ref={elbow} position={[.22,.70,0]} rotation={[0,0,-.42]}>
            <Solid at={[.20,.21,0]} size={[.54,.15,.18]} rotation={[0,0,.76]} color="#f5af69" surface="metal" bevel/>
            <Solid at={[.41,.40,0]} size={[.15,.18,.20]} color={p.navy} bevel/>
            {[-1,1].map(s=><Solid key={s} at={[.51,.4+s*.080,0]} size={[.15,.04,.105]} rotation={[0,0,-s*.32]} color={p.silver} bevel/>)}
        </group>
    </group>;
}

function SolarStudy() {
    const orbit=useRef();
    useFrame((_,delta)=>{if(orbit.current && !prefersReducedMotion()) orbit.current.rotation.y+=Math.min(delta,.05)*.26;});
    return <group rotation={[.30,0,-.20]}>
        <Sphere at={[0,0,0]} radius={.41} color="#f29e69"/>
        {ring([0,0,0],.55,'#a09ce6')}
        {ring([0,0,0],.72,'#8b71a7')}
        <group ref={orbit}>
            <Sphere at={[.54,0,0]} radius={.12} color="#86d8ce"/>
            <Sphere at={[-.52,0,.50]} radius={.17} color="#cda5eb"/>
            {ring([-.52,0,.50],.22,'#ffe0ab')}
            <Sphere at={[0,0,-.73]} radius={.08} color="#ed9293"/>
        </group>
    </group>;
}

export function Artifact({ kind }) {
    if(kind==='robot') return <RoboticArm/>;
    if(kind==='planetary') return <SolarStudy/>;
    if(kind==='dna') return <group rotation={[.10,0,-.22]}>
        {dnaRails.map((geometry,index)=><mesh key={index} geometry={geometry} material={inkMaterial(index?'#98efd0':'#ffd08b')} dispose={null}/>)}
        {Array.from({length:12},(_,i)=><Solid key={i} at={[0,-.60+i*.108,0]} size={[.61,.026,.035]}
            rotation={[0,-i*Math.PI*4/12,0]} color={i%2?'#b28ddf':'#459e99'}/>)}
    </group>;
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

const displays=[
    { name:'GESTE ROBOTIQUE', detail:'Robotic grippers and articulated joints', kind:'robot', form:'stage', accent:'#ffa373', modelScale:1.55, width:3.6 },
    { name:'MÉCANIQUE DES ORBITES', detail:'A spatial model of orbital motion', kind:'planetary', form:'orbit', accent:'#ceadfa', modelScale:1.5, width:3.85 },
    { name:'ARCHITECTURE DU VIVANT', detail:'A model of the DNA double helix', kind:'dna', form:'capsule', accent:'#87efc7', modelScale:1.55, width:2.65 },
    { name:'LE MONDE CONNECTÉ', detail:'Ground communications through satellites', kind:'satellite', form:'stage', accent:'#fac28b', modelScale:1.65, width:3.55 },
    { name:'HABITAT ORBITAL', detail:'2046 · speculative orbital architecture', kind:'habitat', form:'orbit', accent:'#efadcd', modelScale:1.8, width:3.5 },
];

function Showcase({at,rotation,exhibit}) {
    const group=useRef();
    const indicator=useRef();
    const [info,setInfo]=useState(false);
    const {name,detail,kind,form,accent,width,modelScale}=exhibit;
    const capsule=form==='capsule';
    const stage=form==='stage';
    useFrame(({camera})=>{
        if(!group.current)return;
        const distance=Math.abs(camera.position.z-at[2]);
        group.current.visible=distance<46;
        if(indicator.current) indicator.current.scale.x=distance<7?1:.75;
    });
    return <group ref={group} position={at} rotation={rotation}>
        {stage ? <>
            <Solid at={[0,.07,0]} size={[width,2.85,.25]} bevel color="#b48a52"/>
            <Solid at={[0,.07,.145]} size={[width*.92,2.59,.10]} bevel color="#423234"/>
            <Solid at={[-width*.42,.23,.21]} size={[.30,2.87,.40]} bevel color="#c3975e"/>
            <Solid at={[0,-.99,.38]} size={[width*.88,.49,.76]} bevel color="#b09064" surface="metal"/>
        </> : <>
            <group scale={[capsule?.68:1.42,1,1]}>
                <mesh position={[0,.17,.035]} material={inkMaterial(capsule?'#204b51':'#251e49')}>
                    <circleGeometry args={[1.38,36]}/>
                </mesh>
                <Halo at={[0,.17,.12]} radius={1.36} tilt={[0,0,0]} thickness={.072} color="#c89c58"/>
                <Halo at={[0,.17,.15]} radius={1.2} tilt={[0,0,0]} thickness={.022} color="#ffdfb2"/>
            </group>
            <Solid at={[0,-.98,.36]} size={[width*.7,.34,.61]} bevel color="#a58256" surface="metal"/>
        </>}
        <pointLight position={[-.53,.78,1.16]} color="#ffd39c" intensity={3.4} distance={2.55}/>
        <group position={[0,.22,.57]}><HoverModel kind={kind} radius={modelScale}/></group>
        <group ref={indicator} position={[0,-1.16,.72]}>
            <Solid at={[0,0,-.05]} size={[width*.91,.36,.08]} color={p.navy} bevel/>
            <Text font={signageFont} fontSize={.15} material={inkMaterial(accent)} anchorX="center" anchorY="middle">{name}</Text>
            {info && <Text font={signageFont} position={[0,-.24,.02]} fontSize={.105} material={inkMaterial(p.white)} anchorX="center">{detail}</Text>}
        </group>
        <mesh position={[0,0,.92]} onClick={(event)=>{event.stopPropagation();setInfo(current=>!current);}}>
            <planeGeometry args={[width,2.65]}/><meshBasicMaterial transparent opacity={0} depthWrite={false}/>
        </mesh>
    </group>;
}

function Pendant({at,accent}) {
    const rotor=useRef();
    useFrame(({camera},delta)=>{
        if(!rotor.current || prefersReducedMotion() || Math.abs(camera.position.z-at[2])>24) return;
        rotor.current.rotation.y+=Math.min(delta,.05)*.23;
    });
    return <group position={at}>
        <Solid at={[0,.32,0]} size={[.065,.43,.065]} color={p.silver}/>
        <group ref={rotor}>
            <Halo at={[0,.04,0]} radius={.64} tilt={[1.33,.37,0]} thickness={.028} color={accent}/>
            <Halo at={[0,.04,0]} radius={.45} tilt={[1.83,-.34,.17]} thickness={.022} color="#f6bd8a"/>
            <Sphere at={[0,.05,0]} radius={.155} color={accent}/>
            <Sphere at={[.57,.08,.13]} radius={.067} color="#b7b3ef"/>
            <Sphere at={[-.34,-.06,-.20]} radius={.09} color="#f5c28d"/>
        </group>
    </group>;
}

export function CorridorShowcases({start,clip}) {
    const placements=[[1,-9],[-1,-25],[1,-42],[-1,-57],[1,-72]];
    return <>
        {placements.map(([side,offset],index)=>({side,offset,index}))
            .filter(({offset})=>start+offset+2.1<=clip)
            .map(({side,offset,index})=><Showcase key={index}
                at={[side*3.28,0,start+offset]} rotation={[0,-side*Math.PI/2,0]} exhibit={displays[index]}/>)}
        {start-6<=clip && <Pendant at={[-1.68,1.16,start-7.7]} accent="#ffbe82"/>}
        {start-31<=clip && <Pendant at={[.70,1.16,start-32]} accent="#c8a4ff"/>}
    </>;
}
const eraColors=['#ffc185','#8ac5ff','#83edca','#ed9df0','#ff9c84'];

export function HumanityTimeline({ position }) {
    const rotor = useRef();
    const [active,setActive] = useState(null);
    useFrame(({clock},delta)=>{
        if(!rotor.current || prefersReducedMotion()) return;
        rotor.current.rotation.y += delta*.25;
        rotor.current.position.y = Math.sin(clock.elapsedTime*.95)*.045;
    });
    return <group position={position}>
        {cylinder([0,.105,0],[1.10,1.28,.21,48],'#8b725e')}
        {cylinder([0,.030,0],[1.26,1.31,.06,48],'#be9d70')}
        {cylinder([0,.191,0],[1.11,1.12,.042,48],'#cda460')}
        {cylinder([0,.24,0],[.96,1.04,.12,48],brushedTitanium)}
        <pointLight position={[.25,1.05,.54]} color="#ffd6a4" intensity={3} distance={2.4} />
        {ring([0,.31,0],.75,p.cyan)}
        {ring([0,.02,0],1.36,'#d4a762',[Math.PI/2,0,0],.026)}
        {cylinder([0,.87,0],[.30,.53,1.10,10],p.slate)}
        {cylinder([0,1.12,0],[.10,.22,1.96,10],p.cyan)}
        {cylinder([0,2.06,0],[.36,.25,.16,14],p.titanium)}
        {ring([0,3.19,0],.80,p.slate,[Math.PI/2,0,0],.075)}
        {ring([0,3.13,0],.70,p.violet)}
        {[-1,1].map((side)=><Solid key={side} at={[side*.64,3.21,0]} size={[.11,.39,.16]} color={p.silver}/>)}
        <group ref={rotor}>
            {ring([0,1.04,0],.89,'#ec9ade',[.98,0,.46])}
            {ring([0,1.37,0],.76,'#78eed2',[1.24,0,-.27])}
            {ring([0,2.23,0],.40,'#acd3ff',[.94,0,.25],.024)}
            {ring([0,1.78,0],.60,'#ffbf85',[1.40,0,.48],.025)}
        </group>
        {exhibits.map((item,index)=>{
            const angle = Math.PI*(.12+index*.19);
            return <group key={item.year} position={[Math.cos(angle)*1.05,.86+(index%2)*.68,Math.sin(angle)*.62]}>
                <group position={[0,.17,0]}><HoverModel kind={item.kind} radius={.41} seed={index}/></group>
                <mesh onClick={(event)=>{event.stopPropagation();setActive((current)=>current===index?null:index);}}>
                    <boxGeometry args={[.32,.27,.24]}/><meshBasicMaterial transparent opacity={0} depthWrite={false}/>
                </mesh>
                <Solid at={[0,-.14,.12]} size={[.44,.15,.025]} color={p.navy}/>
                <Text font={signageFont} position={[0,-.14,.14]} fontSize={.115} material={inkMaterial(active===index?p.white:eraColors[index])} anchorX="center">{item.year}</Text>
            </group>;
        })}
        <Solid at={[0,2.21,.54]} size={[2.71,.45,.075]} color={p.navy} bevel/>
        <Text font={signageFont} position={[0,2.32,.593]} material={inkMaterial(p.white)} fontSize={.18} anchorX="center">THE HUMANITY TIMELINE</Text>
        <Text font={signageFont} position={[0,2.09,.594]} fontSize={.093} material={inkMaterial(p.cyan)} anchorX="center">{active===null?'2006 – 2046  /  HISTOIRE ET PROSPECTIVE':exhibits[active].detail}</Text>
    </group>;
}
