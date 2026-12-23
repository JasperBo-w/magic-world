import * as T from 'three';
import {Batch,frame,shade,tau} from '../pass/masonry.js';
import {soil,inn,stable,cottages,center} from './land.js';
import {nearest,distanceToEdge} from './climb-route.js';

const {sin,cos}=Math;
function generator(seed){
  return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
}

// Each scan shrinks into its own root before the coarse batch is culled.
// The reverse trip uses the same world distances, even on a switchback.
export function vergeMaterial(source,near,far){
  const mat=source.clone();
  mat.customProgramCacheKey=()=>source.customProgramCacheKey()+'-verge-'+near+'-'+far;
  mat.onBeforeCompile=(shader,renderer)=>{
    source.onBeforeCompile(shader,renderer);
    shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>',`
      #ifdef USE_INSTANCING
        vec3 anchor=(modelMatrix*instanceMatrix[3]).xyz;
      #else
        vec3 anchor=modelMatrix[3].xyz;
      #endif
      transformed*=1.-smoothstep(${near.toFixed(1)},${far.toFixed(1)},distance(cameraPosition,anchor));
      #include <project_vertex>
    `);
  };
  return mat;
}

// One cutout describes one tapering bough, with lateral twigs and fine tips.
// Its two halves are folded about the midrib in the tree's radial frame.
function needles(){
  const canvas=document.createElement('canvas'),n=512;
  canvas.width=n;canvas.height=n;
  const ctx=canvas.getContext('2d'),rand=generator(8728);
  function stroke(x,y,u,v,r,c){
    ctx.strokeStyle='rgb('+c+','+c+','+c+')';ctx.lineWidth=r;
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v);ctx.stroke();
  }
  stroke(256,512,256,12,5,118);
  // Keep the outline inside the atlas. Irregular side shoots split again
  // before their tips so the drooping boughs don't end in straight cuts.
  for(let i=0;i<46;i++){
    const side=i%2?1:-1,h=(i+rand())/46,y=495-h*463;
    const w=side*(92+rand()*94)*(.66+.34*sin(h*4.6))*(1-h**3);
    const l=(36+rand()*99)*(1-h**3);
    const light=120+rand()*59+h*45;
    let x0=256,y0=y;
    for(let k=1;k<=9;k++){
      const f=k/9,u=256+w*f,v=y-l*f+sin(f*3.14)*26*(1-h);
      stroke(x0,y0,u,v,4.7-2*f,light);
      const angle=side*(.9+rand()*.93-(k%2)*1.29);
      const span=(21+rand()*46)*(1-.4*f)*(1-h**4);
      const dx=span*sin(angle),dy=-span*cos(angle);
      stroke(x0,y0,x0+dx,y0+dy,3.6,light+17);
      for(let j=0;j<18;j++){
        const t=j/18,a=angle+(j%2?1:-1)*(.21+rand()*.97);
        const size=(8+rand()*13)*(1-t*.56),x=x0+dx*t,Y=y0+dy*t;
        stroke(x,Y,x+size*sin(a),Y-size*cos(a),2.65,light+f*27+42*rand());
      }
      x0=u;y0=v;
    }
  }
  const map=new T.CanvasTexture(canvas);map.anisotropy=4;
  const mat=new T.MeshBasicMaterial({map,vertexColors:true,side:T.DoubleSide,alphaTest:.27,alphaToCoverage:true});
  mat.onBeforeCompile=sh=>{
    sh.vertexShader='varying float mist;\n'+sh.vertexShader.replace('#include <project_vertex>',`
      #include <project_vertex>
      float dist=length(mvPosition.xyz);
      mist=1.-exp(-.00166*max(0.,dist-24.)-.0011*max(0.,dist-218.));
    `);
    sh.fragmentShader='varying float mist;\n'+sh.fragmentShader
      .replace('#include <alphatest_fragment>',`
        #ifdef ALPHA_TO_COVERAGE
          diffuseColor.a=smoothstep(.11,.69,diffuseColor.a);
          if(diffuseColor.a<.015)discard;
        #else
          #include <alphatest_fragment>
        #endif
      `)
      .replace('#include <opaque_fragment>',`
        outgoingLight=mix(outgoingLight,vec3(.178,.265,.359),mist);
        #include <opaque_fragment>
      `);
  };
  return mat;
}

export function roadsideFirs(group,mats,far,meadow=false){
  const rand=generator(49309),trunks=new Batch(1.83),tips=new Batch();
  const ridge=generator(46531),outer=new Batch();
  // The exposed hills below the pass are seen from above and from the side.
  // Grow sparse tiers around a slanted leader using the same needle texture.
  function hillside(x,y,d,h,paint){
    const phase=tau*ridge(),lean=h*(ridge()-.5)*.16;
    const spread=h*(.193+ridge()*.131),tint=shade(paint,.82+.58*ridge());
    const axis=t=>[x+lean*t,y+h*t,d+.67*lean*t];
    trunks.rod(axis(-.11),axis(.88),.027*h,0x574432,4,.006*h);
    for(let j=0;j<6;j++){
      const f=j/6,r=spread*(1-.81*f),a=phase+j*2.395;
      for(let k=0;k<5;k++){
        const b=a+k*tau/5+ridge()*.26,l=r*(.72+.52*ridge());
        const origin=axis(.28+.72*f+ridge()*.064);
        const end=[origin[0]+cos(b)*l,origin[1]-l*(.41+.49*ridge()-.42*f),origin[2]+sin(b)*l];
        const edge=(p,s)=>[p[0]-sin(b)*s*r*.96,p[1]+s*r*.48*sin(3*b),p[2]+cos(b)*s*r*.96];
        const light=(.62+.49*f)*(.91+.21*(-cos(b)+sin(b)));
        const deep=shade(tint,.49*light),tip=shade(tint,1.81*light);
        outer.face([edge(origin,-1),edge(origin,1),edge(end,1),edge(end,-1)],tip,[deep,deep,tip,tip]);
        outer.uv.splice(-8,8,0,0,1,0,1,1,0,1);
      }
    }
    for(let k=0;k<3;k++){
      const a=phase+k*2.094;
      const q=(t,s)=>[x+lean*t+s*cos(a)*spread*.49,y+h*t,d+.67*lean*t+s*sin(a)*spread*.49];
      outer.quad(q(.75,-1),q(.75,1),q(1.05,1),q(1.05,-1),tint);
      outer.uv.splice(-8,8,0,0,1,0,1,1,0,1);
    }
  }
  function plant(x,y,d,h,paint){
    const near=nearest(x,d);
    if(!near&&!meadow&&!(d<333&&x> -89&&x< -22))return far.plant(x,y,d,h,paint);
    // A wider lookout projects beyond the normal path. Plant on the actual
    // outer slope, so neither the trunk nor its lower whorls cross the coping.
    if(near&&!meadow&&near.r>0){
      const gap=Math.max(0,.78+h*.11-distanceToEdge(near,x,d));
      if(gap){
        const sink=y-soil(x,d);
        x+=gap*(x-near.x)/near.r;d+=gap*(d-near.d)/near.r;
        y=soil(x,d)+sink;
      }
    }
    const phase=rand()*tau,lean=h*(rand()-.5)*.062;
    const centre=v=>[x+lean*v,y+v*h,d+.64*lean*v];
    const axis=(v,a,r,dy)=>[x+lean*v+cos(a)*r,y+v*h+dy,d+.64*lean*v+sin(a)*r];
    const tint=shade(paint,1.14).lerp(shade(meadow?0x7e873f:0x566844),.28);
    trunks.rod(centre(-.16),centre(.83),h*.022,0x553e2b,9,h*.005);
    trunks.rod(centre(.82),centre(1.017),h*.005,0x563a26,6,.007);
    const spread=.197+.078*rand(),low=.092+rand()*.121;
    const layers=meadow?12:23;
    for(let j=0;j<layers;j++){
      const t=j/layers,v=low+t*(1-low),n=(meadow?4:6)+Math.floor(rand()*4);
      const angle=phase+j*2.395+rand()*.58;
      for(let i=0;i<n;i++){
        const a=angle+i*tau/n+.22*rand(),u=v+rand()*.051;
        const length=h*spread*(.68+.46*rand())*(1-t)**.68*(.93+.095*sin(j*1.73+phase));
        const droop=length*(.19+.46*rand()-.34*t);
        const start=centre(u),elbow=axis(u,a,length*.53,-droop*.39);
        if(!meadow&&j<12)trunks.rod(start,elbow,length*.015,0x47361f,4,.007);
        // Short upright shoots cross the crest of the nearest drooping
        // branches. Seen in profile they interrupt the straight midrib.
        if(near&&!meadow&&j<19){
          for(let k=0;k<3;k++){
            const f=.26+k*.28+.056*sin(i+5*j+k);
            const b=a+.79*sin(7*f+phase),l=length*(.17+.13*f);
            const base=axis(u,a,length*f,-droop*(f<.53?f*.736:.39+1.29*(f-.53)));
            const tip=[base[0]+cos(b)*l,base[1]+l*(.48+.43*sin(k*5+a)),base[2]+sin(b)*l];
            const cross=(p,s)=>[p[0]-s*l*.61*sin(b),p[1]+s*l*.19,p[2]+s*l*.61*cos(b)];
            const lit=(.63+.55*t)*(1+.24*(-cos(a)+sin(a)));
            const dark=shade(tint,lit*.81),sun=shade(tint,lit*1.86);
            tips.face([cross(base,-1),cross(base,1),cross(tip,1),cross(tip,-1)],dark,[dark,dark,sun,sun]);
            tips.uv.splice(-8,8,0,0,1,0,1,1,0,1);
          }
        }
        // Hanging secondary sprays break the regular spacing between whorls.
        for(const s of [-1,1]){
          const turn=a+s*(.46+rand()*.58),span=.434*length;
          const tip=[elbow[0]+cos(turn)*span,elbow[1]-length*(.17+.37*rand()),elbow[2]+sin(turn)*span];
          const aim=(p,f)=>[p[0]+f*span*sin(turn),p[1]+f*span*.66*sin(a*2.4),p[2]-f*span*cos(turn)];
          const light=(.46+.67*t)*(.71+.54*rand())*(1+.28*(-cos(a)+sin(a)));
          const deep=shade(tint,light*.43),edge=shade(tint,light*1.43);
          tips.face([aim(elbow,-.56),aim(elbow,.56),aim(tip,.52),aim(tip,-.52)],deep,[deep,deep,edge,edge]);
          tips.uv.splice(-8,8,0,0,1,0,1,1,0,1);
        }
        for(const side of [-1,1]){
          const origin=side<0?start:elbow;
          const end=side<0?elbow:axis(u,a,length,-droop+length*.085);
          const k=side<0?0:.53,l=side<0?.53:1;
          const light=(.61+.53*t)*(.77+.57*rand())*(1+.28*(-cos(a)+sin(a)));
          const base=shade(tint,light*.63),outer=shade(tint,light*1.61);
          const edge=(p,w,f)=>[p[0]-sin(a)*w,p[1]-f*length,p[2]+cos(a)*w];
          for(const s of [-1,1]){
            const u=s<0?0:1;
            const sidePoint=(p,f)=>edge(p,s*length*(.27+.23*sin(f*2.86)),.072+.15*f+s*.172*sin(a*3.7+j+.85*f));
            tips.face([origin,sidePoint(origin,k),sidePoint(end,l),end],
              base,[base,outer,outer,shade(tint,light)]);
            tips.uv.splice(-8,8,.5,k,u,k,u,l,.5,l);
          }
        }
      }
    }
    for(let i=0;i<4;i++){
      const a=phase+i*1.57,root=centre(.915),tip=axis(.999,a,.025*h,h*.029);
      const cross=(p,s)=>[p[0]+s*h*.026*cos(a),p[1],p[2]+s*h*.026*sin(a)];
      tips.quad(cross(root,-1),cross(root,1),cross(tip,1),cross(tip,-1),tint);
      tips.uv.splice(-8,8,0,0,1,0,1,1,0,1);
    }
  }
  return {plant,hillside,finish(){
    if(!meadow)far.finish();
    const prefix=meadow?'Pasture fir':'Fir',material=needles();
    trunks.mesh(mats.carving,group,false).name=prefix+' trunks';
    tips.mesh(material,group,false).name=prefix+' boughs';
    if(outer.pos.length)outer.mesh(material,group,false).name='Hillside firs';
  }};
}

// Fracture ledges into slabs along a common dipping bed. All the outer
// corners stay behind the coping. The walkable grade remains unchanged.
export function ledge(mesh,point,side,w,r,height,seed){
  const rand=generator(Math.imul(seed,878087)),dip=rand()*.68-.34,skew=.02+.39*rand();
  const slabs=1+Math.floor(rand()*3),length=r*(.763+rand()*.62);
  function block(u,v,h,depth,half,H,lip){
    const tilt=rand()*.54-.27;
    const rim=[[-1,-.66],[-.93,-.87],[-.53,-1],[.45,-.94],[1,-.73],[1,.71],[.29,1],[-.58,.88],[-.94,.52]];
    const shape=rim.map(([x,z])=>[x+(rand()-.5)*.26,z+(rand()-.5)*.35,rand()*.227]);
    const dark=shade(0x534c40,.68+.33*rand()),tone=shade(0x8f877a,.7+.41*rand());
    let prev;
    for(const [t,scale,col] of [[0,.94,dark],[.106,1,tone],[.682+rand()*.205,.84+.25*rand(),tone],[1,.64+.29*rand(),shade(0x948f73,.68+.43*rand())]]){
      const row=shape.map(([a,b,noise])=>{
        const z=v+half*(b*scale+t*tilt);
        const x=Math.max(.096,u+depth*a*scale+skew*H*t+lip*(t<.1?.17:0));
        return point(side*(w+x),h+H*(t+noise*.74)+z*dip+.14*depth*a,z);
      });
      if(prev)for(let i=0;i<row.length;i++){
        const j=(i+1)%row.length;
        mesh.quad(prev[i],prev[j],row[j],row[i],shade(col,.89+.21*rand()));
      }
      prev=row;
    }
    mesh.face(prev,shade(0x777856,.83+.28*rand()));
  }
  let y=-.59;
  const top=height*(.63+.47*rand());
  for(let j=0;j<slabs;j++){
    const H=(top-y)/(slabs-j)*(j===slabs-1?1:.68+.61*rand());
    const inset=.18+rand()*.34+j*.128;
    block(r+inset,0,y-.113,r,length*(.8+.27*rand()),H+.34,.36);
    const fragments=1+Math.floor(4*rand());
    for(let k=0;k<fragments;k++){
      const depth=.22+rand()*.58,shift=(rand()-.5)*length*1.78;
      block(depth+inset*.52,shift,y-.374,depth,length*(.18+rand()*.39),H*(.35+.68*rand())+.124,.12);
    }
    y+=H;
  }
}

// Low hedges, field-edge plants and clumps of scree around the existing
// buildings. Use the same scanned fern and stone meshes as the creek bank.
export function borders(scene,assets,light,mats){
  const rand=generator(238671),dummy=new T.Object3D();
  const patches=[];
  const surfaces=[assets.rock,assets.fern].map(m=>vergeMaterial(m,29,44));
  const leafMat=scene.getObjectByName('Oak sprays').material;
  function zone(name,centres){
    const plants=new Batch(),sprigs=new Batch(),groups=[[],[]];
    for(const [x,d,r,h] of centres){
      const y=soil(x,d);
      light.shade([x,y+.036,d],1.49*r,.93);
      for(let j=0;j<r*2.14;j++){
        const a=rand()*tau,s=r*rand(),X=x+cos(a)*s,D=d+sin(a)*s;
        const i=j%3?1:0,size=i?.53+.58*rand():.17+.314*rand();
        groups[i].push([X,soil(X,D)-(i?.034:.134*size),D,size,tau*rand()]);
      }
      for(let j=0;j<r*31;j++){
        const a=rand()*tau,s=rand()*.88*r,X=x+cos(a)*s,D=d+sin(a)*s;
        const p=frame(X,soil(X,D)-.081,D,a);
        const H=h*(.517+rand()*.616)*(1-.44*s/r),k=rand()-.5;
        const root=p(0,0),top=p(k*.42,H);
        plants.rod(root,top,.013,0x58442b,4,.006);
        for(let i=0;i<6;i++){
          const f=.33+.093*i,axis=i*2.4+a,uv=Math.floor(rand()*4)/4;
          const q=(u,v)=>p(k*.42*f+u*cos(axis)-v*sin(axis),f*H+v*.73-Math.abs(u)*.57,u*sin(axis)+v*cos(axis));
          const sun=shade(rand()<.28?0xb19532:0x859337,(.48+.57*rand())*f);
          const shadeLeaf=shade(0x354e24,.56+.42*rand());
          const l=(.32+.32*rand())*(.66+.43*H);
          for(const side of [-1,1]){
            const u=l*.416*side,e=uv+.125+side*.125;
            sprigs.face([q(0,0),q(u,0),q(u,l),q(0,l)],sun,[shadeLeaf,shadeLeaf,sun,sun]);
            sprigs.uv.splice(-8,8,uv+.125,0,e,0,e,1,uv+.125,1);
          }
        }
      }
    }
    plants.mesh(new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}),scene,false).name=name+' stems';
    sprigs.mesh(leafMat,scene,false).name=name+' hedges';
    for(let i=0;i<2;i++){
      const models=i?assets.plants:assets.rocks;
      models.forEach(({geometry},j)=>{
        const rows=groups[i].filter((_,k)=>k%models.length===j);
        if(!rows.length)return;
        const m=new T.InstancedMesh(geometry,surfaces[i],rows.length);
        m.name=name+(i?' ferns ':' stones ')+j;
        rows.forEach(([x,y,d,r,a],k)=>{
          dummy.position.set(x,y,-d);dummy.rotation.set(0,a,0);dummy.scale.set(r,r*.82,r);
          dummy.updateMatrix();m.setMatrixAt(k,dummy.matrix);
        });
        m.receiveShadow=true;m.computeBoundingSphere();scene.add(m);patches.push(m);
      });
    }
  }
  // The survey line stays outside the playable corridor. Leave gaps
  // between runs, and let the top course follow the contour of the hill.
  const fields=new Batch(2.16),shrubs=new Batch();
  const fieldRandom=generator(308172);
  for(const [x0,d0,x1,d1,curve] of [
    [-113,150,-85,159,2.4],[-82,159,-56,147,2.1],[-56,147,-39,177,-2.3],
    [-82,182,-52,208,3.7],[-51,209,-35,236,1.7],[-38,242,-65,252,-3.5],
    [-68,254,-83,281,3.1],[-85,285,-58,294,1.5],[4,273,27,245,-3.1],
    [29,243,48,231,-2.7],[31,146,58,167,3.1],[-41,118,-18,134,2.7]
  ]){
    const dx=x1-x0,dd=d1-d0,len=Math.hypot(dx,dd),n=Math.ceil(len/.86);
    const at=t=>{
      const b=curve*sin(t*Math.PI)+.54*sin(t*6.83);
      const x=x0+t*dx-b*dd/len,d=d0+t*dd+b*dx/len;
      return [x,soil(x,d),d];
    };
    for(let j=0;j<n;j++){
      const [x,y,d]=at((j+.5)/n),a=at(j/n),b=at((j+1)/n);
      if(Math.abs(x-center(d))<15)continue;
      const angle=Math.atan2(b[2]-a[2],b[0]-a[0]);
      const p=frame(x,y,d,angle),h=.68+.13*sin(x*.43+d*.173)+fieldRandom()*.182;
      fields.box(p,0,-.37,0,.914,h+.37,.47,shade(0xa29073,.75+.35*fieldRandom()));
      fields.box(p,0,h-.034,0,.895,.135,.541,shade(0xc5ac86,.72+.35*fieldRandom()));
      light.shade([x,y+.046,d],1.247,.8);
      light.shade([x,y+.37*h,d],1.31,.79);
      light.shade([x,y+.84*h,d],1.08,.76);
      if(sin(x*.29+d*.42)+fieldRandom()<.828)continue;
      const size=1.06+fieldRandom()*1.232;
      for(let k=0;k<16;k++){
        const turn=fieldRandom()*tau,v=(fieldRandom()-.5)*1.08;
        const q=(u,t)=>p(v+size*(u*cos(turn)+t*.417*sin(turn)),t*size*.824-.117,.32+size*(u*sin(turn)-t*.417*cos(turn)));
        const tone=shade(fieldRandom()<.29?0xab9b3f:0x6e8138,.78+.47*fieldRandom());
        const deep=shade(0x2b4327,.47+fieldRandom()*.57);
        const uv=.25*Math.floor(fieldRandom()*4);
        shrubs.face([q(-.5,0),q(.5,0),q(.5,1),q(-.5,1)],tone,[deep,deep,tone,tone]);
        shrubs.uv.splice(-8,8,uv,0,uv+.25,0,uv+.25,1,uv,1);
      }
    }
  }
  fields.mesh(mats.wall,scene,false).name='Pasture boundaries';
  shrubs.mesh(leafMat,scene,false).name='Hedgerows';
  const corners=({x,d,a,w,l})=>{
    const p=frame(x,0,d,a),out=[];
    for(const s of [-1,1])for(const t of [-1,1]){
      const [X,,D]=p(s*(w/2+.16),0,t*(l/2-.14));
      out.push([X,D,.51+rand()*.42,.37+rand()*.71]);
    }
    return out;
  };
  zone('Orchard',[...cottages.flatMap(([x,d,a])=>corners({x,d,a,w:5.42,l:4.36})),
    [-85.8,132.6,1.4,1.3],[-87.7,133.3,1.35,.97],[-93,130.5,1.4,1.19],[-91,130.7,1.04,.92],
    [-97.72,137.5,1.61,1.07],[-79.2,136,1.8,.86],[-83.8,113.4,.61,.51],[-79.8,112.76,.73,.54]]);
  zone('Courtyard',[...corners(inn),...corners(stable),
    [-32.37,280.46,.99,.79],[-34.18,280.73,.78,.69],[-18.51,281.18,.81,.62],[-16.73,281.58,1.03,.83],
    [-42.41,283.67,1.33,1.12],[-43.56,284.5,1.11,1.41],[-32.97,305.88,.843,.62],[-25.52,305.98,.873,.69],
    [-16.32,303.96,1.39,.99],[-44.9,303.28,1.33,1.39],[-39.12,305.96,1.25,1.37],[-34.57,306.58,.94,.87]]);
  return camera=>{
    for(const m of patches)m.visible=camera.position.distanceToSquared(m.boundingSphere.center)<(m.boundingSphere.radius+45)**2;
  };
}
