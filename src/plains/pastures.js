import * as T from 'three';
import {Batch,tau} from '../pass/masonry.js';
import {haystack} from './farm.js';
import {pastureShader} from './daylight.js';
import {soil,center} from './land.js';
import {noise} from '../pass/valley.js';

// Survey coordinates are east and north, in metres. Leave an uncut headland
// beside the stone walls and an open strip along the whole playable road.
const grain=[
  [[-111,153],[-86,161],[-80,164],[-85,180],[-100,189],[-122,185],[-120,170]],
  [[-53,149],[-40,173],[-33,182],[-15,173],[-17,155],[-26,143],[-42,146]],
  [[-146,191],[-117,196],[-107,208],[-112,223],[-143,231],[-163,220]],
  [[-47,205],[-39,222],[-32,235],[-18,228],[-8,214],[-13,208],[-32,191]],
  [[28,213],[45,207],[63,218],[57,226],[42,231],[30,239],[21,233]],
  [[66,130],[96,135],[102,152],[92,167],[63,165],[46,147]],
  [[-194,97],[-165,81],[-132,95],[-131,116],[-155,129],[-186,121]]
];
const hay=[
  [[-65,256],[-49,252],[-39,247],[-37,252],[-41,265],[-48,279],[-56,290],[-67,286],[-79,283],[-74,273]],
  [[-86,186],[-60,208],[-56,224],[-71,236],[-90,228],[-101,205]],
  [[-137,141],[-117,147],[-128,180],[-154,177],[-161,153]],
  [[-49,114],[-21,130],[-24,141],[-52,143],[-69,126],[-60,112]],
  [[24,152],[49,166],[73,173],[57,193],[34,188],[24,176]],
  [[7,269],[33,247],[58,241],[66,263],[49,276],[24,284],[9,280]],
  [[-230,139],[-187,133],[-177,162],[-198,187],[-233,179]]
];
const pasture=[
  [[-80,162],[-58,151],[-40,181],[-50,202],[-70,189],[-81,179]],
  [[-54,213],[-39,237],[-47,244],[-67,249],[-75,241],[-56,227]],
  [[-106,233],[-80,238],[-70,251],[-86,279],[-115,265],[-121,243]],
  [[-164,232],[-130,231],[-118,251],[-130,266],[-173,258]],
  [[22,194],[46,197],[59,205],[33,205],[25,216],[23,238],[8,253],[-1,251],[13,229]],
  [[-36,244],[-20,236],[-14,246],[-24,261],[-36,272],[-34,253]]
];

// A single filtered map for the ground and the folded grass tufts. The
// splines only describe land use. All heights still come from soil().
export function fieldMap(){
  const canvas=document.createElement('canvas');
  canvas.width=1536;canvas.height=1024;
  const ctx=canvas.getContext('2d',{alpha:false});
  ctx.scale(4,4);ctx.translate(240,-56);
  for(const [plots,color] of [[pasture,'#0000ff'],[hay,'#00ff00'],[grain,'#ff0000']]){
    ctx.fillStyle=color;
    for(const path of plots){
      const end=(a,b)=>[a[0]*.84+b[0]*.16,a[1]*.84+b[1]*.16];
      ctx.beginPath();ctx.moveTo(...end(path[0],path.at(-1)));
      path.forEach((p,i)=>{
        const q=path[(i+1)%path.length];
        ctx.quadraticCurveTo(...p,...end(p,q));ctx.lineTo(...end(q,p));
      });
      ctx.fill();
    }
  }
  const soft=document.createElement('canvas');
  soft.width=canvas.width;soft.height=canvas.height;
  const edges=soft.getContext('2d',{alpha:false});
  edges.filter='blur(3px)';edges.drawImage(canvas,0,0);
  const map=new T.CanvasTexture(soft);
  map.flipY=false;map.anisotropy=4;
  return {value:map};
}
export const plotShader=`
  uniform sampler2D parcels;
  vec3 fieldUse(vec2 p,float fringe){
    vec2 at=vec2(p.x,-p.y);
    at+=vec2(fringe-.5,patchValue(at*.54)-.5)*1.48;
    vec2 uv=(at+vec2(240.,-56.))/vec2(384.,256.);
    return texture2D(parcels,uv).rgb;
  }
  vec3 fieldColor(vec3 turf,vec3 use,float dry,float heads,float row){
    vec3 ripe=mix(vec3(.213,.125,.019),vec3(.657,.442,.102),.12+.49*dry+.39*heads);
    vec3 cut=mix(vec3(.145,.186,.034),vec3(.449,.357,.084),.07+.34*dry+.59*heads);
    vec3 fresh=mix(vec3(.044,.106,.034),vec3(.156,.233,.067),.49*dry+.51*heads);
    vec3 tint=ripe*use.r*(.90+.2*row)+cut*use.g*(.77+.44*row)+fresh*use.b;
    return turf*(1.-dot(use,vec3(.95,.87,.77)))+tint*.89;
  }
`;

// Keep the same woven stacks as at the mill. These stand outside the walking
// corridor. The soft projected shadows also work beyond the sun camera.
export function harvest(scene,stone,light,pasture,time){
  let seed=184071;
  const draw=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const straw=new Batch(.58);
  for(const [x,d,r] of [
    [-62,276,1.28],[-65.1,274.6,.91],[-54,261,1.16],[-47.8,263,.82],[-72,281,.73],
    [-74,213,1.47],[-78,215,1.13],[-87,206,1.02],[36,261,1.39],[40,259,1.07],
    [-124,160,1.36],[-128,157,1.09],[-37,133,1.22],[42,173,1.3]
  ]){
    haystack(straw,x,d,r,draw,true);
    const y=soil(x,d);
    for(let k=0;k<6;k++)light.shade([x,y+.26*k*r,d],(1.8-.115*k)*r,.95);
  }
  straw.mesh(stone.carving,scene,false).name='Hay meadows';

  // Flower heads, low leaves and oats share one small, mipmapped atlas.
  // Two crossing, bowed sprays per root keep the clumps readable from above.
  const canvas=document.createElement('canvas');
  canvas.width=768;canvas.height=256;
  const ctx=canvas.getContext('2d');
  for(let k=0;k<3;k++)for(let i=0;i<100;i++){
    const x=256*k+39+draw()*163,tip=x+19+draw()*29-18;
    const y=238-(69+draw()*144)*(1-.54*Math.abs(x-128-256*k)/96);
    ctx.strokeStyle=draw()<.5?'#7b882c':'#b0a251';ctx.lineWidth=1.6;
    ctx.beginPath();ctx.moveTo(x,256);ctx.quadraticCurveTo(x-3,y+47,tip,y);ctx.stroke();
    if(i%3!==0)continue;
    ctx.fillStyle=[i%2?'#ffebb2':'#f7d178',i%2?'#afa0fa':'#9473de','#fff6e1'][k];
    ctx.beginPath();ctx.ellipse(tip+3,y,k===2?5:3.7,k===0?14:k===1?11:4.3,.42,0,tau);ctx.fill();
  }
  // Avoid averaging black transparent pixels into the tiny distant blooms.
  // Store premultiplied colour for mip generation, then recover it below.
  const spray=new T.CanvasTexture(canvas);
  spray.anisotropy=4;spray.premultiplyAlpha=true;
  const m=new T.ShaderMaterial({
    side:T.DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true,
    uniforms:{spray:{value:spray},pasture,time},
    vertexShader:pastureShader+`
      attribute vec4 root;
      attribute vec2 orientation;
      uniform float time;
      centroid varying vec2 st;
      centroid varying vec3 sunlit;
      varying float air;
      void main(){
        float distanceToEye=distance(cameraPosition,root.xyz);
        float t=uv.y,angle=orientation.x+position.z;
        // Hand over to the existing individual petals at walking distance.
        float scale=root.w*smoothstep(13.,30.,distanceToEye)*(1.-smoothstep(94.,159.,distanceToEye));
        vec3 p=root.xyz;
        vec2 axis=vec2(cos(angle),sin(angle));
        p.xz+=scale*(axis*position.x+vec2(-axis.y,axis.x)*(.39*t*t+.17*abs(position.x)));
        float gust=sin(p.x*.94+p.z*.63-1.88*time+.56*sin(p.z*.67+time));
        p.x+=scale*t*t*(.13+.11*gust);
        p.y+=scale*t-.056;
        st=vec2((orientation.y+uv.x)/3.,uv.y);
        sunlit=fieldLight(root.xyz)*(.35+.94*t);
        air=1.-exp(-.00166*max(0.,distanceToEye-38.));
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      uniform sampler2D spray;
      centroid varying vec2 st;
      centroid varying vec3 sunlit;
      varying float air;
      void main(){
        vec4 plant=texture2D(spray,st,.05);
        vec3 petal=plant.rgb/max(plant.a,.02);
        vec3 color=petal*petal*sunlit;
        gl_FragColor=vec4(mix(color,vec3(.257,.353,.456),air),plant.a*.76);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const geo=new T.InstancedBufferGeometry(),verts=[],uv=[],ids=[],roots=[],orientation=[];
  for(const angle of [0,1.57]){
    const n=verts.length/3;
    for(let j=0;j<3;j++)for(const s of [-1,1]){
      verts.push(s*.69,j*.5,angle);uv.push(.5+s*.5,j*.5);
    }
    for(const i of [0,2])ids.push(n+i,n+i+1,n+i+2,n+i+2,n+i+1,n+i+3);
  }
  function clump(x,d,kind,h){
    roots.push(x,soil(x,d),-d,h*(.62+.64*draw()));
    orientation.push(draw()*tau,kind);
  }
  // Follow the cart road, thinning into separate colonies between bends.
  for(let i=0;i<223;i++){
    const d=137+draw()*146,x=center(d)+(i%2?1:-1)*(2.3+draw()**2*6.3);
    const kind=draw()<.51?0:draw()<.59?1:2;
    for(let j=0;j<22;j++){
      const D=d+draw()*6-3,X=x+draw()*2.3-1.15+Math.sin(.63*D);
      if(Math.abs(X-center(D))<1.84||D>279||Math.hypot(X-6.35,D-202.5)<3.2)continue;
      clump(X,D,kind,.5+.27*noise(D*.35,X*.31));
    }
  }
  for(const [x,d,u,v,w] of [
    [-42,246,-23,8,2.3],[-68,256,-13,24,2.4],[-79,285,26,9,3.8],
    [-55,286,15,-26,3.2],[-52,294,2,10,2.1],[-33,238,-18,-29,2.3],
    [-73,239,29,-9,2.7],[-91,243,-22,14,4.8],[0,275,27,-28,3.4],
    [-10,279,24,10,4.3],[-36,255,15,-16,3.3],[-22,220,14,-20,2.8],
    [-40,239,15,-7,2.5],[28,240,17,-10,2.4],[-64,216,-22,14,3.1]
  ]){
    for(let i=0;i<39;i++){
      const t=draw(),a=x+u*t+Math.sin(7*t),b=d+v*t+Math.cos(9*t);
      const kind=draw()<.47?0:draw()<.58?1:2;
      for(let j=0;j<20;j++){
        const X=a+w*(draw()+draw()-1),D=b+w*(draw()+draw()-1);
        clump(X,D,kind,.47+.25*noise(X*.33,D*.31));
      }
    }
  }
  geo.setIndex(ids);geo.setAttribute('position',new T.Float32BufferAttribute(verts,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setAttribute('root',new T.InstancedBufferAttribute(new Float32Array(roots),4));
  geo.setAttribute('orientation',new T.InstancedBufferAttribute(new Float32Array(orientation),2));
  geo.instanceCount=roots.length/4;
  const bounds=new T.Box3().setFromBufferAttribute(geo.attributes.root);
  geo.boundingSphere=bounds.getBoundingSphere(new T.Sphere());geo.boundingSphere.radius+=2;
  const flowers=new T.Mesh(geo,m);flowers.name='Field margins';flowers.renderOrder=1;scene.add(flowers);
}
