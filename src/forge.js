import * as THREE from 'three';
import {mergeGeometries,mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js';

const pi=Math.PI, tau=2*pi, gold='#f3b755', brass='#bd6f30', oak='#844236', walnut='#402031',
  plum='#54246e', violet='#8736a8', ink='#170f2c', pearl='#ffe4ac', lilac='#c988ff';
const stones=[lilac,'#5fe6dd','#ff895b','#7caaff','#ff85bc'];

// The local +Z face points down the aisle. Each cabinet is one moving display.
export function forgeCarving(kind,{parts,add,box,lamp,star}){
  const ring=(x,y,z,r,t,c=gold)=>add(new THREE.TorusGeometry(r,t,6,40),c,x,y,z);
  const jewel=(x,y,z,r,c,tilt=0)=>add(new THREE.OctahedronGeometry(1).scale(r,r*2.24,r).rotateZ(tilt),c,x,y,z,.86);
  const post=(x,y,z,r,h,c)=>add(new THREE.CylinderGeometry(.68*r,r,h,8),c,x,y,z);
  function wand(x,y,z,h,i){
    const r=h*.024;
    post(x,y+h*.36,z,r,h*.72,i%2?oak:pearl);
    post(x,y+h*.125,z,r*1.39,h*.25,walnut);
    for(const v of [.02,.22,.26,.66,.705])post(x,y+h*v,z,r*1.68,h*.029,gold);
    if(i%3!==1)ring(x,y+h*.819,z,h*.108,r*.58);
    else for(const e of [-1,1])box(gold,x+e*.074*h,y+.794*h,z,.023*h,.217*h,.025*h,-e*.48);
    jewel(x,y+h*.83,z,h*.061,stones[i%5]);
    post(x,y-.013,z,2*r,.04,brass);
  }
  function ore(x,y,z,r,i){
    for(let j=-1;j<=1;j++)jewel(x+j*r*.92,y+r*(j?1:1.46),z+(j?.016:0),r*(j?.71:1),stones[(i+Math.abs(j))%5],-j*.42);
    post(x,y+.022,z,1.87*r,.071,brass);
  }
  if(kind==='forgeWindow'||kind==='forgeSign'){
    const sign=kind==='forgeSign';
    box(walnut,0,0,.17,1.6,2.94,.11);
    box(ink,0,-.04,.234,1.39,2.04,.052);
    for(let i=-5;i<=5;i++){
      const h=1.67-.011*i*i;
      add(new THREE.BoxGeometry(.113,h,.027),i%2?'#59268d':'#7532a5',i*.114,-.826+h/2,.274,.36);
    }
    for(const e of [-1,1]){
      box(oak,e*.685,-.04,.338,.125,2.17,.391);
      box(gold,e*.685,-.04,.54,.022,2.14,.019);
      box(plum,e*.336,-1.257,.24,.612,.321,.052);
      box(gold,e*.336,-1.257,.284,.115,.115,.028,pi/4);
      box(brass,e*.521,.726,.513,.063,.429,.042,-e*.78);
    }
    for(const y of [-1.04,-.532,.949]){
      box(oak,0,y,.405,1.423,.086,.37);
      box(gold,0,y,.595,1.429,.023,.019);
    }
    for(let j=-1;j<=1;j++){
      wand(j*.376,-.471,.439,j?.99:1.31,j+1+(sign?0:2));
      ore(j*.401,-.987,.444,.087,j+1+(sign?0:2));
    }
    if(sign){
      // A suspended, double-sided gilt wand inside an open crescent.
      box(walnut,.08,1.951,1.046,.108,.12,1.952);
      add(new THREE.BoxGeometry(.079,.072,.94).rotateX(-.74),brass,.08,1.629,.493);
      box(gold,.08,1.955,2.022,.157,.164,.097);
      for(const e of [-1,1])box(gold,.08,1.673,1.54+e*.27,.034,.51,.034);
      const k=parts.length;
      ring(0,0,0,.511,.047,walnut);
      ring(0,0,0,.471,.017,gold);
      add(new THREE.TorusGeometry(.386,.044,8,32,1.35*pi).rotateZ(.24*pi),gold,0,0,0);
      star(-.207,.167,0,.074);
      for(const g of parts.slice(k))g.rotateY(pi/2).translate(.08,1.028,1.54);
    }
  }else if(kind==='forgeEntry'){
    box(plum,0,0,.193,1.6,.58,.176);
    for(const e of [-1,1]){
      box(walnut,e*.77,-1.18,.065,.086,2.94,.461);
      box(brass,e*.77,-1.18,.311,.03,2.94,.03);
      box(oak,e*.623,-.405,.084,.107,.523,.396,-e*.76);
      box(gold,e*.457,-.124,.289,.53,.029,.033);
      box(gold,e*.226,-.061,.313,.307,.032,.034,e*.48);
    }
    box(walnut,0,-.255,.127,1.622,.082,.434);
    jewel(0,-.067,.327,.095,lilac);
  }else if(kind==='forgeHearth'){
    box(ink,0,0,.161,1.6,2.94,.071);
    for(const e of [-1,1]){
      box(walnut,e*.759,0,.19,.08,2.94,.095);
      box(brass,e*.615,.525,.276,.071,.052,.18);
      lamp(e*.62,.69,.34,.104);
      for(let j=0;j<4;j++){
        const x=e*(.127+.154*j),h=.41+.117*j;
        box(j%2?plum:'#39205b',x,1.439-h/2,.208,.125,h,.035);
        jewel(x,1.41-h,.235,.031,gold);
      }
    }
    for(const r of [.552,.625])ring(0,.149,.222,r,.012,brass);
    for(let i=0;i<24;i++){
      const a=i*tau/24;
      box(gold,.59*Math.sin(a),.149+.59*Math.cos(a),.224,i%3?.012:.034,i%3?.054:.103,.019,-a);
    }
  }else if(['forgeRack','forgeNorth','forgeSouth'].includes(kind)){
    const small=kind==='forgeRack',w=small?.42:.98, n=small?3:6;
    box(ink,0,0,-.056,2*w,2.49,.179);
    for(const e of [-1,1]){
      box(walnut,e*(w-.037),0,0,.071,2.49,.319);
      box(brass,e*(w-.037),0,.166,.021,2.47,.022);
      box(oak,e*w*.46,-.987,.089,w-.092,.43,.135);
      box(walnut,e*w*.46,-.987,.16,w-.156,.322,.022);
      post(e*w*.46,-.987,.195,.042,.048,gold);
    }
    for(const y of [-.747,-.303,.807,1.204]){
      box(oak,0,y,.048,w*2,.068,.306);
      box(gold,0,y,.209,w*2,.014,.019);
    }
    for(let i=0;i<n;i++){
      const x=(i+.5-n/2)*(w*2-.155)/n;
      wand(x,-.249,.121,.816+.166*Math.sin(i*1.82),i+(small?1:0));
      ore(x,-.702,.118,.067,i);
      for(let j=0;j<3;j++)box([plum,oak,walnut][j],x,.889+j*.094,.124,w*1.69/n,.086,.187);
      box(brass,x,.985,.224,.061,.025,.015);
    }
  }else if(kind==='forgeBench'){
    box(walnut,0,0,0,.901,.914,.662);
    for(const y of [-.358,.364]){
      box(oak,0,y,0,.906,.113,.692);
      box(gold,0,y,.355,.904,.014,.02);
    }
    for(const e of [-1,1]){
      box(brass,e*.407,0,.341,.04,.681,.028);
      box(oak,0,e*.148,.345,.731,.25,.035);
      ring(0,e*.148,.392,.054,.012);
      ore(e*.126,.469,-.056,.055,e+1);
    }
    box(plum,0,.465,.216,.864,.019,.177);
    // Jeweller's hammer and a fine pair of tongs laid on the leather mat.
    add(new THREE.CylinderGeometry(.013,.016,.34,8).rotateZ(pi/2),oak,.077,.507,.207);
    box('#69738b',-.095,.518,.209,.078,.083,.17);
    box(gold,-.095,.519,.209,.084,.087,.038);
    for(const e of [-1,1])
      add(new THREE.BoxGeometry(.019,.018,.219).rotateY(e*.23),brass,-.282+e*.008,.49,.204);
    post(-.282,.501,.175,.022,.03,gold);
  }else if(kind==='forgeSocket'){
    for(const [y,r,h,c] of [[-.078,.252,.055,brass],[-.023,.209,.068,ink],[.031,.227,.042,gold],[.077,.198,.057,plum]])
      add(new THREE.CylinderGeometry(r,r,h,12),c,0,y,0);
    add(new THREE.TorusGeometry(.176,.011,6,40).rotateX(pi/2),lilac,0,.109,0,1.4);
    for(let i=0;i<8;i++)jewel(.212*Math.sin(i*pi/4),.005,.212*Math.cos(i*pi/4),.028,lilac);
  }
  if(['forgeWindow','forgeSign','forgeEntry'].includes(kind)){
    const y=kind==='forgeEntry'?.276:1.456;
    for(let i=-2;i<=2;i++){
      const x=i*.32,c=i%2?plum:violet;
      add(new THREE.BoxGeometry(.32,.072,.93).rotateX(.34),c,x,y-.153,.554);
      box(c,x,y-.374,.982,.32,.161,.057);
      add(new THREE.CylinderGeometry(.16,.16,.057,12,1,false,-pi/2,pi).rotateX(pi/2),c,x,y-.45,.982);
      box(gold,x,y-.343,1.018,.32,.023,.018);
      jewel(x,y-.461,1.019,.037,gold);
    }
  }
  const a=kind==='forgeNorth'?0:kind==='forgeSouth'?pi:pi/2;
  for(const g of parts)g.rotateY(a);
}

// A levitating wand, wound from the socket upwards. Rotate about its own
// shaft so the silhouette stays legible even at the edge of the counter.
export function createForge(scene,air,surface){
  const root=new THREE.Group(),pivot=new THREE.Group(),wand=new THREE.Group();
  root.name='Wand forge';
  wand.name='Turning wand';
  root.add(pivot);pivot.add(wand);scene.add(root);
  const metal=[],shaft=[],gems=[];
  const collar=(y,r,h,b=r)=>metal.push(new THREE.CylinderGeometry(r,b,h,16).translate(0,y,0));
  shaft.push(new THREE.CylinderGeometry(.024,.014,.65,16).translate(0,-.117,0));
  shaft.push(new THREE.CylinderGeometry(.031,.027,.198,12).translate(0,-.32,0));
  for(const y of [-.431,-.397,-.231,-.211,.103,.151])collar(y,y<0?.034:.031,.012);
  collar(.186,.058,.061,.027);
  collar(-.458,.022,.046,.002);
  for(let k=0;k<3;k++){
    const pts=[];
    for(let i=0;i<=24;i++){
      const f=i/24,a=tau*k/3+f*4.6,r=.029-.007*f;
      pts.push(new THREE.Vector3(r*Math.sin(a),-.198+f*.301,r*Math.cos(a)));
    }
    metal.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),28,.004,5,false));
    const leaf=new THREE.CatmullRomCurve3([[.032,.16,0],[.112,.269,.012],[.105,.355,.053],[.05,.426,.068]].map(p=>new THREE.Vector3(...p)));
    const claw=new THREE.TubeGeometry(leaf,24,1,8,false),p=claw.attributes.position;
    for(let i=0;i<p.count;i++){
      const u=claw.attributes.uv.getX(i),c=leaf.getPointAt(u);
      const v=new THREE.Vector3().fromBufferAttribute(p,i).sub(c);
      const r=.003+.019*Math.sin(pi*(u**.72));
      p.setXYZ(i,c.x+r*v.x,c.y+r*v.y,c.z+r*v.z*1.65);
    }
    claw.computeVertexNormals();
    metal.push(claw.rotateY(tau*k/3));
  }
  gems.push(mergeVertices(new THREE.OctahedronGeometry(1).scale(.082,.156,.082).translate(0,.353,0)));
  gems.push(mergeVertices(new THREE.OctahedronGeometry(1).scale(.026,.048,.026).translate(0,-.46,0)));
  const layer=(parts,fs)=>wand.add(new THREE.Mesh(mergeGeometries(parts),surface(air,'v=position.xy;',fs)));
  layer(shaft,'gl_FragColor=vec4(mix(vec3(.036,.006,.045),vec3(.39,.083,.064),.5+.5*N.y)+.21*rim,1.);');
  layer(metal,`
    float shine=pow(.5+.5*sin(reflect(-V,N).y*11.+.5),5.);
    gl_FragColor=vec4(mix(vec3(.37,.095,.022),vec3(1.1,.64,.16),.55+.44*N.y)+shine*vec3(1.,.73,.39),1.);`);
  layer(gems,`
    float beam=pow(.5+.5*sin(31.*v.y-4.*uNow),5.);
    vec3 c=mix(vec3(.19,.006,.48),vec3(.62,.36,1.5),.5+.5*N.y);
    gl_FragColor=vec4(c+vec3(.67,.89,1.2)*(beam+.75*rim*rim),1.);`);
  const sign=new THREE.Group(),emblem=wand.clone();
  sign.name='Floating wand sign';
  emblem.name='Sign miniature';
  emblem.scale.setScalar(.59);
  sign.add(emblem);scene.add(sign);
  wand.scale.setScalar(.86);
  // Two tapering ribbons carry pulses out of the crucible. Both meet at
  // the wand's moving midpoint. The plane's U coordinate spans each ribbon.
  const thread=surface(air,`
    float h=uv.y,a=h*8.5-2.9*uNow+float(gl_InstanceID)*3.14159;
    float r=(1.-h)*(.149+.071*sin(h*5.))+.014;
    r+=(uv.x-.5)*.041*(1.-.76*h);
    p=vec3(r*cos(a),.116+h*(.497+.043*sin(2.*uNow)),r*sin(a)+.075*h);`,`
    float f=pow(.5+.5*cos(v.y*17.-uNow*6.),3.);
    gl_FragColor=vec4(mix(vec3(.34,.045,1.2),vec3(1.1,.69,1.4),f),.82*(1.-abs(2.*v.x-1.)));`,true);
  thread.blending=THREE.AdditiveBlending;
  const streams=new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1,1,48),thread,2);
  const sparks=new THREE.InstancedMesh(new THREE.OctahedronGeometry(1),surface(air,`
    float i=float(gl_InstanceID),t=fract(i*.618+uNow*(.89+.34*cos(i)));
    float a=i*7.57, r=.057+(.29+.19*sin(i*9.))*t;
    float vy=.79+.33*cos(i*3.8);
    p*=vec3(.006,.024,.006)*(1.-t*t)*smoothstep(.0,.08,vy-1.19*t);
    p.xz+=vec2(cos(a),sin(a))*(r+p.y*(1.-2.*t)*2.);
    p.y+=.134+vy*t-1.19*t*t;
    v=vec2(t,i);`,`
    gl_FragColor=vec4(mix(vec3(1.6,.46,.053),vec3(1.7,1.19,.6),1.-v.x),1.);`),54);
  for(const m of [streams,sparks]){
    m.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,.31,0),.83);
    root.add(m);
  }
  return {root,sign,animate(t){
    pivot.position.set(0,.613+.043*Math.sin(2*t),.075);
    pivot.rotation.set(0,pi/2+.13*Math.sin(t*1.1),.91+.091*Math.sin(t*1.63),'YXZ');
    wand.rotation.y=1.53*t;
    emblem.position.set(1.54,1.028+.026*Math.sin(2.4*t),-.08);
    emblem.rotation.set(0,1.2*t,.73,'ZXY');
  }};
}
