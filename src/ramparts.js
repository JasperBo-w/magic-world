/** Both flights climb out of existing alleys. The curtain has a common
 * skyline with the gate, but its footings step with the valley floor. */
export const stairXs = [37.5,74.55];
const inner=116.35, outer=118.95;
export function buildRamparts(b,ground,trim){
  const deck=ground(56,118)+.15+8.08;
  const beds=[];
  function block(x0,z0,y0,x1,z1,y1,role,detail,mat='stone'){
    const id=b.span(mat,[x0,-z1,y0],[x1,-z0,y1],{role,fixed:mat==='ground'});
    if(detail) trim.set(id,detail);
  }
  function foundation(a,c,d,e){
    const h=Math.min(ground(a,c),ground(a,e),ground(d,c),ground(d,e),ground((a+d)/2,(c+e)/2))-.08;
    block(a,c,h-2,d,e,h,'ground',null,'ground');
    beds.push([a,c,d,e]);
    return h;
  }
  for(const [i,x] of stairXs.entries()){
    const end=i?79.3:28.3, dir=i?1:-1;
    // Expansion joints prevent a hit from waking both wings via the gate.
    const start=i?63.72:30.32, finish=i?77.28:48.28;
    b.group=i?'rampartEast':'rampartWest';
    // Separate bearing courses, corbel band, flags and alternating merlons.
    const n=i?8:10, pitch=(finish-start)/n;
    for(let j=0;j<n;j++){
      const a=start+j*pitch,d=a+pitch,m=(a+d)/2;
      // Leave room for both the tower footing and its wider ground pad.
      const l=Math.max(a,i?64.17:start),r=Math.min(d,i?finish:47.83);
      const h=foundation(l,inner+.14,r,outer-.14);
      block(l,inner+.14,h,r,outer-.14,deck-5.5,'base');
      // A short return above the projecting plinth closes the recess.
      if(l>a||r<d)block(l>a?a:r,inner+.14,deck-8.06,l>a?l:d,outer-.14,deck-5.5,'quoin');
      for(let k=0;k<5;k++){
        const y=deck-5.5+k;
        block(a,inner+.14,y,d,outer-.14,y+1,k===4?'band':'ashlar',
          k===4?'wallFrieze':k===2 && j%3===1?'wallEnsign':null);
      }
      block(a,inner,deck-.5,d,outer,deck,'skyDeck','wallFlag');
      block(a,outer-.31,deck,d,outer,deck+.59,'parapet');
      block(m-.46,outer-.34,deck+.59,m+.46,outer,deck+1.16,'quoin',j%3===0?'wallLamp':'wallCap');
      for(const [lo,hi] of [[a,Math.min(d,x-1.05)],[Math.max(a,x+1.05),d]]){
        if(hi-lo>.06)block(lo,inner,deck,hi,inner+.23,deck+.69,'parapet');
      }
    }
    // The flights sit on the slope without levelling neighbouring houses.
    const foot=106.9, y0=ground(x,foot), count=30;
    for(let j=0;j<count;j++){
      const a=foot+(inner-foot)*j/count,d=foot+(inner-foot)*(j+1)/count;
      const y=y0+(deck-y0)*(j+1)/count;
      const h=foundation(x-1.05,a,x+1.05,d);
      const sill=Math.max(h,y-.51);
      if(sill-h>.04)block(x-1.05,a,h,x+1.05,d,sill,'base');
      block(x-1.05,a,sill-h>.04?sill:h,x+1.05,d,y,'courtTread',sill-h>.04?'wallTread':null);
      for(const side of [-1,1]){
        const u=x+side*.94, lit=j%6===0||j===count-1;
        block(u-.11,a,y,u+.11,d,y+(lit?.87:.55),'quoin',lit?'beacon':null);
      }
    }
    // The watch platforms are open to both the town and the valley.
    b.group=i?'watchEastGate':'watchWestGate';
    const c=117.8;
    for(const e of [-1,1]){
      const a=end+e-1,d=a+2,h=foundation(a,c-1.75,d,c+1.75);
      block(a,c-1.75,h,d,c+1.75,deck-5.5,'base');
      for(let j=0;j<5;j++){
        const y=deck-5.5+j;
        block(a,c-1.75,y,d,c+1.75,y+1,j===0||j===4?'band':'quoin',j===2?'watchSlit':null);
      }
      block(a,c-1.85,deck-.5,d,c+1.85,deck,'skyDeck');
      block(end-2,c+e*1.68-.17,deck,end+2,c+e*1.68+.17,deck+.7,'parapet','watchRail');
      for(const f of [-1,1]){
        const u=end+f*1.75,v=c+e*1.68;
        block(u-.135,v-.135,deck+.7,u+.135,v+.135,deck+3.42,'post','watchPillar','timber');
      }
    }
    block(end+dir*1.86-.14,c-1.51,deck,end+dir*1.86+.14,c+1.51,deck+.7,'parapet');
    block(end-2.13,c-2,deck+3.42,end+2.13,c+2,deck+3.74,'band','watchEave');
    for(let j=0;j<4;j++){
      const w=[1.98,1.3,.83,.42][j],y=deck+3.74+j*1.12;
      block(end-w,c-w,y,end+w,c+w,y+1.12,'spire','watchRoof'+j,'tile');
    }
    block(end-.095,c-.095,deck+8.22,end+.095,c+.095,deck+9.64,'bronze','watchCrest','timber');
  }
  // The existing 5 m collision tiles would penetrate the downhill steps.
  // Keep their original height everywhere outside the new stone foundations.
  return (x,z,size)=>{
    let tiles=[[x,z,x+size,z+size]];
    if(x>82||x+size<26||z>120||z+size<106) return tiles;
    for(const [l,t,r,u] of beds){
      if(l>=x+size||r<=x||t>=z+size||u<=z)continue;
      tiles=tiles.flatMap(([a,c,d,e])=>{
        if(l>=d||r<=a||t>=e||u<=c)return [[a,c,d,e]];
        const p=Math.max(l,a),q=Math.min(r,d);
        return [[a,c,p,e],[q,c,d,e],[p,c,q,t],[p,u,q,e]]
          .filter(([x0,z0,x1,z1])=>x1-x0>.001&&z1-z0>.001);
      });
    }
    return tiles;
  };
}
