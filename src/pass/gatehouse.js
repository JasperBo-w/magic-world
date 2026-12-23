import {offset,shade,sin,cos,tau,range,arch,pale,trim,gold} from './masonry.js';

const recess=0x716357, limestone=0xd6c6ac, bronze=0x90713f;

// Each bay has two jambs, a curved head and a splayed reveal. The back
// pane is behind the opening. All depths are relative to the outer face.
function bay(stone,m,p,width,height,span,depth,glass) {
  const r=width/2, spring=height-r*1.42;
  const pt=(s,i,k=0)=>{
    const t=i*Math.PI/16;
    return [s*(r+k)*cos(t),spring+(1.42*r+k)*sin(t)*(1-.23*cos(t))];
  };
  const back=(x,y)=>p(x*.82,y*.945,depth);
  const inShade=shade(limestone,.43);
  const head=[back(-r,0),back(r,0)];
  for(const s of [1,-1]){
    const x=s*r,half=s*span/2;
    stone.solid(p,[[x,0],[half,0],[half,spring],[x,spring]],depth,limestone,depth/2);
    m.quad(p(x,0),p(x,spring),back(x,spring),back(x,0),inShade);
    m.box(p,x+s*.055,0,-.038,.104,spring,.13,pale);
    for(let j=0;j<8;j++){
      const a=pt(s,j),b=pt(s,j+1),c=pt(s,j+1,.116),d=pt(s,j,.116);
      stone.solid(p,[a,b,[b[0],height+.22],[a[0],height+.22]],depth,limestone,depth/2);
      m.quad(p(...a),p(...b),back(...b),back(...a),shade(limestone,.43-j*.026));
      m.solid(p,[a,b,c,d],.139,j%3?limestone:pale,-.041);
      head.push(back(...pt(s,s===1?j:8-j)));
    }
    for(const y of [0,spring-.06])m.box(p,x+s*.064,y,-.045,.21,.109,.22,trim);
  }
  head.push(back(-r,spring));
  m.face(head,glass);
  m.quad(p(-r,0),p(r,0),back(r,0),back(-r,0),trim);
  m.box(p,0,-.13,-.055,width+.37,.135,.35,pale);
  m.box(p,0,-.19,-.026,width+.23,.065,.25,recess);
  if(width>.75){
    m.box(p,0,0,depth*.67,.063,height*.91,.104,trim);
    for(const s of [-1,1])m.rod(p(0,spring*.78,depth*.66),p(s*r*.8,spring+.085,depth*.66),.031,bronze);
    m.box(p,0,spring*.45,depth*.86,r*1.73,.037,.055,bronze);
  }
}

// A cut-stone surround, recessed bronze dial and eight pierced petals.
function rose(m,p) {
  const at=(a,r,z)=>p(r*cos(a),r*sin(a),z);
  for(let i=0;i<48;i++){
    const a=tau*i/48,b=tau*(i+1)/48;
    m.face([p(0,0),at(a,.8,0),at(b,.8,0)],0x293d4a);
    for(const [r,R,z,Z,c] of [[.7,.78,-.04,-.21,bronze],[.78,.87,-.21,-.22,pale],[.87,.99,-.22,-.05,trim],[.99,1.03,-.05,.02,recess]])
      m.quad(at(a,r,z),at(b,r,z),at(b,R,Z),at(a,R,Z),c);
    if(i%2===0)m.rod(at(a,.59,-.061),at(a,.69,-.061),.023,gold,4);
  }
  for(let j=0;j<8;j++){
    const a=j*tau/8;
    for(const s of [-1,1])for(let k=0;k<6;k++){
      const f=t=>at(a+s*.292*sin(Math.PI*t),.115+.51*t,-.089);
      m.rod(f(k/6),f((k+1)/6),.026,gold,5);
    }
  }
  m.rod(p(0,0,-.025),p(0,0,-.235),.178,gold,12,.018);
}

function portal(m,p) {
  const ash=0xb6a791;
  for(const s of [-1,1]){
    const point=(i,dr)=>{
      const u=sin(i*Math.PI/26);
      const v=Math.sqrt(Math.max(0,1-((u+.38)/1.38)**2))/Math.sqrt(1-(.38/1.38)**2);
      return [s*(2.61+dr)*u,2.95+(3.41+dr*1.08)*v];
    };
    for(let j=0;j<13;j++){
      const tone=range(.8,1.09);
      for(const [a,b,z,depth,c] of [[0,.19,-2.39,.39,ash],[.18,.32,-2.53,.27,pale],
        [.32,.44,-2.415,.25,recess],[.44,.84,-2.55,.51,limestone],[.84,.91,-2.495,.37,recess],[.91,1.04,-2.64,.39,pale]]){
        const cut=a===.44?.012:0;
        const pts=[point(j+cut,a),point(j+1-cut,a),point(j+1-cut,b),point(j+cut,b)];
        m.solid(p,pts,depth,shade(c,tone),z+(a===.44?.045*cos(j*34+s):0));
      }
      // Repeated transverse ribs continue from the engaged shafts inside.
      for(const z of [-1.31,.25,1.8])
        m.solid(p,[point(j,-.09),point(j+1,-.09),point(j+1,.17),point(j,.17)],.24,ash,z);
    }
    for(const [x,z,r] of [[2.79,-2.51,.183],[3.16,-2.64,.237],[3.52,-2.5,.159],[2.72,-1.31,.146],[2.72,.25,.146],[2.72,1.8,.146]]){
      const q=offset(p,s*x,0,z);
      m.lathe(q,[[1.41*r,-.15],[1.41*r,.62],[1.57*r,.67],[1.57*r,.8],[1.07*r,.89],
        [r,2.52],[1.24*r,2.56],[1.24*r,2.64],[1.64*r,2.82],[1.64*r,2.96]],10,limestone);
      for(const y of [.89,2.5,2.83])m.lathe(q,[[r*1.18,y],[r*1.36,y+.035],[r*1.18,y+.078]],10,trim);
    }
    m.box(p,s*3.16,.04,-2.5,1.12,.52,.82,trim);
    m.box(p,s*3.16,2.87,-2.5,1.14,.17,.96,pale);
    m.box(p,s*3.16,2.79,-2.53,1.06,.082,.86,recess);
  }
  m.solid(p,[[-.17,6.61],[.17,6.61],[.31,7.39],[0,7.56],[-.31,7.39]],.44,pale,-2.756);
  m.solid(p,[[-.12,7.12],[0,6.82],[.12,7.12],[0,7.36]],.11,bronze,-2.97);
}

// Ivy growing out of individual joints. Use local variation so the city's
// tree crowns and distant spires keep the same procedural sequence.
export function ivy(m,p,spread,length,count,phase) {
  for(let i=0;i<count;i++){
    const a=phase+i*7.18,x=spread*(i/(count-1)-.5);
    const drop=length*(.25+.75*(.5+.5*sin(a*17.3))**2);
    const steps=Math.ceil(drop/.082);
    const at=t=>p(x+.082*sin(9*t+a)+t*.16*cos(a),.053*cos(a*3)-t*drop,-.055-.07*sin(t*5+a));
    for(let j=0;j<steps;j++){
      const t=j/steps,k=a+j*13.17;
      const [u,v,z]=at(t);
      const leaf=(b,h,d)=>[u+b,v+h,z+d];
      const side=j%2?1:-1,r=(.062+.056*(1+cos(k*3.88)))*(1-.45*t);
      const c=shade(j%7===0?0x92904b:0x57642b,.62+.44*sin(k*61)+.27*(1-t));
      const tip=leaf(side*r*1.24,-r*(.9+.55*sin(k)),-r*.26);
      const root=leaf(0,0,0),mid=leaf(side*r*.59,-r*.34,-r*.46);
      m.face([root,leaf(side*r*.84,r*.24,-.022),tip,mid],c);
      m.face([root,mid,tip,leaf(side*.07*r,-r*.78,-.02)],shade(c,.76));
      if(j>0)m.rod(at((j-1)/steps),root,.011,0x564631,3);
    }
  }
}

// The upper storey is narrower than the flanking drums. Keep the real
// masonry clear of the windows instead of covering it with black polygons.
export function gateBody(stone,m,p) {
  arch(stone,offset(p,0,2.95),2.66,3.45,4.69,4.7,shade(limestone,.76),.22,12);
  for(const s of [-1,1]){
    stone.box(p,s*3.59,-.46,0,1.87,8.10,4.7,limestone);
    const pier=offset(p,s*3.99,0,-2.41);
    stone.box(pier,0,-.23,0,.71,10.34,.66,trim);
    for(const [y,w,h] of [[.27,.97,.64],[.91,.88,.19],[3.02,.84,.18],[6.04,.9,.24],[7.44,.84,.18],[9.91,.98,.31]]){
      m.box(pier,0,y,0,w,h,w,pale);
      m.box(pier,0,y-.066,0,w-.07,.069,w-.04,recess);
    }
    m.lathe(pier,[[.52,10.21],[.39,10.43],[.33,10.92],[.07,11.86]],8,trim);
    m.rod(pier(0,11.8),pier(0,12.35),.088,gold,6,.015);
  }
  stone.box(p,0,7.63,0,8.33,2.45,3.34,0x897961);
  for(const side of [-1,1]){
    const wall=(x,y,z=0)=>p(x,y,side*(2.35-z));
    for(let j=-2;j<=2;j++)if(j!==0)
      bay(stone,m,offset(wall,j*1.35+Math.sign(j)*.49,7.64),.865,2.13,1.35,.67,j%2?0x29323b:0x364552);
    stone.box(wall,0,7.64,.34,2.33,2.35,.68,limestone);
    rose(m,offset(wall,0,8.79,-.018));
    for(const s of [-1,1]){
      stone.box(wall,s*4.185,7.64,.34,.66,2.35,.68,limestone);
      m.box(wall,s*2.52,7.54,-.12,.16,2.36,.24,trim);
    }
    for(const [y,h,z,w,col] of [[7.42,.12,-.04,8.37,trim],[7.54,.104,-.084,8.46,pale],
      [9.89,.18,-.09,8.52,recess],[10.08,.13,-.17,8.67,pale],[10.21,.11,-.11,8.49,trim]]){
      m.box(wall,0,y,z,w,h,.39,col);
    }
    for(let i=-7;i<=7;i++){
      const x=i*.548;
      m.box(wall,x,9.77,-.181,.19,.32,.29,limestone);
      m.box(wall,x,10.56,-.18,.154,.48,.54,0x665141);
    }
    // Dark timber clerestory under the overhang.
    for(let j=-5;j<=5;j++){
      const x=j*.69;
      m.box(wall,x,10.3,.194,.69,.77,.11,0x392e26);
      m.box(wall,x-.31,10.3,-.038,.123,.73,.39,0x806349);
      for(const s of [-1,1])m.rod(wall(x,10.84,-.07),wall(x+s*.29,10.48,-.07),.044,0x715642,5);
    }
  }
  stone.box(p,0,10,0,7.62,1.04,4.18,trim);
  m.box(p,0,10.89,0,8.94,.17,5.48,0x554234);
  portal(m,p);
  for(const [x,y,z,w,l,n] of [[-3.99,10.1,-2.83,.91,2.64,14],[-3.45,7.58,-2.73,1.49,2.61,20],
    [-2.41,7.56,-2.54,1.12,1.15,13],[3.76,6.14,-2.87,.81,1.42,10],[4.31,7.62,-2.72,.71,2.59,11],
    [2.74,7.57,-2.55,1.42,1.48,13],[-3.8,3.16,-2.84,.7,1.69,9]])
    ivy(m,offset(p,x,y,z),w,l,n,x*27);
}

export function turret(stone,m,tower) {
  const n=12,r=2.02;
  stone.lathe(tower,[[2.38,-3],[2.38,.54],[2.2,.96],[2.03,5.96],[2.15,6.38],[2.19,6.69]],24,limestone);
  for(const y of [.59,3.03,6.35,8.61]){
    const R=y<1?2.37:y<4?2.21:2.29;
    m.lathe(tower,[[R-.29,y-.19],[R,y-.045,recess],[R,y+.07,pale],[R-.12,y+.16,trim],[R-.31,y+.2]],24,trim);
  }
  stone.lathe(tower,[[1.42,6.58],[1.42,8.58]],24,0x60564b);
  for(let j=0;j<n;j++){
    const a=j*tau/n;
    const at=(x,y,z=0)=>tower(x*cos(a)+(r*cos(Math.PI/n)-z)*sin(a),y,x*sin(a)-(r*cos(Math.PI/n)-z)*cos(a));
    bay(stone,m,offset(at,0,6.68),.625,1.67,2*r*sin(Math.PI/n),.58,0x283039);
    const q=offset(at,r*sin(Math.PI/n),0,-.1);
    m.lathe(q,[[.19,6.46],[.19,6.78],[.124,6.88],[.11,7.93],[.187,8.11],[.187,8.52]],8,limestone);
    m.box(q,0,8.29,-.12,.36,.32,.46,pale);
    if(j!==0&&j!==n-1)m.solid(q,[[-.146,5.69],[.146,5.69],[.22,6.39],[-.22,6.39]],.36,trim,-.084);
    if(j%3===1){
      stone.box(q,0,-.33,-.063,.53,5.71,.58,trim);
      m.box(q,0,5.27,-.063,.65,.16,.72,pale);
      m.solid(q,[[-.289,5.43],[.289,5.43],[0,5.94]],.59,limestone,-.055);
    }
  }
  stone.lathe(tower,[[2.01,8.38],[2.26,8.64],[2.26,8.78],[0,8.78]],24,trim);
  m.lathe(tower,[[2.21,8.74],[2.34,8.8],[2.34,8.88],[2.2,8.94]],24,bronze);
}

// The cloth drapes over the curved wall, with stitching following the folds.
export function standard(m,p) {
  const pt=(u,v,z=0)=>p(.85*u+.047*sin(5*v),6.37-3.62*v-.67*(1-Math.abs(u))*v**5,
    -2.34+.13*u*u-.046*cos(10*u+v*1.7)-.045*sin(5*v+u)-z);
  for(let i=0;i<16;i++)for(let j=0;j<12;j++){
    const a=i/8-1,b=a+.125,c=j/12,d=c+1/12;
    m.quad(pt(a,c),pt(b,c),pt(b,d),pt(a,d),shade(0x812e32,.73+.19*sin(i*1.31)+.08*cos(j*2)));
  }
  const seam=(a,b,r)=>{
    const f=t=>pt(a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1]),.028);
    for(let j=0;j<14;j++)m.rod(f(j/14),f((j+1)/14),r,gold,4);
  };
  for(const s of [-1,1]){
    seam([s*.89,.02],[s*.89,.96],.017);
    seam([s*.89,.96],[0,.97],.02);
    seam([0,.18],[s*.48,.44],.032);
    seam([s*.48,.44],[0,.69],.032);
    for(let j=0;j<3;j++)m.rod(pt(s*(.18+j*.31),.036),p(s*(.18+j*.31)*.85,6.49,-2.4),.046,bronze);
  }
  seam([0,.11],[0,.79],.024);
  m.rod(p(-1.05,6.48,-2.4),p(1.05,6.48,-2.4),.045,gold,8);
}
