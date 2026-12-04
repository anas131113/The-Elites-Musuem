import React, {useEffect,useLayoutEffect,useMemo,useRef} from 'react';
import {BufferGeometry,CanvasTexture,Color,Float32BufferAttribute,Object3D,PlaneGeometry,RepeatWrapping,SphereGeometry,SRGBColorSpace} from 'three';
import {Box} from '../RoomEnvironment.jsx';
import {Tube} from '../../models.jsx';
import {dimensions,height,route,routeDistance,settings} from './topography.js';

function surface(id){
  const [width,depth]=dimensions;
  const mesh=new PlaneGeometry(width,depth,92,64);
  mesh.rotateX(-Math.PI/2);
  const position=mesh.getAttribute('position');
  for(let i=0;i<position.count;i++)position.setY(i,height(id,position.getX(i),position.getZ(i)));
  mesh.computeVertexNormals();
  const canvas=document.createElement('canvas');canvas.width=512;canvas.height=384;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle=settings[id].color;ctx.fillRect(0,0,512,384);
  let seed=352;
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  for(let i=0;i<8300;i++){
    const x=rand()*512,y=rand()*384,r=.4+rand()*2.6;
    ctx.fillStyle=i%3?'#25332d28':'#eae2cb47';ctx.fillRect(x,y,r,r*.76);
  }
  const tex=new CanvasTexture(canvas);tex.colorSpace=SRGBColorSpace;tex.anisotropy=4;
  return {mesh,tex};
}
function terrainEdge(id){
  const [w,d]=dimensions;
  const corners=[[-w/2,-d/2],[w/2,-d/2],[w/2,d/2],[-w/2,d/2]];
  const vertices=[],index=[];
  const steps=38;
  for(let e=0;e<corners.length;e++){
    const [ax,az]=corners[e],[bx,bz]=corners[(e+1)%4];
    for(let i=0;i<=steps;i++){
      const t=i/steps,x=ax+(bx-ax)*t,z=az+(bz-az)*t;
      vertices.push(x,height(id,x,z),z,x,.001,z);
      const j=(e*(steps+1)+i)*2;
      if(i<steps)index.push(j,j+1,j+2,j+1,j+3,j+2);
    }
  }
  const g=new BufferGeometry();
  g.setAttribute('position',new Float32BufferAttribute(vertices,3));g.setIndex(index);g.computeVertexNormals();
  return g;
}
function ribbon(id,width,offset=0,raise=.012){
  const vertices=[],uv=[],indices=[];
  const segments=280;
  for(let i=0;i<=segments;i++){
    const t=i/segments,a=route(id,t),b=route(id,t+.0006);
    const dx=b[0]-a[0],dz=b[2]-a[2],length=Math.hypot(dx,dz);
    for(const sign of [-1,1]){
      const x=a[0]+dz/length*(offset+sign*width),z=a[2]-dx/length*(offset+sign*width);
      vertices.push(x,height(id,x,z)+raise,z);uv.push((sign+1)/2,t*26);
    }
    if(i<segments){const j=i*2;indices.push(j,j+2,j+1,j+1,j+2,j+3);}
  }
  const geometry=new BufferGeometry();
  geometry.setAttribute('position',new Float32BufferAttribute(vertices,3));
  geometry.setAttribute('uv',new Float32BufferAttribute(uv,2));geometry.setIndex(indices);geometry.computeVertexNormals();
  return geometry;
}
function RouteSurface({id}){
  const [rim,asphalt,lane]=useMemo(()=>[ribbon(id,.111,0,.007),ribbon(id,.083),id==='urban'?ribbon(id,.021,.048,.016):null],[id]);
  const road=useMemo(()=>{
    const canvas=document.createElement('canvas');canvas.width=64;canvas.height=128;
    const ctx=canvas.getContext('2d');
    ctx.fillStyle=settings[id].road;ctx.fillRect(0,0,64,128);
    for(let i=0;i<440;i++){
      ctx.fillStyle=i%2?'#302d2544':'#fff6d954';
      ctx.fillRect((i*13.63)%64,(i*39.31)%128,id==='gravel'?2:1.15,id==='gravel'?1.8:1);
    }
    const texture=new CanvasTexture(canvas);texture.wrapS=texture.wrapT=RepeatWrapping;
    texture.colorSpace=SRGBColorSpace;texture.anisotropy=4;
    return texture;
  },[id]);
  useEffect(()=>()=>{rim.dispose();asphalt.dispose();lane?.dispose();road.dispose();},[rim,asphalt,lane,road]);
  return <>
    <mesh geometry={rim}><meshStandardMaterial color={settings[id].edge} side={2} roughness={.94}/></mesh>
    <mesh geometry={asphalt}><meshStandardMaterial map={road} bumpMap={road} bumpScale={id==='gravel'?.007:.003} side={2} roughness={.91}/></mesh>
    {lane && <mesh geometry={lane}><meshStandardMaterial color="#6ca398" side={2} roughness={.90}/></mesh>}
    {id==='urban' && Array.from({length:20},(_,i)=>{
      const t=i/20,p=route(id,t),q=route(id,t+.002),yaw=Math.atan2(q[0]-p[0],q[2]-p[2]);
      return <Box key={t} at={[p[0],p[1]+.006,p[2]]} size={[.010,.003,.061]} color="#fff4d8" metal={0} rotation={[0,yaw,0]}/>;
    })}
  </>;
}

const treePositions=[[-1.56,-1.03],[-1.13,-1.08],[-.72,-.98],[-.34,-1.02],[.12,-1.10],[.62,-1.04],[1.08,-1.11],[1.56,-1.02],[-1.7,-.29],[1.74,-.30],[.35,-.32],[-.56,-.36]];
function Instances({items,type}){
  const ref=useRef(null);
  const canopy=useMemo(()=>{
    if(type!=='foliage')return null;
    const g=new SphereGeometry(1,14,10),a=g.getAttribute('position'),colors=[];
    for(let i=0;i<a.count;i++){
      const x=a.getX(i),y=a.getY(i),z=a.getZ(i);
      const r=.92+.15*Math.sin(x*9+z*7)*Math.cos(y*11)+.10*Math.sin(z*13+y*8);
      a.setXYZ(i,x*r,y*r,z*r);
      const shade=.77+y*.11+.11*Math.sin(x*17+z*11);
      colors.push(shade,shade+.045,shade*.91);
    }
    g.setAttribute('color',new Float32BufferAttribute(colors,3));
    g.computeVertexNormals();return g;
  },[type]);
  useEffect(()=>()=>canopy?.dispose(),[canopy]);
  useLayoutEffect(()=>{
    const dummy=new Object3D();
    items.forEach(({at,scale,color,angle=0,tilt=.12},i)=>{
      dummy.position.set(...at);dummy.scale.set(...scale);dummy.rotation.set(.05,angle,tilt,'YXZ');dummy.updateMatrix();
      ref.current.setMatrixAt(i,dummy.matrix);ref.current.setColorAt(i,new Color(color));
    });
    ref.current.instanceMatrix.needsUpdate=true;
    if(ref.current.instanceColor)ref.current.instanceColor.needsUpdate=true;
    ref.current.computeBoundingSphere();
  },[items]);
  if(!items.length)return null;
  return <instancedMesh key={items.length} ref={ref} args={[undefined,undefined,items.length]} geometry={canopy??undefined}>
    {type==='trunk'?<cylinderGeometry args={[.56,1,1,8]}/>:type==='rock'?<dodecahedronGeometry args={[1,0]}/>:null}
    <meshStandardMaterial roughness={.92} flatShading={type==='rock'} vertexColors={type==='foliage'}/>
  </instancedMesh>;
}
function NaturalDetails({id,visibility,quality}){
  const details=useMemo(()=>{
    const foliage=[],trunks=[],rocks=[];
    const add=(x,z,s,i)=>{
      const y=height(id,x,z);
      trunks.push({at:[x,y+s*.39,z],scale:[s*.087,s*.79,s*.087],color:'#674c36'});
      for(let k=0;k<4;k++){
        const a=(i+k*2.4);
        trunks.push({at:[x+Math.cos(a)*s*.105,y+s*(.55+k*.035),z+Math.sin(a)*s*.105],
          scale:[s*.035,s*.39,s*.035],color:'#73573e',angle:-a,tilt:-.52});
        foliage.push({at:[x+Math.cos(a)*s*.22,y+s*(.69+k*.11),z+Math.sin(a)*s*.2],
          scale:[s*.29,s*(.23+k*.016),s*.28],color:['#426846','#5a8050','#779352','#395642'][k],angle:a});
      }
    };
    if(visibility!=='terrain'){
      for(const [i,[x,z]] of treePositions.entries()){
        if(routeDistance(id,x,z)<.19)continue;
        if(id==='forest' && (visibility==='full'||z<-.55)) add(x,z,.28+(i%5)*.053,i);
        if(id!=='forest' && i%3===0) add(x,z,.11+(i%4)*.014,i);
      }
      for(let i=0;i<(quality==='low'?36:78);i++){
        const x=Math.sin(i*9.73)*1.77,z=Math.cos(i*3.21)*1.15;
        if(routeDistance(id,x,z)<.13)continue;
        const r=.012+(i%7)*.005;
        rocks.push({at:[x,height(id,x,z)+r*.4,z],scale:[r,r*.47,r*.82],color:i%2?'#a6987d':'#736d5a',angle:i});
        if(i%4===0)foliage.push({at:[x,height(id,x,z)+.013,z],scale:[r*1.4,r*.58,r*1.7],color:'#88985d'});
      }
    }
    return {foliage,trunks,rocks};
  },[id,visibility,quality]);
  return <>
    {details.trunks.length>0 && <Instances items={details.trunks} type="trunk"/>}
    {details.foliage.length>0 && <Instances items={details.foliage} type="foliage"/>}
    {details.rocks.length>0 && <Instances items={details.rocks} type="rock"/>}
    {id==='distance' && visibility!=='terrain' && <group position={[.08,height(id,.08,-.10),-.10]}>
      <Box at={[0,.28,0]} size={[.40,.045,.26]} color="#ceb195" rotation={[0,0,.08]}/>
      {[-.16,.16].map(x=><Box key={x} at={[x,.14,0]} size={[.023,.27,.025]} color="#6d7276"/>)}
      <Box at={[0,.08,.023]} size={[.30,.035,.12]} color="#9f7754"/>
    </group>}
  </>;
}
function City({visibility}){
  if(visibility==='terrain')return null;
  const buildings=[[-1.24,-1.08,.32],[-.70,-1.03,.44],[-.12,-1.08,.33],[.48,-1.05,.42],[1.00,-1.07,.31],[-.51,.17,.19],[.39,.18,.23]];
  return <>
    {buildings.map(([x,z,h],i)=>(visibility==='full'||z<0) && <group key={x} position={[x,.03,z]}>
      <Box at={[0,.019,0]} size={[.43,.037,.32]} color="#c1c0b4" metal={0}/>
      <Box at={[0,h/2,0]} size={[.31,h,.24]} color={i%2?'#adbec2':'#d2c7b4'}/>
      <Box at={[0,h,.01]} size={[.34,.026,.26]} color="#64777d"/>
      {[.22,.46,.70,.90].map(q=><Box key={q} at={[0,h*q,.124]} size={[.24,.025,.008]} color="#365c71" metal={.55}/>)}
      <Box at={[.159,h*.51,0]} size={[.007,h*.75,.12]} color="#51747b" metal={.48}/>
    </group>)}
    {[-1.14,-.43,.39,1.16].map(x=><group key={x} position={[x,.035,.54]}>
      <Tube a={[0,0,0]} b={[0,.16,0]} r={.008} color="#839098"/><Box at={[0,.16,.028]} size={[.027,.012,.065]} color="#d7fbff" glow/>
    </group>)}
    {Array.from({length:7},(_,i)=><Box key={i} at={[-.91+i*.023,.056,.73]} size={[.010,.004,.115]} color="#f2f3e7" metal={0}/>)}
  </>;
}
export default function Landscape({id,visibility,quality}){
  const land=useMemo(()=>surface(id),[id]);
  const edge=useMemo(()=>terrainEdge(id),[id]);
  useEffect(()=>()=>{land.mesh.dispose();land.tex.dispose();},[land]);
  useEffect(()=>()=>edge.dispose(),[edge]);
  return <>
    <mesh geometry={land.mesh} receiveShadow><meshStandardMaterial map={land.tex} bumpMap={land.tex} bumpScale={.018} roughness={.93}/></mesh>
    <mesh geometry={edge}><meshStandardMaterial color={id==='urban'?'#9a9c94':'#6e6758'} side={2} roughness={.95}/></mesh>
    <RouteSurface id={id}/>
    {id==='urban'?<City visibility={visibility}/>:<NaturalDetails id={id} visibility={visibility} quality={quality}/>}
  </>;
}
