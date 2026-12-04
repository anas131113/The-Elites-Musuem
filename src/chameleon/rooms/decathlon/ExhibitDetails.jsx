import React, { useState } from 'react';
import { fitMatches } from './engine.js';

export function Choices({ label, items, value, choose }) {
  return <div className="choices" role="group" aria-label={label}>
    {items.map(([id,text]) => <button key={id} type="button" aria-pressed={id === value} onClick={() => choose(id)}>{text}</button>)}
  </div>;
}

export function FitGuide({ product }) {
  const cycle = product.kind === 'cycle';
  const [measurement, setMeasurement] = useState('');
  const [inseam, setInseam] = useState('');
  const [size, setSize] = useState('');
  const matches = fitMatches(product.ranges, Number(measurement));
  return <section className="module"><h3>Fit guide</h3>
    <div className="field-row">
      <label>{cycle ? 'Height (cm)' : 'EU shoe size'}<input type="number" min="1" step="any" inputMode="decimal" value={measurement} onChange={event => setMeasurement(event.target.value)}/></label>
      {cycle && <label>Inseam (cm, optional)<input type="number" min="1" step="any" inputMode="decimal" value={inseam} onChange={event => setInseam(event.target.value)}/></label>}
      <label>Explore a size<select value={size} onChange={event => setSize(event.target.value)}>
        <option value="">Choose a size</option>{product.sizeLabels.map(label => <option key={label}>{label}</option>)}
      </select></label>
    </div>
    <p role="status" className="guide-result">{measurement && (matches.length ?
      'Chart match: ' + matches.map(range => range.label).join(' or ') + (cycle && matches.length > 1 ? '. The supplier suggests the smaller size for a more comfortable, manoeuvrable fit.' : '.') :
      'This measurement is outside the supplied size ranges.')}{size && ' Selected: ' + size + '.'}</p>
    {cycle && <p>{measurement && inseam && (+inseam <= 0 || +inseam >= +measurement) ? 'Enter an inseam shorter than your height. ' : ''}
      The supplier chart maps height to frame size. It gives no inseam thresholds. Confirm standover clearance and reach during a fitting.</p>}
    <details><summary>Supplier size ranges</summary><ul>{product.ranges.map(({label,min,max}) => <li key={label}>{label} · {min}–{max}{cycle ? ' cm' : ' EU'}</li>)}</ul></details>
  </section>;
}

export function ProductFacts({ product, detail, kind }) {
  const raw = product.raw;
  if (kind === 'materials') return <section className="module"><h3>Knit and materials</h3>
    <p lang="fr">{raw.models[0]?.composition}</p><p lang={detail ? 'fr' : 'en'}>{detail ? raw.functionalities[0]?.functionalityValue : 'Terry loops reinforce the heel, toes and sole.'}</p>
    <details><summary>Resistance testing · supplier notes (FR)</summary><p lang="fr">{raw.labTests}</p></details>
  </section>;
  return <section className="module"><h3>Source specifications</h3>
    <details open={detail || undefined}><summary>Technical data (FR)</summary>
      <dl className="spec-list" lang="fr">{raw.structurationValues?.filter(item => !/^non concerné$/i.test(item.structurationValueLabel)).map(item =>
        <React.Fragment key={item.structurationValueStructurationTypeId}><dt>{item.structurationTypeLabel}</dt><dd>{item.structurationValueLabel}</dd></React.Fragment>)}</dl>
      {detail && raw.functionalities.filter(item => /cadre|fourche|roues|pneus|transmission|freinage/i.test(item.functionalityTitle)).map(item =>
        <details key={item.functionalityTitle} lang="fr"><summary>{item.functionalityTitle}</summary><p>{item.functionalityValue}</p></details>)}
    </details>
  </section>;
}

export function Workshop({ product, exploded, toggleExploded, openCircular }) {
  const cycle = product.kind === 'cycle';
  const spareParts = product.raw.models[0]?.sparePartsUrl;
  return <section className="module"><h3>{cycle ? 'Workshop and repair' : 'Care and repair'}</h3>
    <p>{cycle ? 'Inspect wear on the brake pads, drivetrain and tires. Ask a workshop to confirm service or compatible parts.' : 'Use a delicate cycle and wash before the first wear, as the supplier recommends.'}</p>
    {cycle && toggleExploded && <button type="button" aria-pressed={exploded} onClick={toggleExploded}>{exploded ? 'Reassemble model' : 'Separate model components'}</button>}
    <button type="button" onClick={openCircular}>Explore the product lifecycle</button>
    {cycle && spareParts && <p><a href={new URL(spareParts, 'https://www.decathlon.fr/').href}>Supplier parts reference</a> · Check local workshop availability directly.</p>}
  </section>;
}
