import React from 'react';
import {Choices} from './ExhibitDetails.jsx';
import {terrains} from './engine.js';
import {terrainDetails} from './spatial/terrain/topography.js';

const views=[['overview','Overview'],['top','Top-down view'],['side','Side view'],['follow','Follow cyclist']];
const visibility=[['full','Full landscape'],['clear','Clear route'],['terrain','Terrain only']];
const options=Object.keys(terrains).map(key=>[key,terrains[key].name]);
export default function TerrainTablet({terrain,choose,profile,changeProfile,simulation,update,notes,product,prefs,peek=false,onOpen,onDismiss,flat=false}){
  const selected=terrains[terrain];
  const level=prefs.simple?'Beginner':profile.level;
  const component=product?.points.find(point=>point.id===selected.component);
  const set=(key,value)=>update(previous=>({...previous,[key]:value}));
  return <section className={peek?'proximity-tablet terrain-preview':'terrain-controls'} aria-label={peek?'Terrain simulator nearby station':'Terrain simulation controls'}>
    <div className="proximity-top"><span>SMART TERRAIN EXPERIENCE 2046</span>{peek && <button type="button" aria-label="Dismiss nearby exhibit" onClick={onDismiss}>×</button>}</div>
    <h2>Terrain simulator</h2>
    <p aria-live="polite"><strong>{selected.name}</strong> · {terrainDetails(terrain,level)}</p>
    <Choices label="Terrain type" items={options} value={terrain} choose={choose}/>
    {peek ? <footer><span>Illustrative ride</span><button type="button" onClick={onOpen}>Explore Terrain</button></footer> : <>
      <p><small>Illustrative route and animation. Performance is unmeasured.</small></p>
      {prefs.motion && <p><small>Reduced motion freezes the rider and makes camera changes immediate.</small></p>}
      <label className="tablet-level">Experience<select value={profile.level} onChange={e=>changeProfile({...profile,level:e.target.value})}><option>Beginner</option><option>Intermediate</option><option>Expert</option></select></label>
      <details open><summary>Ride controls</summary>
        <div className="choices"><button disabled={flat || prefs.motion} onClick={()=>set('playing',!simulation.playing)}>{simulation.playing?'Pause':'Play'}</button>
          <button disabled={flat} onClick={()=>set('restart',simulation.restart+1)}>Restart</button>
          <label>Playback speed<select disabled={flat} value={simulation.speed} onChange={e=>set('speed',+e.target.value)}><option value={.5}>0.5×</option><option value={1}>1×</option><option value={1.5}>1.5×</option><option value={2}>2×</option></select></label></div>
      </details>
      {!flat && <details open><summary>Camera and visibility</summary>
        <Choices label="Terrain camera" items={views} value={simulation.view} choose={v=>set('view',v)}/>
        <button onClick={()=>update(previous=>({...previous,view:'overview',reset:previous.reset+1}))}>Reset terrain view</button>
        <Choices label="Landscape visibility" items={visibility} value={simulation.visibility} choose={v=>set('visibility',v)}/>
      </details>}
      <details open={level === 'Expert' || undefined}><summary>Bike characteristics and accessories</summary>
        <p>{selected.insight}</p>
        {level!=='Beginner' && component && <p><strong>{component.label}</strong> · {component.simple}</p>}
        {level==='Expert' && component?.technical && <p lang="fr">{component.technical}</p>}
        {level==='Expert' && <p>Compare reach, clearance and riding position when fitting. Geometry and accessory compatibility can vary by size and configuration.</p>}
        {notes.recommendations.map(([label,text])=><p key={label}><strong>{label}</strong> · {text}</p>)}
      </details>
    </>}
  </section>;
}
