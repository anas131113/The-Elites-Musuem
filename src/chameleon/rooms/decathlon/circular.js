export const workshopBays = [
  {id:'maintenance',name:'Maintain',title:'Maintenance',x:-7.42,color:'#8ce8fa'},
  {id:'repair',name:'Repair',title:'Repair workshop',x:-5.64,color:'#ffc184'},
  {id:'second-life',name:'Second Life',title:'Second Life',x:-3.83,color:'#c9f681'},
  {id:'recovery',name:'Recycle',title:'Material recovery',x:-2.05,color:'#8ce8fa'},
];
export const workshopDepth=-7.04;
const bicycle=[
  ['Dirt and moisture speed up wear. Wipe the bike down and let it dry.','Use a soft brush on the drivetrain. Keep lubricant off brake pads and discs.','Inspect chain wear before deciding whether to clean, lubricate or replace it. Use lubricant suited to the conditions.'],
  ['If braking feels different or a wheel rubs, have the bike checked.','Inspect the wheel, tire and brake parts separately before ordering a replacement.','Confirm rotor, pad, axle and tire compatibility with the component documentation or a workshop.'],
  ['A refurbished bike can keep usable equipment in service and give you another option when buying.','Ask what was inspected, adjusted or replaced. Keep the service record.','Check the frame, braking and drivetrain condition and verify replacement-part compatibility.'],
  ['Separate worn tires from metal parts and check local collection options.','Ask a collection facility whether it accepts tires, tubes, or mixed bike parts.','Separate aluminum from mixed assemblies when permitted. Composite and contaminated parts may need specialist collection.'],
];
const textile=[
  ['Follow the care label and let the socks dry fully before putting them away.','Follow the care label for washing and drying. Inspect the heel and toe for thinning.','Abrasion and repeated washing can change fit. Compare the reinforced zones and cuff elasticity over time.'],
  ['Mend a small hole if the fabric around it is still sound.','Check the seam and surrounding knit before stitching. Replace socks that slip or rub.','Reinforce localized damage with compatible stretch. Extensive thinning or degraded elastic can make a repair impractical.'],
  ['Keep intact socks in use. Check local acceptance before donating clean, wearable pairs.','Match usable pairs and inspect the cuffs, heels and soles before reuse.','Keep fit and cushioning in mind when deciding whether to reuse, repurpose or send a pair to textile collection.'],
  ['Check whether your local textile collection accepts worn socks.','Send clean, dry textiles to an appropriate collection point if accepted.','Blended fibers can be difficult to separate. Check which mixes the local facility accepts.'],
];
export const experienceLevels=['Beginner','Intermediate','Expert'];
export function workshopAdvice(product,profile,index){
  const level=Math.max(0,experienceLevels.indexOf(profile.level));
  return (product.kind==='textile' ? textile : bicycle)[index][level];
}
export function workshopSteps(product,index){
  const soft=product.kind==='textile';
  return [
    soft ? ['Read the care label','Check the heel and toe','Let the socks dry'] : ['Brush off grit','Dry the chain','Lubricate the links'],
    soft ? ['Inspect the cuff','Check the heel','Mend a seam'] : ['Wheel and tire','Brake rotor','Frame and clamp'],
    soft ? ['Inspect the pair','Mend localized wear','Keep a wearable pair'] : ['Inspect the used bike','Service worn components','Check before reuse'],
    soft ? ['Check the fiber blend','Keep textiles clean and dry','Check local textile acceptance'] : ['Separate the tires','Sort aluminum components','Check local collection'],
  ][index];
}