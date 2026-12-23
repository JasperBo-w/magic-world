import * as THREE from 'three';

const ink='#191833', plum='#472449', walnut='#592b2b', redwood='#924931',
  gilt='#efb34f', cream='#ffdf9e', brass='#ad642c', green='#10625e', mint='#52ffce';
const elixirs=['#27d1ad','#a569d8','#da454b','#4094dc','#efa52d','#8bbf58'];
const tau=Math.PI*2;

// Local +Z faces the customer. Each relief is in the frame of its own
// breakable support, including all the bottles in one cabinet.
export function brewCarving(kind,{parts,add,box,lamp,star}){
  const ring=(x,y,z,r,t,c=gilt)=>add(new THREE.TorusGeometry(r,t,6,36),c,x,y,z);
  const round=(x,y,z,r,t,c)=>add(new THREE.TorusGeometry(r,t,6,32).rotateX(Math.PI/2),c,x,y,z);
  const cyl=(x,y,z,a,b,h,c,g=0)=>add(new THREE.CylinderGeometry(a,b,h,12),c,x,y,z,g);
  const bead=(x,y,z,r,c,g=0)=>add(new THREE.SphereGeometry(r,8,6),c,x,y,z,g);
  function bottle(x,y,z,h,i){
    const c=elixirs[i%6],r=h*[.21,.27,.236][i%3];
    const belly=i%3===1?[[.67,.034],[.93,.144],[1,.32],[.93,.48],[.71,.578]]:
      i%3===2?[[.91,.044],[1,.122],[1,.215],[.67,.534]]:[[.86,.018],[1,.11],[1,.52],[.93,.61]];
    const profile=[[0,0],...belly,[.34,.71],[.34,.85],[.49,.86],[.49,.92],[0,.92]];
    add(new THREE.LatheGeometry(profile.map(([u,v])=>new THREE.Vector2(u*r,v*h)),10),c,x,y,z,.29);
    cyl(x,y+h*.957,z,.32*r,.27*r,.09*h,brass);
    cyl(x,y+h*.84,z,.48*r,.48*r,.06*h,gilt);
    if(i%3===2){
      cyl(x,y+.255*h,z,.932*r,1.007*r,.082*h,gilt);
      bead(x,y+.26*h,z+r*.968,.194*r,plum);
    }else{
      box(cream,x,y+.32*h,z+r*.962,.89*r,.226*h,.011,i%2?.08:-.1);
      box(plum,x,y+.32*h,z+r*.966+.009,.38*r,.38*r,.009,.785);
    }
    add(new THREE.SphereGeometry(1,6,4).scale(.086*r,.091*h,.08*r),'#edfffc',x-.5*r,y+.434*h,z+(i%3===2?.574:.775)*r,.61);
  }
  function herb(x,y,z,size){
    cyl(x,y+.42*size,z,.66*size,.44*size,.84*size,'#bb4e36');
    round(x,y+.82*size,z,.66*size,.095*size,gilt);
    for(let i=0;i<10;i++){
      const a=i*2.4;
      add(new THREE.SphereGeometry(1,6,4).scale(.23,.76,.132).rotateZ(.33+i%4*.29)
        .translate(-.42,0,0).rotateY(a).scale(size,size,size),['#5aab5b','#2f7959','#92c556'][i%3],
        x,y+size*(1.19+.19*(i%3)),z);
    }
  }
  function moon(x,y,z,r){
    const crescent=new THREE.Shape();
    crescent.absarc(0,0,r,.97,tau-.97);
    const dx=.42*r,a=Math.atan2(Math.sin(.97),Math.cos(.97)-.42);
    crescent.absarc(dx,0,Math.hypot(r*Math.sin(.97),r*Math.cos(.97)-dx),-a,a,true);
    add(new THREE.ExtrudeGeometry(crescent,{depth:.024,bevelEnabled:false,curveSegments:20}).rotateZ(.44),cream,x,y,z,.82);
    star(x+r*.54,y+r*.09,z+.02,r*.43);
  }
  if(kind==='brewEntry'){
    box(green,0,0,.151,1.6,.58,.12);
    for(const e of [-1,1]){
      box(walnut,e*.762,-1.19,.097,.098,2.92,.39);
      box(gilt,e*.762,-1.19,.301,.025,2.88,.024);
      box(green,e*.63,-.362,.184,.099,.53,.2,e*-.77);
      box(gilt,e*.63,-.362,.288,.035,.53,.02,e*-.77);
    }
    box(walnut,0,-.267,.105,1.62,.11,.41);
    for(const e of [-1,1])box(gilt,e*.493,.01,.234,.425,.043,.05);
    moon(0,0,.24,.221);
  }else if(kind==='brewSign'||kind==='brewWindow'){
    box(green,0,0,.142,1.6,2.94,.085);
    for(const e of [-1,1])box(walnut,e*.748,0,.222,.104,2.94,.141);
    box(ink,0,-.06,.207,1.345,1.79,.066);
    for(let i=-2;i<=2;i++){
      box(i%2?plum:'#34203d',i*.25,-.042,.248,.225,1.62,.025);
      box(gilt,i*.25,-1.909/2,.262,.16,.052,.039);
    }
    for(let i=0;i<3;i++){
      const y=-.893+i*.56;
      box(redwood,0,y,.34,1.36,.068,.373);
      box(gilt,0,y,.532,1.32,.021,.019);
      for(let j=-2;j<=2;j++){
        const k=(kind==='brewSign'?2:0)+i*4+j+2;
        if(i===0 && j===-1)herb(j*.252,y+.034,.387,.154);
        else bottle(j*.252,y+.035,.39,.28+.05*(k%4),k);
      }
    }
    for(const e of [-1,1]){
      box(walnut,0,e*.91-.045,.312,1.48,.118,.34);
      box(gilt,0,e*.91-.045,.491,1.46,.031,.023);
      box(gilt,e*.325,-1.21,.189,.707,.025,.024,e*.54);
    }
    if(kind==='brewSign'){
      // A two-sided enamel flask sign reads along the road from both ends.
      const reach=1.76;
      box(walnut,-.29,1.948,1.223,.113,.121,2.242);
      box(gilt,-.29,1.95,2.361,.151,.151,.097);
      box(walnut,-.29,1.64,.21,.146,.704,.15);
      add(new THREE.BoxGeometry(.079,.071,.87).rotateX(-.642),brass,-.29,1.665,.545);
      for(const e of [-1,1])box(gilt,-.29,1.755,reach+e*.235,.036,.37,.036);
      const first=parts.length;
      add(new THREE.CylinderGeometry(.534,.534,.097,12).rotateX(Math.PI/2),ink,0,0,0);
      ring(0,0,0,.518,.055);
      for(const e of [-1,1]){
        ring(0,0,e*.054,.444,.013);
        add(new THREE.SphereGeometry(.208,14,10).scale(1,1,.37),mint,0,-.106,e*.079,.87);
        box(mint,0,.133,e*.081,.142,.292,.052);
        box(gilt,0,.272,e*.083,.219,.068,.077);
        star(.227,.171,e*.088,.091);
        star(-.254,.079,e*.088,.066);
        bead(-.077,-.053,e*.161,.043,cream,1);
      }
      for(const g of parts.slice(first))g.rotateY(Math.PI/2).translate(-.29,1.093,reach);
    }
  }else if(kind==='brewMoon'){
    box(ink,0,0,.147,1.52,2.94,.079);
    for(const e of [-1,1]){
      box(redwood,e*.722,0,.213,.078,2.94,.177);
      box(gilt,e*.672,0,.22,.016,2.93,.047);
      lamp(e*.533,-.364,.43,.137);
      box(brass,e*.533,-.527,.332,.079,.051,.31);
    }
    const y=.522;
    for(let i=0;i<16;i++){
      const a=i*tau/16;
      add(new THREE.RingGeometry(.365,.643,5,1,a+.019,tau/16-.038),['#287db6','#723a93','#1a939f','#5042ba'][i%4],0,y,.204,.47);
      box(gilt,-Math.sin(a)*.508,y+Math.cos(a)*.508,.22,.017,.28,.027,a);
      bead(Math.cos(a)*.599,y+Math.sin(a)*.599,.24,.025,cream,.65);
    }
    for(const r of [.363,.646]) ring(0,y,.225,r,.022);
    moon(0,y,.237,.276);
    for(const e of [-1,1])for(let j=0;j<3;j++)star(e*(.151+j*.18),-.29-.301*(2-j),.233,.053);
  }else if(['brewRack','brewNorth','brewSouth'].includes(kind)){
    const half=kind==='brewRack'?.65:.96;
    box(ink,0,0,-.066,2*half,2.57,.20);
    for(const e of [-1,1]){
      box(walnut,e*(half-.05),0,.04,.1,2.57,.31);
      box(gilt,e*(half-.05),0,.201,.021,2.5,.019);
      for(let j=0;j<2;j++){
        const x=e*(half-.1)*.5,y=-1.111+j*.327;
        box(redwood,x,y,.118,half-.118,.305,.135);
        box(walnut,x,y,.197,half-.197,.231,.039);
        bead(x,y,.24,.043,gilt);
      }
    }
    for(let i=0;i<=4;i++){
      const y=-.61+i*.46;
      box(i===4?redwood:walnut,0,y,.043,2*half,.065,.354);
      box(gilt,0,y,.226,2*half,.013,.017);
      if(i===4)break;
      const count=half>.7?7:5;
      for(let j=0;j<count;j++){
        const k=i*7+j+(kind==='brewNorth'?4:kind==='brewSouth'?9:0);
        const x=(j-(count-1)*.5)*(half-.104)*2/count;
        if(k%7===3 && i!==3)herb(x,y+.036,.133,.147);
        else if(k%9===0){
          for(let v=-1;v<=1;v++){
            const h=.258+.041*(v+1),u=x+v*.058;
            box([plum,green,redwood][v+1],u,y+.033+h/2,.131,.055,h,.143);
            for(const t of [.076,h-.012])box(gilt,u,y+t,.208,.053,.011,.017);
          }
        }else bottle(x,y+.034,.134,.237+.037*((k*13+i)%5),k);
      }
    }
    box(green,0,1.258,.08,half*2,.102,.32);
    for(let i=-2;i<=2;i++)box(gilt,i*half*.367,1.26,.246,.061,.061,.021,.785);
  }else if(kind==='brewCounter'){
    box(green,0,-.022,.336,2.121,.786,.061);
    for(let i=-3;i<=3;i++){
      box(ink,i*.29,-.022,.372,.265,.61,.037);
      box(brass,i*.29,-.022,.398,.121,.121,.028,.785);
      box(gilt,i*.29,-.022,.418,.069,.069,.028,.785);
    }
    for(const e of [-1,1]){
      box(walnut,0,e*.378,0,2.208,.115,.741);
      box(gilt,0,e*.357,.379,2.204,.027,.036);
    }
    box(redwood,0,.43,0,2.26,.026,.77);
    for(let j=0;j<3;j++)bottle(-.957+j*.221,.445,j%2?.174:-.024,[.326,.208,.42][j],j+1);
    // Bound folio with gilt page edges and a red ribbon.
    for(const e of [-1,1]){
      box(plum,.714+e*.154,.495,.094,.317,.036,.39,.114*e);
      box(cream,.714+e*.153,.539,.094,.301,.065,.369,.114*e);
      for(let j=-3;j<=3;j++)box(j===-3?redwood:brass,.714+e*.153,.573,.094+j*.043,.203,.003,.009,.114*e);
    }
    box('#d93449',.714,.555,.23,.023,.011,.316);
  }else if(kind==='brewKettle'){
    const profile=[[.094,-.218],[.197,-.18],[.28,-.076],[.296,.022],[.268,.138],[.226,.186],[.242,.237],[.21,.237],[.196,.179],[.21,.118],[0,.1]];
    add(new THREE.LatheGeometry(profile.map(([x,y])=>new THREE.Vector2(x,y)),24),'#28223b',0,0,0);
    for(const [y,r,t] of [[-.143,.227,.022],[.114,.279,.018],[.235,.234,.021]])round(0,y,0,r,t,gilt);
    for(const e of [-1,1]){
      ring(e*.306,.052,0,.087,.023,brass);
      for(const s of [-1,1])cyl(e*.137,-.2,s*.122,.039,.05,.11,brass);
    }
    for(let j=0;j<12;j++){
      const a=tau*j/12;
      add(new THREE.OctahedronGeometry(.038).scale(1,1.64,.43).rotateY(a),j%3?gilt:mint,.295*Math.sin(a),.012,.295*Math.cos(a),.57);
    }
    cyl(0,.182,0,.203,.195,.023,green);
  }
  if(['brewEntry','brewSign','brewWindow'].includes(kind)){
    const h=kind==='brewEntry'?.268:1.448;
    for(let i=-2;i<=2;i++){
      const c=i%2?'#21847c':green;
      add(new THREE.BoxGeometry(.32,.074,.98).rotateX(.315),c,i*.32,h-.15,.616);
      box(c,i*.32,h-.381,1.077,.32,.178,.069);
      add(new THREE.CylinderGeometry(.16,.16,.067,12,1,false,-Math.PI/2,Math.PI).rotateX(Math.PI/2),c,i*.32,h-.469,1.077);
      box(gilt,i*.32,h-.414,1.115,.32,.028,.017);
    }
  }
  const angle=kind==='brewNorth'?0:kind==='brewSouth'?Math.PI:Math.PI/2;
  if(angle)for(const g of parts)g.rotateY(angle);
}

export function createBrew(scene,air,surface){
  const brew=new THREE.Group();
  brew.name='Moonbrew';
  // Leave a dark interior in the pot if it tips over.
  const liquid=new THREE.Mesh(new THREE.CircleGeometry(.202,40).rotateX(-Math.PI/2),surface(air,'',`
    vec2 p=v-.5;
    float d=length(p);
    float foam=sin(37.*d+3.*atan(p.y,p.x)-3.6*uNow+sin(uNow+d*13.));
    vec3 c=mix(vec3(.003,.29,.27),vec3(.035,1.04,.7),.5+.48*foam);
    c+=vec3(.51,.94,.78)*(pow(max(0.,foam),9.)+.67*smoothstep(.434,.5,d));
    gl_FragColor=vec4(c,1.);`));
  liquid.position.y=.204;
  const bubbles=new THREE.InstancedMesh(new THREE.SphereGeometry(1,8,6),surface(air,`
    float id=float(gl_InstanceID), t=fract(uNow*(.32+.085*sin(id))+id*.618);
    float a=id*8.37+t*4.6;
    float r=(.04+.123*fract(id*.731))*(1.-.38*t);
    p*=sin(3.14159*t)*(.011+.024*fract(id*.432));
    p+=vec3(cos(a)*r,.201+t*(.45+.42*fract(id*.36)),r*sin(a));`,`
    gl_FragColor=vec4(mix(vec3(.025,.75,.55),vec3(.77,1.8,1.64),rim)+pow(max(0.,N.y),8.),1.);`),29);
  bubbles.name='Moonbrew bubbles';
  bubbles.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,.6,0),.71);
  brew.add(bubbles,liquid);
  scene.add(brew);
  return brew;
}
