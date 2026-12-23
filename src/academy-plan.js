// The forecourt sits on the high street side of the hill. Local depth is
// positive away from the street, opposite to the builder's second axis.
// The closest valley house starts at z=96. Keep a gap beyond the blend.
export const academy = {name:'academy',x:12,z:86.6,hx:9.6,hz:6,fall:3.35,levelZ:82.8};
export const shoulderWidth=y=>3.25-3.08*Math.sqrt(Math.max(0,1-(y/3)**2));
export function buildAcademy(site,trim,builder){
  const s=site(academy.name);
  const first=builder.pieces.length;
  s.foot(-9.3,-5.7,9.3,5.7,'paving');
  // Each inlaid flag travels with its own piece of paving.
  for(const p of builder.pieces.slice(first)){
    const x=Math.round((p.pos[0]-academy.x)/p.size[0]);
    const row=Math.round((-p.pos[1]-academy.z)/p.size[1]);
    if(Math.abs(x)===1 && row<1)trim.set(p.id,x<0?'academyBorderL':'academyBorderR');
    if(!x && row<1)trim.set(p.id,row===-2?'academyStarTile':'academyRunner');
  }
  function block(x,d,y,w,l,h,role,detail,mat='stone'){
    const id=s.box(mat,x-w/2,-d-l/2,y,x+w/2,-d+l/2,y+h,{role});
    if(detail)trim.set(id,'academy'+detail);
  }
  const gate=-2.9;
  for(const side of [-1,1]){
    const x=side*5.05;
    // Separate masonry courses carry their own windows and gold string courses.
    for(const [y,h,kind] of [[0,1,'Plinth'],[1,4.3,'Glass'],[5.3,.6,'Belt'],
      [5.9,4.3,'Banner'],[10.2,.6,'Belt'],[10.8,4.3,'Glass'],[15.1,.6,'Belt']]){
      block(x,gate,y,3.6,3.6,h,kind==='Belt'?'band':'ashlar',kind);
    }
    for(let j=0;j<4;j++){
      const w=[3.58,2.36,1.58,.84][j];
      block(x,gate,15.7+j*1.72,w,w,1.72,'spire','Roof'+j,'tile');
    }
    block(x,gate,22.58,.16,.16,1.85,'bronze','Finial','timber');
    // Lower satellite turrets frame the tall pair.
    block(side*7.75,gate,0,1.8,2.38,1,'base');
    block(side*7.75,gate,1,1.8,2.38,5.8,'quoin','Flank');
    block(side*7.75,gate,6.8,1.8,2.38,.54,'band','SmallBelt');
    block(side*7.75,gate,7.34,1.67,1.9,3.65,'spire','Turret','tile');
    // Stepped haunches support the portal. Both faces have a curved soffit.
    for(let i=0;i<4;i++){
      const width=shoulderWidth(i*.75);
      block(side*(3.25-width/2),gate,4.5+.75*i,width,1.6,.75,'quoin','Haunch'+(side<0?'L':'R')+i);
    }
    // Two open cloister bays, connected to the rear of each tower.
    for(let i=0;i<3;i++){
      block(side*6.98,-.68+i*2.8,0,.84,.84,3.65,'quoin','Column');
    }
    for(let i=0;i<2;i++){
      block(side*6.1,.72+i*2.8,3.65,2.35,2.8,.44,'band',side<0?'ArcadeL':'ArcadeR');
      block(side*6.1,.72+i*2.8,4.09,2.35,2.8,.72,'spire','Canopy','tile');
    }
    for(let i=0;i<3;i++){
      block(side*(1.5+3*i),5.52,0,3,.36,.93,'parapet','Rail');
      block(side*8.86,-.67+2.07*i,0,.42,2.07,.93,'parapet','SideRail');
    }
    for(const d of [-5.2,4.92])block(side*8.75,d,0,.83,.83,1.65,'quoin','Light');
    block(side*3.75,4.93,0,.83,.82,1.65,'quoin','Light');
  }
  block(0,gate,7.5,6.5,1.6,.72,'band','Arch');
  block(0,gate,8.22,6.5,1.36,2.98,'ashlar','Rose');
  block(0,gate,11.2,6.5,1.66,.43,'band','Crest');
  block(0,gate,11.63,6.5,1.63,.95,'spire','Ridge','tile');
  // The rotating pages disappear when the independent lectern loses its seat.
  block(0,2.42,0,2.04,2.04,.25,'base','Dais');
  block(0,2.42,.25,1.02,1.02,.87,'quoin','Stand');
  block(0,2.42,1.12,1.53,1.32,.21,'band','Lectern');
}
