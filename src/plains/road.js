import * as T from 'three';
import {Batch,frame,shade,tau} from '../pass/masonry.js';
import {morningSun} from '../pass/light.js';
import {soil,center,waystone} from './land.js';
import {localStone} from './daylight.js';
import {vergeMaterial} from './foothill-detail.js';

const {cos,sin}=Math;

// The old paving survives in broken runs. Sink the chipped edges into the
// actual track, including its crossfall, without adding a second walk surface.
function paving(stone){
  let seed=77811;
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  function slab(x,d,w,l,angle,height,col){
    const outline=[[-.7,-1],[.78,-1],[1,-.62],[1,.76],[.61,1],[-.77,1],[-1,.69],[-1,-.64]];
    const c=cos(angle),s=sin(angle),rise=random()*.018;
    const edge=outline.map(([a,b])=>{
      const u=a*w*(.41+random()*.09),v=b*l*(.42+random()*.08);
      return [x+c*u+s*v,d-s*u+c*v];
    });
    // Consume the old samples even where the scans replace each cut slab.
    if(d>=191)return;
    const layer=(k,h)=>edge.map(([u,v])=>{
      const X=x+(u-x)*k,D=d+(v-d)*k;
      return [X,soil(X,D)+h+rise,D];
    });
    const base=layer(1,-.12),rim=layer(.98,height*.46),top=layer(.84,height);
    stone.face(top,col);
    for(let i=0;i<edge.length;i++){
      const j=(i+1)%edge.length;
      stone.quad(top[i],top[j],rim[j],rim[i],shade(col,.85));
      stone.quad(rim[i],rim[j],base[j],base[i],shade(col,.55));
    }
  }
  for(const [start,n] of [[118,4],[135,10],[141,6],[159,11],[167,4],[184,9],[191,4],[195,20],[209,5]]){
    for(let j=0;j<n;j++){
      const d=start+j*.44,angle=Math.atan((center(d+.5)-center(d-.5)));
      for(let i=-2;i<=2;i++){
        if(random()<.23+.51*(j/n)**2)continue;
        const side=(i+(j%2)*.4-.2)*.54;
        slab(center(d)+side*cos(angle),d-side*sin(angle),.45+.13*random(),.36+.095*random(),
          angle+.18*(random()-.5),.014+.033*random(),shade(0x958775,.59+.57*random()));
      }
    }
  }
  for(let i=0;i<155;i++){
    const d=110+random()*99,side=(random()<.5?-1:1)*(1+random()*2);
    const r=.07+.42*random()**3;
    slab(center(d)+side,d,r,r*(.63+random()*.6),random()*tau,r*.31,shade(0x948c79,.5+random()*.73));
  }
  // Small angular spalls only. The continuous paving is part of the terrain.
  for(let i=0;i<610;i++){
    const d=191+random()*20,side=(random()<.5?-1:1)*(.28+random()*1.48);
    const x=center(d)+side,r=.012+.054*random()**3;
    const p=frame(x,soil(x,d)-.009,d,random()*tau);
    const rough=(a,b,c)=>p(a,b+.14*a,c*.71);
    stone.lathe(rough,[[r,-.014],[r*.88,r*.18],[r*.57,r*.36],[0,r*.42]],5,shade(0x958573,.41+random()*.51));
  }
}

function stoneFoot(scene,assets,light){
  // Individual moss-covered outcrops sit well down in the turf, with
  // leaves rooted in their sheltered joints. Keep the cut path clear.
  const {x,d}=waystone,patch=new T.Group();
  patch.name='Waystone verge';scene.add(patch);
  const pasture={value:light.map};
  const rock=vergeMaterial(localStone(assets.rock,pasture),49,65);
  const fern=vergeMaterial(localStone(assets.fern,pasture),44,64);
  rock.roughness=.97;rock.emissive.multiplyScalar(.52);
  const settle=(kind,rows)=>{
    for(const [index,a,b,size,turn,squash] of rows){
      const X=x+a,D=d+b,h=soil(X,D),leaf=kind===fern;
      const mesh=new T.Mesh((leaf?assets.plants:assets.rocks)[index].geometry,kind);
      mesh.position.set(X,h-(leaf?.025:.122*size),-D);
      mesh.rotation.set(leaf?0:.14*sin(turn),turn,leaf?0:.11*cos(turn));
      mesh.scale.set(size,size*squash,size);
      if(leaf)mesh.scale.multiplyScalar(1.23);
      mesh.receiveShadow=true;patch.add(mesh);
      if(!leaf)light.shade([X,h+.04,D],.92*size,.83);
    }
  };
  settle(rock,[
    [2,-1.05,-.21,.78,1.13,.83],[0,-1.47,-.85,.56,-.4,.8],[1,-.91,-.89,.33,1.2,.87],
    [0,-.24,-.89,.27,2.3,.89],[1,1.03,.33,.68,-.73,.88],[3,.5,.98,.52,.89,.87],
    [2,-.59,.86,.47,2.03,.72],[0,1.46,-.12,.41,1.4,.71],[1,1.85,.32,.34,.25,.68],
    [2,-1.79,.26,.43,4.02,.69],[1,.72,-.82,.22,.47,.81],[2,-.47,-1.09,.23,.6,.7]
  ]);
  settle(fern,[
    [0,-.87,-.58,1.03,-.95,.91],[3,-1.53,-.44,1.08,.3,1],[2,-.51,-.91,.9,.63,1],
    [1,-1.41,.39,1.3,.77,.92],[0,.85,.53,1.16,2.6,.96],[1,1.37,.01,.94,-1.1,.94],
    [3,1.04,-.43,.9,.45,.86],[2,.51,1.37,1.16,-1.04,1],[1,-.64,.78,.93,2,.83]
  ]);
  return feet=>{patch.visible=Math.hypot(feet.x-x,feet.z+d)<76};
}

// Dry, pitted stone. The close-up monument needs a finer normal field
// than the distant academy masonry, and no riverbank wetness treatment.
function limestone(stone,base){
  const mat=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.94,
    map:stone.cliff.map,normalMap:stone.cliff.normalMap,normalScale:new T.Vector2(.32,.32)});
  mat.onBeforeCompile=sh=>{
    sh.uniforms.footing={value:base};
    sh.uniforms.stoneSun={value:morningSun};
    sh.vertexShader='varying vec3 blockPos;\n'+sh.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nblockPos=position;');
    sh.fragmentShader='varying vec3 blockPos; uniform vec3 footing,stoneSun;\n'+sh.fragmentShader
      .replace('#include <map_fragment>',`
        vec3 q=blockPos-footing;
        vec2 uvStone=vMapUv;
        float grit=texture2D(map,uvStone*3.86).r;
        vec3 rock=texture2D(map,uvStone).rgb;
        float mineral=dot(rock,vec3(.38,.49,.13));
        float ash=texture2D(map,uvStone*.36+vec2(.17,.64)).r;
        float edge=1.-smoothstep(.1,.77,q.y);
        float shadeLine=1.-smoothstep(.0,.115,abs(q.y-.413));
        float eaves=smoothstep(1.68,1.96,q.y)*(1.-smoothstep(1.99,2.075,q.y));
        float pits=clamp((.29+mineral*3.1)*(.66+grit*1.28),.19,1.25);
        float crust=smoothstep(.284,.464,ash*.59+mineral*.21+grit*.29+.112*edge);
        vec3 grain=mix(vec3(1.,.972,.932),vec3(.54,.586,.29),crust);
        float splashes=1.-smoothstep(.11,.52,q.y+.48*(grit-.21));
        grain=mix(grain,vec3(.58,.53,.39),splashes*.54);
        diffuseColor.rgb*=grain*pits*(1.-.19*edge-.22*shadeLine)*(1.-.45*eaves);
      `).replace('#include <normal_fragment_maps>',`
        // On the shaded roof a steep sampled normal must not catch light
        // through the solid cap. Retain the relief on the exposed faces.
        vec3 flatFace=normal;
        #include <normal_fragment_maps>
        vec3 sunward=mat3(viewMatrix)*stoneSun;
        normal=normalize(mix(flatFace,normal,.14+.86*smoothstep(-.04,.31,dot(flatFace,sunward))));
      `);
  };
  return mat;
}

function agedBronze(stone){
  const mat=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,map:stone.cliff.map,
    normalMap:stone.cliff.normalMap,normalScale:new T.Vector2(.135,.135),roughness:.56,metalness:.62});
  mat.onBeforeCompile=sh=>{
    sh.fragmentShader=sh.fragmentShader.replace('#include <map_fragment>',`
      float grains=texture2D(map,vMapUv*2.43).r;
      float verdigris=1.-smoothstep(.105,.185,.62*texture2D(map,vMapUv).r+.38*grains);
      diffuseColor.rgb*=mix(vec3(.86+.77*grains),vec3(.19,.56,.57),verdigris);
    `).replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      roughnessFactor=clamp(roughnessFactor+.28*verdigris+.27*(grains-.21),.41,.95);
    `);
  };
  return mat;
}

// Draw the groove, the scattered light and the gilded rim into separate
// channels of a single mipmapped engraving. Its UVs follow the inset slate.
function engraving(){
  const canvas=document.createElement('canvas');
  canvas.width=512;canvas.height=1024;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='black';ctx.fillRect(0,0,512,1024);
  ctx.setTransform(512,0,0,-512,256,1024);
  ctx.lineCap='round';ctx.lineJoin='round';
  const lines=new Path2D(),gold=new Path2D();
  const path=(p,...xy)=>{p.moveTo(...xy[0]);for(const point of xy.slice(1))p.lineTo(...point)};
  const circle=(p,x,y,r)=>{p.moveTo(x+r,y);p.arc(x,y,r,0,tau)};
  const diamond=(p,x,y,w,h)=>path(p,[x,y+h],[x+w,y],[x,y-h],[x-w,y],[x,y+h]);
  for(const side of [-1,1]){
    path(gold,[side*.376,.13],[side*.376,1.41],[side*.302,1.56],[0,1.82]);
    path(gold,[side*.328,.16],[side*.328,.89],[side*.236,1.02]);
    path(lines,[side*.274,.35],[side*.274,.76],[side*.115,.92],[side*.115,1.03]);
    for(const y of [.25,.54,.83])path(lines,[side*.217,y+.072],[side*.115,y],[side*.115,y-.062]);
    path(gold,[side*.21,1.55],[0,1.76]);
    diamond(gold,side*.28,.214,.036,.06);
  }
  path(lines,[0,.08],[0,.2],[.068,.31],[0,.42],[-.068,.31],[0,.2]);
  path(lines,[0,.42],[0,.89],[.078,.79],[0,.69],[-.078,.79],[0,.89],[0,.99]);
  diamond(lines,0,.555,.081,.085);
  const point=(a,r)=>[r*sin(a),1.269+r*cos(a)];
  for(const r of [.231,.336])circle(gold,0,1.269,r);
  for(let i=0;i<48;i++){
    const a=i*tau/48;
    path(gold,point(a,.326),point(a,i%6===0?.27:.305));
  }
  circle(lines,0,1.269,.251);
  circle(lines,0,1.269,.055);
  for(let i=0;i<8;i++){
    const a=i*tau/8;
    path(i%2?gold:lines,point(a-.34,.092),point(a,i%2?.158:.212),point(a+.34,.092));
  }
  // The road runs north. The long compass needle aims north-east at the orrery.
  const bearing=Math.atan2(241-waystone.x,462-waystone.d);
  path(lines,point(bearing,.075),point(bearing,.402));
  path(lines,point(bearing-.16,.282),point(bearing,.402),point(bearing+.16,.282));
  diamond(lines,0,1.71,.039,.069);
  ctx.globalCompositeOperation='lighter';
  function stroke(p,width,color,blur=0){
    ctx.lineWidth=width;ctx.strokeStyle=color;ctx.filter=blur?'blur('+blur+'px)':'none';ctx.stroke(p);
  }
  stroke(lines,.034,'#007500',10);stroke(lines,.018,'#006600',3);
  stroke(lines,.012,'#f00');stroke(gold,.007,'#00f');
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.NoColorSpace;map.anisotropy=8;
  return map;
}

function tablet(scene,p,time,charge,rock){
  const profile=[[-.43,.54],[.43,.54],[.43,1.95],[.338,2.12],[0,2.416],[-.338,2.12],[-.43,1.95]];
  const panel=new Batch();
  panel.face(profile.map(([x,y])=>p(x,y,-.366)),0xffffff);
  panel.uv=profile.flatMap(([x,y])=>[x+.5,(y-.52)*.5]);
  const mat=new T.ShaderMaterial({
    uniforms:{time,charge,etch:{value:engraving()},rock:{value:rock}},
    vertexShader:`
      varying vec2 st;
      void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
    `,
    fragmentShader:`
      varying vec2 st;
      uniform sampler2D etch,rock;
      uniform float charge,time;
      void main(){
        vec2 grainUv=st*vec2(1.2,2.4);
        vec3 chips=texture2D(rock,grainUv*3.4).rgb;
        vec2 carved=st+.0027*(chips.rg-vec2(.21,.14));
        vec3 groove=texture2D(etch,carved).rgb;
        vec3 mineral=texture2D(rock,grainUv).rgb;
        float pit=dot(mineral,vec3(.24,.6,.16));
        vec3 slate=vec3(.066,.085,.086)*(.26+pit*3.85)*(.53+chips.r*1.85);
        float edge=abs(st.x-.5);
        slate*=.56+.44*smoothstep(.0,.08,min(.43-edge,st.y));
        float wear=clamp(.14+pit*2.5+chips.r*.86,.29,.98);
        vec3 shoulder=texture2D(etch,carved+vec2(.003,.0016)).rgb;
        vec3 cut=texture2D(etch,carved-vec2(.003,.0016)).rgb;
        slate+=vec3(.068,.064,.05)*(shoulder.r+shoulder.b-.62*(cut.r+cut.b));
        vec3 col=mix(max(slate,vec3(.004)),vec3(.48,.254,.083)*(.14+pit*3.1),groove.b*wear);
        col=mix(col,vec3(.006,.012,.015),groove.r);
        float sweep=st.y*.86+.17*(st.x-.5)*smoothstep(.5,.7,st.y);
        float light=smoothstep(sweep-.02,sweep+.15,charge*1.13-.036);
        float beat=1.+.085*sin(3.2*time-10.*st.y);
        vec3 radiance=vec3(.082,1.56,1.86)*groove.r+vec3(.014,.29,.32)*groove.g;
        col+=radiance*light*beat*(.32+.68*wear)+vec3(.16,.073,.018)*light*groove.b*wear;
        gl_FragColor=vec4(col,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
  panel.mesh(mat,scene,false).name='Waystone compass';
}

export function oldRoad(scene,stone,light,time,assets){
  const {x,d,angle}=waystone,y=soil(x,d),p=frame(x,y,d,angle);
  const rubble=new Batch(1.85),body=new Batch(.84),trim=new Batch(.52);
  const verge=stoneFoot(scene,assets,light);
  paving(rubble);rubble.mesh(stone.cliff,scene,false).name='Worn causeway';
  // Chamfered limestone courses, a slate recess and two narrow fluted jambs.
  const ash=0xa1947f,lightStone=0xc5b9a2,old=0x766c58,brass=0xc08e45,bronze=0x826444;
  const course=(lo,hi,w,l,W,L,tint)=>{
    const ring=(w,l,h)=>[[-.79,-1],[.79,-1],[1,-.69],[1,.69],[.79,1],[-.79,1],[-1,.69],[-1,-.69]].map(([a,b])=>p(a*w,h,b*l));
    const lower=ring(w,l,lo),upper=ring(W,L,hi);
    for(let i=0;i<8;i++){
      const j=(i+1)%8;body.quad(lower[i],lower[j],upper[j],upper[i],shade(tint,.95+.06*sin(3*i)));
    }
    body.face(upper,tint);
  };
  course(-.3,.18,.86,.59,.83,.57,ash);
  course(.18,.29,.83,.57,.72,.48,ash);
  course(.29,.4,.72,.48,.71,.48,old);
  course(.4,.46,.77,.5,.77,.5,lightStone);
  course(.46,.54,.77,.5,.66,.4,ash);
  // Recess the joints behind four separate dressed courses. Keep the
  // back of the stone framed, with deeper reveals under the cap.
  body.box(p,0,.524,0,1.16,1.481,.604,0x463d32);
  const beds=[.54,.874,1.224,1.591,1.992];
  for(let i=0;i<beds.length-1;i++){
    const lo=beds[i]+.003,hi=beds[i+1]-.004,w=.623+.007*sin(i*16.81);
    const tone=shade(ash,[.83,1,.91,1.05][i]);
    course(lo,lo+.018,w-.018,.326,w,.347,tone);
    course(lo+.018,hi-.024,w,.347,w,.347,tone);
    course(hi-.024,hi,w,.347,w-.021,.327,tone);
  }
  body.solid(p,[[-.624,1.986],[.624,1.986],[.502,2.235],[0,2.69],[-.502,2.235]],.7,ash);
  body.solid(p,[[-.47,.535],[.47,.535],[.47,1.96],[.36,2.153],[0,2.48],[-.36,2.153],[-.47,1.96]],.713,0x655e50);
  for(const s of [-1,1]){
    const col=(a,b,c=0)=>p(.556*s+a,b,-.355+c);
    body.lathe(col,[[.112,.52],[.11,.602],[.075,.668],[.068,1.838],[.092,1.901],[.112,1.92],[.112,1.985]],9,lightStone);
    for(const h of [.64,1.87])trim.lathe(col,[[.087,h-.023],[.089,h],[.084,h+.015]],12,brass);
    for(const side of [-1,1]){
      const roof=(u,h)=>p(s*u,h,side*.365);
      const knots=[[.6,1.95],[.468,2.223],[0,2.644]];
      for(let i=1;i<knots.length;i++)body.rod(roof(...knots[i-1]),roof(...knots[i]),.077,lightStone,7);
      const line=[[.437,.555],[.437,1.947],[.345,2.125],[0,2.432]];
      for(let i=1;i<line.length;i++)trim.rod(roof(...line[i-1]),roof(...line[i]),.017,brass,6);
    }
    // Miter the two pitches at the shoulder. Each solid has a convex
    // cross-section, so neither the soffit nor the ridge has an open seam.
    const lower=[[s*.658,1.933],[s*.451,2.184],[0,2.599]];
    const joint=[[s*.728,2.003],[s*.574,2.315],[0,2.799]];
    const upper=[[s*.758,2.027],[s*.601,2.35],[0,2.847]];
    for(let i=0;i<2;i++){
      body.solid(p,[lower[i],lower[i+1],joint[i+1],joint[i]],.854,lightStone);
      body.solid(p,[joint[i],joint[i+1],upper[i+1],upper[i]],.88,old);
    }
    // Each side has carved lozenges with a bevel, a sunken bed and an
    // oxidised bronze boss. No freestanding bars above the stone.
    for(let i=0;i<beds.length-1;i++){
      const h=(beds[i]+beds[i+1])*.5,w=.623+.007*sin(i*16.81);
      const ring=(r,l)=>Array.from({length:4},(_,k)=>p(s*(w+l),h+cos(k*tau/4)*.146*r,sin(k*tau/4)*.148*r));
      const loops=[ring(1.05,-.004),ring(.94,.024),ring(.76,.026),ring(.64,.002)];
      for(let j=0;j<3;j++)for(let k=0;k<4;k++){
        const a=loops[j],b=loops[j+1],n=(k+1)%4;
        body.quad(a[k],a[n],b[n],b[k],[ash,lightStone,old][j]);
      }
      body.face(loops[3],0x625748);
      const side=(a,b,z)=>p(s*(w+b),h+a,z);
      trim.lathe(side,[[.039,.003],[.032,.013],[.013,.021],[0,.023]],8,bronze);
    }
  }
  // A small armillary finial repeats the silhouette of the academy's great rings.
  trim.lathe(p,[[.122,2.697],[.125,2.81],[.056,2.891],[.025,2.962],[.018,3.391],[0,3.52]],10,bronze);
  for(const tilt of [0,1.04,-.95]){
    const coord=a=>p(.232*cos(a),3.125+.232*sin(a)*cos(tilt),.232*sin(a)*sin(tilt));
    for(let i=0;i<36;i++)trim.rod(coord(i*tau/36),coord((i+1)*tau/36),tilt?.011:.017,brass,6);
  }
  trim.lathe(p,[[0,2.994],[.085,3.125],[0,3.256]],8,0xf0bd63);
  body.mesh(limestone(stone,new T.Vector3(x,y,-d)),scene,false).name='Milestone';
  trim.mesh(agedBronze(stone),scene,false).name='Waystone brass';
  light.branch(p(0,.15),p(0,2.54),.55);light.shade(p(0,.19),1.5,.93);
  const charge={value:0};
  tablet(scene,p,time,charge,stone.cliff.map);
  return (feet,dt)=>{
    verge(feet);
    const r=Math.hypot(feet.x-x,feet.z+d);
    // Hysteresis at the edge of the activation area keeps the light stable.
    if(r>=20)charge.value=0;
    else if(r<14)charge.value=Math.min(1,charge.value+dt/1.65);
    else if(r>16)charge.value=Math.max(0,charge.value-dt/1.1);
  };
}
