import React from 'react';

export function productFacts(product) {
  if (product.kind === 'cycle') return ['6061 aluminium frame', 'SRAM Apex 1×12', 'Hydraulic disc brakes'];
  const pack = product.raw.models[0]?.webLabel.match(/lot de \d+/i)?.[0].replace('lot de ', 'Pack of ');
  return [pack, 'Terry-knit cushioning', 'Beginner tennis'].filter(Boolean);
}

export default function SpatialProductTablet({product, profile, simple, interactive, onOpen, onDismiss}) {
  const level = simple ? 'Beginner' : profile.level;
  return <section className={'proximity-tablet ' + product.kind} aria-label={product.title + ' nearby exhibit'}>
    <div className="proximity-top">
      <span>{product.subtitle}</span>
      <button type="button" className="proximity-dismiss" aria-label="Dismiss nearby exhibit" onClick={onDismiss}>×</button>
    </div>
    <h2>{product.title}</h2>
    <p>{product.copy[level]}</p>
    <ul>{productFacts(product).map(fact => <li key={fact}>{fact}</li>)}</ul>
    <footer><span>{level}</span><button type="button" onClick={onOpen} disabled={!interactive}>Explore more</button></footer>
  </section>;
}
