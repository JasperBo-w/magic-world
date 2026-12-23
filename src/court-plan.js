// The walk is four metres above the road to the north gate. In local site
// coordinates positive y points south. Every tread has its own bearing surface.
export function buildCourt(site, trim, ground) {
  const well = site('starWell');
  well.foot(-1.37,-1.37,1.37,1.37,'paving');
  trim.set(well.box('stone',-1.38,-1.38,0,1.38,1.38,.78,{role:'basin'}),'basin');

  // The observatory closes the west vista without blocking the old valley trail.
  const spire=site('courtSpire');
  spire.foot(-3.25,-3.25,3.25,3.25);
  for(let j=0;j<4;j++){
    const r=[2.9,2.7,2.27,1.82][j], h=j*3.6;
    for(const e of [-1,1]){
      for(let i=-1;i<=1;i++){
        const x=i*r*2/3;
        const id=spire.box('stone',x-r/3,e*(r-.27)-.27,h,x+r/3,e*(r-.27)+.27,h+3.24,{role:'ashlar'});
        if(i===0) trim.set(id,e>0?(j===0?'portico':'naveFront'):'naveBack');
      }
      const id=spire.box('stone',e*(r-.27)-.27,.54-r,h,e*(r-.27)+.27,r-.54,h+3.24,{role:'ashlar'});
      trim.set(id,e>0?'naveEast':'naveWest');
    }
    for(let i=-2;i<2;i++){
      const w=(r+.24)/2;
      spire.box('stone',i*w,-r-.24,h+3.24,(i+1)*w,r+.24,h+3.6,{role:'band'});
    }
  }
  for(let i=0;i<5;i++){
    const r=1.72-i*.345;
    trim.set(spire.box('tile',-r,-r,14.4+i*1.25,r,r,15.65+i*1.25,{role:'spire'}),'crown'+i);
  }
  for(const x of [-2.26,2.26]) for(const y of [-2.26,2.26]){
    const id=spire.box('timber',x-.32,y-.32,10.8,x+.32,y+.32,13.86,{role:'post'});
    trim.set(id,'pinnacle');
  }

  const bridge = site('skyWalk');
  for (let i=0;i<5;i++) {
    const x=-7.6+4*i;
    for (const [w,lo,hi,role] of [[.64,ground,.36,'base'],[.49,.36,2.25,'ashlar'],
      [.58,2.25,2.48,'band'],[.69,2.48,2.91,'ashlar'],[.9,2.91,3.23,'ashlar'],[1.2,3.23,3.56,'quoin']]) {
      bridge.box('stone',Math.max(-8.3,x-w),-1.36,lo,Math.min(8.5,x+w),1.36,hi,{role});
    }
    if(i===4) break;
    // Keep the spring of each arch above head height.
    const a=i===0?-8.3:x, b=i===3?8.5:x+4;
    const id=bridge.box('stone',a,-1.4,3.56,b,1.4,4,{role:'skyDeck'});
    trim.set(id,['bridgeLeft','bridge','bridge','bridgeRight'][i]);
    for(const side of [-1,1]) {
      if(i===0 && side===1) continue;
      const d=side*1.28;
      const rail=bridge.box('stone',a,d-.105,4,b,d+.105,4.86,{role:'parapet'});
      trim.set(rail,i===0?'railLong':i===3?'railShort':'crestRail');
    }
  }
  // The stair on the west approaches from the plaza. The eastern flight
  // comes down behind the shops. Both ends remain open at the landing.
  for(const east of [false,true]){
    const s=site(east?'stairEast':'stairWest');
    for(let j=0;j<20;j++){
      const hi=4.5-j*.45, lo=hi-.45, top=(j+1)*.2;
      const step=(m,a,b,z,h,role)=>east?s.box(m,lo,a,z,hi,b,h,{role}):s.box(m,a,lo,z,b,hi,h,{role});
      const r=east?1.4:1.7;
      step('stone',-r,r,ground,top,'courtTread');
      for(const side of [-1,1]){
        const u=side*(r-.13), post=j%5===0 || j===19;
        const id=step('stone',u-.13,u+.13,top,top+(post ? .87 : .48),'quoin');
        trim.set(id,post?'beacon':'coping');
      }
    }
  }
}
