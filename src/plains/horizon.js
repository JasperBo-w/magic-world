import * as T from 'three';
import {Batch,frame,range,rand,shade,tau} from '../pass/masonry.js';
import {noise,rockMass} from '../pass/valley.js';
import {citadel,bridge} from '../pass/citadel.js';
import {academyFalls} from '../pass/cascade.js';
import {conifers} from '../pass/conifers.js';
import {ridgeGlider} from '../pass/flight.js';
import {soil} from './land.js';
import {nearest} from './climb-route.js';
import {roadsideFirs} from './foothill-detail.js';
import {morningSun} from '../pass/light.js';
import {millYard,canvasSail,joinery,timberMaterial} from './farm.js';
import {bridgeLength,east,north,westDrop,stretch,turn,span as bay,rail,crossScale} from './viaduct-route.js';
import {dressBridge,travellers} from './viaduct.js';
import {gateReturn,landingStandard} from './gate-landing.js';
import {terraceFooting} from './academy-portal.js';

const {sin,cos,abs,max,pow}=Math;

function ridgeSurface(mats,radius,night){
  return new T.ShaderMaterial({
    side:T.DoubleSide,
    uniforms:{stone:{value:mats.cliff.map},sun:{value:morningSun},radius:{value:radius},night},
    vertexShader:`
      varying vec3 ridge,slope;
      void main(){
        ridge=position;slope=normal;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec3 ridge,slope;
      uniform vec3 sun;
      uniform float radius,night;
      uniform sampler2D stone;
      float rock(vec2 uv){return min(1.,texture2D(stone,uv).g*3.55);}
      float knot(vec2 p){
        vec3 q=fract(p.xyx*vec3(.1031,.103,.0973));
        q+=dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
      }
      float fold(vec2 p){
        vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(knot(i),knot(i+vec2(1.,0.)),f.x),
          mix(knot(i+vec2(0.,1.)),knot(i+1.),f.x),f.y);
      }
      void main(){
        vec3 n=normalize(slope);
        if(n.y<0.)n=-n;
        float h=ridge.y;
        vec2 p=vec2(ridge.x+.33*ridge.z+.61*h,h-.092*ridge.z);
        float fissures=rock(p/vec2(128.,183.));
        float talus=rock(p/vec2(47.,31.)+.026*fissures);
        float gullies=rock((ridge.xz+vec2(h*.76,h*.15))/128.);
        float light=smoothstep(-.32,.52,dot(n,sun)+.28*(fissures-.5));
        float dist=distance(cameraPosition,ridge);
        vec3 c;
        if(radius>1000.){
          vec3 slate=mix(vec3(.044,.092,.181),vec3(.162,.246,.354),light);
          slate*=.69+.48*fissures+.17*talus;
          // Snow collects on shelves and follows the folds down from each
          // crest. Exposed rock cuts through even on the high ridges.
          vec2 face=vec2(atan(ridge.x,-ridge.z)*1010.,h);
          float fault=fold(face*.019);
          float bedding=h+41.*fault+9.*fold(face*.065)+2.6*fold(face*.157);
          vec2 seams=vec2(face.x-.61*h,bedding);
          float ledges=.29*fold(seams/vec2(29.,6.))+.22*fold(seams/vec2(12.,3.9))
            +.26*fold(vec2((face.x-1.28*h+15.*fault)/10.,h/36.))+.11*fold(face*.29)
            +.12*fold(vec2((face.x+.83*h)/8.,h/19.));
          float drift=(h-159.)*.0037+.28*(n.y-.74)+.18*(gullies-.54)+ledges;
          float cover=smoothstep(.529,.688,drift)*smoothstep(91.,146.,h);
          float facet=smoothstep(.23,.83,.56*light+.44*fold(vec2((face.x-.82*h+15.*fault)/15.,h/72.)));
          slate*=.82+.88*facet;
          vec3 snow=mix(vec3(.355,.514,.822),vec3(2.17,1.89,1.66),facet);
          c=mix(slate,snow,cover);
          float haze=.17+.38*(1.-smoothstep(64.,184.,h));
          c=mix(c,vec3(.273,.437,.685),haze);
        }else{
          float moss=smoothstep(.32,.71,gullies*.66+fissures*.34);
          vec3 pasture=mix(vec3(.041,.094,.082),vec3(.235,.255,.09),moss);
          float clearing=smoothstep(.25,.81,rock(ridge.xz/214.));
          c=pasture*(.36+.75*light)*(.49+.84*clearing)*(.64+.58*talus);
          c=mix(c,vec3(.078,.166,.306),radius>700.?.56:.29);
          float haze=(1.-smoothstep(-14.,radius*.086,h))*.33;
          c=mix(c,vec3(.33,.455,.613),haze);
        }
        c=mix(c,vec3(.27,.386,.537),.12*smoothstep(radius*.63,radius*1.24,dist));
        c=mix(c,c*vec3(.064,.088,.172)+vec3(.012,.009,.018)*smoothstep(430.,950.,dist),night);
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
}

function skyline(scene,mats,night){
  // Overlapping radial belts surround the walking area, including the view back.
  const stands=conifers(scene);
  for(const [radius,segments,rows] of [[1160,1520,54],[790,1000,33],[586,692,24]]){
    const pos=[],idx=[],snow=radius>1000,subdiv=segments*2;
    for(let j=0;j<=rows;j++){
      const u=j/rows;
      for(let i=0;i<subdiv;i++){
        const a=tau*i/subdiv,r=radius*(.61+.56*u),x=r*sin(a),d=r*cos(a);
        // Keep the original random draw count for the city, bridge and oaks.
        const jitter=i%2?noise(x,d)*2-1:range(-1,1);
        const warp=noise(x/97,d/103);
        let f=0;
        for(let k=1;k<=32;k*=2){
          const n=noise((x+.43*d+warp*26)*k/118+radius,d*k/152+1);
          f+=(.5-abs(n*2-1))*.61/pow(k,.91);
        }
        const bearing=a+(u-.56)*(.19+.13*sin(9*a))+.032*(warp-.5);
        const peak=(at,width)=>max(0,1-abs(sin(bearing-at))/width);
        const spine=abs(u-.56+.071*(warp-.5)+.043*sin(21*a));
        let rise;
        if(snow){
          const summit=max(.082*peak(-.422,.146),.067*peak(-.49,.139),.052*peak(-.59,.12),
            .048*peak(-.314,.103),.053*peak(-.223,.13),.044*peak(-.122,.117),
            .042*peak(.064,.098),.068*peak(.735,.149));
          rise=.116+summit+.005*sin(31*bearing)+.004*cos(66*bearing)+f*.046;
        }else if(radius>700){
          rise=.114+.021*sin(8*a+1.19)+.019*cos(13*a+2.17)+.037*peak(-.38,.29)+f*.033;
        }else{
          rise=.068+.021*sin(8*a-.47)+.02*cos(14*a+1.86)+.023*peak(-.63,.25)+f*.025;
        }
        const crest=pow(max(0,1-spine*1.55),snow?.97:.93);
        const h=-17+(r*rise+17)*crest+jitter*(snow?1.39:.76);
        const n=pos.length/3,b=n-subdiv;
        pos.push(x,h,-d);
        if(!snow&&h>2&&u<.64&&noise(x/48,d/36)+.21*noise(x*.08,d*.09)>.61){
          const count=1+Math.floor(3.4*noise(x*.71,d*.73));
          for(let k=0;k<count;k++){
            const px=x+3.5*(noise(x+k,d-4.13)-.5),pd=d+4.3*(noise(d+k,x)-.5);
            stands.plant(px,h-1.32,pd,2.34+4.42*noise(px*.23,pd*.24),0x456457);
          }
        }
        if(j){
          const l=i?n-1:n+subdiv-1;
          idx.push(b,l,l-subdiv,b,n,l);
        }
      }
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    geo.setIndex(idx);geo.computeVertexNormals();
    const mesh=new T.Mesh(geo,ridgeSurface(mats,radius,night));mesh.name='Ridge '+radius;scene.add(mesh);
  }
  stands.finish();
}

// The main pass looks at the same stone from much closer. Here cool skylight
// fills the shadowed reveals, with warm raking sun along ridges and cornices.
function cityLight(source,kind,night,bridgeSpace){
  const mat=source.clone();
  mat.customProgramCacheKey=()=>'plains-city-'+kind;
  mat.onBeforeCompile=(sh,renderer)=>{
    source.onBeforeCompile(sh,renderer);
    sh.uniforms.night=night;
    sh.uniforms.bridgeSpace=bridgeSpace;
    sh.fragmentShader='uniform float night; uniform mat4 bridgeSpace;\n'+sh.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 worldNormal=transformDirectionByInverseViewMatrix(normal,viewMatrix);
      float sunward=dot(worldNormal,sunDirection);
      float sunEdge=smoothstep(-.18,.5,sunward);
      outgoingLight*=mix(vec3(.64,.775,.995),vec3(1.24,1.11,.92),sunEdge);
      ${kind==='cliff'?`
        float cleft=stain(bed*vec2(.197,.042)+stain(bed*.33)*.49);
        float outcrop=smoothstep(.26,.66,cleft+.17*worldNormal.y);
        outgoingLight*=.62+.63*outcrop;
        outgoingLight+=vec3(.224,.124,.061)*sunEdge*outcrop;
      `:`
        float paleLime=smoothstep(.29,.67,vColor.r)*smoothstep(.18,.49,vColor.b);
        // The pale boost used for the distant skyline used to wash out the
        // joints on the two sunward gate faces. Retain the diffuse relief,
        // cool reflected light at the foot, and keep the bronze independent.
        float west=1.-smoothstep(12.,22.,length(passWorld.xz-vec2(-17.13,-360.96)));
        float east=1.-smoothstep(12.,22.,length(passWorld.xz-vec2(174.85,-405.76)));
        float gateway=max(west,east);
        float chalk=step(.0,vColor.r-vColor.b)*smoothstep(.044,.23,vColor.b);
        float above=passWorld.y-(east>west?70.49:44.87);
        float foot=1.-smoothstep(.12,1.68,above);
        float paving=smoothstep(.82,.98,worldNormal.y)*(1.-smoothstep(.26,.46,vColor.b));
        vec3 limestone=mix(vec3(.76,.82,.89),vec3(.29,.36,.48),sunEdge);
        vec3 gain=mix(limestone*(1.-.28*foot),vec3(.86,.92,.99),paving);
        outgoingLight*=mix(vec3(1.),gain,gateway*chalk);
        outgoingLight+=vec3(.41,.287,.157)*paleLime*(1.-gateway)*smoothstep(-.13,.39,worldNormal.y+sunward);
        float brass=smoothstep(.16,.38,vColor.r-vColor.b)*smoothstep(.17,.35,vColor.g);
        outgoingLight+=vec3(.51,.253,.047)*brass*(.46+sunEdge);
      `}
      if(night>0.){
        // The lancets in the existing stonework have blue glass. Light its
        // panes from within, leaving the projecting mullions in silhouette.
        vec3 moon=outgoingLight*vec3(.107,.19,.44);
        ${kind==='plain'?`
          float glass=step(.018,vColor.b-vColor.g)*step(.011,vColor.g-vColor.r)
                     *step(vColor.r,.102)*step(vColor.b,.245)*step(56.,passWorld.y);
          float floorLight=stain(floor(passWorld.xz*.43)+floor(passWorld.y*.19)*7.);
          moon+=glass*vec3(2.84,1.03,.206)*smoothstep(.13,.49,floorLight);
          moon+=vec3(.69,.27,.048)*brass*(.41+.59*sunEdge);
        `:''}
        ${kind!=='cliff'?`
          vec3 deck=(bridgeSpace*vec4(passWorld,1.)).xyz;
          vec2 q=vec2(deck.x+11.,-deck.z-54.);
          float u=dot(q,vec2(${east},${north}));
          float v=abs(dot(q,vec2(-${north},${east})));
          if(u>0.&&u<${bridgeLength}&&v<4.){
            float along=mod(u+${lampPitch*.5-lampOffset+lampPitch},${lampPitch})-${lampPitch*.5};
            float h=deck.y+22.35-20.*u/${bridgeLength}-14.*smoothstep(6.,${bridgeLength},u);
            vec3 dist=vec3(along*1.4,(v-1.93)*1.22,h-1.82);
            float glow=1./(.53+dot(dist,dist));
            moon+=diffuseColor.rgb*vec3(1.29,.61,.17)*glow*(.63+.37*worldNormal.y);
            moon+=vec3(.058,.028,.013)*glow;
          }
        `:''}
        outgoingLight=mix(outgoingLight,moon,night);
      }
      #include <opaque_fragment>
    `).replace('-.00114*max(0.,dist-16.)','-.00082*max(0.,dist-16.)')
      .replace('gl_FragColor.rgb=mix(gl_FragColor.rgb,haze,','gl_FragColor.rgb=mix(gl_FragColor.rgb,haze*mix(vec3(1.),vec3(.084,.074,.16),night),')
      .replace('vec3(.153,.237,.368),vec3(.34,.442,.59)','vec3(.127,.228,.388),vec3(.232,.37,.595)');
  };
  return mat;
}

function mistMap(){
  const n=128,data=new Uint8Array(n*n*4);
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const a=i/n-.5,b=j/n-.5;
    const puff=max(0,1-Math.hypot(a,b)*2.2+.51*(noise(a*7+2,b*7)-.48));
    data.set([255,255,255,Math.min(255,315*puff*puff)],(j*n+i)*4);
  }
  const t=new T.DataTexture(data,n,n);
  t.minFilter=t.magFilter=T.LinearFilter;t.needsUpdate=true;
  return t;
}

const lampPitch=bridgeLength/21,lampOffset=lampPitch*.67;
// The pass is viewed along the road, but from the plain both the depth of
// its vaults and the width of the piers project across each opening. Work
// in the bridge's own frame, keeping the grade and all seven pier centres.
function slenderViaduct(batch){
  const c=east,s=north,pitch=tau*7/bridgeLength,grade=20/bridgeLength,p=batch.pos;
  for(let i=0;i<p.length;i+=3){
    const x=p[i]+11,d=-p[i+2]-54;
    const u=c*x+s*d,v=c*d-s*x;
    const below=-8.35+grade*u-p[i+1];
    // Leave the gatehouse at the western landing and a full-width walkway.
    const blend=T.MathUtils.smoothstep(u,3,14);
    const along=below<1?u:u-blend*.48*sin(pitch*u)/pitch;
    const across=below<1&&u>0?v*rail(along)/(2.7*crossScale):v*(1-blend*.30);
    p[i]=c*along-s*across-11;
    p[i+2]=-(s*along+c*across+54);
    // The second arcade is down in the mist. The upper arch and its
    // springing still meet the unbroken shafts from the valley floor.
    const j=Math.max(0,Math.floor(along/bay));
    const drop=below<1&&along>0?T.MathUtils.lerp(westDrop(j*bay),westDrop((j+1)*bay),along/bay-j):westDrop(along);
    p[i+1]+=grade*(along-u)-drop-29*T.MathUtils.smoothstep(below,20.8,32);
  }
}

// Use the same seven straight parapet sections as the bridge builder. The
// lit crystals and their hoops share one mesh, the soft halos one point cloud.
function bridgeLights(scene,bridge,night){
  const group=new T.Group(),jewels=new Batch(),lights=[];
  group.name='Bridge night lamps';group.visible=false;scene.add(group);
  const span=bridgeLength/7,metal=0x9d6130,gold=0xffca62;
  const flame=new T.Color(6.7,2.76,.42),white=new T.Color(9,6.1,2.2);
  for(let i=0;i<18;i++)for(const s of [-1,1]){
    const u=lampOffset+i*lampPitch,j=Math.floor(u/span),v=s*(j?1.89:2.7-.81*u/span);
    const h=-8.35+20*u/bridgeLength-T.MathUtils.lerp(westDrop(j*span),westDrop((j+1)*span),u/span-j);
    const a=new T.Vector3(-11+east*u-north*v,h+1.19,-54-north*u-east*v).applyMatrix4(bridge.matrixWorld);
    const p=frame(a.x,a.y,-a.z);
    jewels.lathe(p,[[.006,.114],[.104,.21],[.138,.293,flame],[.083,.394,white],[.005,.523,flame]],8,gold);
    jewels.lathe(p,[[.063,.151],[.121,.201],[.121,.222,gold],[.076,.23]],10,metal);
    for(let k=0;k<20;k++){
      const at=t=>p(.18*cos(t),.293+.073*sin(t),.164*sin(t));
      jewels.rod(at(tau*k/20),at(tau*(k+1)/20),.009,gold,4);
    }
    lights.push(a.x,a.y+.307,a.z);
  }
  const alloy=new T.MeshBasicMaterial({vertexColors:true,transparent:true,side:T.DoubleSide,forceSinglePass:true});
  jewels.mesh(alloy,group,false);
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(lights,3));
  const haze=new T.ShaderMaterial({transparent:true,blending:T.AdditiveBlending,depthWrite:false,
    uniforms:{night},vertexShader:`
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        gl_PointSize=clamp(1400./max(1.,-p.z),7.,296.);
        p.z+=.22;gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      uniform float night;
      void main(){
        vec2 p=gl_PointCoord*2.-1.;float r=length(p);
        float ray=exp(-190.*abs(p.x*p.y))*pow(max(0.,1.-r),3.);
        gl_FragColor=vec4(vec3(1.,.44,.084),(.72*exp(-5.*r)+.65*ray)*smoothstep(.33,1.,night));
      }`});
  const halos=new T.Points(geo,haze);halos.renderOrder=2;group.add(halos);
  return t=>{
    group.visible=night.value>.33;
    if(!group.visible)return;
    group.position.y=.033*sin(t*2.03)+.14*night.value;
    alloy.opacity=T.MathUtils.smoothstep(night.value,.33,.93);
  };
}

export function horizon(scene,mats,light,night){
  skyline(scene,mats,night);
  const bridgeSpace={value:new T.Matrix4()};
  mats=Object.fromEntries(Object.entries(mats).map(([key,mat])=>[key,cityLight(mat,key,night,bridgeSpace)]));
  const city=new T.Group();scene.add(city);
  city.name='Academy';city.rotation.y=turn;city.scale.y=.86;
  // Place the existing clock tower above the right third of the open plain.
  const pivot=new T.Vector3(122,0,-213).applyAxisAngle(new T.Vector3(0,1,0),city.rotation.y);
  city.position.set(241,64,-462).sub(pivot);
  const towers=new Batch(),stone=new Batch(3.4);
  const orbit=citadel(city,mats.plain,towers,stone);
  terraceFooting(stone,towers);
  towers.mesh(mats.plain,city,false);stone.mesh(mats.wall,city,false);
  const bridgeGroup=new T.Group(),carving=new Batch(2.4),ashlar=new Batch(9.8);
  city.add(bridgeGroup);
  // Extend the crossing towards the western ridge, leaving its east abutment fixed.
  bridgeGroup.scale.x=stretch;bridgeGroup.position.x=105*(1-bridgeGroup.scale.x);
  const procession=bridge(ashlar,carving,bridgeGroup,mats.plain,landingStandard);
  const marchers=bridgeGroup.children.slice();
  const traffic=travellers(scene,marchers,mats.plain);
  const surround=new Batch(2.25),fittings=new Batch();
  gateReturn(surround,fittings);
  slenderViaduct(surround);slenderViaduct(fittings);
  surround.mesh(mats.carving,bridgeGroup).name='Bridge return arch';
  fittings.mesh(mats.plain,bridgeGroup).name='Gatehouse lanterns and standards';
  slenderViaduct(ashlar);slenderViaduct(carving);
  ashlar.mesh(mats.ashlar,bridgeGroup,false).name='High bridge';
  carving.mesh(mats.carving,bridgeGroup,false);
  bridgeGroup.updateWorldMatrix(true,false);bridgeSpace.value.copy(bridgeGroup.matrixWorld).invert();
  const lamps=bridgeLights(scene,bridgeGroup,night);
  const cliffs=new Batch(12),trees=conifers(city);
  city.updateMatrixWorld();
  const pt=new T.Vector3();
  function pine(x,y,d,h){
    pt.set(x,y,-d).applyMatrix4(city.matrixWorld);
    const road=x<0&&nearest(pt.x,-pt.z);
    if(road&&road.r<3.2+.24*h&&pt.y+.86*h>road.y-.6)return;
    trees.plant(x,y,d,h);
  }
  function crag(x,d,r,y,ry=r){
    rockMass(cliffs,x,y-1,d,r,ry,132,0x7a7569,18);
    for(let i=0;i<18;i++){
      const a=tau*i/18,px=x+cos(a)*r*.89,pd=d+sin(a)*ry*.89,h=y-range(4,22),w=range(5,12);
      rockMass(cliffs,px,h,pd,w,w*1.09,118,shade(0x807a71,range(.65,1.13)),8);
      for(let j=0;j<13;j++)pine(px+range(-.45,.45)*w,h-.7,pd+range(-.47,.47)*w,range(2,9));
      if(i%2===0){
        const k=h-range(19,40),tx=px+cos(a)*14,td=pd+sin(a)*10;
        rockMass(cliffs,tx,k,td,w*1.8,w*1.7,84,0x57614a,9);
        for(let j=0;j<43;j++)pine(tx+range(-1,1)*w,k-1,td+range(-1,1)*w,range(3,12));
      }
    }
  }
  for(const row of [[122,213,46,22],[98,182,37,7],[62,194,29,8],[161,197,34,14],[194,218,32,25],
    [25,230,31,0],[70,232,33,11],[232,222,35,19],[263,235,39,13],
    [-103,50,14,-23,17],[-133,72,34,-28,42],[-171,89,34,-34,43],[-209,119,51,-39,54]])crag(...row);
  rockMass(cliffs,155,10,166,8,7,86,0x646555,11);
  rockMass(cliffs,146,-11.2,151,9,6,73,0x5a5b52,10);
  // Cut back the exposed cap of the old scenic crag beneath the landing.
  // Work on shared positions before normals are built so the cut stays closed.
  for(let i=0;i<cliffs.pos.length;i+=3){
    if(cliffs.pos[i]>-68||cliffs.pos[i+1]<-52)continue;
    pt.fromArray(cliffs.pos,i).applyMatrix4(city.matrixWorld);
    const road=nearest(pt.x,-pt.z);
    if(road&&road.s>125&&road.r<5.85){
      const cap=road.y-1.18+4.3*T.MathUtils.smoothstep(road.r,road.s>197?5.32:4.2,5.85);
      cliffs.pos[i+1]-=max(0,pt.y-cap)/city.scale.y;
    }
  }
  cliffs.mesh(mats.cliff,city,false).name='Academy crags';trees.finish();
  // The shared pass forest bakes daylight haze after surface lighting.
  // Tint only these two stands, keeping the independent mountain pass intact.
  scene.traverse(o=>{
    if(o.name!=='forest')return;
    const mat=o.material,compile=mat.onBeforeCompile;
    mat.customProgramCacheKey=()=>'plains-night-firs';
    mat.onBeforeCompile=(sh,r)=>{
      compile(sh,r);sh.uniforms.night=night;
      sh.fragmentShader='uniform float night;\n'+sh.fragmentShader.replace('gl_FragColor.rgb=mix(gl_FragColor.rgb,haze,',
        'gl_FragColor.rgb=mix(gl_FragColor.rgb,haze*mix(vec3(1.),vec3(.042,.052,.10),night),');
    };
  });
  const map=mistMap(),water=academyFalls(city,map);
  const crossing=dressBridge(scene,mats,map,night);
  // Broken ribbons along the saddles rather than a continuous fog line.
  for(let i=0;i<33;i++){
    const x=-576+i*20.1,d=535+66*sin(.013*x);
    const vapor=new T.Sprite(new T.SpriteMaterial({map,color:0xd6e4fa,opacity:.16+.26*noise(i,72),depthWrite:false}));
    vapor.position.set(x,30+14*sin(.03*x)+24*noise(i*.23,2),-d);
    vapor.scale.set(48+74*noise(i,7),13+28*noise(i,4),1);
    scene.add(vapor);
  }
  // The original waterfall shader takes absolute positions. Apply the new
  // placement only to its render transform so the flow coordinates stay local.
  city.getObjectByName('AcademyCascade0').material.onBeforeCompile=sh=>{
    sh.vertexShader=sh.vertexShader.replace('projectionMatrix*viewMatrix*','projectionMatrix*modelViewMatrix*');
  };
  for(let i=0;i<10;i++)water.addSpray(i,rand()*tau);
  const fog=[];
  for(let i=0;i<77;i++){
    const plume=new T.Sprite(new T.SpriteMaterial({map,color:0xcbdff5,opacity:range(.097,.25),depthWrite:false}));
    plume.position.set(range(-318,274),range(-76,-44),range(-147,-24));
    plume.position.y+=9*sin(plume.position.x*.048);
    plume.scale.set(range(45,115),range(11,31),1);
    city.add(plume);fog.push([plume,plume.position.x,rand()*tau]);
  }
  const pastureFirs=roadsideFirs(scene,mats,null,true);
  for(let i=0;i<6800;i++){
    const x=range(-460,460),d=range(210,461);
    if(noise(x/61,d/42)<.44 || d<291+38*sin(x/46))continue;
    const height=range(1.9,6.7),tint=rand()<.31?0x8b9449:0x556d43;
    // Keep the same random draws. Distant fir cards must not cross the yard.
    const px=d<326&&x> -56&&x< -4?x-55:x;
    if(d>306&&d<373&&px> -95&&px<0&&nearest(px,d))continue;
    if(d<312&&px> -118&&px<44){
      const y=soil(px,d);
      pastureFirs.plant(px,y-.24,d,height,tint);
      light.shade([px,y+.04,d],height*.37,.93);
      for(let j=1;j<=5;j++)light.shade([px,y+height*.146*j,d],height*(.42-.047*j),.77);
    }else{
      const y=soil(px,d);
      pastureFirs.hillside(px,y-.21,d,height,tint);
      if(d<351&&Math.abs(px)<203){
        light.shade([px,y+.04,d],height*.38,.93);
        for(let j=1;j<=3;j++)light.shade([px,y+height*.21*j,d],height*(.48-.073*j),.69);
      }
    }
  }
  pastureFirs.finish();
  const flight=new T.Group();scene.add(flight);flight.position.set(155,24,-220);
  flight.name='Valley glider';
  const fly=ridgeGlider(flight);
  return (t,feet,pan,eye)=>{
    lamps(t);crossing(t);
    orbit(t);procession(t);water.update(t);fly(t);
    traffic(t,feet,pan,eye);
    for(const [plume,x,a] of fog)plume.position.x=x+8*sin(.074*t+a);
  };
}

export function mill(scene,mats,time,pasture){
  const x=-90,d=126,y=soil(x,d),p=frame(x,y,d,.46);
  const m=new Batch(3),wood=joinery();
  m.lathe(p,[[4.05,-1.3],[3.69,1.6],[2.64,10.2],[2.82,11.1],[3.05,11.73]],36,0xe1c9a2);
  wood.lathe(p,[[2.78,11.28],[3.44,11.52],[3.44,11.66],[2.8,12.04,0x547777],
    [1.12,14.7,0x3f6469],[.09,15.2,0x547778]],24,0x634738);
  wood.lathe(p,[[.11,14.7],[.093,16.55],[.01,16.85]],6,0x382d23);
  for(let i=0;i<12;i++){
    const a=tau*i/12,q=(u,v,r)=>p(r*sin(a)+u*cos(a),v,r*cos(a)-u*sin(a));
    wood.rod(q(0,11.63,3.47),q(0,12.04,2.84),.05,0x815c36);
    wood.rod(q(0,12.04,2.84),q(0,14.71,1.14),.052,0x9f7845);
  }
  const fields=millYard(scene,mats,m,wood,p,time,pasture);
  m.mesh(mats.wall,scene).name='Mill stonework';
  wood.mesh(timberMaterial(mats.plain,mats.cliff.map),scene).name='Mill timber';
  const rotor=new T.Group(),sails=new Batch();scene.add(rotor);
  const [a,b,z]=p(0,11.38,-5.16);rotor.position.set(a,b,-z);rotor.rotation.order='YXZ';rotor.rotation.y=.46;
  rotor.name='Windmill';
  for(let i=0;i<4;i++){
    const k=i*PI2;
    function q(u,v,w=0){return [cos(k)*u-sin(k)*v,sin(k)*u+cos(k)*v,w]}
    canvasSail(sails,q);
  }
  sails.rod([0,0,2.75],[0,0,-.48],.41,0x5d442d,12);
  for(const z of [-.48,.26])sails.rod([0,0,z],[0,0,z-.16],.59,0x34302a,12);
  sails.rod([0,0,-.64],[0,0,-.86],.58,0xaf8140,12,.22);
  sails.rod([0,0,-.86],[0,0,-.98],.22,0x6f4827,8,.001);
  sails.mesh(mats.plain,rotor).name='Mill sails';
  return (t,camera)=>{rotor.rotation.z=.64-t*.255;fields(camera)};
}
const PI2=Math.PI/2;
