import * as T from 'three';
import {Batch,offset,shade,tau} from '../pass/masonry.js';

const {sin,cos,PI}=Math;
const oak=0x714528,dark=0x462b1d,honey=0x946542,iron=0x343331,brass=0xd6a450,stone=0xcab18d;
const signs=[-1,1];

// Glazing has its own local coordinates. The timber grain must not run
// across the glass, ironwork or foliage. One set of batches per settlement.
export function workshop(wood){
  const panes=new Batch(),metal=new Batch(),leaves=new Batch(),dress=new Batch(1.55);
  let seed=87476;
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  function pane(p,u,y,w,h,depth,amber=0){
    const corner=(i,j)=>p(u+(i-.5)*w,y+j*h,depth);
    panes.quad(corner(0,0),corner(1,0),corner(1,1),corner(0,1),new T.Color(amber,random(),0));
    panes.uv.splice(-8,8,0,0,1,0,1,1,0,1);
  }
  function ring(p,x,y,z,r,wire,color=brass,n=16){
    const point=i=>p(x+r*cos(i*tau/n),y+r*sin(i*tau/n),z);
    for(let i=0;i<n;i++)metal.rod(point(i),point(i+1),wire,color,5);
  }
  function rivet(p,x,y,z,r=.021,c=brass){
    metal.lathe((u,h,v)=>p(x+u,y+v,z-h),[[r,0],[r*.86,r*.46],[0,r*.75]],7,c);
  }
  function window(p,paint,shutters=true,span=.446){
    // Recess the beads behind the sill and the outer posts.
    wood.box(p,0,.004,-.013,.963,1.286,.139,0x2b1f18);
    const amber=random()<.21?.65:.07;
    for(const s of signs){
      pane(p,s*.208,.105,.375,1.062,-.089,amber);
      wood.box(p,s*.455,-.017,-.045,.093,1.35,.236,oak);
      wood.box(p,s*.407,.076,-.12,.027,1.112,.049,honey);
      if(!shutters)continue;
      // A folded leaf beside the cottage door clears the jamb and hinges.
      const fold=span<.38,w=span/4;
      const flap=(u,h,z=0)=>p(s*(.508+u),h,z-.071-u*(fold?.58:.135));
      for(let i=0;i<4;i++)wood.box(flap,w*(i+.5),.04,0,w-.005,1.194,.077,shade(paint,.88+.12*sin(i*4.35)));
      for(const v of [.16,1.02]){
        wood.box(flap,span*.5,v,-.053,span+.011,.084,.056,dark);
        metal.box(flap,span*.38,v+.02,-.09,span*.83,.045,.02,iron);
        for(const k of [.14,.68])rivet(flap,k*span,v+.041,-.102,.013);
      }
      wood.rod(flap(.029,.24,-.047),flap(span-.023,1.012,-.047),.039,oak,4);
    }
    for(const h of [.064,1.196])wood.box(p,0,h,-.084,.87,.04,.103,honey);
    wood.box(p,0,.058,-.102,.045,1.166,.129,oak);
    wood.box(p,0,.795,-.101,.864,.046,.111,oak);
    wood.box(p,0,1.258,-.056,1.143,.113,.29,dark);
    wood.box(p,0,1.362,-.074,1.19,.044,.328,honey);
    dress.box(p,0,-.085,-.081,1.156,.096,.398,stone);
    dress.box(p,0,-.132,-.055,1.062,.051,.325,0x9b8364);
    for(const s of signs)wood.solid(offset(p,s*.38,0,-.077),[[-.045,-.123],[.045,-.123],[.037,-.243],[-.037,-.243]],.184,oak);
  }
  function entrance(p,width,inn=false){
    const r=width/2,peak=inn?.32:.234,edge=2.144-peak;
    const height=x=>edge+peak*Math.sqrt(Math.max(0,1-(x/r)**2));
    wood.box(p,0,-.038,-.006,width+.238,2.365,.14,dark);
    const count=inn?12:9;
    for(let j=0;j<count;j++){
      const a=j*width/count-r+.004,b=(j+1)*width/count-r-.004;
      wood.solid(p,[[a,.018],[b,.018],[b,height(b)],[a,height(a)]],.088,
        shade(inn?0x713b21:0x935735,.89+.22*random()),-.113);
    }
    for(const s of signs){
      wood.box(p,s*(r+.056),0,-.109,.117,edge+.018,.225,oak);
      wood.box(p,s*(r+.019),.071,-.211,.036,edge-.069,.049,honey);
      dress.box(p,s*(r+.056),-.039,-.097,.177,.285,.292,stone);
      wood.box(p,s*(r+.055),edge-.07,-.114,.177,.093,.27,honey);
    }
    for(let j=0;j<18;j++){
      const arc=(i,l)=>[(r+l)*cos(i*PI/18),edge+(peak+l)*sin(i*PI/18)];
      wood.solid(p,[arc(j,0),arc(j+1,0),arc(j+1,.109),arc(j,.109)],.168,oak,-.126);
      wood.rod(p(...arc(j,.012),-.215),p(...arc(j+1,.012),-.215),.022,honey,5);
    }
    for(const s of inn?signs:[-1]){
      const length=inn?r*.71:width*.56;
      const strip=(u,h,z=0)=>p(s*(r-u),h,z-.17);
      for(const h of [.325,1.68]){
        metal.solid(strip,[[0,h-.058],[length,h-.025],[length+.075,h],[length,h+.025],[0,h+.058]],.032,iron);
        for(const x of [.075,.33,.87])rivet(strip,length*x,h,-.02);
        for(const k of signs){
          const curl=t=>strip(length*(.5+.32*t),h+k*.092*sin(t*2.05),-.009);
          for(let i=0;i<5;i++)metal.rod(curl(i/5),curl((i+1)/5),.016,iron,5);
          rivet(strip,length*.82,h+k*.081,-.023,.017);
        }
        metal.rod(strip(.012,h-.093),strip(.012,h+.093),.027,iron,8);
      }
    }
    if(inn)wood.box(p,0,.025,-.167,.041,2.096,.04,oak);
    for(const s of inn?signs:[1]){
      const x=inn?.163*s:r*.631;
      metal.solid(p,[[x-.087,1.01],[x,.843],[x+.087,1.01],[x,1.172]],.035,iron,-.178);
      rivet(p,x,1.058,-.194,.043);ring(p,x,.988,-.222,.079,.013);
      rivet(p,x,.91,-.198,.014);
    }
    if(!inn){
      const hole=[[-.163,1.335],[0,1.134],[.163,1.335],[0,1.536]];
      metal.solid(p,hole,.033,0x23302b,-.163);
      for(let j=0;j<4;j++)metal.rod(p(...hole[j],-.19),p(...hole[(j+1)%4],-.19),.019,brass,5);
      for(const s of signs)metal.rod(p(.076*s,1.234,-.194),p(-.076*s,1.436,-.194),.013,iron);
    }
    wood.box(p,0,2.274,-.045,width+.462,.133,.331,dark);
    dress.box(p,0,-.245,-.136,width+.376,.269,.554,stone);
  }
  // Front of a small cross gable. Its cheeks run back under the main roof.
  function dormer(p,paint,tile,scale=1,vent=false){
    const f=(x,h,z=0)=>p(x*scale,h*scale,z*scale);
    dress.solid(f,[[-.721,0],[.721,0],[.721,1.05],[0,1.855],[-.721,1.05]],.097,0xe0c392);
    for(const s of signs){
      wood.box(f,s*.686,-.038,.72,.089,1.16,1.56,oak);
      wood.box(f,s*.668,-.005,-.076,.105,1.128,.103,dark);
      wood.rod(f(0,1.87,-.151),f(.863*s,.934,-.151),.089,dark,5);
      const q=(a,z,h=0)=>f(s*.89*a,1.92-a*.987+h,z);
      wood.quad(q(0,-.2),q(1,-.2),q(1,2.24),q(0,2.24),dark);
      for(let j=0;j<6;j++)for(let i=0;i<9;i++){
        const v=j/6,t=(j+1)/6,z=-.212+i*.276;
        const c=shade(tile,.76+random()*.43);
        const a=q(t,z,.072),b=q(t,z+.273,.072);
        dress.quad(q(v,z,.018),q(v,z+.273,.018),b,a,c);
        dress.quad(a,b,q(t,z+.273),q(t,z),shade(c,.55));
      }
      metal.rod(q(0,-.228,.045),q(1,-.228,.045),.037,0xb98146,6);
    }
    wood.box(f,0,1.034,-.053,1.444,.1,.163,dark);
    wood.box(f,0,1.104,-.062,.092,.681,.135,oak);
    wood.rod(f(0,1.943,-.277),f(0,1.943,2.33),.093,tile,7);
    if(vent)for(let i=0;i<7;i++)wood.box(f,0,.114+i*.123,-.09,1.108,.094,.14,oak);
    else window((u,h,v)=>f(.84*u,.114+h*.677,v-.053),paint,false);
  }
  function ivy(p,x,y,length,spread,depth){
    for(let j=0;j<Math.ceil(spread*12);j++){
      const u=(random()-.5)*spread,run=length*(.21+.79*random())*(1-.7*Math.abs(u/spread));
      let a=p(x+u,y,depth);
      for(let i=1;i<run/.066+1;i++){
        const t=i*.066,dx=u+.083*sin(4*t+j)+.047*sin(9*t+2*j),z=depth-.043*sin(t*5+j)-.027*random();
        const b=p(x+dx,y-t,z);
        leaves.rod(a,b,.009,0x51482a,3);a=b;
        for(const side of signs){
          const angle=random()*.87+.14,r=.072+.079*random(),c=shade(random()<.22?0x89933a:0x4e6a2f,.55+.88*random());
          const pt=(l,w,warp=0)=>p(x+dx+side*r*(l*sin(angle)+w*cos(angle)),y-t+r*(w*sin(angle)-l*cos(angle)),z-r*(warp+.38*l));
          for(const k of signs)leaves.face([b,pt(.22,k*.47),pt(.56,k*.39),pt(1,0,.19),pt(.44,0,.21)],k===1?c:shade(c,.75));
        }
      }
    }
  }
  function finish(scene,mats,label){
    const glass=new T.ShaderMaterial({vertexColors:true,side:T.DoubleSide,
      vertexShader:`
        varying vec2 st; varying vec3 ray,face,tint;
        void main(){
          st=uv; tint=color; face=mat3(modelMatrix)*normal;
          ray=cameraPosition-(modelMatrix*vec4(position,1.)).xyz;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader:`
        varying vec2 st; varying vec3 ray,face,tint;
        void main(){
          vec3 view=normalize(ray),n=normalize(face);
          vec2 v=vec2(st.x*1.64,st.y*3.62),d=vec2(v.x+v.y,v.x-v.y);
          vec2 diff=abs(fract(d+.5)-.5),px=max(fwidth(d),vec2(.0001));
          vec2 line=smoothstep(vec2(.017)-.5*px,vec2(.017)+.5*px,diff);
          float lead=mix(min(line.x,line.y),.92,smoothstep(.19,.61,max(px.x,px.y)));
          float warp=fract(sin(dot(floor(d),vec2(3.314,5.117)))*217.3);
          float horizon=reflect(-view,n).y+(warp-.5)*.066+.085*sin(13.*view.x+2.*view.z);
          float sheen=pow(max(0.,1.-abs(dot(view,n))),3.);
          vec3 glass=mix(vec3(.021,.036,.039),vec3(.104,.189,.239),smoothstep(-.087,.22,horizon));
          float drape=smoothstep(.23,.465,abs(st.x-.5)+.092*cos(5.6*st.y));
          glass+=tint.x*vec3(.58,.283,.078)*(.29+drape*.71)*(.39+.52*tint.y);
          glass=glass*(.82+.26*warp)+vec3(.29,.36,.42)*sheen;
          glass*=.59+.41*smoothstep(0.,.15,min(st.x,1.-st.x)*min(1.,(1.-st.y)*7.));
          gl_FragColor=vec4(mix(vec3(.015,.019,.018),glass,lead),1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`});
    panes.mesh(glass,scene,false).name=label+' leaded windows';
    dress.mesh(mats.carving,scene).name=label+' dressings';
    leaves.mesh(mats.plain,scene,false).name=label+' ivy';
    metal.mesh(new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.51,metalness:.38}),scene).name=label+' fittings';
  }
  return {window,entrance,dormer,ivy,ring,rivet,metal,dress,finish};
}
