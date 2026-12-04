import React, { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { describeProduct, personalize, terrains } from './engine.js';
import { Boundary, reportMuseumError } from '../../core/errors.jsx';
import { usePreferences } from './preferences.js';
import TerrainTablet from './TerrainTablet.jsx';
import { Choices, FitGuide, ProductFacts, Workshop } from './ExhibitDetails.jsx';
import { Accessibility, Narration, supportsWebGL } from './ExhibitAccess.jsx';
import SpatialProductTablet, {productFacts} from './SpatialProductTablet.jsx';
import MuseumZone from './MuseumZone.jsx';
import WorkshopTablet from './WorkshopTablet.jsx';
import { workshopBays } from './circular.js';
import { stops, workshopStops } from './spatial/layout.js';
import socks from './data/chaussettes.json';
import bicycle from './data/velo.json';
import './room.css';

const Scene=lazy(()=>import('./spatial/DecathlonScene.jsx'));
const products={textile:describeProduct(socks),gravel:describeProduct(bicycle)};
const sectionNames={product:'Exhibit',component:'Components',fit:'Fit guide',terrain:'Terrain',workshop:'Care & repair',
  care:'Care & repair',materials:'Materials',specs:'Specifications',profile:'Visitor profile',
  timeline:'Sports evolution',future:'Future concepts',circular:'Circular Sports Lab'};
const moduleKeys={textile:['materials','care'],cycle:['specs','workshop']};
const stationSummaries={
  core:'Choose how much detail you want and which priorities guide your visit.',
  timeline:'Explore sports equipment from 2006 to 2046, from verified history to imagined inventions.',
};

function Profile({profile,change,cycle}) {
  const fields=[
    ['level','Experience',['Beginner','Intermediate','Expert']],
    ['priority','Priority',['Comfort','Performance','Budget','Sustainability','Technical knowledge']],
    ['activity','Activity',cycle ? ['Gravel riding','Touring','Commuting'] : ['Court sports','General training']],
  ];
  return <div className="lab-fields">{fields.map(([key,label,values])=>
    <label key={key}>{label}<select value={profile[key]} onChange={event=>change({...profile,[key]:event.target.value})}>
      {values.map(value=><option key={value}>{value}</option>)}
    </select></label>)}</div>;
}

function ObjectNotes({product,notes,prefs,profile,setProfile}) {
  const text=prefs.simple ? product.copy.Beginner : notes.text;
  const reviews=product.raw.reviews;
  const pack=product.raw.models[0]?.webLabel.match(/lot de \d+/i)?.[0].replace('lot de ','Pack of ');
  return <>
    <p className="lab-kicker">{product.subtitle} · Representative model</p>
    <h2>{product.title}</h2>
    {pack && <p>{pack}</p>}
    <label className="tablet-level">Experience <select value={profile.level} onChange={event=>setProfile({...profile,level:event.target.value})}>
      {["Beginner","Intermediate","Expert"].map(level=><option key={level}>{level}</option>)}
    </select></label>
    <ul className="tablet-facts">{productFacts(product).map(fact=><li key={fact}>{fact}</li>)}</ul>
    <p aria-live="polite">{text}</p>
    <Narration key={text+prefs.muted} text={product.title+'. '+text} muted={prefs.muted}/>
    <details><summary>Equipment recommendations</summary>
      <dl>{notes.recommendations.map(([name,reason])=><React.Fragment key={name}><dt>{name}</dt><dd>{reason}</dd></React.Fragment>)}</dl>
    </details>
    <details><summary>Customer ratings archive</summary>
      <p>{reviews ? reviews.notation+'/5 from '+reviews.count.toLocaleString('en')+' ratings in the supplier archive. Individual reviews are unavailable.' : 'No review data supplied.'}</p>
    </details>
  </>;
}

function Components({product,point,setPoint,detail}) {
  return <section>
    <h3>{product.kind==='cycle' ? 'Component explorer' : 'Knit explorer'}</h3>
    <Choices label="Inspection points" items={product.points.map(item=>[item.id,item.label])} value={point.id} choose={setPoint}/>
    <div aria-live="polite"><h4>{point.label}</h4><p>{point.simple}</p></div>
    {detail && point.technical && <details key={point.id}><summary>Supplier notes (FR)</summary><p lang="fr">{point.technical}</p></details>}
  </section>;
}

function Guide({current,guided,act,trigger}) {
  return <details className="lab-menu">
    <summary ref={trigger}>Guided visit</summary>
    <div className="lab-menu-content">
      <button onClick={event=>{event.currentTarget.closest('details').open=false;guided();}}>Next guided stop</button>
      {Object.entries(stops).map(([id,stop])=><button key={id} aria-current={id===current ? 'location' : undefined} onClick={event=>{event.currentTarget.closest('details').open=false;act(id);}}>{stop.label}</button>)}
    </div>
  </details>;
}

function TouchControls({direction}) {
  return <div className="lab-touch" aria-label="Touch movement">
    {['forward','left','back','right'].map((id,index)=><button key={id} aria-label={'Move '+id}
      onPointerDown={event=>{event.currentTarget.setPointerCapture(event.pointerId);direction.current=id;direction.wake?.();}}
      onLostPointerCapture={()=>{direction.current=null;}} onPointerUp={()=>{direction.current=null;}}
      onPointerCancel={()=>{direction.current=null;}}>{['↑','←','↓','→'][index]}</button>)}
  </div>;
}

export default function DecathlonRoom({ active=true,initialCameraPosition,initialCameraOrientation,onExit,preferences,onPreferenceChange,onError }) {
  const [localPrefs,updatePrefs]=usePreferences(Boolean(preferences) || !active);
  const prefs=preferences ?? localPrefs;
  const change=onPreferenceChange ?? updatePrefs;
  const [failed,setFailed]=useState(false);
  const [webGL]=useState(supportsWebGL);
  const [selected,setSelected]=useState('');
  const [station,setStation]=useState('overview');
  const [panel,setPanel]=useState('');
  const [pointId,setPoint]=useState('');
  const [profile,setProfile]=useState({level:'Beginner',priority:'Comfort',activity:'Gravel riding'});
  const [terrain,setTerrain]=useState('gravel');
  const [simulation,setSimulation]=useState({view:'overview',visibility:'full',playing:true,speed:1,restart:0,reset:0});
  const [lifecycle,setLifecycle]=useState(0);
  const [workshopStep,setWorkshopStep]=useState(0);
  const [archiveYear,setArchiveYear]=useState(2);
  const [exploded,setExploded]=useState(false);
  const [command,setCommand]=useState(null);
  const direction=useRef(null);
  const dialog=useRef(null);
  const previousFocus=useRef(null);
  const guideTrigger=useRef(null);
  const viewport=useRef(null);
  const controls=useRef({dismissed:new Set()}).current;
  const [locked,setLocked]=useState(false);
  const [dragMode,setDragMode]=useState(false);
  const [nearby,setNearby]=useState(null);
  const [preview,setPreview]=useState(null);
  useEffect(()=>{
    if (nearby) {setPreview(nearby);return;}
    const timeout=setTimeout(()=>setPreview(null),prefs.motion ? 0 : 170);
    return ()=>clearTimeout(timeout);
  },[nearby,prefs.motion]);
  const disabled=!webGL || failed;
  const flat=prefs.flat || disabled;
  const log=useCallback(code=>{
    reportMuseumError('decathlon-scene',code);
    onError?.({scope:'decathlon-scene',code});
  },[onError]);
  useEffect(()=>{if(!webGL)log('webgl-unavailable');},[webGL,log]);
  const lockError=useCallback(()=>setDragMode(true),[]);
  const contextLost=useCallback(()=>{setFailed(true);log('webgl-context-lost');},[log]);
  const renderFailed=useCallback(()=>{setFailed(true);onError?.({scope:"decathlon-scene",code:"render-failed"});},[onError]);
  const product=products[selected] ?? products.gravel;
  const cycle=product.kind==='cycle';
  const point=product.points.find(item=>item.id===pointId) ?? product.points[0];
  const notes=personalize(product,prefs.simple ? {...profile,level:'Beginner'} : profile,terrain);
  const detail=notes.detail && !prefs.simple;
  const terrainNotes=personalize(products.gravel,prefs.simple ? {...profile,level:'Beginner',activity:'Gravel riding'} : {...profile,activity:cycle ? profile.activity : 'Gravel riding'},terrain);

  function select(id) {
    if(id!=='gravel' && id!=='textile') return;
    if(id===selected)return;
    setSelected(id);setPoint('');setExploded(false);
    setProfile(current=>({...current,activity:id==='gravel' ? 'Gravel riding':'Court sports'}));
  }
  function chooseTerrain(id) {
    select('gravel');setTerrain(id);setPoint(terrains[id].component);
  }
  function dismiss(resume=false) {
    setPanel('');
    controls.anchor=null;
    if (resume && !flat && !dragMode && !matchMedia('(pointer:coarse)').matches) controls.request?.();
    else requestAnimationFrame(restoreFocus);
  }
  function restoreFocus() {
    const previous=previousFocus.current;
    if(previous?.isConnected && previous.getClientRects().length)previous.focus({preventScroll:true});
    else guideTrigger.current?.focus({preventScroll:true});
  }
  function hideNearby() {
    if (nearby) controls.dismissed.add(nearby.id);
    controls.nearby=null;
    setNearby(null);
    viewport.current?.querySelector('canvas')?.focus({preventScroll:true});
    direction.wake?.();
  }
  function act(id,next,selection,guide=false) {
    if(id==='terrainApproach'){
      controls.unlock?.();controls.anchor=null;setStation(id);setPanel('');setCommand({id});return;
    }
    if(id==='overview'){
      controls.unlock?.();controls.anchor=null;setStation(id);setCommand({id});setPanel('');return;
    }
    if(!panel) previousFocus.current=document.activeElement;
    controls.unlock?.();
    controls.anchor=!guide && (products[id] || workshopStops[id]) ? id : null;
    select(id);
    if(next==='component' && selection)setPoint(selection);
    if(next==='terrain' && selection)chooseTerrain(selection);
    if(next==='timeline' && Number.isInteger(selection))setArchiveYear(selection);
    if(next==='circular' && Number.isInteger(selection)){setLifecycle(selection);setWorkshopStep(0);}
    setStation(id);
    setPanel(next || (id==='core' ? 'profile' : products[id] ? 'product' : id));
    if(next==='terrain' || id==='terrain'){
      select('gravel');setCommand(null);
      setSimulation(previous=>({...previous,view:'overview',reset:previous.reset+1}));
    } else if(guide && !flat) setCommand({id});
  }
  useEffect(()=>{
    if(!panel)return;
    dialog.current?.focus();
  },[panel]);
  useEffect(()=>{
    if(!panel)return;
    function escape(event){if(event.key==="Escape"){event.preventDefault();setPanel("");controls.anchor=null;requestAnimationFrame(restoreFocus);}}
    window.addEventListener('keydown',escape);
    return ()=>window.removeEventListener('keydown',escape);
  },[panel,controls]);

  function guided() {
    const sequence=profile.priority==='Sustainability' ? ['circular','textile','gravel','timeline'] :
      profile.level==='Expert' ? ['gravel','terrain','textile','timeline'] : ['textile','gravel','core','timeline','circular'];
    act(sequence[(sequence.indexOf(station)+1)%sequence.length],undefined,undefined,true);
  }

  const visiblePreview=nearby ?? preview;
  const objectPanel=['product','component','fit','materials','specs','care','workshop'].includes(panel);
  const first=notes.modules.filter(key=>['fit',...moduleKeys[product.kind]].includes(key));
  const tabs=['product','component',...first,...(cycle ? ['terrain'] : [])];
  if(!active)return null;
  return <main id="main" data-station={station} data-control-mode={flat ? "accessible" : panel ? "tablet" : locked ? "exploration" : "paused"} className={'chameleon-room'+(flat?' lab-flat':'')+(prefs.contrast?' lab-contrast':'')}>
    {!flat && <div className="lab-canvas" ref={viewport}>
      <Boundary scope="decathlon-scene" fallback={<SceneFailure onFailure={renderFailed}/>}>
        <Suspense fallback={<div className="lab-loading" role="status">Opening Chameleon Lab…</div>}>
          <Scene initialCameraPosition={initialCameraPosition} initialOrientation={initialCameraOrientation} controls={controls} onNearby={setNearby} onLockChange={setLocked} onLockError={lockError} preferences={prefs} onInteract={act} onContextLoss={contextLost}
            productKind={selected ? product.kind : undefined} point={pointId} profile={profile.level} technical={detail}
            terrain={terrain} terrainInspection={panel==='terrain'} simulation={simulation} lifecycle={lifecycle} workshopStep={workshopStep} archiveYear={archiveYear} exploded={exploded} command={command} direction={direction} blocked={Boolean(panel)}/>
        </Suspense>
      </Boundary>
    </div>}
    <header className="lab-hud"><div className="lab-signature"><span>DECATHLON DIGITAL</span><h1>CHAMELEON LAB <em>2046</em></h1></div>
      <nav aria-label="Exhibition controls">
        <Guide current={station} guided={guided} trigger={guideTrigger} act={id=>act(id,undefined,undefined,true)}/>
        <button onClick={()=>act('overview')}>Reset view</button>
        <Accessibility prefs={prefs} change={change}/>
        {onExit && <button onClick={onExit}>Exit room</button>}
      </nav>
    </header>
    {flat && <section className="lab-map" aria-label="Accessible exhibit directory">
      <p className="lab-kicker" role="status">{disabled ? '3D unavailable · Accessible exhibit guide' : 'Accessible exhibit guide · 2D'}</p>
      <h2>Explore the exhibition</h2>
      <div>{Object.entries(stops).filter(([id])=>id!=='overview' && id!=='terrainApproach').map(([id,stop])=><button key={id} onClick={()=>act(id)}>{stop.label}</button>)}</div>
      <p>The future of sport adapts to you.</p>
    </section>}
    {!flat && !panel && <><div className="lab-aim" aria-hidden="true"/><TouchControls direction={direction}/>
      {!locked && <p className="lab-hint"><strong className="keyboard-hint">{dragMode ? "Drag to explore" : "Click to explore"}</strong><span className="keyboard-hint">{dragMode ? "Drag to look · ZQSD/WASD to move · E to interact" : "Mouse to look · ZQSD/WASD to move · E to interact · ESC to release"}</span><span className="touch-hint">Drag to look · Tap an exhibit to inspect</span></p>}
      {locked && nearby?.interactive && <p className="lab-hint">Press E to interact</p>}</>}
    <div className="lab-spatial-layer" ref={node=>{controls.space=node;}}>
      {!flat && !panel && visiblePreview && <div className="lab-preview-transition" data-leaving={!nearby} inert={!nearby} aria-hidden={!nearby || undefined}>
        {stationSummaries[visiblePreview.id] ? <section className="proximity-tablet" aria-label={stops[visiblePreview.id].label+' nearby station'}>
          <div className="proximity-top"><span>CHAMELEON LAB 2046</span><button type="button" aria-label="Dismiss nearby exhibit" onClick={hideNearby}>×</button></div>
          <h2>{stops[visiblePreview.id].label}</h2><p>{stationSummaries[visiblePreview.id]}</p>
          <button type="button" disabled={!nearby?.interactive} onClick={()=>act(visiblePreview.id,visiblePreview.panel)}>Open station</button>
        </section> : visiblePreview.id==='terrain' ? <TerrainTablet peek terrain={terrain} choose={chooseTerrain} profile={profile} prefs={prefs} onOpen={()=>act('terrain','terrain')} onDismiss={hideNearby}/> : visiblePreview.workshopIndex!==undefined ? <WorkshopTablet product={product} profile={profile} prefs={prefs} index={visiblePreview.workshopIndex}
          onOpen={()=>act(visiblePreview.id,'circular',visiblePreview.workshopIndex)} onDismiss={hideNearby}/> : <SpatialProductTablet key={visiblePreview.id} product={products[visiblePreview.id]} profile={profile}
          simple={prefs.simple} interactive={Boolean(nearby?.interactive)} onOpen={()=>act(visiblePreview.id,'product')} onDismiss={hideNearby}/>}
      </div>}
    </div>
    {panel && <section className={"lab-sheet"+(controls.anchor && !flat ? " lab-world-sheet" : "")} style={controls.anchor && !flat ? {"--anchor-x":controls.space?.style.getPropertyValue("--anchor-x"),"--anchor-y":controls.space?.style.getPropertyValue("--anchor-y")} : undefined} ref={dialog} tabIndex={-1} aria-label={sectionNames[panel]}>
      <div className="lab-sheet-head"><span>{(stops[station] ?? workshopStops[station]).label}</span><button onClick={event=>dismiss(event.detail>0 && !flat)}>{flat ? "Close exhibit" : "Continue exploring"}</button></div>
      {objectPanel && <Choices label="Product stations" items={tabs.map(key=>[key,sectionNames[key]])} value={panel}
        choose={key=>key==='terrain' ? act('terrain','terrain') : setPanel(key)}/>}
      {panel==='product' && <ObjectNotes product={product} notes={notes} prefs={prefs} profile={profile} setProfile={setProfile}/>}
      {panel==='component' && <Components product={product} point={point} setPoint={setPoint} detail={detail}/>}
      {panel==='fit' && <FitGuide key={product.kind} product={product}/>}
      {panel==='materials' && <ProductFacts product={product} detail={detail} kind="materials"/>}
      {panel==='specs' && <ProductFacts product={product} detail={detail} kind="specs"/>}
      {['care','workshop'].includes(panel) && <Workshop product={product} exploded={exploded}
        toggleExploded={cycle && !flat ? ()=>setExploded(!exploded) : undefined} openCircular={()=>act('circular','circular')}/>}
      {panel==='profile' && <><h2>Set your visitor profile</h2><Profile profile={profile} change={setProfile} cycle={cycle}/></>}
      {panel==='terrain' && <TerrainTablet terrain={terrain} choose={chooseTerrain} profile={profile} changeProfile={setProfile} simulation={simulation} update={setSimulation} notes={terrainNotes} product={products.gravel} prefs={prefs} flat={flat}/>}
      {panel==='circular' && <WorkshopTablet interact product={product} profile={profile} changeProfile={setProfile} prefs={prefs} index={lifecycle} step={workshopStep} setStep={setWorkshopStep}
        selectProduct={id=>{select(id);setWorkshopStep(0);}} chooseBay={index=>act(workshopBays[index].id,'circular',index,true)}/>}
      {['timeline','future'].includes(panel) && <MuseumZone key={panel} zone={panel} product={product}
        initialIndex={panel==='timeline' ? archiveYear : 0} onChange={panel==='timeline' ? setArchiveYear : undefined}/>}
      {['timeline','future'].includes(panel) && <button onClick={()=>setPanel(panel==='timeline'?'future':'timeline')}>
        {panel==='timeline' ? 'Explore imagined 2046 concepts' : 'Open historical timeline'}</button>}
    </section>}
  </main>;
}

function SceneFailure({onFailure}) {
  useEffect(()=>{onFailure();},[onFailure]);
  return <div role="status">Opening accessible exhibit guide…</div>;
}
