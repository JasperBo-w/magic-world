import * as T from 'three';
import { shadowed } from './air.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Forward is +Z. Each joint carries a single batch of coloured, faceted surfaces.
export function cinderBeast(air) {
  const heat={value:0}, hurt={value:0};
  const mat=shadowed(air,{
    key:'cinder-beast',side:T.DoubleSide,
    vertexPars:'attribute vec3 color; attribute float ember; varying vec4 coat;',
    vertex:'#include <begin_vertex>\n coat=vec4(color,ember);',
    fragmentPars:'varying vec4 coat; uniform float heat, hurt;',
    fragment:`
      vec3 eye=vViewPosition*mat3(viewMatrix), p=cameraPosition-eye;
      vec3 n=normalize(vNormal*mat3(viewMatrix))*(gl_FrontFacing?1.:-1.);
      float rim=pow(1.-clamp(dot(n,normalize(eye)),0.,1.),3.);
      vec3 fill=mix(uSkyCol,vec3(uSkyCol.b),.54)*(.68+.23*n.y);
      vec3 rgb=coat.rgb*(fill+uSunCol*(.19+max(0.,dot(n,uSun))*.94*clamp(outgoingLight.g,0.,1.))+lamps(p));
      rgb+=rim*vec3(.11,.118,.16)+coat.w*coat.rgb*(1.5+heat*3.);
      rgb+=hurt*vec3(1.,.32,.07)*(.28+rim);
      gl_FragColor=vec4(air(rgb,p),1.);`
  });
  const compile=mat.onBeforeCompile;
  mat.onBeforeCompile=s=>{compile(s);Object.assign(s.uniforms,{heat,hurt})};
  const parts=new Map();
  function joint(parent,x=0,y=0,z=0){
    const g=new T.Group();parent?.add(g);g.position.set(x,y,z);parts.set(g,[]);return g;
  }
  const root=joint(), body=joint(root,0,1.07,0), head=joint(body,0,.18,.61);
  const hide=0x273149, slate=0x465371, ink=0x171b30, gold=0xc08548, bone=0xffdfab;
  const fire=0xff651c, hot=0xffc449;
  function paint(parent,g,c){
    if(g.index)g=g.toNonIndexed();
    g.deleteAttribute('uv');g.computeVertexNormals();
    const n=g.attributes.position.count, rgb=new Float32Array(n*3), col=new T.Color(c);
    for(let i=0;i<n;i++) col.toArray(rgb,3*i);
    g.setAttribute('color',new T.BufferAttribute(rgb,3));
    g.setAttribute('ember',new T.BufferAttribute(new Float32Array(n).fill(c===fire||c===hot?1:0),1));
    parts.get(parent).push(g);
  }
  function oval(parent,c,x,y,z,w,h,l,tilt=0,roll=0){
    const g=new T.IcosahedronGeometry(1,1);
    g.scale(w,h,l).rotateX(tilt).rotateZ(roll).translate(x,y,z);paint(parent,g,c);
  }
  // Tapered swept sections with a continuous cross section for horns and armour.
  function sweep(parent,c,rows,n=8){
    const pts=rows.map(r=>new T.Vector3(...r.slice(0,3))), v=[], index=[];
    let axis=new T.Vector3(1,0,0);
    rows.forEach((r,i)=>{
      const tangent=pts[Math.min(rows.length-1,i+1)].clone().sub(pts[Math.max(0,i-1)]).normalize();
      if(Math.abs(tangent.dot(axis))>.99)axis.set(0,1,0);
      const side=tangent.clone().cross(axis).normalize();
      axis=side.clone().cross(tangent).normalize();
      for(let j=0;j<n;j++){
        const a=j*2*Math.PI/n, k=i*n+j, next=i*n+(j+1)%n;
        v.push(...pts[i].clone().addScaledVector(axis,r[3]*Math.cos(a)).addScaledVector(side,(r[4]??r[3])*Math.sin(a)).toArray());
        if(i)index.push(k-n,next-n,k,k,next-n,next);
      }
    });
    for(let j=1,k=(rows.length-1)*n;j<n-1;j++)index.push(0,j+1,j,k,k+j,k+j+1);
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setIndex(index);paint(parent,g,c);
  }
  oval(body,hide,0,-.06,-.13,.57,.56,1.05,-.13);
  oval(body,ink,0,.01,.38,.65,.7,.68);
  oval(body,slate,0,-.04,-.72,.50,.47,.50);
  // A bright seam between the overlapping mantle plates.
  for(let i=0;i<5;i++){
    const z=.48-i*.305,h=.59-.07*i;
    sweep(body,i%2?hide:slate,[[0,h-.12,z+.1,.36,.18],[0,h,z-.07,.31,.19],[0,h+.12,z-.39,.012]],6);
    oval(body,fire,0,h-.07,z,.38,.064,.13);
  }
  oval(head,hide,0,.01,.31,.48,.49,.52);
  oval(head,ink,0,-.205,.64,.32,.218,.375);
  const jaw=joint(head,0,-.26,.44);
  oval(jaw,ink,0,-.09,.254,.285,.118,.31);
  oval(jaw,fire,0,-.015,.29,.27,.045,.285);
  oval(head,slate,0,-.09,.67,.29,.17,.31);
  oval(head,ink,0,-.11,.92,.24,.12,.11);
  const legs=[];
  for(const s of [-1,1]){
    const horn=(c,...rows)=>sweep(head,c,rows.map(([x,...rest])=>[s*x,...rest]));
    horn(gold,[.29,.30,.24,.225],[.475,.46,.2,.184],[.53,.55,.16,.16]);
    horn(bone,[.49,.48,.19,.17],[.66,.69,.08,.133],[.75,.94,-.12,.082],[.70,1.17,-.35,.003]);
    horn(fire,[.54,.54,.15,.161],[.58,.59,.135,.155]);
    horn(bone,[.676,.75,.03,.086],[.91,.92,.08,.004]);
    horn(hide,[.32,.16,.13,.15],[.61,.23,.01,.128],[.88,.38,-.22,.006]);
    horn(gold,[.13,.115,.74,.07],[.34,.19,.59,.12],[.55,.28,.32,.009]);
    oval(head,ink,s*.27,.053,.676,.223,.116,.092,0,s*.43);
    oval(head,hot,s*.263,.051,.751,.139,.043,.043,0,s*.43);
    horn(bone,[.236,-.22,.81,.061],[.235,-.34,.83,.045],[.225,-.455,.78,.003]);
    for(let j=0;j<3;j++){
      const y=.11-j*.135,z=.39-j*.055;
      horn(j===1?gold:slate,[.34,y,z,.147],[.535,y-.064,z-.06,.124],[.73,y-.19,z-.33,.006]);
    }
    for(let i=0;i<3;i++){
      const z=.41-i*.24,x=.53-i*.028,y=.20-i*.07;
      sweep(body,fire,[[s*x,y+.20,z+.05,.09],[s*(x+.154),y+.05,z,.1],[s*(x+.11),y-.24,z-.1,.018]]);
      sweep(body,i===0?slate:hide,[[s*(x-.07),y-.11,z,.23],[s*(x+.11),y+.14,z-.07,.226],[s*(x+.32),y+.35,z-.38,.008]],6);
    }
    for(const front of [true,false]){
      const z=front?.51:-.68,x=s*(front?.435:.365);
      const hip=joint(root,x,1,z),knee=joint(hip,0,-.49,front?-.1:.12);
      legs.push({hip,knee,s,front});
      oval(hip,front?slate:hide,0,-.105,0,front?.265:.25,.446,.33,front?.16:-.29);
      sweep(knee,ink,[[0,.19,0,.181],[0,-.16,front?0:-.21,.14],[0,-.425,front?.105:-.14,.097]]);
      oval(knee,gold,0,-.273,front?.061:-.174,.148,.085,.158);
      const toe=front?.15:-.09;
      oval(knee,hide,0,-.4,toe,.19,.129,.266);
      for(let j=-1;j<=1;j++)sweep(knee,bone,[[j*.105,-.38,toe+.123,.065],[j*.105,-.466,toe+.31-.045*Math.abs(j),.005]],5);
    }
  }
  hornCrest();
  function hornCrest(){
    sweep(head,gold,[[0,.38,.39,.165,.068],[0,.265,.64,.102,.078],[0,-.01,.83,.008]],4);
    oval(head,hot,0,.231,.714,.043,.099,.036,.49);
  }
  const tail=joint(body,0,0,-.93);
  sweep(tail,hide,[[0,0,0,.146],[0,.15,-.39,.102],[0,.42,-.72,.084],[0,.54,-.99,.038]]);
  sweep(tail,fire,[[0,.36,-.64,.073],[0,.54,-.94,.128],[0,.68,-1.28,.002]],6);
  for(const [g,geos] of parts){
    if(!geos.length)continue;
    const mesh=new T.Mesh(mergeGeometries(geos),mat);
    mesh.castShadow=mesh.receiveShadow=true;g.add(mesh);
    for(const geo of geos)geo.dispose();
  }
  let stride=0,clock=0;
  function pose(dt,speed,wind,leap,fall,flash,alert,slope,lift){
    clock+=dt;stride+=dt*speed*3.3;
    const run=Math.min(1,Math.abs(speed)/3.5),breath=Math.sin(clock*2.9);
    heat.value=wind*1.5+leap+.12*breath;hurt.value=flash;
    body.position.z=-.14*flash;
    body.position.y=1.07+lift+.032*breath+run*.065*Math.cos(stride*2)-.31*wind-.61*fall;
    body.rotation.set(-.1*alert+.18*wind-.14*leap-.17*flash+slope,0,fall*1.03);
    head.rotation.set(.06*breath+.23*wind-.28*alert+.25*fall,Math.sin(clock*1.4)*.056,flash*.15);
    jaw.rotation.x=.04+wind*.53+leap*.48+.22*alert;
    tail.rotation.y=.42*Math.sin(clock*3.3);tail.rotation.x=.19*breath-.53*fall;
    for(const {hip,knee,s,front} of legs){
      const p=Math.sin(stride)*s*(front?1:-1)*run, lift=Math.max(0,Math.cos(stride)*s*(front?1:-1))*run;
      hip.position.y=1+.51*leap+.07*lift-.23*wind-.51*fall+(front?-.5:.68)*slope;
      hip.rotation.x=p*.54+(front?-1:1)*(.36*wind+.83*leap+.86*fall);
      knee.rotation.x=-p*.29+lift*.5+(front?1:-1)*(.84*wind+1.05*fall);
    }
  }
  return {root,pose};
}
