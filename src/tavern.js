import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

const pi=Math.PI, tau=2*pi;
const spruce='#105450', leaf='#217667', shadow='#152831', wood='#522b28', oak='#9c4c2b',
  brass='#c77932', gold='#ffca63', cream='#ffedbf', wine='#8a3040', dark='#301e25';
const glass=['#239775','#bb3d36','#db7727','#278594','#692d50'];

// Face +Z while modelling. Each piece is rotated once into its carrier's frame.
export function tavernCarving(kind,{parts,add,box,lamp,star}){
  const disc=(x,y,z,r,d,c,glow=0)=>add(new THREE.CylinderGeometry(r,r,d,32).rotateX(pi/2),c,x,y,z,glow);
  const ring=(x,y,z,r,w,c,arc=tau,a=0)=>add(new THREE.TorusGeometry(r,w,6,36,arc).rotateZ(a),c,x,y,z);
  const lathe=(x,y,z,r,b,h,c,glow=0)=>add(new THREE.CylinderGeometry(r,b,h,14),c,x,y,z,glow);
  const oval=(x,y,z,w,h,d,c,a=0,glow=0)=>add(new THREE.SphereGeometry(1,10,7).scale(w,h,d).rotateZ(a),c,x,y,z,glow);
  function wings(x,y,z,s){
    for(const e of [-1,1]){
      for(let i=0;i<3;i++){
        const len=(.197-.042*i)*s;
        oval(x+e*(.155*s+len*.76),y+s*(.106-.076*i),z,len,.042*s,.019*s,
          i===1?gold:cream,e*(.52-.14*i),.22);
      }
    }
  }
  function mug(x,y,z,r,foam){
    lathe(x,y,z,r,r*1.06,r*2.28,oak);
    for(let j=0;j<12;j++){
      const a=tau*j/12;
      add(new THREE.BoxGeometry(.492*r,2.09*r,.095*r).rotateY(a),j%2?'#af5524':'#d87e32',
        x+1.017*r*Math.sin(a),y,z+1.017*r*Math.cos(a));
    }
    for(const v of [-1.09,-.72,.76,1.08])
      lathe(x,y+r*v,z,r*1.116,r*1.116,r*.144,Math.abs(v)>1?gold:brass);
    lathe(x,y+r*1.158,z,.948*r,.948*r,.012*r,dark);
    ring(x+.98*r,y,z,.716*r,.142*r,brass,pi,-pi/2);
    box(spruce,x,y,z+1.091*r,.91*r,.91*r,.08*r,pi/4);
    star(x,y,z+1.154*r,.49*r);
    if(foam){
      lathe(x,y+1.209*r,z,.969*r,.973*r,.115*r,cream,.2);
      for(let j=-2;j<=2;j++)
        oval(x+j*.39*r,y+r*(1.19+.14*Math.cos(2*j)),z+.44*r,.37*r,.35*r,.58*r,cream,0,.3);
    }
  }
  function bottle(x,y,z,h,i){
    const c=glass[i%5],r=h*(i%3===1?.18:.148);
    lathe(x,y+.3*h,z,r,r,h*.6,c,.12);
    lathe(x,y+.68*h,z,r*.45,r,h*.16,c,.12);
    lathe(x,y+.856*h,z,r*.43,r*.43,h*.192,c,.12);
    lathe(x,y+.945*h,z,r*.59,r*.59,h*.062,brass);
    lathe(x,y+.985*h,z,r*.34,r*.34,h*.052,oak);
    lathe(x,y+.334*h,z,r*1.018,r*1.018,h*.228,i%2?cream:gold);
    box(wine,x,y+.333*h,z+r*1.02,r*.68,r*.68,.009,pi/4);
  }
  if(kind==='tavernSign'||kind==='tavernWindow'){
    box(wood,0,0,.177,1.6,2.94,.128);
    box(dark,0,-.046,.25,1.41,2.06,.075);
    for(const e of [-1,1]){
      const x=.318*e;
      // Twin round-topped leaded windows with amber panes and a timber lattice.
      disc(x,.416,.31,.294,.04,'#ffae42',.84);
      add(new THREE.BoxGeometry(.588,1.145,.04),'#ffbd57',x,-.155,.31,.74);
      ring(x,.416,.35,.296,.032,brass,pi);
      for(const k of [-1,1])box(oak,x+k*.294,-.155,.351,.057,1.154,.078);
      for(let k=-2;k<=2;k++){
        const dy=k*.277;
        for(const d of [-1,1]){
          const lo=Math.max(-.277,-.56-d*dy),hi=Math.min(.277,.56-d*dy);
          box(wood,x+(lo+hi)*.5,-.154+dy+d*(lo+hi)*.5,.353,.023,Math.SQRT2*(hi-lo),.03,-d*pi/4);
        }
      }
      box(wood,x,.416,.356,.58,.033,.052);
      star(x,.527,.37,.097);
      box(spruce,x,-1.199,.285,.594,.372,.066);
      box(brass,x,-1.199,.33,.171,.171,.035,pi/4);
      box(leaf,x,-1.199,.353,.106,.106,.017,pi/4);
      box(oak,.696*e,-.078,.322,.114,2.194,.252);
    }
    box(oak,0,-.801,.411,1.472,.132,.36);
    box(gold,0,-.789,.597,1.45,.022,.026);
    for(let i=-3;i<=3;i++)bottle(.18*i,-.735,.465,.323+.089*Math.cos(i*2),i+4);
    if(kind==='tavernSign'){
      box(wood,0,1.976,1.123,.108,.121,2.13);
      add(new THREE.BoxGeometry(.084,.085,.97).rotateX(-.766),brass,0,1.637,.505);
      box(gold,0,1.976,2.194,.142,.163,.084);
      for(const e of [-1,1])box(brass,0,1.683,1.629+e*.29,.036,.538,.036);
      const start=parts.length;
      disc(0,0,0,.53,.129,wood);
      for(const e of [-1,1]){
        const index=parts.length;
        disc(0,0,.077,.48,.036,spruce);
        ring(0,0,.093,.475,.02,gold);
        ring(0,0,.099,.426,.008,brass);
        wings(0,-.04,.136,.96);
        mug(-.024,-.026,.241,.129,true);
        for(let j=-1;j<=1;j++)star(.145*j,.286-.055*Math.abs(j),.106,j?.038:.076);
        if(e<0)for(const g of parts.slice(index))g.rotateY(pi);
      }
      for(const g of parts.slice(start))g.rotateY(pi/2).translate(0,1.017,1.629);
    }
  }else if(kind==='tavernEntry'){
    box(spruce,0,0,.165,1.6,.58,.152);
    for(const e of [-1,1]){
      box(wood,.758*e,-1.18,.02,.094,2.94,.471);
      box(brass,.758*e,-1.18,.265,.026,2.94,.032);
      box(oak,.626*e,-.38,.051,.118,.498,.381,-e*pi/4);
      box(gold,.58*e,-.07,.251,.239,.018,.025);
    }
    box(wood,0,-.246,.024,1.61,.085,.491);
    wings(0,-.09,.275,.855);
    star(0,-.055,.294,.137);
  }else if(kind==='tavernArch'){
    box(wood,0,0,.168,1.6,2.94,.097);
    box(shadow,0,-.34,.228,1.225,1.686,.046);
    disc(0,.49,.228,.613,.049,shadow);
    for(const [r,c,t] of [[.633,oak,.061],[.571,gold,.014],[.511,brass,.009]]){
      ring(0,.49,.256,r,t,c,pi);
      for(const e of [-1,1])box(c,e*r,-.322,.256,2*t,1.63,2*t);
    }
    for(let j=0;j<13;j++){
      const a=pi*j/12;
      box(gold,.541*Math.cos(a),.49+.541*Math.sin(a),.26,.036,.036,.021,pi/4);
    }
    wings(0,1.216,.253,.918);
    star(0,1.239,.285,.142);
    for(const e of [-1,1]){
      box(oak,e*.753,0,.246,.085,2.94,.138);
      box(brass,e*.66,.762,.303,.098,.053,.194);
      lamp(e*.66,.94,.35,.112);
      for(let i=0;i<4;i++){
        const h=.202+.087*Math.cos(i*1.42);
        box(i%2?leaf:spruce,e*(.695-.112*i),1.45-h/2,.294,.11,h,.031);
        box(gold,e*(.695-.112*i),1.45-h,.298,.077,.077,.029,pi/4);
      }
    }
  }else if(kind==='tavernShelf'){
    box(dark,0,0,-.072,1.3,2.64,.273);
    for(const e of [-1,1]){
      box(wood,e*.609,0,.019,.083,2.64,.391);
      box(brass,e*.609,0,.22,.022,2.57,.017);
      box(oak,e*.291,-.94,.113,.561,.659,.188);
      box(wood,e*.291,-.94,.22,.493,.573,.041);
      disc(e*.101,-.847,.259,.039,.041,gold);
    }
    for(let j=0;j<=4;j++){
      const y=-.58+j*.458;
      box(oak,0,y,.035,1.312,.063,.427);
      box(gold,0,y,.257,1.29,.015,.021);
      if(j===4)break;
      if(j===2)for(let k=-1;k<=1;k++)mug(k*.362,y+.161,.139,.103,false);
      else for(let k=-3;k<=3;k++)bottle(k*.16,y+.032,.148,.319+.067*Math.sin(k*2.8+j*4),k+5+j*3);
    }
  }else if(kind==='tavernBar'){
    box(wood,0,0,.384,1.59,.964,.033);
    for(let j=-4;j<=4;j++)box(j%2?spruce:leaf,j*.17,0,.407,.158,.692,.034);
    for(const e of [-1,1]){
      box(oak,0,e*.413,0,1.668,.146,.81);
      box(gold,0,e*.382,.417,1.664,.027,.023);
      box(brass,e*.758,0,.423,.056,.696,.058);
      for(let i=0;i<3;i++) box(gold,e*(.341+.12*i),.04,.438,.019,.211-.05*i,.023,-e*.547);
    }
    wings(0,-.049,.455,1.37);
    disc(0,0,.462,.168,.042,wood);
    ring(0,0,.492,.173,.018,gold);
    star(0,0,.502,.133);
    box(spruce,0,.494,0,1.39,.013,.534);
    for(const z of [-.246,.246])box(gold,0,.502,z,1.39,.006,.011);
    mug(.49,.634,.092,.112,false);
    bottle(.663,.503,-.174,.424,3);
    bottle(-.63,.503,-.161,.349,1);
  }else if(kind==='tavernCup'){
    mug(0,.004,0,.148,false);
  }else if(kind==='tavernLandscape'){
    // Small framed relief of the moon over the firs above the booth.
    box(wood,-.18,.478,.17,1.52,1.017,.078);
    box(brass,-.18,.478,.215,1.438,.936,.023);
    box('#202347',-.18,.478,.233,1.382,.877,.021);
    disc(.079,.648,.25,.16,.012,cream,.73);
    disc(.021,.688,.263,.131,.019,'#202347');
    for(let j=0;j<12;j++){
      const x=-.779+j*.102,y=.69+.118*Math.sin(j*5);
      if(Math.hypot(x-.079,y-.648)>.192)star(x,y,.254,j%3?.014:.028);
    }
    for(let j=0;j<3;j++){
      const h=[.425,.282,.333][j],w=[.555,.474,.419][j],x=[-.327,.042,.286][j];
      const shape=new THREE.Shape();
      shape.moveTo(Math.max(-w,-.86-x),0);shape.lineTo(0,h);shape.lineTo(Math.min(w,.5-x),0);shape.closePath();
      add(new THREE.ShapeGeometry(shape),['#315172','#256271','#18726b'][j],x,.058,.27+j*.005);
    }
    for(let j=0;j<14;j++){
      const h=.093+.162*(.5+.5*Math.sin(j*2.3));
      add(new THREE.ConeGeometry(.058,h,5),j%2?spruce:shadow,-.81+j*.097,.065+h*.5,.302);
    }
    box(wood,-.18,.05,.309,1.48,.058,.117);
  }else if(kind==='tavernCrest'){
    box(wood,.19,.739,.167,1.548,.623,.069);
    box(spruce,.19,.739,.213,1.471,.554,.029);
    wings(.19,.711,.243,1.273);
    ring(.19,.743,.266,.193,.02,brass);
    star(.19,.743,.284,.171);
    for(const e of [-1,1])box(gold,.19+e*.656,.743,.245,.087,.087,.023,pi/4);
  }else if(kind==='tavernCasks'){
    box(wood,0,0,-.072,1.678,1.64,.255);
    for(const x of [-.794,.794])box(wood,x,0,0,.088,1.64,.663);
    for(const y of [-.762,0,.762]){
      box(oak,0,y,0,1.677,.109,.673);
      box(gold,0,y,.343,1.651,.015,.017);
    }
    for(const x of [-.372,.372])for(const y of [-.38,.38]){
      disc(x,y,.105,.323,.453,oak);
      for(let j=-3;j<=3;j++)
        box(j%2?oak:'#b8632f',x+j*.077,y,.343,.073,2*Math.sqrt(.273**2-(j*.077)**2),.027);
      ring(x,y,.353,.301,.034,dark);
      ring(x,y,.377,.29,.009,gold);
      star(x,y+.074,.371,.091);
      disc(x,y-.131,.4,.058,.115,brass);
      lathe(x,y-.166,.468,.024,.024,.109,gold);
      box(wine,x,y-.096,.469,.138,.034,.034);
    }
  }else if(kind==='tavernSeat'){
    box(wood,0,-.362,0,1.68,.466,.45);
    box(wine,0,-.067,.005,1.68,.15,.46);
    box(wood,0,.267,-.157,1.68,.651,.128);
    for(let i=-2;i<=2;i++){
      box(wine,i*.32,.268,-.072,.311,.516,.088);
      disc(i*.32,.266,-.018,.029,.028,gold);
    }
    box(brass,0,.564,-.124,1.684,.033,.193);
  }else if(kind==='tavernTable'){
    lathe(0,.31,0,.38,.38,.12,oak);
    lathe(0,.304,0,.384,.384,.021,gold);
    lathe(0,-.033,0,.101,.133,.582,wood);
    lathe(0,-.321,0,.186,.279,.098,brass);
    lathe(.033,.384,.083,.183,.142,.028,cream);
    oval(.036,.443,.083,.153,.074,.099,'#dc893b');
    for(let i=-1;i<=1;i++)oval(.036+i*.065,.507-.009*Math.abs(i),.083,.014,.007,.047,cream,.15);
    mug(.177,.477,-.179,.089,true);
    bottle(-.201,.37,-.114,.324,0);
  }
  if(['tavernWindow','tavernSign','tavernEntry'].includes(kind)){
    const y=kind==='tavernEntry'?.279:1.459;
    for(let j=-2;j<=2;j++){
      const x=j*.32,c=j%2?spruce:leaf;
      add(new THREE.BoxGeometry(.32,.069,.936).rotateX(.296),c,x,y-.136,.558);
      box(c,x,y-.347,.998,.32,.164,.057);
      box(gold,x,y-.42,1.036,.32,.022,.022);
      box(c,x,y-.43,.997,.223,.223,.056,pi/4);
      box(gold,x,y-.488,1.031,.069,.069,.023,pi/4);
    }
  }
  const a=kind==='tavernSeat'||kind==='tavernLandscape'?0:kind==='tavernCasks'||kind==='tavernCrest'?pi:-pi/2;
  for(const g of parts)g.rotateY(a);
}

// The bottle pivots about its lip. The drink starts at that same moving
// point, with a horizontal exit velocity and a quadratic drop into the foam.
export function createPour(scene,air,surface){
  const root=new THREE.Group(),local=new THREE.Group(),bottle=new THREE.Group();
  root.name='Golden pour';
  bottle.name='Winged flask';
  scene.add(root);root.add(local);local.rotation.y=-pi/2;local.add(bottle);
  const metal=[],glass=[];
  const profile=[[.039,0],[.036,.081],[.046,.139],[.061,.17],[.117,.217],
    [.149,.276],[.157,.341],[.144,.414],[.115,.464],[.087,.488],[.085,.506],[0,.506]];
  glass.push(new THREE.LatheGeometry(profile.map(([r,y])=>new THREE.Vector2(r,y)),32));
  for(const [y,r,h] of [[0,.049,.029],[.083,.043,.014],[.154,.059,.017],[.327,.16,.04],[.493,.095,.031]]){
    metal.push(new THREE.CylinderGeometry(r,r,h,24).translate(0,y,0));
  }
  // Swept handle and enamel medallion, both part of the moving flask.
  const curve=new THREE.CatmullRomCurve3([[0,.089,0],[.012,.123,.013],[.168,.115,.012],
    [.216,.195,.009],[.185,.286,0],[.148,.305,0]].map(p=>new THREE.Vector3(...p)));
  metal.push(new THREE.TubeGeometry(curve,26,.016,7,false));
  for(const e of [-1,1]){
    metal.push(new THREE.TorusGeometry(.078,.011,6,28).translate(0,.33,e*.152));
    for(let j=0;j<4;j++)metal.push(new THREE.SphereGeometry(1,8,5)
      .scale(.013,j%2?.039:.069,.01).rotateZ(j*pi/4).translate(0,.33,e*.159));
  }
  const layer=(parent,shapes,fs)=>parent.add(new THREE.Mesh(mergeGeometries(shapes),surface(air,'v=position.xy;',fs)));
  layer(bottle,glass,`
    float shine=pow(max(0.,dot(reflect(-V,N),normalize(vec3(-.5,.8,.36)))),16.);
    float streak=.5+.5*cos(reflect(-V,N).x*9.+v.y*4.);
    vec3 c=mix(vec3(.005,.053,.059),vec3(.012,.54,.342),.16+.55*streak+.27*N.y);
    gl_FragColor=vec4(c+vec3(.3,.86,.58)*pow(rim,2.)+shine,1.);`);
  layer(bottle,metal,`
    float gleam=pow(.5+.5*sin(reflect(-V,N).y*10.),4.);
    gl_FragColor=vec4(vec3(.68,.25,.023)+vec3(.53,.57,.31)*(.35+.31*N.y+gleam),1.);`);
  const water=surface(air,`
    float t=1.-uv.y;
    float h=.617+.04*sin(uNow*1.92);
    float r=mix(.032,.018,t)+.003*sin(39.*t-13.*uNow);
    p=vec3(-.121*(1.-t)+position.x*r,h-(h-.195)*(.21*t+.79*t*t),position.z*r);
    v=vec2(uv.x,t);`,`
    float ripple=pow(.5+.5*sin(v.y*41.-uNow*14.+v.x*4.),4.);
    gl_FragColor=vec4(vec3(1.28,.397,.016)+vec3(.5,.39,.18)*(rim+ripple),1.);`);
  const stream=new THREE.Mesh(new THREE.CylinderGeometry(1,1,1,12,28,true),water);
  local.add(stream);
  const foam=[new THREE.SphereGeometry(1,20,8).scale(.151,.044,.151).translate(0,.189,0)];
  for(let i=0;i<22;i++){
    const a=i*2.4,r=.139*Math.sqrt(i/22),s=.044+.013*Math.sin(i*4);
    foam.push(new THREE.SphereGeometry(s,9,6).translate(r*Math.cos(a),.215-r*.19,r*Math.sin(a)));
  }
  for(let i=0;i<5;i++) foam.push(new THREE.SphereGeometry(.034-i*.004,9,6).translate(.052,.186-.019*i,.156));
  const head=new THREE.Mesh(mergeGeometries(foam),surface(air,`
    p.y+=.007*sin(4.*uNow+15.*p.x+8.*p.z);`,`
    gl_FragColor=vec4(vec3(1.39,1.04,.64)*(.86+.14*N.y),1.);`));
  local.add(head);
  const drops=new THREE.InstancedMesh(new THREE.SphereGeometry(1,7,5),surface(air,`
    float i=float(gl_InstanceID), t=fract(i*.618+uNow*(.54+.15*sin(i)));
    float a=i*7.92+t*1.39,r=.061+t*(.175+.1*cos(i*4.));
    p*=.013*(1.+.55*cos(i*4.56))*sin(3.14159*t);
    p+=vec3(cos(a)*r,.213+t*(.34+.22*sin(i*3.61)),r*sin(a));`,`
    gl_FragColor=vec4(vec3(1.3,.53,.039)+vec3(.42,.71,.64)*rim,1.);`),34);
  drops.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,.48,0),.63);
  local.add(drops);
  bottle.scale.setScalar(.86);
  return {root,animate(t){
    bottle.position.set(-.121,.617+.04*Math.sin(t*1.92),0);
    bottle.rotation.set(0,.14*Math.sin(t*1.41),.963+.082*Math.cos(t*1.92),'ZXY');
  }};
}
