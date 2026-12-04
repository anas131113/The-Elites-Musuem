export const table=[5.35,.68,-7.12];
export const dimensions=[3.82,2.59];
export const settings={
  urban:{color:'#8d918b',road:'#343c43',edge:'#bac0b6',accent:'#73def7',amplitude:.04},
  gravel:{color:'#777b4e',road:'#b09874',edge:'#d8be93',accent:'#ffd492',amplitude:.36},
  forest:{color:'#4f624d',road:'#967659',edge:'#bca583',accent:'#a6ebbb',amplitude:.44},
  distance:{color:'#758472',road:'#44515a',edge:'#9da8aa',accent:'#d8c7ff',amplitude:.67},
};
export function height(id,x,z){
  if(id==='urban')return .025+.01*z;
  const wave=.5+.5*Math.cos(x*2.15+z*2.1);
  const ridge=Math.exp(-((x-1.1)**2*1.13+(z+.89)**2*4.6));
  const hinterland=Math.exp(-((x+.91)**2*1.9+(z+.89)**2*5));
  return .045+settings[id].amplitude*(.24*wave+.65*ridge+.43*hinterland);
}
export function route(id,t){
  const a=t*Math.PI*2;
  const rounded=id==='urban' ? v=>Math.sign(v)*Math.abs(v)**.57 : v=>v;
  const x=(id==='distance'?1.44:1.39)*rounded(Math.cos(a))+(id==='forest'?.13*Math.sin(2*a):0);
  const z=.80*rounded(Math.sin(a))+(id==='gravel'?.13*Math.cos(3*a):id==='distance'?.15*Math.sin(2*a):0);
  return [x,height(id,x,z)+.012,z];
}
export function routeDistance(id,x,z){
  let nearest=Infinity;
  for(let i=0;i<100;i++){
    const p=route(id,i/100);
    nearest=Math.min(nearest,(x-p[0])**2+(z-p[2])**2);
  }
  return Math.sqrt(nearest);
}
export function terrainDetails(id,level){
  const guidance={
    urban:['Watch for crossings and turning traffic.','Stop-start riding makes brake checks and visibility especially useful.'],
    gravel:['Look ahead and choose a smooth line on loose gravel.','Loose surfaces change available grip. Check tread condition and follow the tire maker’s pressure guidance.'],
    forest:['Slow down before roots, wet surfaces and blind bends.','Traction varies with moisture, roots and loose soil. Brake early and ride only where cycling is permitted.'],
    distance:['Plan stops, carry water and check the bike before departure.','Plan repair supplies, check service intervals and confirm luggage-mount compatibility.'],
  };
  return guidance[id][level==='Beginner'?0:1];
}