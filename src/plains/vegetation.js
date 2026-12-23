import * as T from 'three';
import {Batch,shade,tau,frame} from '../pass/masonry.js';
import {noise} from '../pass/valley.js';
import {soil,center,bank,bedWidth,laneDistance,yardWear,millRoad,nearStone,waystone} from './land.js';
import {cover,swardShader} from './ground.js';
import {pastureShader,groundLighting} from './daylight.js';
import {morningSun} from '../pass/light.js';

const {sin,cos,abs}=Math;
// Preserve the grass and flower layout of TRbVjKIi independently of the
// number of branches / leaves drawn before the meadow is populated.
const rand=fieldSeed(1842053595),range=(lo,hi)=>lo+rand()*(hi-lo);

// Keep infill independent of the shared seed used for the original flowers.
function fieldSeed(seed){
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
}

// Mask after drawing the original random samples, so opening the fork
// does not reshuffle the meadow, the riverbanks or any later flower beds.
function stoneVerge(x,d){
  if(d<190||d>215||x<2||x>16)return 1;
  const dx=x-waystone.x,dz=waystone.d-d;
  const edge=noise(x*3,d*3)*.24;
  const base=T.MathUtils.smoothstep(Math.hypot(dx,dz*1.15)+edge,1.24,1.96);
  const apron=dx<-.3||dx>3.85?1:T.MathUtils.smoothstep(abs(dz-1.13+.39*dx)+edge,.62,1.18);
  const road=T.MathUtils.smoothstep(abs(x-center(d))+edge,1.03,1.61);
  const fade=T.MathUtils.smoothstep(d,190,195)*(1-T.MathUtils.smoothstep(d,208,215));
  return 1-fade*(1-Math.min(base,apron,road));
}
function vergeAt(x,d){
  // The cliff has its own ferns and fissure plants. Skip the meadow blades
  // after consuming the seeded parameters so every old patch stays in place.
  if(d>309&&x> -94&&x<1)return 1-T.MathUtils.smoothstep(d,309,313);
  if(d>270)return 1-T.MathUtils.smoothstep(yardWear(x,d),.04,.48);
  if(d>190)return stoneVerge(x,d);
  if(d<44||x>4)return 1;
  const a=laneDistance(x,d),wear=yardWear(x,d);
  return T.MathUtils.smoothstep(a,.84,1.54)*(1-T.MathUtils.smoothstep(wear,.04,.48));
}
function westTile(x,d){
  return d>31&&d<171&&x< -25&&(Math.hypot(x+90,d-126)<45||
    (d<126&&Math.abs(x-millRoad(d))<44));
}

// A basal layer fills the irregular gaps between tall clumps. Each small cell
// gets a jittered root, so a low patch of oats still has continuous turf.
function undergrass(scene,time,pasture){
  const random=fieldSeed(683517),patches=[];
  const vertices=[],indices=[];
  for(let i=0;i<10;i++){
    const a=i*2.4,r=.05+.16*random(),lean=.29+.58*random(),h=.46+.53*random();
    const base=vertices.length/3;
    // These draws also seed root positions below. Derive the leaf profile
    // from its dimensions without consuming any more of that sequence.
    const breadth=.032+.021*(.5+.5*cos(i*4.17));
    for(const [width,y] of [[-1,0],[1,0],[-.81,.54],[.81,.54],[0,1]]){
      const spread=r+lean*(.15*y+.85*y*y);
      const bend=a+(.54-lean)*y*1.9;
      vertices.push(cos(bend)*spread-sin(bend)*width*breadth,y*h,sin(bend)*spread+cos(bend)*width*breadth);
    }
    indices.push(base,base+1,base+2,base+1,base+3,base+2,base+2,base+3,base+4);
  }
  const shape=new T.Float32BufferAttribute(vertices,3);
  const index=new T.Uint16BufferAttribute(indices,1);
  const mat=new T.ShaderMaterial({
    uniforms:{time,pasture},side:T.DoubleSide,
    vertexShader:pastureShader+`
      uniform float time;
      attribute vec4 root;
      attribute vec2 variety;
      centroid varying vec3 tone;
      void main(){
        vec3 p=root.xyz;
        float dist=distance(p,cameraPosition),y=position.y;
        float a=variety.x;
        float wave=sin(.94*p.x+.63*p.z-time*1.88+.56*sin(p.z*.67+time))*.63
          +sin(.32*p.x-.43*p.z-time*1.17)*.45;
        float scale=root.w*(1.-smoothstep(8.+variety.y,16.+variety.y*2.,dist));
        vec2 fan=mat2(cos(a),sin(a),-sin(a),cos(a))*position.xz;
        p.xz+=scale*(fan*(.84+.37*variety.y)+vec2(1.,.31)*y*y*(.15+.21*wave));
        p.y+=scale*y-.018;
        vec3 low=mix(vec3(.017,.047,.009),vec3(.066,.081,.012),variety.y);
        vec3 high=mix(vec3(.112,.219,.027),vec3(.468,.397,.081),variety.y);
        tone=mix(low,high,y*y*.44+y*.59)*(.9+.14*wave+.13*sin(a*2.));
        tone*=fieldLight(root.xyz)*vec3(.82,.84,1.04);
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`centroid varying vec3 tone;void main(){
      gl_FragColor=vec4(tone,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
  });
  // Six-metre tiles keep the extra geometry local even on a diagonal view.
  const tile=6,n=54;
  const tiles=[];
  for(let j=-5;j<20;j++)for(let i=-9;i<9;i++)tiles.push([i,j]);
  for(let j=5;j<28;j++)for(let i=-22;i<0;i++)
    if((i< -9||j>=20)&&westTile(i*6+3,j*6+3))tiles.push([i,j]);
  for(let j=20;j<38;j++)for(let i=-6;i<7;i++){
    const x=i*6+3,d=j*6+3;
    if(abs(x-center(d))<30&&!(i<0&&j<28&&westTile(x,d)))tiles.push([i,j]);
  }
  for(let j=38;j<55;j++)for(let i=-12;i<6;i++){
    const x=i*6+3,d=j*6+3;
    if(abs(x-center(d))<(d>266?39:29))tiles.push([i,j]);
  }
  for(const [i,j] of tiles){
    const roots=[],colors=[];
    for(let k=0;k<n*n;k++){
      const x=tile*(i+(k%n+.05+.9*random())/n);
      const d=tile*(j+(Math.floor(k/n)+.05+.9*random())/n);
      const m=cover(x,d);
      if(m<.18)continue;
      const moisture=noise(x*.27,d*.26),tuft=noise(x*1.12,d*.83);
      const height=(.22+.11*moisture+.082*tuft)*(.72+.52*random());
      const verge=T.MathUtils.smoothstep(abs(x-center(d)),.85,1.52);
      const angle=random()*tau,tint=.57*noise(x*.22+13,d*.31+1)+.43*random(),edge=vergeAt(x,d);
      if(edge<.05)continue;
      roots.push(x,soil(x,d),-d,height*m*(.36+.64*verge)*edge);
      colors.push(angle,tint);
    }
    const geo=new T.InstancedBufferGeometry();
    geo.setAttribute('position',shape);geo.setIndex(index);
    geo.setAttribute('root',new T.InstancedBufferAttribute(new Float32Array(roots),4));
    geo.setAttribute('variety',new T.InstancedBufferAttribute(new Float32Array(colors),2));
    geo.instanceCount=roots.length/4;
    const cx=(i+.5)*tile,cd=(j+.5)*tile;
    geo.boundingSphere=new T.Sphere(new T.Vector3(cx,soil(cx,cd),-cd),7);
    const mesh=new T.Mesh(geo,mat);mesh.name='Undergrass';
    scene.add(mesh);patches.push(mesh);
  }
  return camera=>{
    for(const patch of patches)patch.visible=camera.position.distanceToSquared(patch.geometry.boundingSphere.center)<25**2;
  };
}

function bladeShape(count){
  const v=[],idx=[],ribs=[],random=fieldSeed(8041);
  for(let i=0;i<count;i++){
    const a=i*2.4+random()*.6,h=.54+.48*random(),phase=random();
    const width=.022+.026*random(),twist=1.54*(random()-.5);
    const spread=.16+.37*random(),base=.04+.13*random();
    // A second joint near the tip lets a long blade turn back under its
    // own weight. Keep the simpler silhouette on the outermost tiles.
    const sections=count===8?[[0,.92],[.39,1],[.76,.54]]:[[0,1],[.55,.68]];
    for(const [y,b] of [...sections,[1,0]]){
      const n=v.length/3,bend=a+twist*y*y,reach=base+spread*(.17*y+.83*y*y);
      const lift=h*y-(.08+.25*phase)*spread*y**4;
      for(const u of b?[-1,1]:[0]){
        v.push(reach*cos(bend)-u*b*width*sin(bend),lift,reach*sin(bend)+u*b*width*cos(bend));
        ribs.push(u,y,phase);
      }
      if(y>0)idx.push(n-2,n-1,n);
      if(y>0&&b)idx.push(n-1,n+1,n);
    }
  }
  const g=new T.InstancedBufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setIndex(idx);
  g.setAttribute('rib',new T.Float32BufferAttribute(ribs,3));
  return g;
}

export function grassland(scene,time,pasture){
  const shape=bladeShape(8),distant=bladeShape(4),patches=[];
  const updateUndergrass=undergrass(scene,time,pasture);
  const mat=new T.ShaderMaterial({uniforms:{time,pasture,sun:{value:morningSun}},side:T.DoubleSide,
    vertexShader:pastureShader+`
    uniform float time;
    uniform vec3 sun;
    attribute vec4 tuft;
    attribute vec3 plant;
    attribute vec3 rib;
    centroid varying vec3 tone;
    centroid varying vec3 glint;
    void main(){
      vec3 p=tuft.xyz;
      float y=position.y,dist=distance(cameraPosition,p);
      float habit=fract(plant.x*.731+rib.z+plant.y*1.19)-.5;
      float angle=plant.x+.84*habit*rib.y*rib.y;
      float wave=sin(.94*p.x+.63*p.z-time*1.88+.56*sin(p.z*.67+time))*.63
        +sin(.32*p.x-.43*p.z-time*1.17)*.45;
      float fine=sin(p.x*3.5+p.z*1.76-time*3.14+angle);
      float sway=.21+.23*wave+.083*fine+.22*habit;
      vec2 xz=mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*position.xz;
      float drop=1.-smoothstep(27.+plant.z*5.,49.+plant.y*4.,dist);
      float size=(tuft.w+.055*smoothstep(.09,.27,tuft.w))*drop;
      p.xz+=size*(xz*(.95+.021*dist+.51*habit)+vec2(1.,.31)*rib.y*y*sway);
      p.y+=size*y*(1.-.2*sway*sway-.33*habit*rib.y)-.026;
      // Each blade has two differently lit sides. Transmitted light picks
      // out the tips, and only the folded edge flashes as the blade bends.
      vec3 daylight=fieldLight(tuft.xyz);
      vec2 fan=normalize(xz+vec2(.061,.018)*wave);
      float catchSun=dot(fan,sun.xz)+rib.x*.37+.29*wave;
      float shine=pow(max(0.,1.-abs(catchSun-.57)),5.);
      float backlit=max(0.,dot(normalize(tuft.xyz-cameraPosition),sun));
      vec3 green=mix(vec3(.022,.062,.014),vec3(.119,.132,.029),plant.y);
      vec3 tip=mix(vec3(.104,.182,.034),vec3(.481,.339,.091),plant.y);
      float opening=.47+.63*plant.z+.16*wave+.23*catchSun;
      tone=mix(green*.56,tip,y*y*.58+rib.y*.39)*opening*(1.+.32*habit);
      float resolved=1.-smoothstep(6.,25.,dist);
      tone+=vec3(.74,.48,.16)*shine*pow(rib.y,2.)*(.31+.86*backlit)*(.53+.64*plant.y)*(.23+.77*resolved);
      tone+=vec3(.12,.083,.036)*y*y*max(0.,wave+.31*fine);
      tone=tone*daylight+vec3(.005,.008,.013)*(1.-daylight.r*.64);
      // As individual leaves become subpixel, keep their silhouette but
      // converge to the mean colour of the canopy rather than black roots.
      vec3 canopy=mix(vec3(.064,.122,.028),vec3(.305,.254,.066),plant.y);
      tone=mix(tone,canopy*daylight*(.67+.47*rib.y),.75*smoothstep(9.,38.,dist));
      glint=vec3(rib.xy,daylight.r*(.07+.61*shine+.14*backlit)*(.65+.44*wave)*(1.-smoothstep(5.,15.,dist)));
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }`,
    fragmentShader:`centroid varying vec3 tone,glint;void main(){
      // Resolve a folded edge only while the blade is wide enough on screen.
      float width=max(.001,fwidth(glint.x));
      float strength=glint.z*(1.-smoothstep(.31,1.35,width))*smoothstep(.07,.54,glint.y);
      float bevel=1.-smoothstep(.015,.12+.39*width,abs(glint.x-.54*(1.-glint.y)));
      vec3 edge=vec3(.75,.54,.25)*bevel*strength;
      gl_FragColor=vec4(tone*(1.+.28*glint.x)+edge,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`});
  const west=fieldSeed(861719),tiles=[];
  for(let j=-2;j<12;j++)for(let i=-5;i<5;i++)tiles.push([i,j,false]);
  for(let j=2;j<15;j++)for(let i=-12;i<0;i++)
    if((i< -3||j>=10)&&westTile(i*12+6,j*12+6))tiles.push([i,j,true]);
  const road=fieldSeed(253451);
  for(let j=10;j<21;j++)for(let i=-5;i<5;i++){
    const x=i*12+6,d=j*12+6;
    if(abs(x-center(d))>53)continue;
    if(j<12&&i>=-3&&i<3||i<0&&j<15&&westTile(x,d))continue;
    tiles.push([i,j,'road']);
  }
  for(let j=21;j<30;j++)for(let i=-8;i<5;i++){
    if(abs(i*12+6-center(j*12+6))<66)tiles.push([i,j,'road']);
  }
  for(const [i,j,extra] of tiles){
    const x0=i*12,d0=j*12,tufts=[],plants=[];
    const dense=extra||Math.abs(x0+6)<36&&d0>=-12&&d0<=108;
    const count=extra==='road'?(j<12?2550:abs(x0+6-center(d0+6))<34?3450:1100):
      extra?(i>=-5&&j<12?2550:3450):dense?3450:900;
    const next=extra==='road'?road:extra?west:rand;
    for(let k=0;k<count;k++){
      const x=x0+next()*12,d=d0+next()*12,m=cover(x,d);
      if(m<.16||next()>m*1.32)continue;
      const a=noise(x*.19,d*.26),b=noise(x*.71,d*1.41);
      const h=(.118+.335*a+.21*b)*(.55+next()*(1.38-.55))*m*(abs(x-center(d))<.46?.55:1);
      const dry=noise(x*.22+13,d*.31+1)*.7+next()*.30;
      const angle=next()*tau,tint=.52*next()+.56*noise(x*.11,d*.099),edge=vergeAt(x,d);
      if(edge<.05)continue;
      tufts.push(x,soil(x,d),-d,h*edge);
      plants.push(angle,dry,tint);
    }
    const geo=(dense?shape:distant).clone();
    geo.setAttribute('tuft',new T.InstancedBufferAttribute(new Float32Array(tufts),4));
    geo.setAttribute('plant',new T.InstancedBufferAttribute(new Float32Array(plants),3));
    geo.instanceCount=tufts.length/4;
    geo.boundingSphere=new T.Sphere(new T.Vector3(x0+6,soil(x0+6,d0+6),-d0-6),11);
    const mesh=new T.Mesh(geo,mat);mesh.name='Wild oats';patches.push(mesh);scene.add(mesh);
  }
  return camera=>{
    updateUndergrass(camera);
    for(const patch of patches)patch.visible=camera.position.distanceToSquared(patch.geometry.boundingSphere.center)<62**2;
  };
}

function oatLight(time,pasture){
  return new T.ShaderMaterial({
    side:T.DoubleSide,vertexColors:true,uniforms:{time,pasture,sun:{value:morningSun}},
    vertexShader:pastureShader+`
      uniform float time;
      uniform vec3 sun;
      centroid varying vec3 tint;
      void main(){
        vec3 root=instanceMatrix[3].xyz;
        float h=position.y;
        float scale=length(instanceMatrix[1].xyz);
        float gust=sin(root.x*.94+root.z*.63-time*1.88+.56*sin(root.z*.67+time));
        float phase=sin(root.x*3.1+root.z*4.6);
        vec3 p=(instanceMatrix*vec4(position,1.)).xyz;
        // Keep the original roots. The full ears lean downwind, with a
        // distinct curve through the stalk and the longer, lighter awns.
        p.xz+=vec2(1.,.26)*scale*(.38+.14*gust+.09*phase)*h*h;
        p.y+=scale*(.23*h-.124*h*h*h);
        float facing=clamp(dot(normalize(p-cameraPosition),sun),0.,1.);
        float silk=smoothstep(.71,.99,h);
        vec3 light=fieldLight(root);
        float dist=distance(root,cameraPosition);
        float distanceFade=smoothstep(9.,36.,dist);
        tint=color*light*(.44+silk*(.68+.31*gust+.25*phase+.54*facing));
        tint=mix(tint,vec3(.263,.218,.088)*light,.88*distanceFade);
        p=mix(p,root,smoothstep(54.,98.,dist));
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`centroid varying vec3 tint;void main(){
      gl_FragColor=vec4(tint,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
  });
}

export function wildflowers(scene,time,pasture){
  // Shape the seed heads, daisies and flower spikes in geometry. Share each
  // inflorescence across a colony, with its own inclination and wind phase.
  const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,emissive:0x151109});
  mat.onBeforeCompile=sh=>{
    sh.uniforms.time=time;sh.uniforms.pasture=pasture;
    sh.vertexShader=pastureShader+'uniform float time;\n'+sh.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec3 root=instanceMatrix[3].xyz;
      vColor.rgb*=fieldLight(root);
      // Thin petals scatter light even where the flower turns away from the sun.
      vColor.rgb*=1.+.59*smoothstep(.53,.94,color.g);
      float wave=sin(root.x*.94+root.z*.63-time*1.88+.56*sin(root.z*.67+time));
      transformed.x+=position.y*position.y*(.25+.135*wave);
      transformed*=1.-smoothstep(54.,98.,distance(root,cameraPosition));
    `);
  };
  const roadside=[],colonies=[];
  for(let kind=0;kind<3;kind++){
    const m=new Batch(),p=frame(0,0,0);
    m.rod([0,0,0],[.03,kind===2?1.08:.93,.01],kind===2?.003:.007,0x718034,4,.0035);
    if(kind===0){
      for(let i=0;i<11;i++){
        const a=i*tau/11;
        const petal=(r,k,l)=>p(.03+r*cos(a)+k*sin(a),.937+l,.01+r*sin(a)-k*cos(a));
        m.quad(petal(.01,-.003,0),petal(.068,-.013,.024),petal(.082,.008,.026),petal(.018,.009,0),0xfff9d9);
      }
      m.lathe(frame(.03,.935,.01),[[.026,0],[.021,.018],[0,.02]],7,0xfab22c);
    }else if(kind===1){
      for(let i=0;i<21;i++){
        const a=i*2.39,t=i/21,y=.69+t*.37;
        const w=.036*(1.28-.86*t),x=.03+w*cos(a),z=.01+w*sin(a);
        const tint=shade(i%2?0x9776be:0xc0a4e2,range(.72,1.28));
        const petal=(r,k,v)=>p(x+r*cos(a)-k*sin(a),y+v,z+r*sin(a)+k*cos(a));
        const base=petal(-.43*w,0,-.01),lip=petal(.96*w,0,.023),bud=petal(.18*w,0,.056);
        for(const sign of [-1,1]){
          const wing=petal(.37*w,sign*w*.72,.027);
          m.face([base,wing,lip],tint);
          m.quad(wing,petal(.13*w,sign*w*.52,.048),bud,lip,tint);
          m.face([base,bud,wing],tint);
        }
      }
    }else{
      for(let i=0;i<12;i++){
        const y=.779+i*.023,a=i*2.41,w=.021+.014*sin(i*.42);
        const point=(r,h)=>p(.027+r*cos(a),y+h,.01+r*sin(a));
        m.rod(point(0,0),point(w,.094),.012,i%2?0xd4a050:0xe3bb75,3,.004);
        m.rod(point(w,.088),point(1.39*w,.157),.0037,0xffe6b5,3,.0004);
      }
    }
    const proto=m.mesh(mat,new T.Group(),false);
    const rows=[],dummy=new T.Object3D();
    for(let i=0;i<(kind===2?470:kind===1?185:450);i++){
      const d=range(-8,111),x=center(d)+(rand()<.5?-1:1)*range(1.32,kind===2?26:14);
      for(let j=0;j<(kind===2?25:8);j++){
        const X=x+range(-.98,.98),D=d+range(-1.1,1.1);
        if(cover(X,D)<.69)continue;
        rows.push([X,soil(X,D)-.027,-D]);
      }
    }
    const mesh=new T.InstancedMesh(proto.geometry,kind===2?oatLight(time,pasture):mat,rows.length);
    let kept=0;
    rows.forEach(([x,y,z])=>{
      dummy.position.set(x,y,z);dummy.rotation.set(range(-.25,.25),rand()*tau,range(-.31,.31));
      const h=range(.35,.69)*(kind===0?.9:1.12);
      if(vergeAt(x,-z)<.86)return;
      dummy.scale.set(h,h,h);dummy.updateMatrix();mesh.setMatrixAt(kept++,dummy.matrix);
    });
    mesh.count=kept;
    mesh.name=['Daisies','Lupines','Seed heads'][kind];scene.add(mesh);
    const more=fieldSeed(9581+kind),flowers=new T.InstancedMesh(proto.geometry,mesh.material,kind===2?2100:520);
    let count=0;
    for(let i=0;i<flowers.count;i++){
      const d=53+more()*63,side=more()<.5?-1:1;
      const x=millRoad(d)+side*(1.9+more()**2*12);
      if(vergeAt(x,d)<.9||x> -24)continue;
      dummy.position.set(x,soil(x,d)-.027,-d);
      dummy.rotation.set(more()*.46-.23,more()*tau,more()*.58-.29);
      dummy.scale.setScalar((.33+.33*more())*(kind===0?.83:1.1));dummy.updateMatrix();
      flowers.setMatrixAt(count++,dummy.matrix);
    }
    flowers.count=count;flowers.name='Mill '+mesh.name;scene.add(flowers);
    for(const colony of [mesh,flowers]){
      colony.computeBoundingSphere();
      colonies.push(colony);
    }
    // Separate seed and draw bounds keep the original meadow unchanged.
    const roll=fieldSeed(23081+kind),spikes=kind===2;
    const strips=Array.from({length:8},()=>[]);
    const clusters=spikes?180:80;
    for(let i=0;i<clusters*2;i++){
      const d=(i<clusters?108:216)+roll()*108,side=roll()<.5?-1:1;
      const x=center(d)+side*(2+roll()**2*10);
      for(let j=0;j<(spikes?25:20);j++){
        const X=x+roll()*3-1.5,D=d+roll()*4-2;
        if(abs(X-center(D))<1.46||nearStone(X,D,.04))continue;
        dummy.position.set(X,soil(X,D)-.025,-D);
        dummy.rotation.set(roll()*.5-.25,roll()*tau,roll()*.58-.29);
        dummy.scale.setScalar((.32+.4*roll())*(kind===0?.84:1.08));dummy.updateMatrix();
        if(vergeAt(X,D)<.7)continue;
        strips[Math.floor((D-106)/28)].push(...dummy.matrix.elements);
      }
    }
    // Drop the tiny flower geometry behind the grass before culling each strip.
    const close=mesh.material.clone();
    close.customProgramCacheKey=()=>spikes?'road-oats':'road-petals';
    close.onBeforeCompile=(sh,renderer)=>{
      mesh.material.onBeforeCompile(sh,renderer);
      sh.vertexShader=sh.vertexShader.replace('smoothstep(54.,98.,','smoothstep(42.,72.,');
    };
    if(spikes)close.uniforms=mesh.material.uniforms;
    for(const strip of strips){
      if(!strip.length)continue;
      const drift=new T.InstancedMesh(proto.geometry,close,strip.length/16);
      drift.instanceMatrix.array.set(strip);drift.computeBoundingSphere();
      drift.name='Road '+mesh.name;scene.add(drift);roadside.push(drift);
    }
  }
  return camera=>{
    for(const group of colonies){
      const sphere=group.boundingSphere;
      group.visible=sphere.center.distanceToSquared(camera.position)<(100+sphere.radius)**2;
    }
    for(const group of roadside){
      const sphere=group.boundingSphere;
      group.visible=sphere.center.distanceToSquared(camera.position)<(74+sphere.radius)**2;
    }
  };
}


// Fold each spray around a fixed, rooted spine. The camera can look along or
// down the hill without rotating long strips of grass across the ground.
export function grassBanks(scene,time,pasture,parcels){
  const canvas=document.createElement('canvas');
  canvas.width=512;canvas.height=128;
  const ctx=canvas.getContext('2d');
  for(let i=0;i<750;i++){
    const x=range(1,490),y=range(13,98)+9*sin(.038*x);
    const drift=range(-15,36);
    const light=range(96,213);
    ctx.fillStyle='rgb('+light+','+light+','+light+')';
    ctx.beginPath();ctx.moveTo(x,129);
    ctx.quadraticCurveTo(x+drift*.5,74,x+drift,y);
    ctx.quadraticCurveTo(x+drift*.5+5,81,x+range(3,9),129);
    ctx.fill();
  }
  const atlas=new T.CanvasTexture(canvas);
  atlas.anisotropy=4;atlas.premultiplyAlpha=true;
  // Integrate fine tips over the solid, same-colour turf. Four discrete
  // MSAA coverage levels were visible when panning across the distant crop.
  const mat=new T.MeshLambertMaterial({side:T.DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true});
  mat.onBeforeCompile=sh=>{
    Object.assign(sh.uniforms,{tuftMap:{value:atlas},time,pasture,parcels});
    sh.vertexShader=pastureShader+swardShader+`
      attribute vec4 root;
      attribute vec2 tint,grade,axis;
      uniform float time;
      centroid varying vec2 st;
      centroid varying vec3 colorField;
    `+sh.vertexShader.replace('#include <beginnormal_vertex>',`
        vec3 objectNormal=normalize(vec3(-grade.x,1.,-grade.y));
    `).replace('#include <begin_vertex>',`
        vec3 p=root.xyz;
        float dist=distance(p,cameraPosition);
        float scale=smoothstep(10.,28.,dist)*(1.-smoothstep(93.,153.,dist));
        float gust=sin(p.x*.57+p.z*.37-1.55*time+sin(p.z*.74))*.5+.5;
        float high=smoothstep(.08,.44,(cameraPosition.y-p.y)/max(.1,dist));
        float side=uv.x-.5;
        vec3 plots=fieldUse(p.xz,patchValue(p.xz*.51));
        float growth=uv.y*root.w*scale*(1.-.23*high)*(1.-.72*abs(side))*(1.+.55*plots.r-.39*plots.g);
        vec2 across=vec2(-axis.y,axis.x);
        vec2 offset=(axis*side+across*(abs(side)*.72+.32*growth))*(.46+.45*root.w);
        p.xz+=offset;
        p.x+=growth*(.18+.15*gust);
        p.y+=growth-.104+dot(grade,offset);
        st=uv;
        vec2 bend,q;
        float sweep;
        colorField=swardAt(root.xyz,patchValue(root.xz*.055+4.1),bend,q,sweep);
        colorField=fieldColor(colorField,plots,tint.y,tint.x,.5);
        colorField+=vec3(.165,.124,.042)*plots.r*smoothstep(.34,.92,uv.y);
        float fold=sin(p.x*.153+p.z*.77+2.4*sin(p.x*.14-p.z*.16));
        colorField*=(.71+.63*uv.y)*(.78+tint.y*.22+tint.x*.21+.13*gust+.076*fold);
        colorField*=fieldLight(root.xyz);
        vec3 transformed=p;
    `);
    sh.fragmentShader=`
      uniform sampler2D tuftMap;
      centroid varying vec2 st;
      centroid varying vec3 colorField;
    `+sh.fragmentShader.replace('#include <color_fragment>',`
        vec4 blade=texture2D(tuftMap,st,.18);
        blade.r/=max(.025,blade.a);
        blade.a*=smoothstep(.0,.29,min(st.x,1.-st.x))*smoothstep(.06,.45,st.y);
        if(blade.a<.025)discard;
        diffuseColor=vec4(colorField*(.74+.47*blade.r),blade.a);
    `).replace('#include <lights_fragment_begin>',groundLighting).replace('#include <normal_fragment_begin>',`
        // Both sides receive the same light as the supporting hillside.
        vec3 normal=normalize(vNormal);
    `).replace('#include <opaque_fragment>',`
        float mist=1.-exp(-.00166*max(0.,length(vViewPosition)-38.));
        gl_FragColor=vec4(mix(outgoingLight,vec3(.257,.353,.456),mist),diffuseColor.a);
    `);
  };
  const plane=new T.PlaneGeometry(1,1,2,1),downslope=fieldSeed(732920),direction=fieldSeed(18903);
  const patches=[];
  // From the waystone the old last row was visible as a straight seam.
  // Carry the same tufts down the slope until the distance fade takes over.
  for(let j=-3;j<10;j++)for(let i=-4;i<4;i++){
    const draw=j<6?rand:downslope;
    const geo=new T.InstancedBufferGeometry();
    geo.setIndex(plane.index);geo.setAttribute('position',plane.attributes.position);geo.setAttribute('uv',plane.attributes.uv);
    geo.setAttribute('normal',plane.attributes.normal);
    const points=[],colors=[],grades=[],axes=[];
    const count=j>=6?(j===9?1150:1930):abs(i+.5)<2&&j>=-2&&j<=3?2680:1730;
    for(let k=0;k<count;k++){
      const x=(i+draw())*40,d=(j+draw())*40;
      if(cover(x,d)<.84||abs(x-center(d))<2.1||bank(x,d)<bedWidth(x)+2)continue;
      const a=noise(.084*x,.131*d),b=noise(.029*x+7,.092*d);
      const height=(.38+draw()*(.82-.38))*(.68+.68*a),tint=.42*a+.43*b+.15*draw();
      if(vergeAt(x,d)<.95||laneDistance(x,d)<1.83)continue;
      points.push(x,soil(x,d),-d,height);
      colors.push(tint,noise(.022*x,d*.063));
      const angle=tau*direction();
      axes.push(cos(angle),sin(angle));
      grades.push((soil(x+1,d)-soil(x-1,d))*.5,(soil(x,d-1)-soil(x,d+1))*.5);
    }
    geo.setAttribute('root',new T.InstancedBufferAttribute(new Float32Array(points),4));
    geo.setAttribute('tint',new T.InstancedBufferAttribute(new Float32Array(colors),2));
    geo.setAttribute('grade',new T.InstancedBufferAttribute(new Float32Array(grades),2));
    geo.setAttribute('axis',new T.InstancedBufferAttribute(new Float32Array(axes),2));
    geo.instanceCount=points.length/4;
    if(!geo.instanceCount)continue;
    const bounds=new T.Box3().setFromBufferAttribute(geo.attributes.root);
    geo.boundingSphere=bounds.getBoundingSphere(new T.Sphere());geo.boundingSphere.radius+=1.6;
    const mesh=new T.Mesh(geo,mat);mesh.name='Grass banks';mesh.receiveShadow=true;scene.add(mesh);patches.push(mesh);
  }
  return camera=>{
    for(const mesh of patches){
      const {center,radius}=mesh.geometry.boundingSphere;
      mesh.visible=center.distanceToSquared(camera.position)<(radius+155)**2;
    }
  };
}
