import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { createDisplays, relief } from './market.js';
import { TILT } from './air.js';
import { entranceCarving, createSeal } from './entrance.js';
import { brewCarving, createBrew } from './apothecary.js';
import { atlasCarving, createStarWhale } from './atlas.js';
import { forgeCarving, createForge } from './forge.js';
import { tavernCarving, createPour } from './tavern.js';
import { rampartCarving } from './rampart-trim.js';
import { academyCarving, createCodex } from './academy.js';

const tau=Math.PI*2, gold='#f5b954', pale='#fff0b0', bronze='#945328',
  blue='#243674', stone='#eddbc1', shade='#bc9d80', teal='#26798a';

// All ornament is modelled in the local frame of its supporting masonry.
// Curve the intrados with individual wedge stones below the corbel courses.
function carving(kind){
  const parts=[];
  function add(g,c,x,y,z,glow=0){
    const tint=new THREE.Color(c), dye=new Float32Array(g.attributes.position.count*4);
    for(let i=0;i<dye.length;i+=4){ tint.toArray(dye,i); dye[i+3]=glow; }
    g.setAttribute('dye',new THREE.BufferAttribute(dye,4));
    g.translate(x,y,z);
    parts.push(g.index ? g : mergeVertices(g));
  }
  const box=(c,x,y,z,w,h,d,angle=0)=>add(new THREE.BoxGeometry(w,h,d).rotateZ(angle),c,x,y,z);
  const disk=(c,y,r,h,rb=r)=>add(new THREE.CylinderGeometry(r,rb,h,48),c,0,y,0);
  const hoop=(c,y,r,w)=>add(new THREE.TorusGeometry(r,w,6,64).rotateX(Math.PI/2),c,0,y,0);
  const star=(x,y,z,r)=>{
    for(let i=0;i<4;i++){
      const a=i*Math.PI/4;
      add(new THREE.OctahedronGeometry(1).scale(r*.18,i%2?r*.72:r,.05).rotateZ(a),pale,x,y,z,.4);
    }
  };
  const banner=(x,y,z,w,h)=>{
    box(blue,x,y,z,w,h,.055);
    for(const e of [-1,1]) box(gold,x+e*(w*.5-.055),y,z-.034,.027,h,.02);
    box(gold,x,y+h*.5,z,w+.24,.063,.085);
    box(gold,x,y-h*.5+.1,z-.04,w,.04,.02);
    add(new THREE.TorusGeometry(w*.32,.017,5,28),gold,x,y,z-.048);
    star(x,y,z-.062,w*.44);
    for(const e of [-1,1]) box(gold,x,y+e*h*.33,z-.048,.074,.074,.022,Math.PI/4);
  };
  const lamp=(x,y,z,r)=>{
    add(new THREE.CylinderGeometry(.7*r,r,r*1.65,6), '#ffc35b',x,y,z,2.1);
    add(new THREE.CylinderGeometry(.14*r,r*1.28,.85*r,6),teal,x,y+1.19*r,z);
    add(new THREE.CylinderGeometry(1.16*r,.55*r,.49*r,6),bronze,x,y-1.02*r,z);
    add(new THREE.SphereGeometry(.26*r,8,6),gold,x,y+1.72*r,z);
    for(let j=0;j<6;j++){
      const a=j*tau/6;
      box(bronze,x+.86*r*Math.sin(a),y,z+.86*r*Math.cos(a),.025,1.68*r,.025);
    }
  };
  function arch(x,y,z,r,rise,depth){
    for(let j=0;j<15;j++){
      const keystone=j===7, a=Math.PI*j/15+.003;
      // A bent masonry block with real thickness, also visible from inside.
      const block=new THREE.BoxGeometry(1,1,depth,3,1,1), p=block.attributes.position;
      for(let k=0;k<p.count;k++){
        const t=a+(p.getX(k)+.5)*(Math.PI/15-.006);
        const v=(p.getY(k)+.5)*(keystone?.365:.2)+(keystone?.925:1);
        p.setXYZ(k,-r*Math.cos(t)*v,rise*Math.sin(t)*v,p.getZ(k));
      }
      block.computeVertexNormals();
      add(block,keystone?'#f2cb85':j%2?stone:'#d8c5aa',x,y,z);
    }
  }
  if(kind.startsWith('academy')){
    academyCarving(kind,{parts,add,box,lamp,star,arch});
    return mergeGeometries(parts);
  }
  if(kind.startsWith('wall')||kind.startsWith('watch')){
    rampartCarving(kind,{add,box,lamp,star});
    return mergeGeometries(parts);
  }
  if(kind.startsWith('tavern')){
    tavernCarving(kind,{parts,add,box,lamp,star});
    if(kind==='tavernLandscape'||kind==='tavernCrest'){
      const inner=parts.splice(0);
      entranceCarving(kind==='tavernLandscape'?'alleyS':'alleyN',{parts,add,box,lamp,star,arch});
      parts.push(...inner);
    }
    return mergeGeometries(parts);
  }
  if(kind.startsWith('forge')){
    forgeCarving(kind,{parts,add,box,lamp,star});
    return mergeGeometries(parts);
  }
  if(kind.startsWith('atlas')){
    atlasCarving(kind,{parts,add,box,lamp,star});
    return mergeGeometries(parts);
  }
  if(kind.startsWith('brew')){
    brewCarving(kind,{parts,add,box,lamp,star});
    return mergeGeometries(parts);
  }
  if(entranceCarving(kind,{parts,add,box,lamp,star,arch})) return mergeGeometries(parts);
  if(kind==='basin'){
    disk('#847268',-.342,1.88,.24,2.02);
    disk(stone,-.155,1.78,.17,1.9);
    disk('#456276',.065,1.8,.29,1.69);
    for(let i=0;i<24;i++){
      const a=i*tau/24;
      add(new THREE.BoxGeometry(.43,.225,.048).rotateY(a),i%3?'#327581':blue,1.758*Math.sin(a),.064,1.758*Math.cos(a));
      add(new THREE.OctahedronGeometry(.116).scale(.65,1,.55).rotateY(a),gold,1.797*Math.sin(a),.07,1.797*Math.cos(a),.26);
    }
    hoop(gold,-.07,1.75,.046);
    hoop(gold,.21,1.81,.044);
    disk('#dcc2a2',.257,1.9,.082,1.8);
    hoop(stone,.333,1.801,.121);
    hoop(bronze,.41,1.758,.023);
    for(let i=0;i<8;i++){
      const a=i*tau/8, x=Math.sin(a)*1.83,z=Math.cos(a)*1.83;
      add(new THREE.CylinderGeometry(.153,.2,.2,8),bronze,x,.365,z);
      add(new THREE.OctahedronGeometry(.15).scale(1,1.65,1),'#73f6ff',x,.545,z,.9);
    }
  } else if(kind==='portico'){
    box('#39253a',0,-.484,-.333,1.78,2.274,.137);
    for(let i=-3;i<=3;i++) box('#763e28',i*.231,-.462,-.409,.21,2.20,.052);
    for(const sign of [-1,1]){
      box(stone,sign*.936,-.512,-.379,.18,2.222,.32);
      for(const y of [-1.19,.24]) box(bronze,sign*.531,y,-.464,.648,.11,.047);
      add(new THREE.TorusGeometry(.093,.022,6,20),gold,sign*.15,-.54,-.477);
    }
    arch(0,.55,-.36,.84,.774,.39);
    add(new THREE.CircleGeometry(.829,28,0,Math.PI).rotateY(Math.PI),blue,0,.549,-.387);
    star(0,.817,-.445,.332);
  } else if(kind.startsWith('nave')){
    box('#27355b',0,-.16,-.297,1.16,2.21,.084);
    for(const e of [-1,1]){
      box(stone,e*.65,-.16,-.333,.115,2.49,.23);
      box(gold,e*.318,1.127,-.327,.094,.926,.14,e*.79);
      add(new THREE.BoxGeometry(.386,1.91,.054),'#ffc878',e*.239,-.202,-.352,.61);
      for(let j=-1;j<=1;j++) box(blue,e*.239,j*.523-.21,-.396,.216,.216,.043,.785);
    }
    box(shade,0,-1.34,-.358,1.66,.2,.38);
    star(0,.981,-.4,.496);
    const angle={naveFront:0,naveBack:Math.PI,naveEast:-Math.PI/2,naveWest:Math.PI/2}[kind];
    for(const g of parts) g.rotateY(angle);
  } else if(kind.startsWith('crown')){
    const i=Number(kind.at(-1)), r=2.19-i*.428;
    add(new THREE.CylinderGeometry(r-.426,r,1.253,8),i%2?'#235574':'#183e65',0,0,0);
    disk(gold,-.59,r+.028,.075);
    if(i===4){
      add(new THREE.SphereGeometry(.27,12,8),gold,0,.68,0);
      add(new THREE.TorusGeometry(.75,.064,7,40).rotateY(Math.PI/2),gold,0,1.64,0);
      star(0,1.64,0,1.02);
      for(const g of parts.slice(-4)) g.rotateY(Math.PI/2);
    }
  } else if(kind==='pinnacle'){
    add(new THREE.CylinderGeometry(.66,.57,2.9,8),stone,0,-.075,0);
    disk(gold,1.332,.77,.134);
    add(new THREE.ConeGeometry(.84,3.18,8),teal,0,2.98,0);
    add(new THREE.SphereGeometry(.135,10,7),gold,0,4.62,0);
  } else if(kind.endsWith('Window')){
    const g=relief('laneFlowers');
    if(kind==='westWindow') g.rotateY(Math.PI/2);
    if(kind==='eastWindow') g.rotateY(-Math.PI/2);
    return g;
  } else if(kind.startsWith('clock')){
    add(new THREE.TorusGeometry(1.435,.061,8,64),gold,0,0,-.1);
    for(const e of [-1,1]) banner(e*1.34,-3.96,-.024,.94,3.12);
    box(gold,0,-1.65,-.025,4.32,.095,.29);
    if(kind==='clock'){
      arch(0,-7.16,.025,.614,.67,.563);
      for(const e of [-1,1]){
        box(stone,e*.716,-8.08,.018,.192,1.84,.47);
        box(bronze,e*1.24,-6.9,-.319,.068,.078,.69);
        lamp(e*1.24,-6.564,-.592,.211);
      }
    }else for(const g of parts) g.rotateY(kind==='clockWest'?Math.PI/2:-Math.PI/2);
  } else if(kind==='finial'){
    add(new THREE.CylinderGeometry(.055,.68,2.1,8),teal,0,.41,0);
    add(new THREE.SphereGeometry(.205,12,8),gold,0,1.52,0);
    add(new THREE.TorusGeometry(.538,.034,6,36),gold,0,2.17,0);
    star(0,2.17,0,.75);
  } else if(kind.endsWith('Arch')){
    arch(0,-1.11,0,1.278,.985,.59);
    box(stone,0,.081,-.029,3,.18,.66);
    box(gold,0,.17,-.29,3,.058,.23);
    box(bronze,0,.36,-.417,3,.11,.17);
    // A narrow open balustrade above the row of vaults.
    for(let j=-3;j<=3;j++) box(stone,j*.42,.823,-.25,.099,.832,.13);
    box(stone,0,1.26,-.25,3,.115,.21);
    if(kind==='guildArch') banner(-1.5,-.59,-.428,.61,1.96);
    box(bronze,.02,-.297,.703,.039,.495,.039);
    lamp(.02,-.793,.703,.182);
  } else if(kind.startsWith('bridge')){
    const x=kind==='bridgeLeft' ? .35 : kind==='bridgeRight' ? -.05 : 0;
    for(const z of [-1.27,1.27]) arch(x,-1.59,z,1.507,1.357,.41);
    banner(x-1.99,-.65,-1.505,.726,2.21);
  } else if(kind==='beacon'){
    box(stone,0,.47,0,.456,.14,.456);
    box(bronze,0,.56,0,.29,.09,.29);
    lamp(0,.83,0,.205);
  } else if(kind==='coping'){
    box(stone,0,.264,0,.455,.1,.455);
  } else {
    const w=kind==='railLong'?4.7:kind==='railShort'?4.1:4;
    box(stone,0,.45,0,w,.15,.384);
    for(const side of [-1,1]){
      box(shade,0,-.32,side*.128,w,.13,.08);
      for(let j=-2;j<=2;j++){
        box(teal,j*w*.19,.017,side*.11,.393,.39,.052,Math.PI/4);
        box(gold,j*w*.19,.017,side*.14,.173,.173,.045,Math.PI/4);
      }
    }
    lamp(-w*.5+.19,.828,0,.24);
  }
  return mergeGeometries(parts);
}

// Custom shading keeps the metal edges bright against both the sky and the
// darker roofs. Tilt and the game's reversible clock are shared with the town.
function surface(air,vertex,fragment,transparent=false){
  return new THREE.ShaderMaterial({
    uniforms:air.uniforms, transparent, depthWrite:!transparent, side:THREE.DoubleSide,
    vertexShader:TILT+`
      uniform float uNow;
      varying vec3 n,eye;
      varying vec2 v;
      void main(){
        v=uv;
        vec3 p=position;
        ${vertex}
        vec4 w=modelMatrix*vec4(p,1.);
        n=mat3(modelMatrix)*normal;
        eye=cameraPosition-w.xyz;
        vec4 mv=viewMatrix*w;
        if(uTiltMotion.x!=0.) mv=tiltView(mv);
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:`
      uniform float uNow;
      uniform vec3 uSun,uSunCol;
      varying vec3 n,eye;
      varying vec2 v;
      void main(){
        vec3 N=normalize(n),V=normalize(eye);
        float rim=1.-abs(dot(N,V));
        ${fragment}
        #include <colorspace_fragment>
      }`
  });
}
function armillary(air,well){
  const brass=surface(air,'',`
    float spec=pow(max(0.,dot(reflect(-V,N),uSun)),18.);
    float silk=.5+.5*sin(reflect(-V,N).y*9.);
    vec3 metal=mix(vec3(.28,.086,.009),vec3(1.,.56,.11),.48+.38*dot(N,uSun)+.16*silk);
    gl_FragColor=vec4(metal*(.59+.52*uSunCol)+vec3(1.,.8,.43)*(spec*2.+.39*pow(rim,3.)),1.);`);
  const gem=surface(air,'',`
    float face=dot(N,normalize(vec3(.38,.81,.3)));
    vec3 c=mix(vec3(.009,.28,.48),vec3(.29,1.45,1.23),.55+.43*face);
    gl_FragColor=vec4(c+vec3(.72,1.,.85)*pow(rim,2.4),1.);`);
  const orrery=new THREE.Group();
  orrery.name='Armillary';
  well.add(orrery);
  function mesh(group,g,m){
    const o=new THREE.Mesh(g,m);
    group.add(o); return o;
  }
  const bands=[];
  for(let i=0;i<3;i++){
    const r=[2.53,2.13,1.75][i], pieces=[];
    for(const dz of [-.062,.062]){
      pieces.push(new THREE.TorusGeometry(r,.036,6,96).translate(0,0,dz));
    }
    pieces.push(new THREE.CylinderGeometry(r,r,.12,96,1,true).rotateX(Math.PI/2));
    for(let j=0;j<48;j++){
      const a=j*tau/48,major=j%6===0;
      pieces.push(new THREE.BoxGeometry(major?.196:.076,major?.06:.025,.096)
        .translate(r-.061,0,0).rotateZ(a));
      if(major) pieces.push(new THREE.SphereGeometry(j%12===0?.145:.082,10,7).translate(r,0,0).rotateZ(a));
    }
    const ring=mesh(orrery,mergeGeometries(pieces),brass);
    ring.rotation.order='YXZ';
    bands.push(ring);
  }
  const star=new THREE.Group();
  orrery.add(star);
  const tips=[],veins=[];
  for(let i=0;i<8;i++){
    const a=i*tau/8,len=i%2?.822:i%4?1.18:1.46;
    tips.push(new THREE.ConeGeometry(.36,len,4).rotateY(Math.PI*.25).translate(0,len/2,0).rotateZ(a));
    for(const e of [-1,1]){
      const l=Math.hypot(.255,len);
      veins.push(new THREE.CylinderGeometry(.012,.028,l,5).rotateX(-e*Math.atan2(.255,len))
        .translate(0,len*.5,e*.255).rotateZ(a));
    }
  }
  for(const sign of [-1,1]) tips.push(new THREE.ConeGeometry(.337,1.08,4)
    .translate(0,.54,0).rotateX(sign*Math.PI*.5));
  tips.push(mergeVertices(new THREE.OctahedronGeometry(.48)));
  mesh(star,mergeGeometries(tips),gem);
  mesh(star,mergeGeometries(veins),brass);
  const halo=mesh(orrery,new THREE.PlaneGeometry(6.7,6.7),surface(air,'',`
    vec2 u=v-.5;
    float f=max(0.,1.-2.*length(u));
    gl_FragColor=vec4(.16,.97,1.,.46*f*f);`,true));
  halo.material.blending=THREE.AdditiveBlending;
  halo.material.forceSinglePass=true;
  halo.onBeforeRender=(_r,_s,camera)=>{halo.quaternion.copy(camera.quaternion);halo.updateMatrixWorld();};
  // Braided ascending sheets: the broad stream contracts at the waist, with
  // quicker silver threads and individual glints travelling against gravity.
  const water=surface(air,`
    float h=uv.y, a=uv.x*6.2831853;
    float t=uNow;
    float curl=h*7.-t*.8;
    float radius=.21+.49*pow(1.-h,6.)+.052*sin(4.*a+h*17.-t*5.);
    radius+=.072*sin(3.*a+t*1.7-h*11.);
    p.xz=vec2(sin(a),cos(a))*radius;
    p.xz+=vec2(cos(curl),sin(curl))*(.13+.31*sin(h*3.14159));
    p.y=.36+6.16*h;`,`
    float a=v.x*6.2831853;
    float w=sin(a*5.+v.y*23.-uNow*6.)+.47*sin(a*11.-v.y*27.+uNow*8.);
    float glint=smoothstep(.87,1.4,w)+.65*pow(.5+.5*cos(v.y*115.-uNow*23.+sin(a*5.)*3.),9.);
    vec3 c=mix(vec3(.009,.35,.61),vec3(.25,.95,1.),.5+.5*sin(a*3.+v.y*14.-uNow*3.));
    gl_FragColor=vec4(c+vec3(.85,1.,.97)*(glint+rim*rim*.65),.38+.26*rim+.25*glint);`,true);
  const stream=mesh(well,new THREE.CylinderGeometry(1,1,1,36,74,true),water);
  stream.geometry.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,3.4,0),4.1);
  stream.name='Ascending water';
  const pool=mesh(well,new THREE.CircleGeometry(1.76,64).rotateX(-Math.PI/2),surface(air,'',`
    float r=length(v-.5);
    float wave=.5+.5*cos(r*94.+uNow*4.+sin(v.x*32.+uNow)*.7);
    gl_FragColor=vec4(mix(vec3(.005,.29,.42),vec3(.24,1.,.96),wave*.38+smoothstep(.424,.5,r))+.32*pow(wave,6.),1.);`));
  pool.position.y=.342;
  const drops=new THREE.InstancedMesh(new THREE.OctahedronGeometry(1),surface(air,`
    float i=float(gl_InstanceID), t=fract(i*.618+uNow*(.124+.043*sin(i)));
    float a=i*8.721+t*6.28+uNow*.38, r=(.65+.67*fract(i*.371))*(1.-.79*t*t);
    p*=vec3(.025,.074,.025)*(.72+.35*sin(i))*sin(3.14159*t);
    p+=vec3(r*cos(a),.36+t*6.05,r*sin(a));`,`
    gl_FragColor=vec4(.68,1.4,1.55,1.);`),112);
  drops.boundingSphere=stream.geometry.boundingSphere;
  well.add(drops);
  return t=>{
    orrery.position.y=6.7+.124*Math.sin(t*1.27);
    star.rotation.y=t*.42+1.1;
    star.rotation.z=.08*Math.sin(t);
    bands.forEach((o,i)=>{
      const inclination=i===0?1.25:i===1?.46:1.88;
      o.rotation.set(inclination+.24*Math.sin(t*.49+i),i*1.06+t*(i===1?-.32:.22)+(i===1 ? .63 : 0),t*.37+i,'YXZ');
    });
  };
}

// Billboards share one draw and follow their actual lamp holders in a collapse.
function lanternGlow(scene,air,details){
  const offsets={
    academyLight:[[0,1.38,0]],academyArcadeL:[[0,-.606,0]],academyArcadeR:[[0,-.606,0]],
    academyFlank:[[0,-1.75,1.46],[0,-1.75,-1.46]],
    wallLamp:[[0,.721,0]],
    watchEave:[[-1.23,-.919,-1.72],[1.23,-.919,-1.72],[-1.23,-.919,1.72],[1.23,-.919,1.72]],
    brewMoon:[[.43,-.364,.533],[.43,-.364,-.533]],
    atlasDial:[[-.462,.864,.631],[-.462,.864,-.631]],
    forgeHearth:[[.34,.69,.62],[.34,.69,-.62]],
    tavernArch:[[-.35,.94,.66],[-.35,.94,-.66]],
    merlon:[[0,.94,0]],doorwayE:[[.67,.574,0]],doorwayW:[[-.67,.574,0]],
    lancetN:[[-.94,.635,.669],[.94,.635,.669]],lancetS:[[-.94,.635,-.669],[.94,.635,-.669]],
    galleryN:[[-1,1.235,-.06],[1,1.235,-.06]],galleryS:[[-1,1.235,.06],[1,1.235,.06]],
    beacon:[[0,.83,0]],guildArch:[[.02,-.793,.703]],shopArch:[[.02,-.793,.703]],
    clock:[[-1.24,-6.564,-.592],[1.24,-6.564,-.592]],
    railLong:[[-2.16,.828,0]],railShort:[[-1.86,.828,0]],crestRail:[[-1.81,.828,0]]
  };
  const mat=new THREE.ShaderMaterial({
    uniforms:air.uniforms,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
    vertexShader:TILT+`
      varying vec2 point;
      void main(){
        point=uv*2.-1.;
        vec4 mv=viewMatrix*instanceMatrix[3];
        mv.xy+=position.xy*2.05;
        if(uTiltMotion.x!=0.) mv=tiltView(mv);
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:`
      uniform vec3 uSunCol;
      varying vec2 point;
      void main(){
        float f=max(0.,1.-length(point));
        gl_FragColor=vec4(1.,.51,.12,f*f*f*.62*(1.-smoothstep(.05,.64,uSunCol.g)));
        #include <colorspace_fragment>
      }`
  });
  let count=0;
  for(const kind of details.values()) count+=offsets[kind]?.length??0;
  const glows=new THREE.InstancedMesh(new THREE.PlaneGeometry(),mat,count);
  glows.name='Court lantern light';
  glows.frustumCulled=false;
  scene.add(glows);
  const v=new THREE.Vector3(),m=new THREE.Matrix4();
  return {
    begin(){glows.count=0;},
    place(kind,p,q){
      if(!offsets[kind]) return;
      for(const xyz of offsets[kind]){
        v.fromArray(xyz).applyQuaternion(q).add(p);
        glows.setMatrixAt(glows.count++,m.makeTranslation(v));
      }
    },
    end(){glows.instanceMatrix.needsUpdate=true;}
  };
}

export function createCourt(scene,air,structure,ids,details){
  const well=new THREE.Group();
  well.name='Star well';
  scene.add(well);
  const animate=armillary(air,well);
  const animateSeal=createSeal(scene,air,surface), seat=new THREE.Vector3();
  const slab=[...details].find(([,kind])=>kind==='sealBase')[0];
  let level=false;
  const glow=lanternGlow(scene,air,details);
  const brew=createBrew(scene,air,surface);
  const pour=createPour(scene,air,surface);
  const codex=createCodex(scene,air,surface);
  const lectern=[...details].find(([,kind])=>kind==='academyLectern')[0];
  let bound=false;
  const cup=[...details].find(([,kind])=>kind==='tavernCup')[0];
  let cupSeated=false;
  const {root:forging,sign:forgeSign,animate:animateForge}=createForge(scene,air,surface);
  const socket=[...details].find(([,kind])=>kind==='forgeSocket')[0];
  const signWall=[...details].find(([,kind])=>kind==='forgeSign')[0];
  let aligned=false,signUpright=false;
  const whale=createStarWhale(scene,air,surface);
  whale.scale.setScalar(.87);
  const book=[...details].find(([,kind])=>kind==='atlasBook')[0];
  let open=false;
  const kettle=[...details].find(([,kind])=>kind==='brewKettle')[0];
  let brewing=false;
  const basin=[...details].find(([,kind])=>kind==='basin')[0];
  let seated=false;
  const pose=createDisplays(scene,air,ids,details,carving,'Court masonry',(kind,id,p,q)=>{
    glow.place(kind,p,q);
    if(id===lectern){
      const [x,y,z]=structure.pieces[id].pos;
      bound=Math.hypot(p.x-x,p.y-z,p.z+y)<.15 && Math.abs(q.w)>.99;
      codex.root.position.copy(p);
      codex.root.quaternion.copy(q);
    }
    if(id===cup){
      const [x,y,z]=structure.pieces[id].pos;
      cupSeated=Math.hypot(p.x-x,p.y-z,p.z+y)<.12 && Math.abs(q.w)>.99;
      pour.root.position.copy(p);
      pour.root.quaternion.copy(q);
    }
    if(id===signWall){
      const [x,y,z]=structure.pieces[id].pos;
      signUpright=Math.hypot(p.x-x,p.y-z,p.z+y)<.15 && Math.abs(q.w)>.99;
      forgeSign.position.copy(p);
      forgeSign.quaternion.copy(q);
    }
    if(id===socket){
      const [x,y,z]=structure.pieces[id].pos;
      aligned=Math.hypot(p.x-x,p.y-z,p.z+y)<.15 && Math.abs(q.w)>.99;
      forging.position.copy(p);
      forging.quaternion.copy(q);
    }
    if(id===book){
      const [x,y,z]=structure.pieces[id].pos;
      open=Math.hypot(p.x-x,p.y-z,p.z+y)<.15 && Math.abs(q.w)>.99;
      whale.position.set(.16,.661,-.075).applyQuaternion(q).add(p);
    }
    if(id===kettle){
      const [x,y,z]=structure.pieces[id].pos;
      brewing=Math.hypot(p.x-x,p.y-z,p.z+y)<.15 && Math.abs(q.w)>.99;
      brew.position.copy(p);
      brew.quaternion.copy(q);
    }
    if(kind==='sealBase'){
      const [x,y,z]=structure.pieces[id].pos;
      level=Math.hypot(p.x-x,p.y-z,p.z+y)<.19 && Math.abs(q.w)>.99;
      seat.copy(p);
    }
    if(kind!=='basin') return;
    const [x,y,z]=structure.pieces[id].pos;
    seated=Math.hypot(p.x-x,p.y-z,p.z+y)<.19 && Math.abs(q.w)>.99;
    well.position.copy(p);
  });
  return (p,q,moved)=>{
    if(moved){glow.begin();pose(p,q);glow.end();}
    codex.root.visible=bound && structure.weldsOf[lectern].some(i=>structure.joints[i]);
    if(codex.root.visible)codex.animate(air.uniforms.uNow.value);
    pour.root.visible=cupSeated && structure.weldsOf[cup].some(i=>structure.joints[i]);
    if(pour.root.visible) pour.animate(air.uniforms.uNow.value);
    forging.visible=aligned && structure.weldsOf[socket].some(i=>structure.joints[i]);
    forgeSign.visible=signUpright && structure.weldsOf[signWall].some(i=>structure.joints[i]);
    animateForge(air.uniforms.uNow.value);
    brew.visible=brewing && structure.weldsOf[kettle].some(i=>structure.joints[i]);
    whale.visible=open && structure.weldsOf[book].some(i=>structure.joints[i]);
    if(whale.visible){
      const t=air.uniforms.uNow.value;
      whale.rotation.set(.09*Math.sin(t*1.6),-Math.PI/2+.26*Math.sin(t*.91),.09*Math.cos(t*1.55),'YXZ');
    }
    animateSeal(level && structure.weldsOf[slab].some(i=>structure.joints[i]),seat,air.uniforms.uNow.value);
    well.visible=seated && structure.weldsOf[basin].some(i=>structure.joints[i]);
    air.uniforms.uStarWell.value.w=well.visible?1:0;
    if(well.visible) animate(air.uniforms.uNow.value);
  };
}
