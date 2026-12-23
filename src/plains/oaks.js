import * as T from 'three';
import {Batch,shade,tau,range} from '../pass/masonry.js';
import {morningSun} from '../pass/light.js';
import {clearing} from './daylight.js';
import {grow,barkMap} from './branches.js';
import {soil} from './land.js';
import {nearest} from './climb-route.js';
import {noise} from '../pass/valley.js';

const {cos,sin}=Math;
const {clamp,lerp}=T.MathUtils;
const mix=(a,b,t)=>a.map((v,i)=>lerp(v,b[i],t));

// Each quarter of the atlas grows from the base of a twig. Keep gaps between
// leaf rosettes, and break up the outer contour with a few single leaves.
function sprays(){
  const canvas=document.createElement('canvas');
  canvas.width=2048;canvas.height=512;
  const ctx=canvas.getContext('2d'),random=generator(28726);
  function stem(x,y,u,v,w){
    ctx.strokeStyle='#625543';ctx.lineWidth=w;ctx.beginPath();
    ctx.moveTo(x,y);ctx.lineTo(u,v);ctx.stroke();
  }
  function leaf(x,y,a,l,value){
    const w=l*(.23+.135*random());
    ctx.save();ctx.translate(x,y);ctx.rotate(a);
    for(const s of [-1,1]){
      const g=Math.min(255,Math.round(value*(s>0?1.06:.86)));
      ctx.fillStyle='rgb('+g+','+g+','+g+')';ctx.beginPath();ctx.moveTo(0,0);
      ctx.bezierCurveTo(s*w*.6,-l*.15,s*w*1.28,-l*.44,s*w*.94,-l*.63);
      ctx.quadraticCurveTo(s*w*.74,-l*.81,0,-l);ctx.fill();
    }
    ctx.restore();
  }
  for(let k=0;k<4;k++){
    const base=256+k*512,lean=random()*67-33,x=t=>base+lean*t+14*sin(t*5);
    ctx.save();ctx.beginPath();ctx.rect(base-249,6,498,505);ctx.clip();
    for(let j=0;j<15;j++){
      const t=j/15;stem(x(t),511-432*t,x(t+1/15),511-432*(t+1/15),6-t*4.8);
    }
    for(let j=0;j<17;j++){
      const t=.114+j*.046,s=j%2?1:-1;
      const X=x(t),Y=511-432*t;
      const dx=s*(99+random()*89)*Math.pow(sin(t*3.19),.54),dy=26+random()*91;
      stem(X,Y,X+dx,Y-dy,3.8-t*2);
      for(let m=0;m<8;m++){
        const f=(m+random())/8,u=X+dx*f,v=Y-dy*f;
        const a=s*(random()*2.73-.4),l=15+random()*42;
        const px=u+l*sin(a),py=v-l*cos(a);
        stem(u,v,px,py,1.9);
        const value=(92+random()*84+39*t+20*f);
        for(let i=0;i<9;i++){
          const b=a+2.4*i+random()*.9,r=random()*21;
          const sx=px+sin(b)*r,sy=py-cos(b)*r;
          if(Math.abs(sx-base)>220||sy<34||sy>481)continue;
          leaf(sx,sy,b,10+random()*18,value*(.63+random()*.74));
        }
      }
    }
    ctx.restore();
  }
  const map=new T.CanvasTexture(canvas);map.anisotropy=4;return map;
}

function generator(seed){
  return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
}

// Both scales sample the same green-to-gold gradient. Sunward tips stand
// out together instead of randomly lighting individual planes in the crown.
function palette(x,d,random){
  const warmth=clamp(.41*noise(x*.074,d*.093)+.77*random()-.19,0,1);
  const sky=clearing(x,d),gain=(.88+random()*.23);
  const deep=shade(0x304a37).lerp(shade(0x514f2b),warmth).multiplyScalar(gain*(.81+.25*sky));
  const green=shade(0x687e45).lerp(shade(0x96883e),warmth).multiplyScalar(gain*(.65+.43*sky));
  const gold=shade(0xbec771).lerp(shade(0xeac46a),warmth).multiplyScalar(gain*(.59+.58*sky));
  return t=>t<.56?deep.clone().lerp(green,clamp(t/.56,0,1)**1.55):
    green.clone().lerp(gold,clamp((t-.56)/.44,0,1)**1.41);
}

// Turn the leaf fan around the twig, not towards the eye. Tilt the outer
// edges down from the midrib. A rising twig and a hanging one have different
// light gradients, particularly when looking down from the pass.
function fan(batch,root,a,pitch,roll,len,w,uv,paint,lit,fold){
  const c=cos(a),s=sin(a),cp=cos(pitch),sp=sin(pitch),cr=cos(roll),sr=sin(roll);
  const top=[root[0]+len*cp*c,root[1]+len*sp,root[2]+len*cp*s];
  const dx=w*(-s*cr-c*sp*sr),dy=w*cp*sr,dz=w*(c*cr-s*sp*sr);
  const corner=(pt,k)=>[pt[0]+k*dx,pt[1]+k*dy,pt[2]+k*dz];
  const sideLight=(dx*morningSun.x+dy*.61-dz*morningSun.z)*.19/w;
  const base=paint(lit-.16).multiplyScalar(.65),tip=paint(lit+sp*.14+.075);
  const left=paint(lit+sp*.13-sideLight+.035),right=paint(lit+sp*.13+sideLight+.035);
  if(!fold){
    batch.face([corner(root,-1),corner(root,1),corner(top,1),corner(top,-1)],tip,[base,base,right,left]);
    batch.uv.splice(-8,8,uv,0,uv+.25,0,uv+.25,1,uv,1);return;
  }
  for(const k of [-1,1]){
    const edge=uv+.125+k*.125,b=corner(root,k),t=corner(top,k);
    b[1]-=w*.23;t[1]-=w*.61;
    // Stop the side shoots short of the leader and bend them out of its
    // plane. Even a fan seen from the edge has an irregular outline.
    const turn=.11+k*.09;
    t[0]-=len*c*cp*turn;t[2]-=len*s*cp*turn;t[1]-=len*sp*turn;
    t[0]+=w*c*sp*.45;t[2]+=w*s*sp*.45;
    batch.face([b,root,top,t],tip,[base,base,tip,k>0?right:left]);
    batch.uv.splice(-8,8,edge,0,uv+.125,0,uv+.125,1,edge,1);
  }
}

// Use the same haze on the twigs and leaves. Lighting is baked into each
// spray in world space so a card turning edge-on never flashes dark.
function woodMaterial(map,time){
  const leaf=!!time;
  const surface={map,side:T.DoubleSide,vertexColors:true};
  const mat=leaf?new T.MeshBasicMaterial({...surface,alphaTest:.22,alphaToCoverage:true}):
    new T.MeshLambertMaterial(surface);
  mat.onBeforeCompile=sh=>{
    sh.vertexShader='varying float air;\n'+sh.vertexShader.replace('#include <project_vertex>',`
      #include <project_vertex>
      float dist=length(mvPosition.xyz);
      air=1.-exp(-.00166*max(0.,dist-24.)-.0011*max(0.,dist-218.));
    `);
    sh.fragmentShader='varying float air;\n'+sh.fragmentShader.replace('#include <opaque_fragment>',`
      outgoingLight=mix(outgoingLight,vec3(.178,.265,.359),air);
      #include <opaque_fragment>
    `);
    if(leaf){
      sh.uniforms.breezeTime=time;
      sh.vertexShader='uniform float breezeTime;\n'+sh.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        float rangeToEye=distance(position,cameraPosition);
        float breeze=sin(.94*position.x+.63*position.z-1.88*breezeTime+.56*sin(position.z*.67+breezeTime));
        float roll=sin(position.x*.32-position.z*.43-1.17*breezeTime);
        transformed+=vec3(.027,.014,.012)*(.67*breeze+.45*roll)*uv.y*(1.-smoothstep(14.,65.,rangeToEye));
      `);
      sh.fragmentShader=sh.fragmentShader.replace('#include <alphatest_fragment>',`
      // Mips already integrate the holes between leaves. A threshold
      // derived from adjacent pixels fluctuates across a distant crown.
      #ifdef ALPHA_TO_COVERAGE
        float coverage=diffuseColor.a;
        float closeEdge=smoothstep(.16,.74,coverage);
        diffuseColor.a=mix(closeEdge,smoothstep(.09,.68,coverage),smoothstep(.012,.095,air));
        if(diffuseColor.a<.015)discard;
      #else
        #include <alphatest_fragment>
      #endif
      `);
    }else sh.fragmentShader=sh.fragmentShader.replace('#include <map_fragment>',`
      vec2 barkUV=vMapUv;
      float grain=texture2D(map,barkUV).g;
      float ridges=texture2D(map,barkUV*vec2(3.19,1.27)+.063*grain).r;
      diffuseColor.rgb*=clamp(.29+grain*1.19+ridges*.48,.34,1.56);
    `).replace('#include <opaque_fragment>',`
      outgoingLight+=diffuseColor.rgb*vec3(.21,.26,.32)*(1.-air);
      #include <opaque_fragment>
    `);
  };
  return mat;
}

// From the terrace the eye travels past the mill to the foot of the far
// hills. Break up the empty strip between them with small, uneven woods.
// Each crown has a shaded centre, angled outer sprays and a forked trunk.
function woods(scene,light,bark,foliage){
  const random=generator(12897);
  const trunks=new Batch(2),crowns=new Batch();
  function tree(x,d,height){
    const y=soil(x,d)-.18,angle=random()*tau;
    const near=d>84&&Math.abs(x)<154;
    const h=height*(near?1.22:1.34);
    const wide=h*(.34+.24*random()),lean=(random()-.5)*.23*h;
    const shape=random(),low=.18+.185*random();
    const base=[x,y,d],fork=[x+lean*.47,y+h*low,d+.049*h*sin(angle)];
    trunks.rod(base,fork,.029*h,0x564836,5,.018*h);
    const paint=palette(x,d,random);
    const shadow=d> -92&&Math.abs(x)<193;
    if(shadow){
      light.shade([x,y+.18,d],wide*1.31,.96);
      light.shade([x,y+.21*h,d],wide*.84,.62);
      light.branch(base,fork,.049*h);
    }
    // Broad, low orchard trees, taller woodland trees and their saplings
    // share a sloping canopy. The leading side is allowed to grow further.
    const count=near?10:8;
    for(let j=0;j<count;j++){
      const a=angle+2.4*j+random()*.57,t=j/(count-1);
      const r=wide*(.49+.39*random())*(1-t**1.67)*(.69+.33*shape);
      const end=[x+lean*t+cos(a)*r,y+h*(low+.094+(.754-low)*t+.15*random()),d+sin(a)*r];
      trunks.rod(fork,end,h*.011,0x564634,4,.0028*h);
      const size=wide*(.65+.26*random())*(1-.17*t);
      if(shadow&&j%2===0)light.shade(end,size*1.76,.65);
      const front=((end[0]-x)*morningSun.x-(end[2]-d)*morningSun.z)/wide;
      const exposure=.20+.49*t+.34*front+random()*.124;
      const n=near?10:6;
      for(let k=0;k<n;k++){
        const b=a+k*2.4+random()*.53,reach=size*(.69+.55*random());
        const lit=exposure+.16*(cos(b)*morningSun.x-sin(b)*morningSun.z)+.1*random();
        const pitch=-.55+1.93*(k+random())/n;
        fan(crowns,end,b,pitch,(random()-.5)*2.74,reach,reach*(.51+random()*.29),
          .25*Math.floor(random()*4),paint,lit,false);
      }
    }
    // An uneven skirt of low shoots ties a stand to the verge, leaving
    // the sunnier side open. Keep individual field-tree trunks visible.
    if(near&&random()<.62){
      const a=angle+2.3,rad=wide*(.32+.58*random());
      const X=x+rad*cos(a),D=d+rad*sin(a),root=[X,soil(X,D)-.075,D];
      const l=.41+wide*(.31+.3*random());
      for(let k=0;k<12;k++){
        const b=k*2.4+a;
        fan(crowns,root,b,.22+random()*1.21,random()*1.6-.8,l*(.7+.53*random()),l*.54,
          .25*Math.floor(random()*4),paint,.23+random()*.29,false);
      }
      light.shade(root,l*1.58,.87);
    }
  }
  // Group the outer trees in lobes rather than scattering isolated dots.
  // All roots stay outside the playable paths and the mill's silhouette.
  for(const [x,d,rx,rd,n,h] of [
    [-213,99,61,26,77,10],[-169,43,44,24,76,8],[-136,66,27,9,24,7],
    [-112,-42,67,39,97,10],[-42,-72,52,18,66,8],[38,-99,72,29,95,10],
    [112,9,59,33,103,9],[137,96,57,29,81,8.5],[210,160,47,23,57,10],
    [141,-97,57,39,94,9],[-191,-118,79,38,134,11],[-66,-158,61,62,102,12],
    [-149,173,19,12,26,6],[-53,23,11,5,9,4.3],[62,67,14,8,13,5.1],
    [-117,197,23,9,17,6.4],[-76,178,9,5,6,5.1],[-95,260,12,6,9,5],
    [76,204,22,8,14,6.3],[48,154,14,6,9,5.1],[36,255,9,5,5,5.4],
    [-69,246,7,3,5,3.7],[-41,208,5,3,4,4.4],[22,126,4,3,4,3.1],
    [-87,282,6,4,8,5.6],[-84,271,3,9,11,3.1],[-78,257,5,6,11,3.5],
    [-52,246,10,3,14,2.6],[-58,295,5,2,8,2.4],[-70,291,4,2,6,2.9],
    [-39,225,3,9,12,3.6],[-30,193,8,3,7,5.2],[-103,191,15,4,17,4.9],
    [-116,141,13,5,17,5.3],[-140,236,20,5,26,7],[-165,194,10,21,37,6],
    [-111,278,21,8,42,7],[-150,273,34,11,52,9],[-187,212,27,15,51,8],
    [-208,129,42,7,65,7.3],[22,246,9,3,11,3.7],[42,236,9,3,9,3.4],
    [4,271,5,3,8,3.8],[11,279,9,2,9,4.9],[35,199,11,3,11,5.7],
    [76,257,14,21,30,6.2],[81,194,7,13,18,5.6]
  ]){
    for(let i=0;i<n;i++){
      const a=i*2.4+random()*.72,r=Math.sqrt(random()),u=cos(a)*r,v=sin(a)*r;
      const X=x+u*rx,D=d+v*rd+sin(4.2*u)*rd*.44;
      if(n>20&&noise(X*.046,D*.08)<.32||D<55&&D> -31&&Math.abs(X)<54)continue;
      tree(X,D,h*(.48+.67*random())*(1.-.33*r*r));
    }
  }
  trunks.mesh(woodMaterial(bark),scene,false).name='Valley woodlands';
  crowns.mesh(foliage,scene,false).name='Valley canopy';
}

export function oaks(scene,light,time){
  const bark=barkMap();
  const wood=new Batch(1.64),leaves=new Batch();
  const random=generator(7624),between=(lo,hi)=>lerp(lo,hi,random());
  function tree(x,d,H){
    const y=soil(x,d)-.12,phase=random()*tau;
    const road=d>309?nearest(x,d):null;
    const spread=between(.83,1.17),paint=palette(x,d,random);
    const offset=(o,a,r,h)=>[o[0]+H*r*cos(a),o[1]+H*h,o[2]+H*r*sin(a)];
    const foot=[x,y-.025*H,d],ankle=offset(foot,phase,.019,.11);
    const fork=offset(ankle,phase+.42,.042,between(.115,.19));
    const bend=offset(fork,phase+2.35,.061,.149);
    const crown=offset(bend,phase+1.2,.065,.177);
    const tone=shade(0x62503f,.86+.23*clearing(x,d));
    function limb(pts,radii,sides){
      grow(wood,pts,radii.map(r=>r*H),sides,random()*tau,shade(tone,between(.78,1.15)));
      if(radii[0]>.012)for(let i=1;i<pts.length;i++)light.branch(pts[i-1],pts[i],H*radii[i]);
    }
    limb([foot,ankle,fork,bend,crown],[.066,.035,.03,.021,.008],16);
    light.shade([x,y+.14,d],H*.32,.96);
    for(let i=0;i<7;i++){
      const a=i*2.4+phase,r=between(.071,.131);
      const end=offset(foot,a,r,0);end[1]=soil(end[0],end[2])-.024*H;
      limb([mix(foot,ankle,.92),offset(foot,a,.041,.048),end],[.023,.019,.006],7);
    }
    const count=9+Math.floor(4*random());
    for(let i=0;i<count;i++){
      const t=i/(count-1),a=phase+i*2.4+between(-.31,.31);
      const from=t<.5?mix(fork,bend,t*2):mix(bend,crown,t*2-1);
      // On the steps let the crown develop downhill, clear of the walker.
      const uphill=road?Math.max(0,((road.x-x)*cos(a)+(road.d-d)*sin(a))/Math.max(.01,road.r)):0;
      const radius=spread*between(.237,.401)*(1-.61*t*t)*(1-.53*uphill);
      const swing=between(-.54,.54);
      const elbow=offset(from,a+swing,radius*.39,between(.058,.122));
      const wrist=offset(elbow,a-swing*.69,radius*.34,between(-.022,.102)+t*.055);
      const end=offset(wrist,a+swing*.55,radius*.27,between(.048,.116));
      limb([from,elbow,wrist,end],[.017-.008*t,.011-.004*t,.0065,.0033],9);
      for(let j=0;j<7;j++){
        const b=a+(j%2?1:-1)*between(.38,1.84);
        const start=j<3?mix(elbow,wrist,between(.21,.91)):mix(wrist,end,between(.28,1));
        const droop=j===0||j===3;
        const joint=offset(start,b,between(.053,.116),between(.005,.087)-(droop?.064:0));
        const tip=offset(joint,b+between(-.85,.85),between(.031,.091),between(.032,.113)-(droop?.066:0));
        limb([start,joint,tip],[.0059,.0036,.0011],5);
        const sun=((tip[0]-x)*morningSun.x-(tip[2]-d)*morningSun.z)/H;
        const lit=.14+((tip[1]-y)/H-.26)*.91+sun*.71+between(-.084,.108);
        light.shade(tip,H*.177,.34);
        // Smaller forks and several leaf fans at each tip. The woody tips
        // keep their own silhouette in the open areas below the canopy.
        for(let k=0;k<4;k++){
          const facing=b+2.4*k+between(-.4,.4),rise=between(-.043,.08);
          const root=k===0?joint:tip;
          const twig=offset(root,facing,between(.035,.093),rise);
          limb([root,twig],[.0017,.00045],3);
          const reach=between(.074,.126)*H;
          const lightness=lit+.12*(cos(facing)*morningSun.x-sin(facing)*morningSun.z)+rise*1.29;
          for(let s=0;s<3;s++){
            const pitch=s===0?between(-.96,.24):between(-.24,1.26);
            const l=reach*between(.69,1.12);
            fan(leaves,s===0?mix(root,twig,.51):twig,facing+(s-1)*1.46,pitch,
              between(-1.38,1.38),l,l*between(.47,.74),Math.floor(random()*4)*.25,paint,
              lightness+between(-.083,.091),true);
          }
        }
      }
    }
  }
  // A few spreading field oaks, then small irregular stands in the folds
  // behind the mill. Keep the road and the distant bridge entrance open.
  for(const row of [[-43.4,47,10.1],[-62,98,5.6],[-44,84,4.3],[-35,91,7.1],[-108,119,11],
    [46,137,5.4],[65,124,6.7],[69,121,3.3],[32,-30,11],[-47,-8,9],[46,26,8.6],[-58,145,6.6]])tree(...row);
  for(const [x,d,count] of [[-134,167,5],[-48,230,4],[-22,177,2],[43,226,5],[115,262,4],[161,184,5],[-198,244,5]]){
    const height=range(5.4,8.5);
    for(let i=0;i<count;i++)tree(x+range(-10,10),d+range(-8,8),height*(i?range(.34,.88):1));
  }
  for(const row of [[-51,291,9.6],[-48.6,283.2,6.8],[-8.7,298.2,7.92],[-9.2,286.3,5.5],[-40,314,7.1]])tree(...row);
  wood.mesh(woodMaterial(bark),scene,false).name='Oak limbs';
  const foliage=woodMaterial(sprays(),time);
  leaves.mesh(foliage,scene,false).name='Oak sprays';
  woods(scene,light,bark,foliage);
}
