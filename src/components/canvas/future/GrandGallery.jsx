import { useMemo } from 'react';
import { BoxGeometry, BufferGeometry, CatmullRomCurve3, Color, CylinderGeometry, DoubleSide, Float32BufferAttribute, MeshBasicMaterial, Object3D, TubeGeometry, Vector3 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { inkMaterial } from '../nightMode';
import { Halo, Solid, Wayfinding } from './Architecture';
import { galleryAt } from './materials';

const brass='#ce9b54';
const cream='#f0d7a3';
const walnut='#34251f';
const wallColors=['#78523d','#6c594b','#48625b','#6b4544'];
const panels=['#a68759','#8c8260','#648176','#936957'];
const vaultHeight=3.22;
const spring=1.55;
const bay=7;

function shaftPiece(top,bottom,height,y) {
    return new CylinderGeometry(top,bottom,height,12).translate(0,y,0);
}
function block(w,h,d,y) {
    return new BoxGeometry(w,h,d).translate(0,y,0);
}
const stoneColumn=mergeGeometries([
    block(.49,.12,.45,.06), block(.39,.105,.37,.18),
    shaftPiece(.139,.18,2.33,1.43),
    shaftPiece(.23,.14,.15,2.66), block(.46,.12,.38,2.78),
]);
const bandColumn=mergeGeometries([
    shaftPiece(.22,.23,.08,.26),shaftPiece(.18,.19,.053,2.48),
    shaftPiece(.25,.20,.063,2.73),block(.50,.045,.43,2.875),
]);
const flutes=mergeGeometries(Array.from({length:9},(_,i)=>{
    const angle=i*Math.PI*2/9;
    return new CylinderGeometry(.013,.018,2.16,5).translate(Math.cos(angle)*.153,1.43,Math.sin(angle)*.153);
}));

function Column({at, scale=[1,1,1], color=cream}) {
    return <group position={at} scale={scale} dispose={null}>
        <mesh geometry={stoneColumn} material={inkMaterial(color)}/>
        <mesh geometry={flutes} material={inkMaterial('#bca278')}/>
        <mesh geometry={bandColumn} material={inkMaterial(brass)}/>
    </group>;
}

function Repeated({geometry,color,positions,scale=[1,1,1]}) {
    const matrices=useMemo(()=>{
        const marker=new Object3D();
        marker.scale.set(...scale);
        return positions.map(position=>{
            marker.position.set(...position);
            marker.updateMatrix();
            return marker.matrix.clone();
        });
    },[positions,scale]);
    if(!positions.length)return null;
    return <instancedMesh args={[geometry,inkMaterial(color),positions.length]} dispose={null} ref={mesh=>{
        if(!mesh)return;
        matrices.forEach((matrix,index)=>mesh.setMatrixAt(index,matrix));
        mesh.instanceMatrix.needsUpdate=true;
        mesh.computeBoundingSphere();
    }}/>;
}

const railing=new BoxGeometry(.033,.41,.042);
const vertexMaterial=new MeshBasicMaterial({vertexColors:true,side:DoubleSide,toneMapped:false});
vertexMaterial.defines={NO_NIGHT_2046:''};
function surface() {
    const vertices=[], colors=[];
    return {
        triangle(a,b,c,colorA,colorB=colorA,colorC=colorA) {
            for(const [point,color] of [[a,colorA],[b,colorB],[c,colorC]]){
                vertices.push(...point);colors.push(color.r,color.g,color.b);
            }
        },
        geometry(){
            const geometry=new BufferGeometry();
            geometry.setAttribute('position',new Float32BufferAttribute(vertices,3));
            geometry.setAttribute('color',new Float32BufferAttribute(colors,3));
            return geometry;
        }
    };
}

function Vault({start,end,width}) {
    const geometry=useMemo(()=>{
        const mesh=surface();
        const warm=new Color('#d0b88a'), border=new Color('#7f8065'), green=new Color('#a8a989');
        const count=24, half=width/2;
        for(let i=0;i<count;i++){
            const a=i*Math.PI/count,b=(i+1)*Math.PI/count;
            const location=(theta,z)=>[Math.cos(theta)*half,spring+Math.sin(theta)*(vaultHeight-spring),z];
            const shade=(theta)=>border.clone().lerp(green,Math.sin(theta)).lerp(warm,Math.sin(theta)*.3);
            const ca=shade(a),cb=shade(b);
            const p=location(a,start),q=location(b,start),r=location(b,end),s=location(a,end);
            mesh.triangle(p,q,r,ca,cb,cb);mesh.triangle(r,s,p,cb,ca,ca);
        }
        return mesh.geometry();
    },[start,end,width]);
    return <mesh geometry={geometry} material={vertexMaterial}/>;
}

function Floor({start,end,width}) {
    const geometry=useMemo(()=>{
        const mesh=surface(), y=-1.744, half=width/2;
        const dark=new Color('#6a4d38'), pale=new Color('#ccb28b'), gold=new Color('#d3a361');
        const muted=new Color('#a29971'), terra=new Color('#95674d'), highlight=new Color('#eee0bd');
        const vertex=(x,z)=>[x,y,z];
        function quad(l,h,z0,z1,color){
            const a=vertex(l,z0),b=vertex(h,z0),c=vertex(h,z1),d=vertex(l,z1);
            mesh.triangle(a,b,c,color);mesh.triangle(a,c,d,color);
        }
        function stone(x0,x1,z0,z1,odd){
            const xx=(x0+x1)/2,zz=(z0+z1)/2;
            const mid=vertex(xx,zz),a=vertex(xx,z0+.035),b=vertex(x1-.035,zz),c=vertex(xx,z1-.035),d=vertex(x0+.035,zz);
            const edge=odd?muted:terra;
            mesh.triangle(vertex(x0,z0),a,d,dark);
            mesh.triangle(vertex(x1,z0),b,a,edge);
            mesh.triangle(vertex(x1,z1),c,b,dark);
            mesh.triangle(vertex(x0,z1),d,c,edge);
            mesh.triangle(a,b,mid,highlight,pale,pale);
            mesh.triangle(b,c,mid,pale,pale,odd?muted:terra);
            mesh.triangle(c,d,mid,pale,highlight,pale);
            mesh.triangle(d,a,mid,pale,pale,odd?muted:terra);
        }
        for(let top=start, row=0;top>end;row++){
            const bottom=Math.max(end,top-2);
            const columns=width>8?6:4;
            const inset=.40, tile=(width-2*inset)/columns;
            for(let i=0;i<columns;i++){
                stone(-half+inset+i*tile+.018,-half+inset+(i+1)*tile-.018,bottom+.02,top-.02,(i+row)%2===0);
            }
            top=bottom;
        }
        for(const side of [-1,1]){
            const line=side*(half-.33);
            quad(line-.037,line+.037,end,start,gold);
        }
        return mesh.geometry();
    },[start,end,width]);
    return <group>
        <Solid at={[0,-1.800,(start+end)/2]} size={[width,.10,start-end]} color="#5b4333"/>
        <mesh geometry={geometry} material={vertexMaterial}/>
    </group>;
}

const arches=new Map();
function classicalRib(width) {
    if(!arches.has(width)){
        const curve=new CatmullRomCurve3(Array.from({length:13},(_,i)=>{
            const s=i*Math.PI/12;
            return new Vector3(Math.cos(s)*(width/2-.12),spring+Math.sin(s)*(vaultHeight-spring-.08),0);
        }));
        arches.set(width,[
            new TubeGeometry(curve,26,.14,8,false),new TubeGeometry(curve,26,.036,6,false),
        ]);
    }
    return arches.get(width);
}

function Chandelier({at}) {
    return <group position={at}>
        <Solid at={[0,.29,0]} size={[.078,.56,.078]} color={brass} bevel/>
        <Halo radius={.50} at={[0,0,0]} color={brass} thickness={.055}/>
        <Halo radius={.33} at={[0,-.10,0]} color="#f8c477" thickness={.032}/>
        {Array.from({length:6},(_,index)=>{
            const angle=index*Math.PI/3;
            return <Solid at={[Math.cos(angle)*.48,.045,Math.sin(angle)*.48]} size={[.094,.20,.094]} color="#ffe4aa" bevel key={index}/>;
        })}
    </group>;
}

export function GrandDeck({start,end,width=7}) {
    const [rib,gilt]=classicalRib(width);
    const spans=useMemo(()=>{
        const marks=[];
        for(let z=Math.floor(start/bay)*bay;z>end;z-=bay)if(start-z>.2 && z-end>.2)marks.push(z);
        return marks;
    },[start,end]);
    return <group>
        <Floor start={start} end={end} width={width}/>
        <Vault start={start} end={end} width={width}/>
        {[-1,1].map(side=> <group key={'vault-'+side}>
            <Solid at={[side*width*.165,3.085,(start+end)/2]} size={[.065,.055,start-end]} color="#d9bc83"/>
            <Solid at={[side*width*.27,2.91,(start+end)/2]} size={[.08,.075,start-end]} color="#a4956e"/>
        </group>)}
        {[-1,1].map(side=><group key={side}>
            <Solid at={[side*(width/2-.043),2.36,(start+end)/2]} size={[.09,1.48,start-end]} color="#705744"/>
            <Solid at={[side*(width/2-.12),1.55,(start+end)/2]} size={[.21,.155,start-end]} color= "#c6a573"/>
            <Solid at={[side*(width/2-.23),1.67,(start+end)/2]} size={[.24,.054,start-end]} color={brass}/>
        </group>)}
        {spans.map((z,index)=><group key={z} position={[0,0,z]}>
            <mesh geometry={rib} material={inkMaterial('#c3ab80')} dispose={null}/>
            <mesh geometry={gilt} position={[0,-.04,.12]} material={inkMaterial(brass)} dispose={null}/>
            {index%2===0 && z-4.5>end && <Chandelier at={[0,2.55,-4.5]}/>}
        </group>)}
    </group>;
}

function Sconce({at}) {
    return <group position={at}>
        <Solid at={[0,0,0]} size={[.17,.39,.12]} color={walnut} bevel/>
        <Solid at={[0,-.10,.11]} size={[.22,.07,.26]} color={brass} bevel/>
        <Solid at={[0,.047,.156]} size={[.11,.22,.10]} color="#ffdda0" bevel/>
        <Solid at={[0,.176,.14]} size={[.20,.032,.17]} color={brass}/>
    </group>;
}

export function GalleryWall({width,zone=0}) {
    const count=Math.max(1,Math.round(width/4.2)), pitch=width/count;
    const columns=useMemo(()=>pitch>1.7?Array.from({length:count},(_,i)=>[-width/2+pitch*(i+.04),-1.74,.24]):[],[count,pitch,width]);
    const balusters=useMemo(()=>Array.from({length:Math.ceil(width/.61)},(_,i)=>[-width/2+.28+i*.61,0,0]),[width]);
    return <group>
        <Solid at={[0,.48,-.075]} size={[width,4.46,.15]} color={wallColors[zone]}/>
        <Solid at={[0,-1.24,.09]} size={[width,1,.20]} color={walnut}/>
        <Solid at={[0,-.68,.18]} size={[width,.10,.18]} color={brass}/>
        <Solid at={[0,1.47,.135]} size={[width,.24,.23]} color={cream}/>
        <Solid at={[0,1.83,.06]} size={[width,.52,.17]} color="#625043"/>
        <Repeated geometry={stoneColumn} color={cream} positions={columns} scale={[.81,1.12,.68]}/>
        <Repeated geometry={flutes} color="#bca278" positions={columns} scale={[.81,1.12,.68]}/>
        <Repeated geometry={bandColumn} color={brass} positions={columns} scale={[.81,1.12,.68]}/>
        {pitch>1.7 && Array.from({length:count},(_,i)=><group key={i} position={[-width/2+pitch*(i+.5),0,0]}>
            <Solid at={[0,.34,.092]} size={[pitch*.76,1.72,.12]} color={brass} bevel/>
            <Solid at={[0,.34,.162]} size={[pitch*.72,1.60,.079]} color={panels[zone]} bevel/>
            <Solid at={[0,-1.25,.203]} size={[pitch*.75,.68,.06]} color="#49352b" bevel/>
            <Sconce at={[pitch*.38,.79,.22]}/>
        </group>)}
        {pitch>2.8 && <group position={[0,2.03,.20]}>
            <Solid at={[0,.20,0]} size={[width,.056,.11]} color={brass}/>
            <Repeated geometry={railing} color="#d1b383" positions={balusters}/>
        </group>}
    </group>;
}

export function GrandPortal({width,height,center=-.2,depth=.08,accent=brass,twin=false}) {
    const x=width/2+.19, springY=height*.33, peak=height*.65;
    const arch=useMemo(()=>{
        const pts=Array.from({length:15},(_,index)=>{
            const angle=index*Math.PI/14;
            return new Vector3(Math.cos(angle)*x,springY+Math.sin(angle)*(peak-springY),0);
        });
        const curve=new CatmullRomCurve3(pts);
        return [new TubeGeometry(curve,26,.105,8,false),new TubeGeometry(curve,26,.037,7,false)];
    },[x,springY,peak]);
    return <group position={[0,center,depth]}>
        <mesh geometry={arch[0]} material={inkMaterial(cream)}/>
        <mesh geometry={arch[1]} position={[0,0,.105]} material={inkMaterial(brass)}/>
        {[-1,1].map(side=><Column key={side} at={[side*x,-height/2,0]} scale={[.75,(springY+height/2)/2.88,.69]}
            color={twin?'#edc186':'#d8b78a'}/>)}
        <Solid at={[0,peak,.13]} size={[.19,.24,.10]} color={brass} bevel/>
        <Solid at={[x+.15,-.24,.12]} size={[.14,.29,.09]} color={walnut} bevel/>
        <Solid at={[x+.15,-.18,.173]} size={[.07,.063,.022]} color={accent}/>
    </group>;
}

export function EntranceNiches() {
    return <group>
        {[-1,1].map(side=><group key={side} position={[side*2.70,0,.035]}>
            <Solid at={[0,.40,0]} size={[2.26,3.95,.09]} color="#60463c" bevel/>
            <Solid at={[0,.42,.068]} size={[2.14,3.76,.053]} color="#b39364" bevel/>
            <Solid at={[0,.44,.102]} size={[2.03,3.61,.044]} color={side<0?'#6b786b':'#815b4c'} bevel/>
            <Solid at={[0,-1.49,.13]} size={[2.22,.34,.13]} color="#694735" bevel/>
        </group>)}
        <Solid at={[0,1.80,.048]} size={[7.06,.16,.20]} color={cream}/>
        <Solid at={[0,1.70,.126]} size={[7.06,.046,.13]} color={brass}/>
    </group>;
}

export function GalleryPlaque({at,z}) {
    return <Wayfinding at={at} label="THE ELITES MUSEUM" subtitle={galleryAt(z).label+'  /  2046'} size={.22} accent={cream}/>;
}
