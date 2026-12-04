import React, { useEffect, useMemo } from 'react';
import { BufferGeometry, CatmullRomCurve3, CanvasTexture, Color, Float32BufferAttribute, RepeatWrapping, Vector3 } from 'three';

// Cross sections run from the inside of the cuff, around the heel, to the toe.
const sections=[
  [-.27,.95,.195,.159],[-.27,1.1,.216,.185],[-.27,1.13,.266,.221],
  [-.27,.99,.263,.22],[-.28,.72,.233,.194],[-.30,.27,.221,.178],
  [-.31,-.10,.249,.207],[-.26,-.40,.321,.244],[-.02,-.60,.250,.223],
  [.32,-.63,.185,.23],[.66,-.65,.184,.248],[.91,-.65,.167,.234],
  [1.035,-.66,.115,.16],[1.09,-.67,.01,.012],
];

function knitTexture() {
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=128;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#404040';ctx.fillRect(0,0,128,128);
  for(let y=-16;y<128;y+=16)for(let x=-8;x<128;x+=16) {
    ctx.strokeStyle='#bdbdbd';ctx.lineWidth=3;
    ctx.beginPath();ctx.moveTo(x+2,y+2);ctx.bezierCurveTo(x+4,y+12,x+11,y+18,x+14,y+2);ctx.stroke();
    ctx.strokeStyle='#676767';ctx.lineWidth=1;ctx.strokeRect(x+1,y+1,14,14);
  }
  const tex=new CanvasTexture(canvas);
  tex.wrapS=tex.wrapT=RepeatWrapping;
  tex.anisotropy=4;
  return tex;
}

function buildKnit(front, point, miniature) {
  const points=new CatmullRomCurve3(sections.map(([x,y])=>new Vector3(x,y,0)),false,'catmullrom',.34);
  const sizes=new CatmullRomCurve3(sections.map(([, ,r,z])=>new Vector3(r,z,0)),false,'catmullrom',.34);
  const positions=[],colors=[],uv=[],indices=[];
  const near=new Color(front?'#e7e4de':'#292a2c');
  const band=new Color(front?'#dbdad6':'#232429');
  const padding=new Color(front?'#c7c8c5':'#383b41');
  const highlight=new Color('#b888ec');
  const tint=new Color();
  const rings=miniature?38:78,segments=miniature?24:48;
  for(let i=0;i<=rings;i++) {
    const t=i/rings;
    const p=points.getPoint(t);
    const radius=sizes.getPoint(t);
    let normal=points.getTangent(t);
    if(t<.235)normal=new Vector3(0,-1,0);
    const cuff=t>.16 && t<.34;
    for(let j=0;j<=segments;j++) {
      const a=j/segments*Math.PI*2;
      const rib=cuff ? .008*Math.cos(a*24) : 0;
      const fold = (t>.28 && t<.73) ? .008*Math.sin(a*3+t*77)*Math.cos(a*2-t*34) : 0;
      const width=(radius.x+rib+fold)*Math.cos(a);
      positions.push(p.x-normal.y*width,p.y+normal.x*width,(radius.y+rib+fold)*Math.sin(a));
      tint.copy(near);
      if(t<.29)tint.copy(band);
      if((t>.48 && t<.71 && Math.cos(a)>.17) || t>.918)tint.copy(padding);
      const region=point==="cuff" ? t<.29 : point==="heel" ? t>.47 && t<.70 && Math.cos(a)>.14 :
        point==="toe" ? t>.89 : point==="sole" && t>.69 && t<.89 && Math.cos(a)>.19;
      if(front && region)tint.lerp(highlight,.8);
      colors.push(tint.r,tint.g,tint.b);
      uv.push(3*j/segments,6.3*t);
      if(i<rings && j<segments) {
        const a=i*(segments+1)+j,b=a+segments+1;
        indices.push(a,b,a+1,b,b+1,a+1);
      }
    }
  }
  const geometry=new BufferGeometry();
  geometry.setAttribute('position',new Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new Float32BufferAttribute(colors,3));
  geometry.setAttribute('uv',new Float32BufferAttribute(uv,2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export default function KnitPair({point,miniature=false}) {
  const fabric=useMemo(knitTexture,[]);
  const front=useMemo(()=>buildKnit(true,point,miniature),[point,miniature]);
  const rear=useMemo(()=>buildKnit(false,undefined,miniature),[miniature]);
  useEffect(()=>()=>fabric.dispose(),[fabric]);
  useEffect(()=>()=>front.dispose(),[front]);
  useEffect(()=>()=>rear.dispose(),[rear]);
  return <group rotation={[0,0,-.12]}>
    <mesh geometry={rear} position={[-.48,.12,-.41]} rotation={[0,-.36,.19]}>
      <meshStandardMaterial vertexColors bumpMap={fabric} bumpScale={.038} roughness={.97} side={2}/>
    </mesh>
    <mesh geometry={front} position={[.20,0,.27]}>
      <meshStandardMaterial vertexColors bumpMap={fabric} bumpScale={.042} roughness={.93} side={2}/>
    </mesh>
  </group>;
}
