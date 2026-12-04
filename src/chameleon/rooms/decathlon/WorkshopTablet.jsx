import React from 'react';
import { experienceLevels, workshopAdvice, workshopBays, workshopSteps } from './circular.js';
import { Narration } from './ExhibitAccess.jsx';
import { Choices } from './ExhibitDetails.jsx';

export default function WorkshopTablet({product,profile,changeProfile,prefs,index,step,setStep,interact,onOpen,onDismiss,chooseBay,selectProduct}) {
  const bay=workshopBays[index];
  const copy=workshopAdvice(product,prefs.simple ? {...profile,level:'Beginner'} : profile,index);
  const steps=workshopSteps(product,index);
  return <section className={interact ? 'workshop-controls' : 'proximity-tablet workshop-preview'} aria-label={bay.title+(interact?' station':' nearby station')}>
    <div className="proximity-top"><span>{product.subtitle}</span>{!interact && <button type="button" aria-label="Dismiss nearby exhibit" onClick={onDismiss}>×</button>}</div>
    <h2>{bay.title}</h2>
    <p aria-live="polite">{copy}</p>
    {interact ? <>
      <Choices label="Workshop stations" items={workshopBays.map(({name},i)=>[i,name])} value={index} choose={chooseBay}/>
      <label className="tablet-level">Equipment<select value={product.kind==='textile'?'textile':'gravel'} onChange={e=>selectProduct(e.target.value)}><option value="gravel">Van Rysel Gravel</option><option value="textile">Artengo RS 100 socks</option></select></label>
      <label className="tablet-level">Experience<select value={profile.level} onChange={e=>changeProfile({...profile,level:e.target.value})}>{experienceLevels.map(level=><option key={level}>{level}</option>)}</select></label>
      <details open><summary>{index===2?'Before and after restoration':index===0?'Care demonstration':'Inspect the workstation'}</summary>
        <Choices label="Workshop demonstration" items={steps.map((text,i)=>[i+1,text])} value={step} choose={setStep}/>
        {step>0 && <p role="status">{steps[step-1]}. {index===2?'Illustrative restoration. Exact work depends on inspection.':'For the actual item, follow its care instructions and confirm local service options.'}</p>}
      </details>
      <Narration key={copy+prefs.muted} text={bay.title+'. '+copy} muted={prefs.muted}/>
    </> : <footer><span>{profile.level} · {steps[0]}</span><button type="button" onClick={onOpen}>Open station</button></footer>}
  </section>;
}