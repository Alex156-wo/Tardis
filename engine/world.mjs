// Shared world validation and deterministic helpers; safe to run in Node tests.
export function validateWorld(world){
  const check=(ok,msg)=>{if(!ok)throw new Error('Invalid world pack: '+msg);};
  const id=x=>typeof x==='string'&&/^[a-z0-9_-]+$/.test(x);
  check(world&&id(world.id),'world id');
  check(typeof world.title==='string'&&typeof world.subtitle==='string'&&typeof world.notice==='string','branding');
  check(Array.isArray(world.coreContactIds)&&world.coreContactIds.length>0&&world.coreContactIds.every(id)&&new Set(world.coreContactIds).size===world.coreContactIds.length,'core contacts');
  check(world.coreContactIds.includes(world.primaryContactId),'primary contact');
  check(Array.isArray(world.personalAnchorSlots)&&world.personalAnchorSlots.length>0&&world.personalAnchorSlots.every(s=>id(s.id)),'anchor slots');
  check(Array.isArray(world.personalAnchorScenarios)&&world.personalAnchorScenarios.length>0,'anchor scenarios');
  check(Array.isArray(world.gameAffinityIds),'game affinity contacts');
  check(Array.isArray(world.gifts)&&world.gifts.length>0,'gift catalog');
  const ids=new Set();
  for(const item of world.gifts){
    check(id(item.id)&&!ids.has(item.id),'unique gift id');ids.add(item.id);
    check(typeof item.name==='string'&&typeof item.en==='string'&&typeof item.icon==='string'&&['clothes','food','other'].includes(item.category)&&typeof item.rare==='boolean','gift fields');
    check(!item.rare||world.coreContactIds.includes(item.favorite),'rare gift recipient');
  }
  if(world.characters){
    check(Array.isArray(world.characters)&&world.characters.length>0,'character list');
    const known=new Set();
    for(const c of world.characters){check(id(c.id)&&!known.has(c.id)&&typeof c.name==='string'&&typeof c.persona==='string'&&typeof c.voiceName==='string'&&['EARTH','VIP','VILLAIN','LEGACY','DOCTOR'].includes(c.type)&&Array.isArray(c.scenarios)&&c.scenarios.length>0&&c.scenarios.every(v=>typeof v==='string'&&v.trim()),'character fields');known.add(c.id);}
    check(world.coreContactIds.every(x=>known.has(x)),'core contact missing from characters');
    check(world.gameAffinityIds.every(x=>known.has(x)),'unknown game affinity contact');
  }else check(world.id==='doctor-who','custom worlds must define characters');
  return world;
}
export function worldStorageKey(worldId,key){return worldId==='doctor-who'?key:worldId+':'+key;}
export function pickWorldCaller(world,random=Math.random){
  if(!world.characters?.length)throw new Error('World needs characters for generic events.');
  const c=world.characters[Math.min(world.characters.length-1,Math.floor(random()*world.characters.length))];
  return {...c,currentScenario:c.scenarios[Math.min(c.scenarios.length-1,Math.floor(random()*c.scenarios.length))]};
}
