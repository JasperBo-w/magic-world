// The crossing at z=106 and the stair landing at z=95 stay open.
// Narrower, taller gables face one another towards the clock square.
export const avenue = [
  [49.85,111.25,1.95,2], [62.15,111.25,1.95,1],
  [51.45,99.85,1.42,3], [60.55,99.85,1.42,2],
].map(([x,z,w,floors],i)=>({name:'avenue_'+i,x,z,w,floors}));

export const apothecary=avenue[0];
export const atlas=avenue[1];
export const forge=avenue[2];
export const tavern=avenue[3];

export function buildEntrance(site,subSite,ring,gable,trim){
  for(const {name,x,w,floors} of avenue){
    const s=site(name), side=x<56?1:-1;
    const books=name===atlas.name, wands=name===forge.name, pub=name===tavern.name;
    const shop=name===apothecary.name || books || wands || pub;
    s.foot(-w-.19,-2.68,w+.19,2.68,shop?'paving':'footing');
    for(let i=0;i<floors;i++){
      const h=i*3.2;
      for(const e of [-1,1]){
        for(let j=-1;j<=1;j++){
          const y=j*1.6;
          const open=shop && !i && e===side && !j;
          const id=s.box(i?'plaster':'stone',e*(w-.13)-.13,y-.8,open?2.36:h,e*(w-.13)+.13,y+.8,h+2.94,{role:i?'panel':'ashlar'});
          if(pub && !i && e===side) trim.set(id,!j?'tavernEntry':j<0?'tavernSign':'tavernWindow');
          else if(pub && !i && !j) trim.set(id,'tavernArch');
          else if(wands && !i && e===side) trim.set(id,!j?'forgeEntry':j<0?'forgeSign':'forgeWindow');
          else if(wands && !i && !j) trim.set(id,'forgeHearth');
          else if(books && !i && e===side) trim.set(id,!j?'atlasEntry':j<0?'atlasSign':'atlasWindow');
          else if(books && !i && !j) trim.set(id,'atlasDial');
          else if(shop && !i && e===side) trim.set(id,!j?'brewEntry':j<0?'brewSign':'brewWindow');
          else if(shop && !i && !j) trim.set(id,'brewMoon');
          else if(e===side) trim.set(id,(i?'upper':j?'display':'doorway')+(side>0?'E':'W'));
        }
        for(let k=-1;k<=1;k++){
          const a=(w-.26)/1.5;
          const id=s.box('plaster',(k-.5)*a,e*2.27-.13,h,(k+.5)*a,e*2.27+.13,h+2.94,{role:'panel'});
          if(!k) trim.set(id,pub && !i ? (e>0?'tavernLandscape':'tavernCrest') : (e>0?'alleyS':'alleyN'));
        }
        for(const y of [-2.35,2.35]) s.box('timber',e*(w+.08)-.08,y-.1,h,e*(w+.08)+.08,y+.1,h+2.94,{role:'post'});
        s.box('timber',-w-.16,e*1.25-1.25,h+2.94,w+.16,e*1.25+1.25,h+3.2,{role:'plate'});
      }
    }
    if(pub){
      for(const e of [-1,1]){
        trim.set(s.box('timber',.74,e*1.45-.65,0,1.16,e*1.45+.65,2.64,{role:'cupboard'}),'tavernShelf');
      }
      trim.set(s.box('board',.31,-.8,0,1.06,.8,.98,{role:'counter'}),'tavernBar');
      trim.set(s.box('timber',.49,-.10,.98,.87,.28,1.34,{role:'iron'}),'tavernCup');
      trim.set(s.box('timber',-1.04,-2.14,0,.64,-1.47,1.64,{role:'cupboard'}),'tavernCasks');
      trim.set(s.box('board',-1.04,1.69,0,.64,2.14,1.19,{role:'counter'}),'tavernSeat');
      trim.set(s.box('timber',-.79,.89,0,-.03,1.65,.74,{role:'counter'}),'tavernTable');
    }else if(wands){
      for(const sign of [-1,1]){
        trim.set(s.box('timber',-.98,sign*1.94-.2,0,.98,sign*1.94+.2,2.5,{role:'cupboard'}),sign>0?'forgeNorth':'forgeSouth');
        trim.set(s.box('timber',-1.16,sign*1.32-.42,0,-.84,sign*1.32+.42,2.49,{role:'cupboard'}),'forgeRack');
        trim.set(s.box('board',-1.15,sign*.45-.45,0,-.49,sign*.45+.45,.91,{role:'counter'}),'forgeBench');
      }
      trim.set(s.box('timber',-1.04,-.225,.91,-.59,.225,1.12,{role:'iron'}),'forgeSocket');
    }else if(books){
      for(const sign of [-1,1]){
        trim.set(s.box('timber',1.33,sign*1.41-.65,0,1.69,sign*1.41+.65,2.68,{role:'cupboard'}),'atlasStack');
        trim.set(s.box('timber',-1.38,sign*1.95-.19,0,1.15,sign*1.95+.19,2.68,{role:'cupboard'}),sign>0?'atlasNorth':'atlasSouth');
      }
      trim.set(s.box('board',.27,-.91,0,1.07,.91,.91,{role:'counter'}),'atlasDesk');
      trim.set(s.box('timber',.36,-.52,.91,.98,.52,1.07,{role:'folio'}),'atlasBook');
    }else if(shop){
      // The open lane between the two cabinets runs straight to the counter.
      for(const sign of [-1,1]){
        trim.set(s.box('timber',-1.69,sign*1.41-.65,0,-1.35,sign*1.41+.65,2.57,{role:'cupboard'}),'brewRack');
        trim.set(s.box('timber',-.96,sign*1.97-.17,0,.96,sign*1.97+.17,2.57,{role:'cupboard'}),sign>0?'brewNorth':'brewSouth');
      }
      trim.set(s.box('board',-.97,-1.06,0,-.31,1.06,.88,{role:'counter'}),'brewCounter');
      trim.set(s.box('timber',-.9,-.26,.88,-.38,.26,1.39,{role:'iron'}),'brewKettle');
    }
    gable(s,{h:2.4,a0:-w,a1:w,z0:3.2*floors,over:.38});
    const ridge=s.box('timber',side*(w+.16)-.06,-.095,3.2*floors,side*(w+.16)+.06,.095,3.2*floors+2.4,{role:'post'});
    trim.set(ridge,side>0?'gableE':'gableW');
  }

  const s=site('northGate');
  for(const side of [-1,1]){
    const t=subSite(s,side*5.7);
    t.foot(-2.23,-2.23,2.23,2.23);
    ring(t,{n:4,H:.6,courses:20,bands:[1,8,15,19],openings:[
      {wall:side<0?'x+':'x-',c0:0,c1:5,w:1.4},
      ...['x-','x+'].map(wall=>({wall,c0:13,c1:18,w:2.2})),
      ...['y+','y-',side<0?'x-':'x+'].flatMap(wall=>[4,11].map(c=>({wall,c0:c,c1:wall[0]==='x'?Math.min(13,c+3):c+3,w:.66}))),
    ]});
    // The two passages meet the bridge flush. The threshold rests on
    // course 13, while the centre spans the hollow tower above the door.
    for(const e of [-1,1]){
      t.box('stone',e*1.75-.25,-1.1,7.8,e*1.75+.25,1.1,8.08,{role:'skyDeck'});
      t.box('stone',e*.75-.75,-1.5,7.65,e*.75+.75,1.5,8.08,{role:'skyDeck'});
    }
    for(const e of [-1,1]){
      // Stanchions, heraldry and the two open timber galleries.
      for(const x of [-1.78,1.78]){
        const post=t.box('stone',x-.22,e*2.16-.16,0,x+.22,e*2.16+.16,12,{role:'quoin'});
        trim.set(post,'buttress');
      }
      const id=t.box('board',-.81,e*2.055-.055,5.28,.81,e*2.055+.055,11.72,{role:'banner'});
      trim.set(id,e<0?'standardN':'standardS');
      const light=t.box('stone',-.64,e*2.12-.12,2.03,.64,e*2.12+.12,2.4,{role:'band'});
      trim.set(light,e<0?'lancetN':'lancetS');
      for(const x of [-2,0,2]) t.box('timber',x-.125,e*2-.125,12.32,x+.125,e*2+.125,14.76,{role:'post'});
      const rail=t.box('board',-2.15,e*2.2-.075,12.32,2.15,e*2.2+.075,13.06,{role:'cladding'});
      trim.set(rail,e<0?'galleryN':'galleryS');
      t.box('board',e*2.2-.075,-2.125,12.32,e*2.2+.075,2.125,13.06,{role:'cladding'});
    }
    for(const z of [12,14.76]) for(let j=-2;j<2;j++){
      t.box('timber',-2.39,j*1.195,z,2.39,(j+1)*1.195,z+.32,{role:'plate'});
    }
    for(let i=0;i<6;i++){
      const r=[2.17,1.65,1.24,.91,.62,.33][i],z=15.08+i*1.31;
      trim.set(t.box('tile',-r,-r,z,r,r,z+1.31,{role:'spire'}),'spireCap'+i);
    }
    trim.set(t.box('timber',-.095,-.095,22.94,.095,.095,24.26,{role:'bronze'}),'gateNeedle');
  }

  // Both arches have independent springers. The middle keystone supports
  // the floating compass. No footing crosses the excavatable roadway.
  for(const e of [-1,1]){
    const y=e*1.54;
    for(const side of [-1,1]){
      const pillar=s.box('stone',side*3.7,y-.45,0,side*3.43,y+.45,4,{role:'quoin'});
      trim.set(pillar,'springer');
      const reach=[.27,.36,.61,1.15];
      for(let j=0;j<4;j++){
        const h=4+j*.78;
        const id=s.box('stone',side*3.7,y-.45,h,side*(3.7-reach[j]),y+.45,h+.78,{role:'ashlar'});
        trim.set(id,'archStone'+j+(side<0?'L':'R'));
      }
    }
    const id=s.box('stone',-3.7,y-.45,7.12,3.7,y+.45,7.65,{role:'band'});
    trim.set(id,e<0?'vaultN':'vaultS');
  }
  for(let i=-2;i<=2;i++){
    const x=i*1.48;
    const id=s.box('stone',x-.74,-2,7.65,x+.74,2,8.08,{role:'skyDeck'});
    trim.set(id,i===0?'sealBase':'gateCourse');
    if(i)for(const e of [-1,1]){
      const p=s.box('stone',x-.49,e*1.74-.26,8.08,x+.49,e*1.74+.26,8.86,{role:'quoin'});
      trim.set(p,'merlon');
    }
  }
}
