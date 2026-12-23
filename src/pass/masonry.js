import * as T from 'three';
import {morningSun} from './light.js';
import rock from './maps/rock_face_03_diff_1k.jpg';
import rockN from './maps/rock_face_03_nor_gl_1k.jpg';
import stone from './maps/rock_wall_13_diff_1k.jpg';
import stoneN from './maps/rock_wall_13_nor_gl_1k.jpg';
import blocks from './maps/stone_floor_diff_1k.jpg';
import blocksN from './maps/stone_floor_nor_gl_1k.jpg';

let seed = 4721;
export const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
export const range = (lo, hi) => lo + rand() * (hi - lo);
export const tau = 2 * Math.PI, {sin, cos, sqrt, abs, max, min, hypot} = Math;
export const blend = (a,b,k) => a+(b-a)*k;
export const shade = (hex, gain=1) => new T.Color(hex).multiplyScalar(gain);
export const gold = 0xd7ab62, pale = 0xe9dcc6, trim = 0xbaac93, dark = 0x233343, slate = 0x457075;

// All builders use east, elevation, north. Turn north into -Z only at the mesh boundary.
export function frame(x,y,d,angle=0) {
  const u=cos(angle), v=sin(angle);
  return (a,b,c=0)=>[x+a*u-c*v,y+b,d+a*v+c*u];
}
export const offset = (p,x,y,d=0) => (a,b,c=0)=>p(a+x,b+y,c+d);
const color = new T.Color();
export class Batch {
  constructor(tile=1) {
    this.tile=tile;
    this.pos=[]; this.rgb=[]; this.uv=[]; this.idx=[];
  }
  face(points,tint,colors) {
    const [a,b,c]=points, base=this.pos.length/3;
    const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2];
    const nx=abs(uy*vz-uz*vy),ny=abs(uz*vx-ux*vz),nz=abs(ux*vy-uy*vx);
    const flat=ny>max(nx,nz), alongX=nx>nz;
    color.set(tint);
    for(let i=0;i<points.length;i++){
      const [x,y,d]=points[i];
      this.pos.push(x,y,-d);
      if(colors) color.set(colors[i]);
      this.rgb.push(color.r,color.g,color.b);
      this.uv.push((!flat && alongX ? d:x)/this.tile, (flat ? d:y)/this.tile);
      if(i>=2) this.idx.push(base,base+i-1,base+i);
    }
  }
  quad(a,b,c,d,tint) {this.face([a,b,c,d],tint)}
  // Extruded masonry, including the exposed top and both reveals.
  solid(p,xy,depth,tint,z=0,openEdge=-1) {
    const front=xy.map(([x,y])=>p(x,y,z-depth/2)), back=xy.map(([x,y])=>p(x,y,z+depth/2));
    this.face(front,tint); this.face([...back].reverse(),tint);
    for(let i=0;i<xy.length;i++) {
      if(i===openEdge)continue;
      const j=(i+1)%xy.length;
      this.quad(front[i],back[i],back[j],front[j],tint);
    }
  }
  box(p,x,y,z,w,h,l,tint) {
    const a=x-w/2,b=x+w/2,k=y+h;
    this.solid(p,[[a,y],[b,y],[b,k],[a,k]],l,tint,z);
  }
  lathe(p,rings,n,tint,turn=0) {
    let last;
    for(const [r,y,paint] of rings) {
      const next=Array.from({length:n},(_,i)=>p(r*sin(turn+i*tau/n),y,r*cos(turn+i*tau/n)));
      if(last) for(let i=0;i<n;i++){
        const j=(i+1)%n;
        this.quad(last[i],last[j],next[j],next[i],paint??tint);
      }
      last=next;
    }
  }
  rod(a,b,r,col,n=5,r2=r) {
    const diff=new T.Vector3().fromArray(b).sub(new T.Vector3().fromArray(a)).normalize();
    const u=new T.Vector3(0,1,0);
    if(abs(diff.y)>.95) u.set(1,0,0);
    u.cross(diff).normalize();
    const v=new T.Vector3().crossVectors(u,diff);
    const pt=(c,r,i)=>new T.Vector3().fromArray(c).addScaledVector(u,r*cos(i*tau/n)).addScaledVector(v,r*sin(i*tau/n)).toArray();
    let lo=pt(a,r,0),hi=pt(b,r2,0);
    for(let i=1;i<=n;i++){
      const l=pt(a,r,i),h=pt(b,r2,i);
      this.quad(lo,l,h,hi,col);lo=l;hi=h;
    }
  }
  mesh(material,scene,shadow=true) {
    const g=new T.BufferGeometry();
    for(const [name,arr,size] of [['position',this.pos,3],['color',this.rgb,3],['uv',this.uv,2]])g.setAttribute(name,new T.Float32BufferAttribute(arr,size));
    g.setIndex(this.idx);g.computeVertexNormals();g.computeBoundingSphere();
    const mesh=new T.Mesh(g,material);
    mesh.castShadow=shadow; mesh.receiveShadow=true;
    scene.add(mesh);
    this.pos=this.rgb=this.uv=this.idx=null;
    return mesh;
  }
}

export function landscapeMaterial(options={},grain=0,kind='detail') {
  const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,...options});
  mat.onBeforeCompile = shader => {
    shader.uniforms.sunDirection={value:morningSun};
    shader.vertexShader='varying vec3 passWorld;\n'+shader.vertexShader.replace('#include <project_vertex>',
      'passWorld=(modelMatrix*vec4(transformed,1.)).xyz;\n#include <project_vertex>');
    shader.fragmentShader=`
      varying vec3 passWorld;
      uniform vec3 sunDirection;
      float stoneHash(vec2 p){
        vec3 q=fract(p.xyx*vec3(.1031,.103,.0973));
        q+=dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
      }
      float stain(vec2 p){
        vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        float noise=mix(mix(stoneHash(i),stoneHash(i+vec2(1,0)),f.x),
          mix(stoneHash(i+vec2(0,1)),stoneHash(i+vec2(1,1)),f.x),f.y);
        // Unresolved pits and mortar should integrate to their mean, not
        // change from dark to bright with every fraction of a camera pixel.
        vec2 footprint=fwidth(p);
        return mix(noise,.5,smoothstep(.48,1.85,max(footprint.x,footprint.y)));
      }
    `+shader.fragmentShader
      .replace('#include <map_fragment>',kind==='carving' ? `
        float mineral=dot(texture2D(map,vMapUv).rgb,vec3(.25,.6,.15));
        diffuseColor.rgb*=clamp(.73+1.66*mineral,.76,1.23);
      ` : grain ? `
        vec3 t = texture2D(map,vMapUv).rgb;
        float v = dot(t,vec3(.25,.6,.15));
        diffuseColor.rgb *= clamp(pow(v * ${grain.toFixed(2)},${grain>10?'.39':'.76'}),.19,1.89);
      ` : '#include <map_fragment>')
      .replace('#include <color_fragment>',`
        #include <color_fragment>
        vec2 bed=vec2(passWorld.x+.79*passWorld.z,passWorld.y-.085*passWorld.z);
        ${kind==='carving'||kind==='ashlar' ? `
          // Use the dominant face projection on the deck and the soffits too.
          bed=vMapUv*${kind==='ashlar'?'vec2(9.8,5.6)':'vec2(2.4)'};
        ` : ''}
        float runoff=stain(bed*vec2(.81,.103))*.5+stain(bed*vec2(3.,.32))*.3+stain(bed*.15)*.2;
        ${kind==='ashlar'||kind==='carving' ? `
          float grit=stain(bed*4.9);
          float pits=stain(bed*32.7);
          float weather=stain(bed*.39)*.31+runoff*.39+grit*.18+stain(bed*14.)*.12;
          float moss=smoothstep(.586,.74,weather+.066*pits);
          diffuseColor.rgb*=.32+.65*runoff+.35*grit+.23*pits;
          diffuseColor.rgb*=mix(vec3(1.),vec3(.45,.49,.24),moss);
          diffuseColor.rgb*=1.-.34*(1.-smoothstep(-24.,-4.,passWorld.y));
          float damp=(1.-smoothstep(-8.2,-5.5,passWorld.y))*(1.-smoothstep(51.,59.,-passWorld.z));
          diffuseColor.rgb*=1.-damp*(.18+.37*grit);
        ` : ''}
        ${kind==='wall' || kind==='detail' ? `
          float mortar=stain(bed*3.4);
          diffuseColor.rgb*=.38+.82*runoff+.29*mortar;
          diffuseColor.rgb*=mix(vec3(1.),vec3(.46,.522,.292),smoothstep(.54,.84,runoff*.74+mortar*.26));
          ${kind==='wall' ? `
            float lichen=stain(bed*1.72)*.32+stain(bed*.66)*.37+stain(bed*13.)*.18+.13*stain(bed*42.);
            diffuseColor.rgb*=mix(vec3(1.),vec3(.39,.47,.16),smoothstep(.591,.735,lichen));
            // The passage is damp beneath the gate and along the old abutments.
            float patina=smoothstep(.49,.78,runoff+.075*mortar);
            float abutment=smoothstep(33.,95.,-passWorld.z)*(1.-smoothstep(-6.,16.,passWorld.y));
            diffuseColor.rgb*=1.-.33*abutment-.23*patina;
          ` : ''}
        ` : ''}
        ${kind==='cliff' ? `
          float cut=stain(bed*.28+stain(bed)*.36);
          float rubble=stain(bed*vec2(.65,1.8)+cut);
          diffuseColor.rgb*=.39+cut*.82+.57*rubble;
          diffuseColor.rgb*=mix(vec3(.96,.96,1.),vec3(.35,.44,.24),smoothstep(.48,.74,runoff*.6+cut*.4));
        ` : ''}
      `)
      .replace('#include <opaque_fragment>',`
        vec2 cloud=passWorld.xz-passWorld.y*sunDirection.xz/sunDirection.y;
        float gap=stain(cloud*.016)*.66+stain(cloud*.055)*.24+stain(cloud*.15)*.1;
        float opening=smoothstep(.33,.68,gap);
        outgoingLight*=mix(.73,1.19,opening);
        float shelter=smoothstep(-1.75,2.45,passWorld.z+.36*passWorld.x);
        outgoingLight*=1.-shelter*(.49+.25*stain(passWorld.xz*1.41));
        ${kind==='detail'||kind==='carving' ? `
          if(vColor.r>.99 && vColor.g>.33 && vColor.g<.7 && vColor.b<.26)
            outgoingLight+=vec3(.38,.16,.032);
        ` : ''}
        #include <opaque_fragment>
      `)
      .replace('#include <fog_fragment>',`
        float dist = distance(cameraPosition,passWorld);
        float heightFade=smoothstep(14.,155.,passWorld.y);
        float depth=1.-exp(-.00114*max(0.,dist-16.)*(1.-.56*heightFade));
        float sea = (1.-smoothstep(-112.,-4.,passWorld.y+stain(passWorld.xz*.047)*14.))*smoothstep(12.,128.,dist);
        vec3 haze=mix(vec3(.153,.237,.368),vec3(.34,.442,.59),heightFade);
        float lowMist=(1.-smoothstep(15.,86.,passWorld.y+23.*stain(passWorld.xz*.029)))
          *smoothstep(310.,630.,dist);
        haze+=vec3(.103,.116,.126)*lowMist;
        gl_FragColor.rgb=mix(gl_FragColor.rgb,haze,1.-(1.-depth)*(1.-.72*sea)*(1.-.29*lowMist));
      `);
  };
  mat.customProgramCacheKey=()=>kind+grain;
  return mat;
}

export async function materials() {
  const loader=new T.TextureLoader();
  const load=async (file,normal=false)=>{
    const t=await loader.loadAsync(file);
    if(!normal) t.colorSpace=T.SRGBColorSpace;
    t.wrapS=t.wrapT=T.RepeatWrapping; t.anisotropy=8;
    return t;
  };
  const pair=async (file,norm,gain,relief,kind)=>{
    const [map,normalMap]=await Promise.all([load(file),load(norm,true)]);
    return landscapeMaterial({map,normalMap,normalScale:new T.Vector2(relief,relief)},gain,kind);
  };
  const [cliff,wall,ashlar]=await Promise.all([pair(rock,rockN,6.18,1.16,'cliff'),pair(stone,stoneN,13,.96,'wall'),
    pair(blocks,blocksN,8.2,.63,'ashlar')]);
  for(const t of [ashlar.map,ashlar.normalMap])t.repeat.y=1.75;
  return {cliff,wall,ashlar,carving:landscapeMaterial({map:cliff.map},0,'carving'),plain:landscapeMaterial()};
}

// A pointed arch made of two circular arcs. The soffit, voussoirs and wall above
// share the same curve so there is an actual view through every open bay.
export function arch(m,p,r,rise,top,thick,col,lip=.14*r,n=8,openTop=false) {
  const profile=x=>sqrt(max(0,1-((x+.38)/1.38)**2))/sqrt(1-(.38/1.38)**2);
  for(const side of (openTop?[-1]:[-1,1])){
    for(let i=0;i<n;i++){
      const u=sin(i/n*Math.PI/2),v=sin((i+1)/n*Math.PI/2);
      const a=profile(u),b=profile(v),x=side*u*r,X=side*v*r;
      // The projecting voussoir already spans the entire soffit. A second
      // surface here would flicker against it from inside the arch.
      if(!openTop)m.solid(p,[[x,a*rise],[X,b*rise],[X,top],[x,top]],thick,col,0,0);
      const q=[[x,a*rise],[X,b*rise],[X*(1+lip/r),b*(rise+lip)],[x*(1+lip/r),a*(rise+lip)]];
      m.solid(p,q,thick+.16*lip+.045,shade(col,range(.86,1.15)));
    }
  }
}

export function lancet(m,p,w,h,col=dark,filigree=false) {
  const r=w/2,y=h-w*.78;
  m.face([p(-r,0),p(r,0),p(r,y),p(r*.78,y+.31*w),p(0,h),p(-r*.78,y+.31*w),p(-r,y)],col);
  if(filigree){
    for(const s of [-1,1]) {
      m.box(p,s*r,0,-.045,w*.093,y,.17,pale);
      m.rod(p(s*r,y,-.05),p(0,h,-.05),.061*w,trim,5);
      m.rod(p(0,y-.14*w,-.082),p(s*r*.89,y+.1*w,-.082),.028*w,trim,4);
    }
    m.box(p,0,0,-.072,w*.054,h*.9,.09,trim);
    m.box(p,0,-.12,-.09,w*1.22,.15,.24,trim);
  }
}
