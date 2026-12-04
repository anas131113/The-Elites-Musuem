// @ts-check
/** @typedef {'Beginner'|'Intermediate'|'Expert'} Level */
/** @typedef {'Comfort'|'Performance'|'Budget'|'Sustainability'|'Technical knowledge'} Priority */
/** @typedef {{level:Level,priority:Priority,activity:string}} Profile */
/** @typedef {{label:string,min:number,max:number}} Range */
/** @typedef {{functionalityTitle:string,functionalityValue:string}} Fact */
/** @typedef {{webLabel:string,designedFor?:string,commercialProductNature?:{label:string}, models:{skus?:{sizeValueLabel?:string}[]}[], functionalities:Fact[]}} ProductData */

export const terrains = {
  urban: {name:'Urban roads',color:'#4b62aa',ground:'#253144',component:'brakes',insight:'Stop-and-go riding makes predictable braking useful. The product sheet lists hydraulic disc brakes.'},
  gravel: {name:'Gravel paths',color:'#514b89',ground:'#373454',component:'wheels',insight:'Loose surfaces make tire choice important. The sheet lists Hutchinson Touareg 700 × 45 mm tires.'},
  forest: {name:'Forest trails',color:'#33735e',ground:'#243c34',component:'frame',insight:'The gravel frame and rigid fork suit mixed surfaces. Consider trail conditions and technical difficulty before choosing a route.'},
  distance: {name:'Long-distance adventures',color:'#8065bd',ground:'#413961',component:'drive',insight:'On longer routes, gearing and carrying essentials matter. The sheet lists a single chainring and a 12-speed drivetrain.'},
};

const categories = {
  chaussettes: {
    kind:'textile',title:'RS 100',subtitle:'Artengo · High sport socks',color:'#e0baff',
    modules:['fit','materials','care'],
    copy:{
      Beginner:'Getting started in tennis? A thicker knit under your heel, toes and sole cushions the places that press hardest into the shoe.',
      Intermediate:'Terry-loop knit reinforces high-contact areas. Explore the construction and match your EU shoe size to the pack.',
      Expert:'Inspect terry-loop placement and the exact fiber blend. The supplier lists abrasion and repeated-wash testing.',
    },
    points:[
      ['cuff','Cuff','The tall cuff covers the ankle.',''],
      ['heel','Heel','Thicker loops add cushioning under the heel.','bouclette'],
      ['toe','Toe','Thicker loops cushion the toes.','bouclette'],
      ['sole','Sole','Thicker terry-knit zones pad the footbed.','bouclette'],
    ],
  },
  gravel: {
    kind:'cycle',title:'GRVL AF',subtitle:'Van Rysel · Gravel bike',color:'#00e5ff',
    modules:['terrain','fit','workshop','specs'],
    copy:{
      Beginner:'Meet a bike for paved roads and loose paths. The gears help you find a comfortable pedalling rhythm as the slope changes.',
      Intermediate:'Explore the aluminium frame, mixed-surface tires and single-chainring drivetrain. Choose a terrain to see which components matter there.',
      Expert:'Inspect the 6061 frame, SRAM Apex 1×12 drivetrain, hydraulic flat-mount brakes and listed wheel and tire compatibility.',
    },
    points:[
      ['frame','Frame and fork','The aluminium frame supports the rider. The carbon fork connects the front wheel to the steering.','cadre aluminium|fourche'],
      ['drive','Drivetrain','One front chainring and twelve rear gears let you adjust how hard you pedal.','transmission'],
      ['brakes','Disc brakes','Squeezing the levers moves fluid to press brake pads against each disc.','freinage'],
      ['wheels','Wheels and tires','Tires are designed for mixed surfaces. Grip changes with conditions.','pneus|roues'],
    ],
  },
};

/** @template {ProductData} T @param {T} raw */
export function describeProduct(raw) {
  if (!raw?.webLabel || !Array.isArray(raw.models) || !Array.isArray(raw.functionalities)) {
    throw new Error('Invalid product fixture');
  }
  const nature = raw.commercialProductNature?.label;
  const category = nature === 'chaussettes' ? categories.chaussettes : nature === 'gravel' ? categories.gravel : {
    kind:'generic',title:raw.webLabel,subtitle:raw.designedFor,color:'#00e5ff',modules:['specs'],copy:{Beginner:'',Intermediate:'',Expert:''},points:[],
  };
  const sizeLabels = [...new Set(raw.models.flatMap(model => model.skus ?? []).flatMap(sku => sku.sizeValueLabel ? [sku.sizeValueLabel] : []))];
  const sizing = raw.functionalities.find(item => /choisir la taille/i.test(item.functionalityTitle))?.functionalityValue ?? '';
  const ranges = category.kind === 'cycle'
    ? Array.from(sizing.matchAll(/^([A-Z]+)\s*:\s*(\d+)\s*-\s*(\d+)\s*cm/gm), ([,label,min,max]) => ({label,min:+min,max:+max}))
    : sizeLabels.flatMap(label => {
      const match = /^(\d+)\s*\/\s*(\d+)$/.exec(label);
      return match ? [{label,min:+match[1],max:+match[2]}] : [];
    });
  const points = category.points.map(([id,label,simple,match]) => ({
    id,label,simple,
    technical: match ? raw.functionalities.filter(item => new RegExp(match,'i').test(item.functionalityTitle))
      .map(item => item.functionalityValue).join('\n\n') : '',
  }));
  return { ...category, raw, points, ranges, sizeLabels };
}

/** @param {Range[]} ranges @param {number} measurement */
export function fitMatches(ranges, measurement) {
  if (!Number.isFinite(measurement) || measurement <= 0) return [];
  return ranges.filter(({min,max}) => min <= measurement && measurement <= max);
}

const priorities = {
  Comfort:'Start with the fit guide and see where the equipment touches your body.',
  Performance:'Inspect the component or fabric construction that matters most for your activity.',
  Budget:'Check the fit and condition of the equipment you already own.',
  Sustainability:'Start with care and repair to keep equipment in use.',
  'Technical knowledge':'Open the source specifications for construction and compatibility details.',
};

/** @param {ReturnType<typeof describeProduct>} product @param {Profile} profile @param {keyof typeof terrains} terrain */
export function personalize(product, profile, terrain) {
  const cycle = product.kind === 'cycle';
  const beginner = profile.level === 'Beginner';
  const recommendations = cycle ? [
    ['Helmet',beginner ? 'Start with a helmet you can fit comfortably.' : 'Recheck fit with the glasses or cap you wear.'],
    terrain === 'urban' || profile.activity === 'Commuting' ? ['Visibility lights','Help other road users see you. Check local requirements.'] :
      terrain === 'distance' || profile.activity === 'Touring' ? ['Frame bag','Carry essentials. Check mounting points and protect the frame from rub.'] :
        terrain === 'forest' ? ['Protective glasses','Help keep dust and foliage away from your eyes.'] : ['Mini pump and repair kit','Choose tools compatible with your tire setup.'],
  ] : [
    profile.activity === 'Court sports' ? ['Court shoes','Try the socks with your court shoes to check fit during lateral movement.'] :
      ['Training shoes','Check fit with the shoes you use most. The supplier designed the RS 100 for beginner tennis.'],
    beginner ? ['Spare socks','Bring a dry pair for the trip home after a session.'] : ['Laundry mesh bag','Keep pairs together during a delicate wash.'],
  ];
  if (profile.priority === 'Sustainability') recommendations.unshift(cycle
    ? ['Workshop inspection','Assess worn components before you replace equipment.']
    : ['Mending kit','A small hole may be mendable while the surrounding knit is sound.']);
  if (profile.priority === 'Budget') recommendations.unshift(['Equipment you already own',priorities.Budget]);
  if (profile.priority === 'Performance' && cycle) recommendations.push(['Pressure gauge','Use compatible equipment and the manufacturer’s pressure limits.']);
  if (profile.priority === 'Technical knowledge' && cycle) recommendations.push(['Compatibility check','Compare supplied component specifications before replacing parts.']);
  if (profile.priority === 'Comfort' && cycle) recommendations.push(['Cycling gloves','Try the fit and feel on the handlebar.']);
  if (!cycle && product.kind !== 'textile') recommendations.length = 0;
  const first = profile.priority === 'Sustainability' ? (cycle ? 'workshop' : 'care') :
    profile.level === 'Expert' || profile.priority === 'Technical knowledge' ? (cycle ? 'specs' : 'materials') :
      beginner || profile.priority === 'Comfort' ? 'fit' : '';
  return {
    text:[product.copy[profile.level] || product.raw.designedFor,priorities[profile.priority]].filter(Boolean).join(' '),
    detail:!beginner || profile.priority === 'Technical knowledge',
    modules:[...product.modules].sort((a,b) => Number(b === first) - Number(a === first)),
    recommendations,
  };
}
