import * as T from 'three';
import {Batch,frame,offset,shade,tau} from '../pass/masonry.js';
import {cottages,obstacle,world,soil,millRoad,laneDistance} from './land.js';
import {workshop} from './craft.js';
import {pastureShader} from './daylight.js';

const {cos,sin,PI,abs}=Math;
const oak=0x60422c,beam=0x472f23,iron=0x393333,brass=0xd9a453,trim=0xd4be99;
// Keep all farm variations independent of the seed for the academy and oaks.
function random(seed){
  return ()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
}

// Orient the grain individually along the long edge of each board.
// That keeps a sloping rail, a door plank and a shutter in different cuts.
class Joinery extends Batch{
  face(points,tint,colors){
    const start=this.uv.length;
    super.face(points,tint,colors);
    const a=points[0],b=points[1],c=points.at(-1);
    const length=p=>Math.hypot(p[0]-a[0],p[1]-a[1],p[2]-a[2]);
    const long=length(b)>length(c)?b:c,L=length(long)||1;
    const direction=long.map((x,i)=>(x-a[i])/L);
    for(let k=0;k<points.length;k++){
      const p=points[k],u=(p[0]-a[0])*direction[0]+(p[1]-a[1])*direction[1]+(p[2]-a[2])*direction[2];
      this.uv[start+2*k]=u+a[1];
      this.uv[start+2*k+1]=Math.sqrt(Math.max(0,length(p)**2-u*u))+a[0]+a[2];
    }
  }
}
export const joinery=()=>new Joinery();
export function timberMaterial(source,rock){
  const mat=source.clone();
  mat.customProgramCacheKey=()=>'plains-mill-timber';
  mat.onBeforeCompile=(sh,r)=>{
    source.onBeforeCompile(sh,r);
    sh.uniforms.woodGrain={value:rock};
    sh.vertexShader='varying vec2 board;\n'+sh.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      board=uv;
    `);
    sh.fragmentShader='varying vec2 board;uniform sampler2D woodGrain;\n'+sh.fragmentShader.replace('#include <opaque_fragment>',`
      float warp=stain(board*vec2(2.7,4.1));
      vec2 cut=board+vec2(.027,.013)*warp;
      float grain=texture2D(woodGrain,cut*vec2(.59,6.1)).g;
      float streak=texture2D(woodGrain,cut*vec2(.16,1.34)).r;
      float wear=stain(cut*vec2(1.2,32.));
      float fade=1.-smoothstep(22.,88.,distance(passWorld,cameraPosition));
      vec3 aged=mix(outgoingLight,vec3(dot(outgoingLight,vec3(.25,.62,.13))),.235);
      aged*=clamp(.38+grain*2.73+streak*1.72+.44*wear,.37,1.79);
      aged+=vec3(.019,.015,.011)*smoothstep(.46,.87,wear)*min(1.,grain*6.);
      outgoingLight=mix(outgoingLight,aged,fade);
      #include <opaque_fragment>
    `);
  };
  return mat;
}

export function canvasSail(m,q){
  // The sail is laced onto a tapered ladder. The cloth bows between the
  // battens and twists towards the tip. All four share the same drive shaft.
  m.rod(q(0,0),q(0,8.92),.187,oak,8,.083);
  const width=t=>1.04+.75*t;
  const point=(u,t,bow=0)=>q(u*width(t),2.06+6.69*t,-.045-.3*u*(1-.48*t)-bow);
  m.rod(point(1,0),point(1,1),.057,oak,6,.042);
  m.rod(q(0,.38,.23),point(1,.16),.032,iron);
  m.rod(q(0,.5,-.23),point(0,.42),.035,iron);
  for(let i=0;i<=12;i++){
    const t=i/12;
    m.rod(point(-.17,t),point(1.09,t),.045,0x744828,5,.03);
    if(i===12)break;
    for(let k=0;k<5;k++){
      const cloth=(u,v)=>point(.055+u*.92,t+v/12,.014+.127*sin(PI*u)*sin(PI*v));
      const u=k/5,v=(k+1)/5;
      const tint=shade(i===1||i===10?0x984837:0xf2d5a1,.88+.12*sin(i*8.71+k*.25));
      for(const [a,b] of [[0,.5],[.5,1]])m.quad(cloth(u,a),cloth(v,a),cloth(v,b),cloth(u,b),tint);
    }
  }
}

function door(m,p,width){
  m.box(p,0,-.08,0,width+.33,2.49,.22,beam);
  for(let i=0;i<9;i++)m.box(p,(i-4)*width/9,.015,-.109,width/9-.009,2.15,.11,shade(0x91603a,.82+.24*cos(i*5.73)));
  for(const y of [.27,1.79]){
    m.box(p,0,y,-.18,width*.98,.112,.065,0x603d28);
    m.box(p,-.27*width,y+.013,-.22,width*.53,.081,.032,iron);
    for(const k of [-.43,-.22,-.07])m.rod(p(k*width,y+.055,-.225),p(k*width,y+.055,-.26),.022,brass,6,.009);
  }
  m.rod(p(-.45*width,.34,-.196),p(.45*width,1.81,-.196),.072,0x71452b,4);
  m.box(p,width*.364,.91,-.19,.097,.28,.06,iron);
  m.rod(p(width*.364,1.07,-.2),p(width*.364,1.07,-.329),.062,brass,8);
  m.rod(p(width*.364,1.07,-.329),p(width*.364,1.07,-.356),.062,brass,8,.002);
  m.box(p,0,2.24,-.03,width+.59,.19,.4,oak);
  m.box(p,0,-.23,-.16,width+.42,.25,.61,0xa99a81);
}

function tower(detail,wood,p,craft){
  detail.lathe(p,[[4.01,-.8],[4.0,.23],[3.94,.35],[3.73,.46]],36,0x96836b);
  for(const [height,radius] of [[2.99,3.58],[7.1,3.06],[10.26,2.83]]){
    detail.lathe(p,[[radius-.21,height-.19],[radius,height-.11],[radius,height+.04],
      [radius-.18,height+.13]],36,0xcbaf88);
  }
  door(wood,offset(p,0,.128,-4.01),1.57);
  for(const s of [-1,1]){
    for(let j=0;j<8;j++)detail.box(p,s*1.055,.04+j*.313,-3.75,.31,.303,.64,shade(trim,.77+.19*sin(j*3.1+s)));
    wood.rod(p(s*1.15,1.81,-3.67),p(s*1.15,2.74,-4.58),.095,oak,6);
  }
  wood.box(p,0,2.7,-3.97,2.87,.18,1.25,beam);
  for(let j=0;j<15;j++)wood.box(p,(j-7)*.192,2.87,-3.97,.185,.08,1.3,shade(0x78513b,.86+.14*sin(j)));
  // Corbels under an open timber gallery. The rotating ladder clears the
  // rail and eaves by more than half a metre at its closest approach.
  const radial=(a,u,y,r)=>p(cos(a)*u+sin(a)*r,y,sin(a)*u-cos(a)*r);
  for(let i=0;i<24;i++){
    const a=tau*i/24,b=tau*(i+1)/24,at=(y,r)=>radial(a,0,y,r),next=(y,r)=>radial(b,0,y,r);
    wood.quad(at(7.43,2.82),next(7.43,2.82),next(7.43,4.12),at(7.43,4.12),shade(oak,.86+.18*sin(5*i)));
    wood.rod(at(7.3,4.05),next(7.3,4.05),.135,beam,6);
    wood.rod(at(7.19,4.03),at(8.48,4.03),.075,oak,5);
    for(const h of [7.72,8.4])wood.rod(at(h,4.04),next(h,4.04),.06,oak,5);
    wood.rod(at(7.64,4.02),next(8.4,4.02),.038,oak,4);
    if(i%2===0){
      wood.rod(at(6.27,3.05),at(7.37,4.02),.096,beam,5);
      wood.rod(at(10.23,2.72),at(11.54,3.36),.103,beam,5);
      wood.rod(at(7.42,3.02),at(10.16,2.67),.102,oak,5);
    }
    if(i%4===2){
      for(const [y,r] of [[4.1,3.44],[8.29,2.93]]){
        const panel=(u,h,z=0)=>radial(a,.85*u,y+h,r-.12*h-z);
        craft.window(panel,0x416466,y<6);
      }
    }
  }
  for(let i=0;i<6;i++){
    const y=12.14+i*.426,r=2.8-(y-12.04)*1.68/2.66;
    wood.lathe(p,[[r+.05,y-.02],[r+.066,y],[r-.04,y+.086]],24,0x325253);
  }
  wood.lathe(p,[[.14,15.32],[.236,15.5],[.204,15.68],[.067,15.76]],12,brass);
  wood.rod(p(-.96,16.06,0),p(.93,16.06,0),.043,brass,6);
  wood.face([p(.82,15.79),p(1.44,16.06),p(.82,16.32)],brass);
  wood.quad(p(-.57,16.06),p(-1.19,16.41),p(-1.05,16.06),p(-1.19,15.73),0xb8753e);
  world.colliders.push({x:-90,z:-126,r:4.04});
  for(let i=0;i<12;i++){
    const [x,y,d]=radial(i*tau/12,0,0,3.67);
    obstacle(x,d,2.09,.63,.46+i*tau/12,y+14);
  }
}

function cottage(stone,wood,plaster,p,x,y,d,a,rnd,east,craft){
  const roof=east?0x985339:0x3c5b61,paint=east?0x446659:0x954e34;
  obstacle(x,d,5.74,4.67,a,y+5.44);
  stone.box(p,0,-1.14,0,5.52,1.82,4.32,0xc4ad8a);
  plaster.box(p,0,.64,0,5.4,2.74,4.2,0xead3a6);
  for(const side of [-1,1]){
    const face=(u,h,v=0)=>p(side*u,h,side*(v-2.13));
    const gable=(u,h,v=0)=>p(side*(2.723-v),h,side*u);
    for(const [width,f] of [[5.59,face],[4.37,gable]]){
      const shoulder=f===gable?.011:0;
      for(const h of [.65,2.57,2.98])wood.box(f,0,h+shoulder,-.01,width,.125-2*shoulder,.145,oak);
      for(const s of [-1,1]){
        wood.box(f,s*(width*.5-.109),.13+shoulder,-.011,.17,3.04-2*shoulder,.177,beam);
        wood.rod(f(s*(width*.5-.18),1.72,-.071),f(s*(width*.5-1.03),2.59,-.071),.074,oak,4);
      }
    }
    for(const s of [-1,1]){
      craft.window(offset(face,s*1.597,1.046,-.044),paint,true,side>0?.296:.454);
      wood.box(face,s*.731,.684,0,.119,2.345,.15,beam);
    }
    if(side>0){
      craft.entrance(offset(face,0,.139,-.086),1.144);
      for(const sign of [-1,1]){
        const box=offset(face,sign*1.598,.785,-.25);
        wood.box(box,0,0,0,1.21,.184,.29,0x815037);
        wood.box(box,0,.147,0,1.26,.061,.34,0x4e3828);
        for(let j=0;j<62;j++){
          const x=(rnd()-.5)*1.14,h=.24+.21*rnd(),z=.08-rnd()*.32;
          wood.rod(box(x,.19,0),box(x+.08,h,z),.039,shade(0x537136,.7+.78*rnd()),4,.004);
          if(j%3===0)wood.lathe(offset(box,x+.08,h,z),[[.014,0],[.053,.036],[.01,.071]],5,
            j%2?0xe8a383:east?0xb83935:0x9c76b1);
        }
      }
    }
    else wood.rod(face(-.737,.719,-.06),face(.737,2.511,-.06),.081,oak,5);
    plaster.face([gable(-2.13,3,.012),gable(2.13,3,.012),gable(0,5.44,.012)],0xe9c992);
    for(const s of [-1,1]){
      wood.rod(gable(0,5.48),gable(s*2.41,2.82),.119,beam,5);
      wood.rod(gable(s*.83,3.11),gable(s*.83,4.45),.083,oak,5);
    }
    craft.window(offset(gable,0,1.07,-.034),paint);
    craft.window((u,h,v=0)=>gable(u*.66,3.32+h*.81,v-.047),paint,false);
    for(const s of [-1,1]){
      wood.rod(gable(s*.89,3.11,-.069),gable(s*1.41,3.821,-.069),.059,oak,5);
      for(let i=0;i<4;i++)craft.dress.box(gable,s*1.995,-.32+.273*i,-.015,i%2?.369:.315,.258,.173,shade(trim,.8+.15*sin(i*2)));
    }
    craft.ivy(gable,1.586,2.776,side===1?2.63:1.64,.994,-.169);
    craft.ivy(face,side*2.267,2.659,1.87,.788,-.196);
    // Stagger the tile joints. The raised lower lip of each course casts
    // its own thin shadow across the sloping boards below it.
    const tile=(u,t,h=0)=>p(u,5.58-2.82*t+h,side*2.65*t);
    wood.quad(tile(-3.1,0),tile(3.1,0),tile(3.1,1),tile(-3.1,1),beam);
    for(let j=0;j<14;j++){
      const sh=j%2*.154;
      for(let k=0;k<=20;k++){
        const lo=Math.max(-3.12,k*.312-3.12-sh),hi=Math.min(3.12,(k+1)*.312-3.12-sh-.004);
        if(hi<=lo)continue;
        const low=(j+1)/14,top=j/14;
        const h=.081+.014*rnd(),col=shade(roof,.65+.68*rnd());
        const A=tile(lo,low,h),B=tile(hi,low,h);
        wood.quad(tile(lo,top,.036),tile(hi,top,.036),B,A,col);
        wood.quad(A,B,tile(hi,low,.008),tile(lo,low,.008),col.clone().multiplyScalar(.59));
      }
    }
    wood.rod(tile(-3.17,1),tile(3.17,1),.101,oak,6);
    for(const k of [-1,1])wood.rod(tile(k*3.13,0,.09),tile(k*3.13,1,.042),.106,beam,5);
    for(let j=-4;j<=4;j++)wood.rod(face(j*.62,3.11,.08),face(j*.62,2.69,-.56),.076,oak,5);
  }
  wood.rod(p(-3.22,5.638),p(3.22,5.638),.131,roof,8);
  const slate=east?0x7f432e:0x43585b;
  if(east){
    craft.dormer(offset(p,-.473,3.411,-2.197),paint,slate,1.045);
  }else{
    // A grain loft with a louvred gable and a longer, shingled hood.
    craft.dormer((u,h,v=0)=>p(-.188+u*1.56,3.183+h,-2.43+v),paint,slate,1.336,true);
    const loft=offset(p,.272,0,-2.492);
    wood.rod(loft(-.46,4.457,.04),loft(-.46,4.457,-.837),.069,oak,6);
    wood.rod(loft(-.46,4.13,-.078),loft(-.46,4.447,-.612),.056,oak,5);
    craft.ring(loft,-.46,4.345,-.756,.085,.021,iron);
    for(const x of [-.539,-.381])wood.rod(loft(x,4.35,-.756),loft(x,3.43,-.756),.014,0xb6965a,5);
    craft.ring(loft,-.46,3.411,-.756,.079,.016,iron);
    for(const s of [-1,1]){
      const v=offset(p,2.476*s,0,-2.27);
      wood.rod(v(0,1.77,0),v(0,2.608,-1.22),.106,oak,5);
      wood.box(v,0,2.499,-.624,.153,.161,1.373,beam);
    }
  }
  // Bracketed porch roofs stay above head height. The corner braces meet
  // the outside beam at the underside of the hood, clear of the shutters.
  const hood=offset(p,0,2.539,-2.218),w=east?.984:2.92;
  for(const sign of [-1,1]){
    const u=sign*.786;
    wood.rod(hood(u,-.404,-.07),hood(u,.012,-.721),.056,oak,5);
    wood.box(hood,u,-.006,-.395,.117,.092,.845,beam);
  }
  const reach=east?1:1.58;
  wood.box(hood,0,.024,-.769*reach,w*2+.075,.126,.126,oak);
  for(let j=0;j<5;j++){
    const q=(u,v,h)=>hood(u,.096+v*.27+h,(v-.91)*reach);
    for(let i=-5;i<5;i++){
      const a=i*w/5,b=a+w/5-.005,v=j*.19;
      const tint=shade(slate,1+.145*sin(i+3*j));
      craft.dress.quad(q(a,v,.067),q(b,v,.067),q(b,v+.197,.009),q(a,v+.197,.009),tint);
      craft.dress.quad(q(a,v,0),q(b,v,0),q(b,v,.067),q(a,v,.067),shade(tint,.67));
    }
  }
  for(const s of [-1,1]){
    const q=offset(p,2.721*s,0,0);
    wood.rod(q(0,5.406),q(0,5.995),.071,oak,6);
    craft.metal.lathe(offset(q,0,5.826),[[.058,0],[.107,.079],[.054,.173],[0,.332]],8,0xbc8644);
  }
  const chimney=offset(p,east?1.62:-2.148,0,.59);
  stone.box(chimney,0,4.27,0,.648,1.91,.734,0xb9a892);
  stone.box(chimney,0,6.12,0,.83,.21,.86,0xcead82);
  for(const u of [-.16,.16])wood.lathe(offset(chimney,u,6.32,0),[[.12,0],[.104,.32],[.15,.34],[.15,.42]],9,0x86432b);
}

function wheat(scene,time,pasture,rnd){
  // Each instance is a rooted stalk, two pitched leaves and a bent ear.
  // Ears follow the same gust front as the oats along the road.
  const m=new Batch();
  for(let j=0;j<2;j++){
    const p=frame(0,0,0,j*PI/2);
    m.quad(p(-.009,0),p(.009,0),p(.005,.91),p(-.005,.91),0xba8634);
    const s=j?1:-1,h=.38+j*.19;
    m.face([p(0,h),p(s*.13,h+.22,-.022),p(s*.267,h+.29),p(s*.12,h+.14,.024)],0xb59737);
    m.face([p(0,.84),p(.033,.904),p(.024,1.04),p(0,1.117),p(-.024,1.04),p(-.033,.906)],0xf2c26a);
    for(const side of [-1,1])m.face([p(side*.021,.994),p(side*.047,1.13),p(side*.013,1.03)],0xffdb88);
  }
  const geo=m.mesh(null,new T.Group(),false).geometry;
  // Beyond the fork the small awns are subpixel. Keep the same ears
  // and gusts, omitting the second set of stalks and leaf faces.
  const indices=geo.index.array,detail=new Float32Array(geo.attributes.position.count).fill(1);
  const kept=[...indices.slice(0,6),...indices.slice(12,24),...indices.slice(42,54)];
  for(const i of kept)detail[i]=0;
  geo.setAttribute('detail',new T.BufferAttribute(detail,1));
  const far=geo.clone();far.setIndex(kept);
  const material=new T.ShaderMaterial({uniforms:{time,pasture},side:T.DoubleSide,vertexColors:true,
    vertexShader:pastureShader+`
      uniform float time;
      attribute float detail;
      varying vec3 tint;
      void main(){
        vec3 r=instanceMatrix[3].xyz,p=(instanceMatrix*vec4(position,1.)).xyz;
        float h=position.y;
        float gust=.6*sin(.94*r.x+.63*r.z-1.88*time+.56*sin(r.z*.67+time))
           +.4*sin(.32*r.x-.43*r.z-1.17*time);
        float sway=.19+.145*gust+.05*sin(3.82*r.x+4.58*r.z+time);
        p.xz+=vec2(1.,.36)*h*h*sway;
        p.y-=sway*sway*.55*h*h*h;
        p=mix(p,r,detail*smoothstep(33.,54.,distance(r,cameraPosition)));
        vec3 light=fieldLight(r);
        float glint=.76+.21*sin(r.x*5.7+r.z*1.71)+.09*gust;
        tint=color*light*glint*(.34+.73*h*h)+vec3(.07,.041,.007)*smoothstep(.87,1.07,h);
        tint=mix(tint,vec3(.28,.34,.45),.16*smoothstep(45.,165.,distance(r,cameraPosition)));
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`varying vec3 tint;
      void main(){
        gl_FragColor=vec4(tint,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`});
  const dummy=new T.Object3D(),plots=[];
  for(const [side,d0,d1] of [[-1,85,109],[1,92,114]]){
    const stalks=new T.InstancedMesh(geo,material,18000);
    let count=0;
    for(let i=0;i<109;i++)for(let j=0;j<152;j++){
      const d=d0+(j+rnd())*(d1-d0)/152+.15*sin(i*.2);
      const dx=5.52+(i+rnd())*.119+.36*sin(d*.59);
      const x=millRoad(d)+side*dx;
      if(Math.hypot(x+62,d-98)<1.71||rnd()<.035||laneDistance(x,d)<2.6)continue;
      dummy.position.set(x,soil(x,d)-.046,-d);
      dummy.rotation.set(.16*rnd()-.08,rnd()*tau,.14*rnd()-.07);
      dummy.scale.set(1,.79+.26*rnd()+.07*sin(.85*d+.53*x),1);
      dummy.updateMatrix();stalks.setMatrixAt(count++,dummy.matrix);
    }
    stalks.count=count;stalks.name='Mill wheat';scene.add(stalks);
    stalks.computeBoundingSphere();
    plots.push(stalks);
  }
  return camera=>{
    for(const field of plots){
      const distance=field.boundingSphere.center.distanceToSquared(camera.position);
      field.geometry=distance>(field.boundingSphere.radius+55)**2?far:geo;
    }
  };
}

function fences(m,rnd){
  for(const [s,start,end] of [[-1,81,95],[-1,98.3,109],[1,91,102],[1,105,115]]){
    const n=Math.ceil((end-start)*.66);
    let prev;
    for(let j=0;j<=n;j++){
      const d=start+(end-start)*j/n,x=millRoad(d)+s*(4.49+.27*sin(d*.51));
      const y=soil(x,d),p=frame(x,y,d,-.84+rnd()*.19);
      const height=1.02+.18*rnd();
      m.box(p,0,-.25,0,.155,height+.25,.15,shade(oak,.85+rnd()*.34));
      m.solid(p,[[-.078,height],[.078,height],[.078,height+.036],[-.078,height+.087]],.15,0x997048);
      if(prev){
        const [X,Y,D]=prev,dx=x-X,dd=d-D,len=Math.hypot(dx,dd),angle=Math.atan2(dd,dx);
        const rail=frame((x+X)*.5,(y+Y)*.5,(d+D)*.5,angle);
        const board=(u,h,z)=>rail(u,h+u*(y-Y)/len,z);
        obstacle((x+X)/2,(d+D)/2,len+.08,.24,angle,Math.max(y,Y)+1.15);
        for(const h of [.36,.82]){
          m.box(board,0,h,s*.09,len-.018,.109,.075,shade(0x906445,.75+.39*rnd()));
          for(const u of [-1,1])m.rod(board(u*(len/2-.07),h+.057,s*.12),
            board(u*(len/2-.07),h+.057,s*.15),.019,iron,5);
        }
        if(j%4===1)m.rod(board(-len/2,.28,0),board(len/2,.96,0),.062,oak,4);
      }
      prev=[x,y,d];
    }
  }
}

export function haystack(m,x,d,r,rnd,distant=false){
  const y=soil(x,d),p=frame(x,y,d),h=r*1.75;
  if(!distant){
    world.colliders.push({x,z:-d,r:r*.96});
    obstacle(x,d,r*1.39,r*1.39,0,y+h);
  }
  m.rod(p(0,-.1),p(.021,h+.32),.052,oak,6);
  const profile=t=>r*(.91+.078*sin(5.8*t)-.81*Math.max(0,t)**3.68+.027*sin(t*23));
  const point=(a,t,extra=0)=>{
    const w=profile(t)*(1+.049*sin(3*a+t)+.031*cos(8*a-2*t)+.018*sin(17*a+7*t))+extra;
    return p(sin(a)*w+.115*t*t,h*t-.098+.031*sin(5*a+2*t),cos(a)*w);
  };
  const sides=distant?18:48,layers=distant?8:18;
  for(let i=0;i<sides;i++)for(let j=0;j<layers;j++){
    const a=tau*i/sides,b=tau*(i+1)/sides,t=j/layers,u=(j+1)/layers;
    m.quad(point(a,t),point(b,t),point(b,u),point(a,u),shade(0xa07b40,.71+.38*rnd()));
    if(j===layers-1)m.face([point(a,u),point(b,u),p(.1,h,0)],0xb8975c);
  }
  for(let j=0;j<(distant?260:7600);j++){
    const a=tau*rnd(),t=.037+.986*rnd(),k=.062+.158*rnd(),w=.004+.013*rnd();
    const drift=.18*(rnd()-.5),out=.024+.071*rnd(),col=shade(0xc59d51,.46+.85*rnd());
    const top=point(a,t,.026),left=point(a+drift*.29-w,t-k*.39,out);
    const right=point(a+drift*.29+w,t-k*.39,out);
    m.face([top,left,right],col);
    m.face([left,point(a+drift,t-k,out+.061*rnd()),right],col);
  }
}
export function barrel(m,x,d){
  const y=soil(x,d),p=frame(x,y,d);
  m.lathe(p,[[.29,-.1],[.36,.43],[.3,.91],[0,.91]],16,0xa06d40);
  for(const v of [.08,.32,.69,.84]){
    const r=.368-.126*abs(.43-v);
    m.lathe(p,[[r,v],[r+.004,v+.056]],16,iron);
  }
  for(let j=0;j<16;j++){
    const a=j*tau/16,at=(r,v)=>p(r*sin(a),v,r*cos(a));
    m.rod(at(.304,0),at(.364,.43),.008,beam,4);m.rod(at(.364,.43),at(.301,.91),.008,beam,4);
  }
  obstacle(x,d,.59,.59,0,y+1.1);
}

export function wagon(m,x,d,a){
  const y=soil(x,d),p=frame(x,y,d,a);
  obstacle(x,d,2.17,2.62,a,y+1.7);
  for(let i=-3;i<=3;i++)m.box(p,i*.203,.61,0,.197,.088,2.5,0x865c3b);
  for(const s of [-1,1]){
    for(let j=0;j<3;j++){
      m.box(p,s*.71,.72+j*.17,0,.073,.153,2.49,shade(0x96663d,.8+j*.1));
      m.box(p,0,.728+j*.17,s*1.23,1.42,.137,.075,oak);
    }
    for(const v of [-1.13,0,1.13])m.box(p,s*.79,.55,v,.09,.76,.113,beam);
    const rim=(angle,r,u=0)=>p(s*(.958+u),.563+sin(angle)*r,cos(angle)*r);
    for(let i=0;i<14;i++){
      const u=tau*i/14,v=tau*(i+1)/14;
      m.rod(rim(0,0),rim(u,.56),.038,0x99663d,5,.028);
      m.rod(rim(u,.53),rim(v,.53),.064,0x734825,6);
      m.quad(rim(u,.589,-.05),rim(v,.589,-.05),rim(v,.589,.05),rim(u,.589,.05),iron);
    }
    m.rod(rim(0,0,-.44),rim(0,0,.162),.105,beam,9);
  }
  for(const dx of [-.32,.32])for(const v of [-.74,0,.74])
    m.lathe(offset(p,dx,.694,v),[[.24,0],[.341,.27],[.29,.61],[.071,.76],[.123,.846],[0,.848]],12,0xc7b18b);
}

export function millYard(scene,mats,stone,wood,p,time,pasture){
  const rnd=random(8323),detail=new Batch(1.83),plaster=new Batch(2),straw=new Batch(.58);
  const craft=workshop(wood);
  tower(detail,wood,p,craft);
  for(const [x,d,a] of cottages){
    const y=soil(x,d)+.08;
    cottage(stone,wood,plaster,frame(x,y,d,a),x,y,d,a,rnd,x> -90,craft);
  }
  for(const [x,d,r] of [[-62,98,.32],[-44,84,.25],[-35,91,.35],[-108,119,.53]]){
    world.colliders.push({x,z:-d,r});
    obstacle(x,d,r*1.3,r*1.3,0,soil(x,d)+4);
  }
  fences(wood,rnd);
  for(const h of [[-92.3,115,1.46],[-94.5,116.2,1.11],[-76.45,126.7,1.21],[-97,125,1.02]])
    haystack(straw,...h,rnd);
  straw.mesh(mats.carving,scene).name='Stacked straw';
  for(const [x,d] of [[-84.98,124.97],[-84.39,125.48],[-92.13,121.92],[-101.95,131.62]])barrel(wood,x,d);
  wagon(wood,-90.65,118.13,-.49);
  craft.finish(scene,mats,'Farm');
  detail.mesh(mats.ashlar,scene).name='Mill courses';
  plaster.mesh(mats.carving,scene).name='Cottage plaster';
  return wheat(scene,time,pasture,rnd);
}
