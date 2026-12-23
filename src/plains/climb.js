import * as T from 'three';
import {Batch,offset,shade,tau} from '../pass/masonry.js';
import {conifers} from '../pass/conifers.js';
import {roadsideFirs,ledge,vergeMaterial} from './foothill-detail.js';
import {rockMass} from '../pass/valley.js';
import {soil,surface} from './land.js';
import {nearest,section,width,overlook,summit,terrace} from './climb-route.js';
import {court} from './viaduct-route.js';

const {sin,cos,abs,min,max}=Math;
const {lerp,smoothstep:step}=T.MathUtils;
const bronze=0xb48342,cream=0xd1c09c,stone=0xa9997d,iron=0x383531;
// The mountain is part of the terrain. The steps and parapets follow its
// surveyed centre line, including the wider bay on the valley side.
export function mountainRoad(scene,mats,assets,time){
  const group=new T.Group();group.name='Pilgrim road';scene.add(group);
  const bed=new Batch(2.45),slabs=new Batch(3.4),wall=new Batch(3.3),caps=new Batch(2.63);
  const face=new Batch(4.7),fine=new Batch(),glow=new Batch(),silk=new Batch(),green=new Batch();
  let seed=3327944;
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const between=(a,b)=>lerp(a,b,rand());
  const tint=(col,v=.26)=>shade(col,between(1-v,1+v));
  const scans=[[],[]];
  const scan=(i,p,size,stretch=1)=>scans[i].push([p,size,stretch,rand()*tau]);
  // A thin mortar bed and individual treads. The bevels and worn noses are
  // independent of the continuous walking grade, so the camera never hops.
  function slice(s){
    const q=section(s);
    const y=s<22?surface(q.x,q.d):q.y;
    const edge=u=>u<0?width(s,-1):width(s,1);
    return (u,h=0)=>q.point(edge(u)*u,h+y-q.y);
  }
  let last=16;
  while(last<summit){
    const a=last,b=min(summit,a+between(.46,.63)),s=(a+b)/2;
    const low=slice(a),high=slice(min(b,court.s)),rise=high(0)[1]-low(0)[1];
    const light=step(s,15,20),drop=(1-light)*.12;
    const index=(u,v,h)=>low(u).map((x,i)=>lerp(x,high(u)[i],v)+(i===1?h-drop:0));
    const lift=.385*rise;
    if(a<court.s){
      bed.quad(low(-1,-.095),low(1,-.095),high(1,-.095),high(-1,-.095),0x655a48);
      for(const side of [-1,1])wall.quad(low(side,-1.33),low(side,-.07),high(side,-.07),high(side,-1.33),stone);
    }
    const n=5+Math.floor(2*terrace(s)+rand()*2),jitter=between(-.52,.52);
    let x=-1;
    for(let i=0;i<n;i++){
      const end=i===n-1?1:-1+2*(i+1+jitter+between(-.14,.14))/n;
      const tone=tint(s>190?0xc7bda7:rand()<.27?0x918777:0xab9b81,.155);
      const grain=between(-.006,.008),chip=between(.045,.138);
      // Preserve the seeded sequence for the rest of the mountain.
      if(a>=court.s)continue;
      const outline=[[0,chip],[chip*.6,0],[.94,0],[1,.089],[1,.94],[.935,1],[.09,1],[0,.91]];
      const ring=(t,y)=>outline.map(([u,v])=>{
        const k=lerp(.5,v,t);
        return index(lerp(x+.002,end-.002,lerp(.5,u,t)),k,grain+y+lift*(1-2*k));
      });
      const top=ring(.938,.013),rim=ring(1,-.009),foot=ring(1,-.207);
      slabs.face(top,tone);
      for(let j=0;j<8;j++){
        const k=(j+1)%8;
        slabs.quad(top[j],rim[j],rim[k],top[k],tone);
        if(j===1||j===3||j===7)slabs.quad(rim[j],foot[j],foot[k],rim[k],shade(tone,.63));
      }
      x=end;
    }
    last=b;
  }
  // Crown stones, recessed joints, rubble coursing and slit openings.
  const outside=(s,side)=>side===(s<77||s>131&&s<159?-1:1);
  for(const side of [-1,1]){
    let s=19;
    while(s<court.s){
      const t=min(court.s,s+between(.82,1.31)),mid=(s+t)*.5;
      const A=section(s),B=section(t);
      const edge=(q,o,h)=>q.point(side*(width(q===A?s:t,side)+o),h);
      const guard=outside(mid,side)||mid>183;
      const bay=side>0&&terrace(mid)>.04;
      const high=guard?(bay?.37:.49+.12*sin(.153*mid)):.085;
      const top=high+between(-.022,.022);
      function course(l,r,y,h,color,mesh=caps){
        const p=(q,o,H)=>edge(q,o,H);
        for(const o of [l,r])mesh.quad(p(A,o,y),p(B,o,y),p(B,o,h),p(A,o,h),color);
        mesh.quad(p(A,l,h),p(A,r,h),p(B,r,h),p(B,l,h),color);
        for(const q of [A,B])mesh.quad(p(q,l,h),p(q,r,h),p(q,r,y),p(q,l,y),color);
      }
      course(-.23,.18,-1.18,top,tint(0x98866f,.18),wall);
      course(-.27,.22,top-.017,top+.097,tint(cream,.16));
      course(-.249,.204,top+.097,top+.138,tint(0xb9aa90,.12));
      if(guard&&(!bay||abs(t-overlook)>3.1)&&Math.floor(s/4.33)!==Math.floor(t/4.33)){
        const p=offset(B.point,side*(width(t,side)-.034),0);
        caps.box(p,0,.26,0,.43,.62,.43,tint(stone));
        caps.box(p,0,.86,0,.536,.104,.537,cream);
        caps.lathe(p,[[.329,.96],[.223,1.08],[0,1.08]],4,stone,Math.PI/4);
      }
      s=t;
    }
  }
  // Layered, angular outcrops break through the cut on the uphill side.
  let seam=39482;
  function crag(s,side,r,H){
    const {point}=section(s),w=width(s,side);
    ledge(face,point,side,w,r,H,++seam);
  }
  for(let s=22;s<190;s+=between(1.05,2.6)){
    const side=outside(s,1)?-1:1;
    if(abs(s-77)<6||abs(s-131)<5||abs(s-159)<5)continue;
    const tall=1.5+1.2*sin(s*.21)+1.05*sin(.47*s);
    crag(s,side,between(1.13,2.32),between(1.6,3.21)+tall);
    if(rand()<.56)crag(s+.4,side,between(.74,1.55),between(.84,2.52));
  }
  for(let i=0;i<255;i++){
    const s=between(20,198),side=rand()<.5?1:-1;
    if(outside(s,side)&&rand()<.86)continue;
    const {point}=section(s),r=.115+.488*rand()**2;
    const u=side*(width(s,side)-.2-between(.02,.145));
    if(i%3===0)scan(0,point(u,-r*.21),r,between(.68,1.46));
    else scan(1,point(u,-.028),between(.45,1.31));
    for(let j=0;j<18;j++){
      const a=rand()*tau,v=between(-.8,.8),x=u+between(-.11,.136),h=between(.068,.331);
      const c=tint(rand()<.26?0x9c983d:0x627036,.46);
      const blade=(t,b=0)=>point(x+.138*t*cos(a)+b*sin(a),h*(1.7*t-.7*t*t),v+.18*t*sin(a)-b*cos(a));
      green.quad(blade(0,-.009),blade(0,.009),blade(.55,.012),blade(.55,-.012),shade(c,.68));
      green.face([blade(.55,-.012),blade(.55,.012),blade(1)],c);
      if(rand()<.19){
        const color=rand()<.54?0xcba4ef:0xffde9b;
        const [X,Y,D]=blade(1);
        for(let j=0;j<5;j++){
          const a=j*tau/5;
          const petal=(t,b)=>[X+t*cos(a)-b*sin(a),Y+.56*t+.35*b,D+t*sin(a)+b*cos(a)];
          green.quad(petal(0,0),petal(.025,-.015),petal(.039,0),petal(.024,.014),color);
        }
        green.lathe(offset(point,x+.138*cos(a),h,v+.18*sin(a)),[[.01,-.005],[.012,.008],[0,.016]],5,0xe8a73f);
      }
    }
  }
  // Tight pockets of scree and ferns on the inside of each turn.
  // Keep their roots above the retaining wall, away from the tread.
  for(let s=22;s<189;s+=between(2.67,5.04)){
    const side=outside(s,1)?-1:1,{point}=section(s);
    for(let i=0;i<3;i++){
      const v=between(-.963,.974),u=side*(width(s,side)+between(.18,.55));
      const [x,,d]=point(u,0,v),h=soil(x,d);
      if(h<section(s).y-.37||h>section(s).y+2.46)continue;
      const size=i?.61+rand()*.77:.32+rand()*.47;
      scan(i%3?1:0,[x,h-(i%3?.065:.19)*size,d],size,between(.82,1.317));
    }
  }
  // Dressed piers carry the academy's crimson-and-gold star standard.
  function beacon(s,side,flag){
    const q=section(s),p=offset(q.point,side*width(s,side),0);
    for(const [y,w,h,c] of [[-.58,.83,.81,stone],[.23,.76,.14,cream],[.37,.59,.88,stone],[1.25,.73,.14,cream]])
      caps.box(p,0,y,0,w,h,w,c);
    fine.lathe(p,[[.31,1.39],[.31,1.46],[.18,1.52],[.207,1.59]],8,bronze);
    glow.lathe(p,[[.188,1.56],[.214,1.956]],8,0xffcd73);
    for(let j=0;j<8;j++){
      const a=j*tau/8;
      fine.rod(p(.195*sin(a),1.56,.195*cos(a)),p(.217*sin(a),1.967,.217*cos(a)),.019,iron,5);
    }
    fine.lathe(p,[[.276,1.945],[.28,1.99],[.074,2.16],[.038,2.28],[0,2.345]],8,bronze);
    if(!flag)return;
    const pole=offset(p,side*.33,0,.284);
    fine.lathe(pole,[[.066,.62],[.053,4.77],[.095,4.85],[0,5.14]],8,bronze);
    fine.rod(pole(-side*.17,4.64),pole(side*1.46,4.64),.042,bronze,8);
    fine.rod(pole(0,3.96),pole(side*.76,4.64),.028,iron);
    const banner=(u,v,h=0)=>pole(side*(.768+u*.554),4.61-2.016*v-.35*(1-abs(u))*v**6,
      -.072+.087*sin(u*5.24+v*.83)+.17*v*v+h);
    for(let i=0;i<16;i++)for(let j=0;j<24;j++){
      const u=i/8-1,v=j/24;
      silk.quad(banner(u,v),banner(u+.125,v),banner(u+.125,v+1/24),banner(u,v+1/24),
        i===1||i===14||j===1||j===22?0xecc176:0x751e37);
    }
    for(const z of [-.039,.039]){
      for(let i=0;i<8;i++){
        const a=i*tau/8,r=i%2?.45:.784;
        const star=(x,y)=>banner(x*cos(a)+y*sin(a),.48+(x*sin(a)-y*cos(a))*.278,z);
        silk.face([star(-.126,.12),star(0,r),star(.126,.12),star(0,-.1)],i%2?0xdda452:0xffebad);
      }
    }
  }
  for(const s of [20,76,109,123,155,184,summit-10.7])for(const side of [-1,1]){
    if((s===109||s===123)&&side===-1)continue;
    beacon(s,side,s===20||s===109||s===123||s===184);
  }
  // A compass rose set flush with the overlook landing.
  const centre=section(overlook);
  const rose=(u,v,h=0)=>centre.point(u+.69,.082+.035*v+h,v);
  for(let j=0;j<64;j++){
    const a=tau*j/64,b=a+tau/64;
    const polar=(r,t,h=0)=>rose(r*cos(t),r*sin(t),h);
    fine.face([rose(0,0),polar(1.58,a),polar(1.58,b)],j%2?0x4c6461:0x516764);
    for(const r of [.68,1.34,1.527])fine.quad(polar(r,a,.006),polar(r,b,.006),polar(r+.038,b,.006),polar(r+.038,a,.006),bronze);
  }
  for(let j=0;j<16;j++){
    const a=tau*j/16,r=j%4===0?1.46:j%2?.72:1.14;
    const ray=(x,v)=>rose(v*sin(a)+x*cos(a),v*cos(a)-x*sin(a),.017);
    for(const side of [-1,1])fine.face([ray(0,0),ray(.139*side,.31),ray(0,r)],side>0?0xf6d687:0xaf7832);
  }
  const wood=roadsideFirs(group,mats,conifers(group));
  // Firs rooted on the lower scree soften the exposed cuts above the inn.
  for(const [x,d,h] of [[-55,311,7],[-53,312,10],[-50,312,5],[-47,313,8],
    [-34,322,8],[-32,324,9],[-31,326,6],[-29,324,5],[-27,329,11],[-24,329,6],
    [-49,324,4.2],[-57,324,6],[-64,324,9],[-61,325,7],[-71,326,10],
    [-74,326,7],[-78,313,8],[-81,314,10],[-85,318,8],[-87,319,9],
    [-85,330,9],[-82,334,10],[-75,337,7],[-73,340,6.5],[-65,337,8]]){
    wood.plant(x,soil(x,d)-.27,d,h,0x405736);
  }
  for(let j=0;j<270;j++){
    const x=between(-103,-31),d=between(310,356),q=nearest(x,d);
    if(q&&q.r<4.6||x> -60&&d<329||x> -48&&d<343)continue;
    const h=between(3.8,11.5);
    wood.plant(x,soil(x,d)-.28,d,h,rand()<.7?0x3b573c:0x536537);
  }
  for(const [s,side,h] of [[28,-1,5.6],[39,-1,6.1],[48,1,8.7],[55,1,5.7],[63,-1,7.7],
    [72,-1,6.9],[78,-1,9.3],[87,-1,5.2],[92,1,7.6],[101,-1,6.9],[135,-1,5.1],[145,1,8.3],
    [151,1,5.3],[163,-1,8.1],[166,-1,5.3],[175,-1,6.9]]){
    const [x,,d]=section(s).point(side*(width(s,side)+2.49));
    const road=nearest(x,d);
    if(road&&road.r>4)wood.plant(x,soil(x,d)-.44,d,h,0x546b42);
  }
  wood.finish();
  // The projecting ribs below the switchbacks use the very same rock and
  // morning light as the gate crag. Sink their crowns beneath each road cut.
  const spur=new Batch(8);
  // Project the stone texture after cutting. A triangle that used to be
  // horizontal can now be an upright face in the first switchback.
  const cut={face(points,tone){
    spur.face(points.map(([x,y,d])=>{
      const q=nearest(x,d);
      return [x,q?min(y,q.y-.89+step(q.r,3,5.8)*19):y,d];
    }),tone);
  }};
  for(const [x,d,h,r,depth] of [
    [-73,323,14.2,6.1,4.9],[-65,326,17.8,5.3,5.7],[-59,325,19.8,4.9,4.6],
    [-53.5,325,21.8,4.9,4.4],[-48.1,325,20.7,4.2,4.6],[-44.4,324,22.5,4.3,4.7],
    [-40.5,325,21.4,4.35,5.15],[-37,327.4,23.1,5.6,5.3],[-33.5,327.9,21.7,4.6,4.6],
    [-30.2,331.6,19.5,5.6,5.8],[-27.8,338,27.7,4.2,5.2],[-24.1,343,37.6,5.2,5.1],
    [-30.4,344,33.8,5.6,5.3],[-21.2,344.8,39.3,4.1,4.4],[-25.7,347,40.7,4.6,3.9]
  ])rockMass(cut,x,h,d,r,depth,h+4,0x797870,10);
  spur.mesh(scene.getObjectByName('Academy crags').material,group,false).name='Lower granite spurs';
  bed.mesh(mats.cliff,group,false).name='Step joints';
  slabs.mesh(mats.carving,group).name='Worn limestone steps';
  wall.mesh(mats.wall,group).name='Road retaining walls';
  caps.mesh(mats.carving,group).name='Weathered coping';
  face.mesh(mats.cliff,group).name='Cut granite';
  fine.mesh(new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,metalness:.42,roughness:.56}),group).name='Brass and iron';
  green.mesh(mats.plain,group,false).name='Alpine flowers';
  glow.mesh(new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}),group,false).name='Pass lamps';
  const cloth=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.96});
  cloth.onBeforeCompile=sh=>{
    sh.uniforms.breeze=time;
    sh.vertexShader='uniform float breeze;\n'+sh.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      transformed.z+=.062*sin(position.x*2.11+position.y*3.4+breeze*2.26);
    `);
  };
  silk.mesh(cloth,group,false).name='Pass standards';
  const dummy=new T.Object3D(),nearby=[];
  for(const [i,list] of scans.entries()){
    const meshes=i?assets.plants:assets.rocks;
    const material=vergeMaterial(i?assets.fern:assets.rock,17,23);
    for(const [j,{geometry}] of meshes.entries()){
      // Cull whole stretches of the path together. The three switchbacks
      // can otherwise keep every scanned rock visible from the foot.
      const strips=new Map();
      list.forEach((row,k)=>{
        if(k%meshes.length!==j)return;
        const [x,y]=row[0],key=Math.floor(y/15)*10+Math.floor(x/29);
        if(!strips.has(key))strips.set(key,[]);
        strips.get(key).push(row);
      });
      for(const rows of strips.values()){
        const instances=new T.InstancedMesh(geometry,material,rows.length);
        rows.forEach(([[x,y,d],size,h,angle],k)=>{
          dummy.position.set(x,y,-d);dummy.rotation.set(0,angle,0);dummy.scale.set(size,size*h,size);
          dummy.updateMatrix();instances.setMatrixAt(k,dummy.matrix);
        });
        instances.receiveShadow=true;instances.computeBoundingSphere();group.add(instances);nearby.push(instances);
      }
    }
  }
  return camera=>{
    for(const mesh of nearby){
      const {center,radius}=mesh.boundingSphere;
      mesh.visible=camera.position.distanceToSquared(center)<(radius+24)**2;
    }
  };
}
