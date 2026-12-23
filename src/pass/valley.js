import * as T from 'three';
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js';
import skyUrl from './maps/kloppenheim_06_puresky_2k.hdr?url';
import {conifers} from './conifers.js';
import {ridgeGlider} from './flight.js';
import {academyFalls} from './cascade.js';
import {morningSun} from './light.js';
import {Batch,frame,shade,rand,range,sin,cos,tau,blend,max,min,abs,hypot} from './masonry.js';

const hash=(x,y)=>{let k=Math.imul(x,398491317)+Math.imul(y,6542989);k=Math.imul(k^k>>>16,0x45d9f3b);return ((k^k>>>16)>>>0)/4294967296};
const ease=k=>k*k*(3-2*k);
export function noise(x,y){
  const i=Math.floor(x),j=Math.floor(y),u=ease(x-i),v=ease(y-j);
  return blend(blend(hash(i,j),hash(i+1,j),u),blend(hash(i,j+1),hash(i+1,j+1),u),v);
}
const fbm=(x,y)=>noise(x,y)*.51+noise(x*2.31,y*2.31)*.26+noise(x*4.57,y*4.57)*.15+noise(x*9.9,y*9.9)*.08;

const river=d=>-d*.52+23*sin((d-135)*.044)+4*sin(d*.079)
  +T.MathUtils.smoothstep(d,302,423)*(23+23*sin((d-333)*.038));
const riverWidth=d=>6.6+1.36*sin(d*.061)+noise(d*.1,36);
const waterLevel=d=>-29+.029*(d-140);

export async function sky(scene) {
  const tex=await new HDRLoader().loadAsync(skyUrl);
  tex.wrapS=T.RepeatWrapping;
  const dome=new T.Mesh(new T.SphereGeometry(1760,48,24),new T.ShaderMaterial({
    uniforms:{skyMap:{value:tex},sunDirection:{value:morningSun}},side:T.BackSide,depthWrite:false,
    vertexShader:`
      varying vec3 dir;
      void main(){dir=position;gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);}
    `,
    fragmentShader:`
      varying vec3 dir;uniform sampler2D skyMap;uniform vec3 sunDirection;
      float hashSky(vec2 p){
        vec3 q=fract(p.xyx*vec3(.1031,.103,.0973));
        q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);
      }
      float wisp(vec2 p){
        vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(hashSky(i),hashSky(i+vec2(1.,0.)),f.x),mix(hashSky(i+vec2(0.,1.)),hashSky(i+1.),f.x),f.y);
      }
      float cloud(vec2 p){
        float v=0.;float gain=.54;
        for(int j=0;j<6;j++){v+=gain*wisp(p);p=mat2(1.75,1.14,-1.14,1.75)*p;gain*=.48;}
        return v;
      }
      void main(){
        vec3 d=normalize(dir);
        vec2 uv=vec2(.695+atan(d.x,-d.z)*.159155,.5+asin(d.y)*.31831);
        vec3 hdr=texture2D(skyMap,uv).rgb;
        float sun=clamp(dot(d,sunDirection),0.,1.);
        vec2 plane=d.xz/(.08+max(0.,d.y));
        float bank=.79*cloud(plane*2.35+vec2(9.,13.))+.21*cloud(plane*8.2+vec2(3.,7.));
        float light=clamp(.30*dot(hdr,vec3(.29,.58,.13)),0.,1.28);
        vec3 sky=mix(vec3(.31,.505,.82),vec3(.052,.119,.265),smoothstep(.11,.59,d.y));
        float cover=smoothstep(.472,.596,bank+.22*(light-.47)-.24*(d.y-.3));
        vec3 clouds=mix(vec3(.26,.38,.56),vec3(1.57,1.46,1.38),smoothstep(.57,.91,bank+.21*light));
        vec3 base=mix(sky*(.73+.46*light),clouds,cover);
        vec3 col=mix(vec3(.59,.728,.91),base,smoothstep(.055,.284,d.y));
        col+=vec3(1.,.69,.4)*pow(sun,21.)*(.39+.64*(1.-cover));
        col+=vec3(1.,.77,.49)*pow(sun,185.)*(1.-.68*cover)*3.1;
        col+=vec3(1.,.88,.62)*pow(sun,2800.)*4.5;
        gl_FragColor=vec4(col,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }));
  dome.renderOrder=-10;dome.frustumCulled=false;scene.add(dome);
  return tex;
}

// Mountain belts are height fields. Ridged octaves sharpen the summit without
// imposing identical triangular peaks; the snow line also depends on slope.
function ridges(scene,mat){
  const rock=mat.clone();
  rock.onBeforeCompile=shader=>{
    mat.onBeforeCompile(shader);
    shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      // Broken bands of snow cling to ledges, exposing the steep rock below.
      vec2 slope=vec2(passWorld.x+passWorld.y*.51,passWorld.z*.4+passWorld.y*.54);
      float gully=stain(slope*vec2(.084,.029))*.62+stain(slope*.18)*.24+stain(slope*.43)*.14;
      float snow=smoothstep(.26,.75,vColor.r);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.077,.115,.181),
        snow*smoothstep(.47,.72,gully)*.89);
    `);
  };
  rock.customProgramCacheKey=()=>'highlands';
  for(const [r,h,base,n,steps] of [[840,237,-56,1152,66],[485,137,-66,756,37],[311,66,-77,496,23]]){
    const xyz=[],colors=[],uv=[],idx=[],snow=r>600;
    for(let j=0;j<=steps;j++){
      const u=j/steps;
      for(let i=0;i<n;i++){
        const a=i*tau/n,rad=r*(.57+.62*u),x=sin(a)*rad,d=cos(a)*rad;
        let bump=0,weight=.58;
        for(let k=1;k<=16;k*=2){
          const v=noise(x*k/199+r,d*k/210);
          bump+=(1-abs(v*2-1))*weight;weight*=.45;
        }
        let y=base+h*(.34+bump*.83)*Math.pow(Math.sin(u*Math.PI*.715),1.46)
          *(1-(snow?.093:.24)*Math.exp(-((sin(a+.3)**2)*14)))+range(-.81,.81);
        // Separate snow-capped summits from the nearer folded foothills.
        // Ridges descend obliquely into the river instead of closing off the view.
        const north=T.MathUtils.smoothstep(d/r,.2,.65);
        if(snow){
          const peak=(bearing,spread)=>max(0,1-abs(sin(a-bearing))/spread);
          const crown=peak(-.315,.109)*57+peak(-.18,.16)*43+peak(.038,.137)*89+
            peak(.157,.082)*61+peak(-.437,.099)*43;
          const fluting=abs(noise((x+.37*d)/43,d/127)-.5)*29;
          y+=north*T.MathUtils.smoothstep(u,.18,.56)*(crown+fluting-34);
        }else if(d>125){
          if(r===485){
            const fold=sin(9*a+u*2.3)+.53*cos(a*16-u*3.2);
            y+=north*T.MathUtils.smoothstep(u,.08,.62)*(15*fold+8);
          }
          const waterGap=T.MathUtils.smoothstep(abs(x-river(d)),16,133);
          y=blend(-43,y,blend(waterGap,1,T.MathUtils.smoothstep(d,461,550)));
        }
        const v=xyz.length/3,q=v-n;
        xyz.push(x,y,-d);
        uv.push((x+d*.34)/112,y/95);
        const steep=j===0?0:hypot((y-xyz[q*3+1])/(r*.62/steps),i?(y-xyz[v*3-2])/(rad*tau/n):.87);
        const line=93+steep*36+noise(x/58,d/62)*38;
        const hue=snow?new T.Color(0x465772).lerp(new T.Color(0xfffbf4),T.MathUtils.smoothstep(y,line-8,line+11)):
          new T.Color(steep>1.15?0x45586e:0x304e48);
        colors.push(...hue.multiplyScalar(.68+noise(x/24,d/24)*.51).toArray());
        if(j>0){
          const previous=i?v-1:v+n-1;
          idx.push(q,previous,previous-n,q,v,previous);
        }
      }
      rand(); // Preserve placement of subsequent seeded terrain features.
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    g.setIndex(idx);g.computeVertexNormals();scene.add(new T.Mesh(g,rock));
  }
}

// Two overlapping shoulders frame the upper valley. Their crests approach
// from opposite banks, with a low saddle above the last visible river bend.
function foothills(scene,trees,material){
  const slopes=new Batch(38);
  for(const [side,start,end,distance,high,low] of [[1,-598,-40,625,154,16],[-1,173,-344,508,98,4]]){
    const surface=(u,v)=>{
      const x=blend(start,end,u),d=distance+v*93+23*sin(u*7+side)+12*cos(16*u);
      const crest=blend(high,low,u)+29*(fbm(x*.016,side+v*.8)-.46)+8*sin(u*13+side);
      const rise=Math.pow(max(0,1-abs(v)),1.2)*T.MathUtils.smoothstep(min(u,1-u),0,.18);
      const folds=28*(fbm((x+d*.42)/44,d/67)-.48);
      const y=blend(-48,crest+folds,rise);
      return [x,y,d];
    };
    let prev;
    for(let j=0;j<=48;j++){
      const v=j/24-1;
      const row=Array.from({length:157},(_,i)=>surface(i/156,v));
      if(prev)for(let i=1;i<row.length;i++){
        const [x,y,d]=row[i],patch=fbm(x*.026,d*.036);
        const col=shade(0x233f3b).lerp(shade(0x627048),T.MathUtils.smoothstep(patch,.42,.73))
          .multiplyScalar(.6+patch*.83);
        const points=[prev[i-1],prev[i],row[i],row[i-1]];
        if(side<0)points.reverse();
        slopes.face(points,col);
        if(y<0||v>.12||patch>.61)continue;
        const [tx,ty,td]=surface((i-.91*noise(i,j))/156,v-noise(j,i)/24);
        trees.plant(tx,ty-.81,td,3.4+4.9*noise(i*5,j*7),patch>.45?0x344737:0x213b3a);
      }
      prev=row;
    }
  }
  slopes.mesh(material,scene,false).name='foothills';
}

// Split each large face on a shared grid before displacing it. The displacement
// depends on position alone, so neighbouring faces meet along the same seam.
function fractured(m,a,b,c,tint,n,scale){
  const at=(i,j)=>{
    let x=a[0]+((b[0]-a[0])*i+(c[0]-a[0])*j)/n;
    let y=a[1]+((b[1]-a[1])*i+(c[1]-a[1])*j)/n;
    let z=a[2]+((b[2]-a[2])*i+(c[2]-a[2])*j)/n;
    const u=(x+z*.52)/scale,v=(y-.21*x)/scale;
    const fault=noise(u*.44,v*.13)-.5,ledge=noise(u*.32,v*.65)-.5;
    const grain=noise(u*1.1,v*1.4)-.5;
    x+=scale*(fault*.89+ledge*.48+grain*.26);
    y+=scale*(ledge*.66+grain*.31);
    z+=scale*(fault*.41-ledge*.86+grain*.54);
    return [x,y,z];
  };
  let row=Array.from({length:n+1},(_,i)=>at(i,0));
  for(let j=1;j<=n;j++){
    const next=Array.from({length:n+1-j},(_,i)=>at(i,j));
    for(let i=0;i<next.length;i++){
      m.face([row[i],row[i+1],next[i]],tint);
      if(i>0)m.face([row[i],next[i],next[i-1]],tint);
    }
    row=next;
  }
}

// Irregular rings, cut on the same fault planes all the way down the crag.
export function rockMass(m,x,y,d,rx,rz,h,col,detail=9){
  const yaw=range(-.52,.52),p=frame(x,y,d,yaw),rag=Array.from({length:detail},()=>range(.75,1.16));
  let last;
  const lean=range(-.36,.36), leanD=range(-.34,.34);
  for(const [height,r] of [[-1,1.43],[-.46,1.19],[-.18,1.03],[-.063,.93],[0,.69],[.016,.24],[.016,0]]){
    const row=rag.map((f,i)=>{
      const t=i*tau/detail,q=r*range(.88,1.06)*f;
      return p(rx*(sin(t)*q+height*lean),(height+range(-.024,.019)*r)*h,rz*(cos(t)*q+height*leanD));
    });
    if(last)for(let i=0;i<detail;i++){
      const j=(i+1)%detail;
      const c=shade(col,range(.82,1.15)*(height<-.2?.7:1));
      if(d>110 || (h>=7 && y>-.5 && d<13)){
        const n=d>110?(rx>22?5:3):5,scale=d>110?Math.min(rx*.62,5.1):.62;
        fractured(m,last[i],last[j],row[i],c,n,scale);
        fractured(m,row[i],last[j],row[j],c,n,scale);
      }else{
        m.face([last[i],last[j],row[i]],c);m.face([row[i],last[j],row[j]],c);
      }
    }
    last=row;
  }
}

function settlement(m,x,y,d){
  const p=frame(x,y,d,range(-1,1)), w=range(2,3.6),h=range(3.2,7.1),r=range(1.6,3.4);
  m.box(p,0,-3,0,w*2,h+3,7.1,shade(0xd7ae83,range(.74,1.12)));
  const roof=rand()<.34?0x525162:0x8c5039;
  for(const s of [-1,1]){
    m.quad(p(s*(w+.36),h,-3.86),p(s*(w+.36),h,3.86),p(0,h+r,3.86),p(0,h+r,-3.86),roof);
    m.face([p(-w,h,s*3.54),p(w,h,s*3.54),p(0,h+r,s*3.54)],0xc2a082);
    m.box(p,s*w*.53,h-2.21,-3.59,.82,1.29,.12,0x493f43);
  }
  m.box(p,w*.65,h-.1,1,.81,r+.88,.8,0x907d70);
}

function vapourMap(){
  const n=192, data=new Uint8Array(n*n*4);
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const u=i/n-.5,v=j/n-.5;
    const v0=fbm(u*5+1.9,v*5+7);
    const q=max(0,1-hypot(u,v)*2.08+v0*.65-.37);
    data.set([255,255,255,Math.floor(min(1,q*q*(.45+v0*1.1))*255)],(j*n+i)*4);
  }
  const t=new T.DataTexture(data,n,n);
  t.magFilter=t.minFilter=T.LinearFilter;t.needsUpdate=true;return t;
}

// Local wet rock beneath each turn of the stream. These patches use the
// valley stone and never cast onto the existing masonry or path.
function spillway(scene,material){
  const wet=new Batch(9);
  function ledge(x,y,d,r,depth,h,seed){
    const point=(i,j)=>{
      const a=tau*i/13;
      const [drop,scale,back]=[[0,.03,0],[.018,.72,0],[.09,1,.05],[.48,1.06,.32],[1,.88,3.8]][j];
      const ridge=noise(3*sin(a)+seed,2*cos(a))-.5;
      const radius=scale*(1+.32*ridge+.14*noise(i,j));
      const side=r*sin(a)*radius;
      const run=depth*(cos(a)*radius+back);
      return [x+.78*side+.626*run,y-drop*h+scale*ridge*1.17,d-.626*side+.78*run];
    };
    for(let i=0;i<13;i++)for(let j=0;j<4;j++){
      const n=(i+1)%13;
      const a=point(i,j),b=point(n,j),c=point(n,j+1),e=point(i,j+1);
      const tone=shade(j===0?0x596049:0x706960,.67+.51*noise(i,seed+j*.62));
      fractured(wet,a,b,c,tone,3,2.7);
      fractured(wet,a,c,e,tone,3,2.7);
    }
  }
  ledge(156,11.12,165.3,5.1,5.4,26,3);
  ledge(152,11.97,165,2.35,3.9,19,2);
  ledge(158.9,10.92,162.4,2.1,3.5,17,5);
  ledge(149,-10.21,151.4,6.2,7.4,61,7);
  ledge(144.5,-10.5,151,3.6,5.65,57,8);
  ledge(153.2,-10.4,148.3,2.72,4.3,51,9);
  wet.mesh(material,scene,false).name='CascadeBed';
}

function falls(scene,x,y,d,height,width){
  const mesh=new T.Mesh(new T.PlaneGeometry(width,height,16,36),new T.ShaderMaterial({
    uniforms:{time:{value:0}},transparent:true,depthWrite:false,side:T.DoubleSide,
    vertexShader:`varying vec2 v; void main(){ v=uv;vec3 p=position;
      p.z+=3.8*sqrt(1.-uv.y)+pow(1.-uv.y,2.)*2.;
      p.x*=.7+pow(1.-uv.y,2.)*.93;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
    fragmentShader:`varying vec2 v; uniform float time;
      void main(){
        float x=v.x+.024*sin(v.y*36.+time)*sin(14.*v.x)+.021*sin(v.y*63.+time*3.7);
        float a=.42+.17*sin(67.*x)+.17*sin(x*99.+v.y*14.+time*4.)+.13*cos(263.*x);
        float f=smoothstep(0.,.28,x)*smoothstep(0.,.28,1.-x)*smoothstep(.0,.47,v.y);
        float streak=.57+.22*sin(x*31.+sin(v.y*14.+time*3.))+.14*cos(v.y*74.+time*5.+x*11.);
        gl_FragColor=vec4(mix(vec3(.264,.37,.44),vec3(.7,.75,.8),a),f*(a*.34+.47)*streak);}`
  }));
  mesh.position.set(x,y-height*.5,-d);scene.add(mesh);return mesh.material.uniforms.time;
}

function swifts(scene){
  const group=new T.Group();
  scene.add(group);
  const geo=new T.BufferGeometry(),pos=new T.BufferAttribute(new Float32Array(7*3*6*3),3);
  geo.setAttribute('position',pos);
  const mesh=new T.Mesh(geo,new T.MeshBasicMaterial({side:T.DoubleSide,color:0x344052}));
  mesh.frustumCulled=false;group.add(mesh);
  return t=>{
    let idx=0;
    for(let i=0;i<7;i++){
      const phase=t*.082+i*.213,x=-35+Math.sin(phase)*27,y=19+4*sin(i*7.6)+sin(t*.68+i),d=-89+6*cos(phase);
      const flap=sin(t*6.3+i)*.53*(.38+.62*max(0,cos(t*1.7+i)));
      for(const s of [-1,1]){
        pos.setXYZ(idx++,x+.17,y,d);
        pos.setXYZ(idx++,x-.24,y,d+.57*s);
        pos.setXYZ(idx++,x-.3,y-.06,d);
        pos.setXYZ(idx++,x+.17,y,d);
        pos.setXYZ(idx++,x-.12,y+.28,d+.56*s);
        pos.setXYZ(idx++,x-.24,y,d+.57*s);
        pos.setXYZ(idx++,x-.12,y+.28,d+.56*s);
        pos.setXYZ(idx++,x-.24,y,d+.57*s);
        pos.setXYZ(idx++,x-.5,y+.12+flap,d+1.26*s);
      }
    }
    pos.needsUpdate=true;
  };
}

export function valley(scene,mats) {
  ridges(scene,mats.cliff);
  const birds=swifts(scene),glider=ridgeGlider(scene);
  const cliff=new Batch(12),trees=conifers(scene),village=new Batch();
  for(const [cx,d,r,y] of [[100,213,44,22],[76,182,38,7],[40,194,25,8],[139,197,33,14],
      [172,218,29,25],[3,230,28,0],[48,232,26,11],[-11,51,12,-8.62],[210,202,35,40]]){
    const x=cx+(d>150?22:0);
    rockMass(cliff,x,d<60?y-6:y-1,d,r*1.1,r,138,0x706f67,20);
    for(let i=0;i<28;i++){
      const a=i*tau/28,w=range(.74,1.17)*r,s=range(3.5,10);
      const px=x+cos(a)*w,pd=d+sin(a)*w,py=y-range(2.6,24);
      if(d<60&&(pd<48||abs(px+11)<7.5))continue;
      rockMass(cliff,px,py,pd,s*.96,s,148,shade(0x82796b,range(.7,1.16)),8);
      if(d>150&&i%2===0){
        const bx=px+cos(a)*5, bd=pd+sin(a)*7;
        const shelf=py-range(9,36);
        rockMass(cliff,bx,shelf,bd,s*1.34,s,88,0x555e48,11);
        for(let k=0;k<30;k++)trees.plant(bx+range(-.8,.8)*s,shelf-1,bd+range(-.59,.59)*s,range(3.3,11.4));
      }
      for(let j=0;j<14;j++)trees.plant(px+range(-.56,.56)*s,py-.98,pd+range(-.56,.56)*s,range(2.2,9.4),rand()<.25?0x717043:0x384e39);
    }
  }
  for(let i=0;i<4;i++){
    const x=[-225,-38,49,182][i],d=[176,281,325,123][i],y=[-37,-45,-42,-66][i];
    rockMass(cliff,x,y-1,d,68,55,104,0x536451,24);
    for(let j=0;j<1280;j++){
      const a=rand()*tau,r=range(.16,1);
      trees.plant(x+cos(a)*r*60,y-2-max(0,r-.63)*12,d+sin(a)*r*47,range(3,14),rand()<.4?0x51613d:0x273b32);
    }
    if(i===1||i===0)for(let n=0;n<32;n++)settlement(village,x+range(-30,30),y-.5,d+range(-21,21));
  }
  // A wooded spur running down towards the village. The trees follow the
  // exact triangles of the hillside, including its irregular tree line.
  const spur=new Batch(14);
  const hillside=(x,d)=>{
    const bank=Math.max(0,abs(x-river(d))-riverWidth(d));
    const ridge=79*Math.exp(-((x+300)**2)/17600-((d-370+.38*(x+300))**2)/8650)
      +32*Math.exp(-((x+88)**2)/6920-((d-410-.52*(x+88))**2)/5430)
      +15*fbm(x*.042,d*.052)+4*sin(x*.041+d*.053);
    return waterLevel(d)-1.95+2.54*T.MathUtils.smoothstep(bank,0,3)+ridge*T.MathUtils.smoothstep(bank,11,106)
      -70*(1-T.MathUtils.smoothstep(min(d-120,-2-x),0,42));
  };
  for(let i=0;i<151;i++)for(let j=0;j<148;j++){
    const x=-395+i*2.6,d=120+j*2.6;
    const pt=(u,v)=>[u,hillside(u,v),v];
    const a=pt(x,d),b=pt(x+2.6,d),c=pt(x+2.6,d+2.6),e=pt(x,d+2.6);
    const tone=shade(0x74844d,.45+noise(x/16,d/12)*.45+fbm(x/46,d/57)*.69);
    spur.quad(a,b,c,e,tone);
    if(noise(x/32,d/37)<.43||min(d-120,-2-x)<25||abs(x-river(d))<riverWidth(d)+11)continue;
    const u=x+noise(i,j)*2.6,v=d+noise(j,-i)*2.6;
    trees.plant(u,hillside(u,v)-.55,v,2.4+noise(i+18,j+52)*4.8,noise(i+6,j)<.6?0x354537:0x5d663d);
  }
  spur.mesh(mats.cliff,scene,false).name='spur';
  foothills(scene,trees,mats.cliff);
  // Set the roofs of the riverside hamlet just above the floodplain.
  for(let j=0;j<19;j++){
    const d=255+j*2.34,x=river(d)+16+sin(j*2.34)*6;
    settlement(village,x,hillside(x,d),d);
  }
  const belfry=frame(river(275)+20,hillside(river(275)+20,275),275);
  village.box(belfry,0,-1,0,4.41,14.2,4.41,0xd7b58b);
  village.lathe(belfry,[[3.42,13.2],[.07,20.1]],4,0x524338,Math.PI/4);
  const water=new Batch();
  water.quad([-900,-98,900],[900,-98,900],[900,-98,-900],[-900,-98,-900],0x53869b);
  water.mesh(mats.plain,scene,false);
  cliff.mesh(mats.cliff,scene).name='valley';trees.finish();village.mesh(mats.plain,scene);
  const stream=new Batch();
  for(let d=142;d<501;d++){
    const edge=(z,s)=>[river(z)+s*(riverWidth(z)+1.97),waterLevel(z),z];
    stream.quad(edge(d,-1),edge(d,1),edge(d+1,1),edge(d+1,-1),shade(0x8db3ca,.54+.83*noise(d*.28,2)));
  }
  stream.mesh(new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true}),scene,false).name='river';
  const ribbons=[[51,-1,160,96,3.4],
    [river(142),waterLevel(142),142,69,2.78*riverWidth(142)]].map(a=>falls(scene,...a));
  const fog=[],map=vapourMap();
  spillway(scene,mats.cliff);
  const cascade=academyFalls(scene,map);
  function mist(x,y,d,w,h,alpha,drift){
    const sprite=new T.Sprite(new T.SpriteMaterial({map,transparent:true,opacity:alpha*.62,depthWrite:false,fog:false,color:y>20?0xc7c6bc:0xaebbc3}));
    sprite.position.set(x,y,-d);sprite.scale.set(w,h,1);
    scene.add(sprite);fog.push({sprite,x,y,drift,phase:rand()*tau});
  }
  for(let i=0;i<148;i++)mist(range(-216,251),range(-84,-35),range(68,326),range(45,136),range(13,51),range(.23,.76),range(2,14));
  for(let i=0;i<29;i++){
    const x=range(82,159);
    mist(x,range(59,66)+(x-112)*.11,range(154,187),range(21,56),range(6,17),range(.29,.59),range(4,14));
  }
  for(let i=0;i<28;i++)mist(range(-152,92),range(-26,28),range(252,376),range(48,137),range(9,22),.36,11);
  for(let i=0;i<6;i++)mist(-80+i*3,-31+i*1.83,228,3+i*1.33,6+i*.9,.32-i*.033,2.6);
  for(let i=0;i<10;i++){
    // Reuse the ten original spray phases in place to preserve the shared scene seed.
    cascade.addSpray(i,rand()*tau);
    mist(-109+i*9,-10+sin(i*.6)*4,192+i*4,50,7,.28,5.3);
  }
  for(let i=0;i<62;i++){
    const x=range(9,172);
    mist(x,range(-68,-43),range(83,147),range(23,72),range(14,38),range(.48,.77),3.5);
  }
  for(let i=0;i<32;i++){
    const x=range(-326,45),y=range(21,69),d=range(379,579);
    mist(x,y+16*sin(x*.024),d,range(32,98),range(14,37),range(.37,.81),5);
  }
  return t=>{
    birds(t);glider(t);
    for(const f of fog){
      f.sprite.position.x=f.x+sin(t*.059+f.phase)*f.drift;
      f.sprite.position.y=f.y+.63*cos(t*.24+f.phase);
    }
    for(const u of ribbons)u.value=t;
    cascade.update(t);
  };
}
