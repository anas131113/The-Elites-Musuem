import React, { useState } from 'react';
import { Choices } from './ExhibitDetails.jsx';

const gallery = {
  timeline: {
    title: 'Evolution gallery',
    label: '2006–2046',
    stories: [
      ['2006','Verified history','Running shoes meet portable audio','Nike and Apple announced a shoe sensor that sent running pace and distance to an iPod nano.','https://www.apple.com/newsroom/2006/05/23Nike-and-Apple-Team-Up-to-Launch-Nike-iPod/'],
      ['2022','Verified history','Gravel gains a world championship','The inaugural UCI Gravel World Championships ran in Veneto, Italy, across a mix of paved and unsealed roads.','https://www.uci.org/article/the-history-makers-reflections-on-the-first-ever-uci-gravel-world/2luzniW0Z2zfSrAvgIi5Ky'],
      ['2026','Reference exhibits','From knit loops to mixed terrain','The sponsor archive pairs Artengo RS 100 tennis socks and a Van Rysel GRVL AF gravel bike.'],
      ['2036','Imagined future','Equipment designed for repair','Imagine an equipment label that carries repair instructions and a record of replaced parts.'],
      ['2046','Imagined future','Materials that adapt','Imagine equipment that responds to changing conditions and the needs of different athletes.'],
    ],
  },
  future: {
    title: 'Future Sports Lab',
    label: 'Imagined concepts · 2046',
    stories: [
      ['Self-repairing knit','','Self-repairing knit','Imagine woven channels that help close small tears. How could you repair the channels when they wear out?'],
      ['Thermal layers','','Adaptive thermal layers','Imagine a training layer with vents that respond to temperature changes. A manual control keeps the athlete in charge.'],
      ['Serviceable hub','','Serviceable sensor hub','A replaceable bike sensor could make it possible to keep the wheel in service after the electronics wear out.'],
    ],
  },
};

const lifecycle = [
  ['Maintain','Clean gently, check the tires and chain, and store dry. The supplier advises against pressure washing.','Use a delicate wash cycle and follow the label.'],
  ['Repair','Ask a workshop to check brake wear and confirm parts compatibility.','Consider mending small holes while the surrounding knit is sound.'],
  ['Second Life','Have a used bike inspected before passing it on. Keep maintenance and component records.','Follow local reuse policies. Pass on clean and wearable pairs where accepted.'],
  ['Recycle','Check local collection guidance for metal, rubber and mixed components.','Check whether local textile collection accepts this fiber blend.'],
];

export default function MuseumZone({ zone, product, initialIndex, onChange }) {
  const [index, setIndex] = useState(initialIndex ?? (zone === 'timeline' ? 2 : 0));
  const exhibit = gallery[zone] ?? {
    title: 'Circular Sports Lab', label: product.subtitle,
    stories: lifecycle.map(([title,bike,sock]) => [title,'General guidance',title,product.kind === 'cycle' ? bike : sock]),
  };
  const [, status, title, copy, source] = exhibit.stories[index];
  return <section className={'zone zone-' + zone} aria-labelledby="zone-title">
    <p className="eyebrow">{exhibit.label}</p><h2 id="zone-title">{exhibit.title}</h2>
    <Choices label={exhibit.title} items={exhibit.stories.map(([item],i) => [i,item])} value={index} choose={next=>{setIndex(next);onChange?.(next);}}/>
    <div className="zone-story" aria-live="polite">
      {status && <small>{status}</small>}<h3>{title}</h3><p>{copy}</p>{source && <a href={source}>Historical source</a>}
    </div>
  </section>;
}
