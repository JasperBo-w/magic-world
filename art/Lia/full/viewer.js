import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
const r=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
const canvas=r.domElement;document.body.prepend(canvas);
let cam=new T.OrthographicCamera(-1,1,1,-1,.1,4),scene=new T.Scene(),pivot=new T.Group();
scene.add(pivot);cam.position.z=2;
const target=new T.WebGLRenderTarget(1,1,{depthTexture:new T.DepthTexture(1,1),samples:4});
const post=new T.Scene(),flat=new T.OrthographicCamera(-1,1,1,-1,0,1);
const pixel=new T.Vector2(),feet=new T.Vector4(),plane=new T.Vector2();
post.add(new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
 uniforms:{source:{value:target.texture},zbuf:{value:target.depthTexture},pixel:{value:pixel},feet:{value:feet},plane:{value:plane}},
 vertexShader:'varying vec2 v; void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
 fragmentShader:`varying vec2 v;uniform sampler2D source,zbuf;uniform vec2 pixel,plane;uniform vec4 feet;
 void main(){
 float d=texture2D(zbuf,v).r; vec3 c=texture2D(source,v).rgb;
 float edge=0.,ao=0.;
 for(int i=0;i<8;i++){float t=float(i)*.785398;float z=texture2D(zbuf,v+pixel*vec2(cos(t),sin(t))).r;
 edge+=smoothstep(.002,.014,z-d);
 if(d<.99){
  for(int j=1;j<=3;j++){
   float dz=d-texture2D(zbuf,v+vec2(cos(t+float(j)),sin(t+float(j)))*plane*float(j)*.009).r;
   ao+=smoothstep(.001,.006,dz)*(1.-smoothstep(.012,.031,dz));
  }
 }
}
 if(d>.99){
 c=mix(vec3(.996,.955,.863),vec3(.857,.766,.66),dot(v-.5,v-.5)*1.65);
 vec2 q=(v-vec2(.5,feet.z))/plane;
 vec2 a=vec2(q.x-feet.x,q.y),b=vec2(q.x-feet.y,q.y);
 vec2 falloff=vec2(67.,3200.);
 float shadow=.185*exp(-9.*q.x*q.x-580.*q.y*q.y)+.29*exp(-min(dot(a*a,falloff),dot(b*b,falloff)));
 c*=1.-feet.w*shadow*vec3(.83,1.,1.07);
 }
 else c=mix(c*(1.-ao*.019),vec3(.014,.004,.005),.91*smoothstep(.16,3.25,edge));
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
 }`
})));
let turn=location.hash==="#left"?-Math.PI/2:location.hash==="#back"?Math.PI:location.hash==="#right"?Math.PI/2:-.31,tilt=0,zoom=1,spin=false,drag,wire=false,model,dirty=true,focus=.86;
let hand=0;
const isolate={value:0};
function resize(){
 const w=innerWidth,h=innerHeight,ratio=Math.min(devicePixelRatio*1.4,2,2450/Math.max(w,h));
 r.setPixelRatio(ratio);r.setSize(w,h);target.setSize(canvas.width,canvas.height);
 pixel.set(1/canvas.width,1/canvas.height).multiplyScalar(Math.max(1.12,Math.min(canvas.width,canvas.height)/770));dirty=true;
}
resize();onresize=resize;
function paint(){
 const h=1.015/zoom*Math.max(1,(hand?.61:.42)*innerHeight/innerWidth),w=h*innerWidth/innerHeight;
 const shift=window.clean?0:(innerWidth<=720?.004:.05)*h;
 plane.set(.5/w,.5/h);
 feet.set(-.153*Math.cos(turn)+.053*Math.sin(turn),.153*Math.cos(turn)+.053*Math.sin(turn),.5+(shift-focus)/(2*h),Math.max(0,1-Math.abs(tilt)*9));
 model.position.set(-hand*.28,-focus,hand?-.034:0);
 isolate.value=hand;
 if(hand)feet.w=0;
 Object.assign(cam,{left:-w,right:w,top:h-shift,bottom:-h-shift});cam.updateProjectionMatrix();
 pivot.rotation.set(tilt,turn,0,'XYZ');r.setRenderTarget(target);r.render(scene,cam);r.setRenderTarget(null);r.render(post,flat);dirty=false;
}
const vs=`varying vec3 N,C,P;void main(){N=normalMatrix*normal;C=color.rgb;P=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
const fs=`varying vec3 N,C,P;uniform float kind,isolate;
 void main(){
 if(isolate!=0. && P.x*isolate<.123)discard;
 vec3 n=normalize(N)*(gl_FrontFacing?1.:-1.);
 float k=dot(n,normalize(vec3(-.45,.65,.83))),rim=pow(1.-max(0.,n.z),3.);
 vec3 c=C;
 if(kind==7.){
 // Broad side light keeps the fingertip pads and the webbing readable.
 float soft=clamp(.52+.48*dot(n,normalize(vec3(-.53,.72,.52))),0.,1.);
 float bounce=.26+.74*max(0.,n.z);
 c*=mix(vec3(.68,.49,.46),vec3(1.09,1.08,1.03),mix(soft,bounce,.32));
 c+=vec3(.051,.028,.016)*rim;
 c+=vec3(.044,.027,.017)*pow(max(0.,dot(n,normalize(vec3(-.4,.47,1.)))),16.);
 }else if(kind==1.){
 c*=mix(vec3(.70,.53,.50),vec3(1.06,1.045,1.01),smoothstep(-.42,.25,k));
 c+=vec3(.058,.032,.017)*rim;
 }else if(kind==2.){
 c*=.49+.35*smoothstep(-.12,.04,k)+.28*max(0.,k);
 float shine=pow(max(0.,dot(n,normalize(vec3(-.3,.58,1.)))),10.);
 c+=vec3(.145,.068,.041)*shine*(.36+.18*smoothstep(.57,.76,sin(P.y*140.+P.x*56.)))+vec3(.092,.048,.027)*rim*smoothstep(.1,.8,n.y-n.x*.6);
 }else if(kind==3.){
 c*=.55+.65*smoothstep(-.15,.5,k);c+=vec3(.75,.53,.26)*pow(max(0.,k),10.);
 }else if(kind==4. || kind==5.){
 float key=smoothstep(-.24,.26,k);
 c*=.55+.25*key+.32*max(k,0.);
 c*=mix(vec3(.86,.8,.94),vec3(1.05,1.,.97),key);
 c+=vec3(.043,.034,.044)*rim*smoothstep(-.25,.7,n.y-n.x*.6);
 if(kind==5.)c+=vec3(.09,.052,.03)*pow(max(0.,dot(n,normalize(vec3(-.34,.51,1.)))),19.);
 }else if(kind==6.){
 c*=.64+.64*smoothstep(-.18,.64,k);
 c+=vec3(.25,.49,.38)*pow(max(0.,dot(n,normalize(vec3(-.4,.4,1.)))),24.);
 }
 gl_FragColor=vec4(c,1.);
 }`;
const loader=new GLTFLoader();
loader.parse(Uint8Array.from(atob(document.getElementById('asset').textContent),c=>c.charCodeAt(0)).buffer,'',g=>{
 model=g.scene;pivot.add(model);
 let triangles=0;model.traverse(o=>{if(!o.isMesh)return;
 const name=o.material.name,kind=/hands/.test(name)?7:/Skin|Neck/.test(name)?1:/Chestnut|Fringe|Chignon|silk/.test(name)?2:/gold/.test(name)?3:/Linen|Wool|Twill/.test(name)?4:/Saddle/.test(name)?5:/Jade/.test(name)?6:0;
 triangles+=o.geometry.index.count/3;
 o.userData.handPart=/hands|bishop/.test(name);
 o.material=new T.ShaderMaterial({vertexShader:vs,fragmentShader:fs,uniforms:{kind:{value:kind},isolate},vertexColors:true,side:T.DoubleSide});
 });
 window.stats={triangles,parts:model.children.length};
 if(location.hash==='#hands')inspect(1);
 paint();window.ready=true;
},e=>{throw e});
const btn=document.querySelector('#spin');
function toggle(b){spin=b;btn.textContent=b?'暂停':'自动旋转';btn.setAttribute('aria-pressed',b)}
function inspect(side){
 if(hand&&!side)turn=-.31;
 hand=side;toggle(false);tilt=0;
 model.traverse(o=>{if(o.isMesh)o.visible=!hand||o.userData.handPart});
 if(side){focus=.894;zoom=9.25;turn=-side*.83}
 document.querySelectorAll('[data-turn]').forEach((b,i)=>b.textContent=(side?['手背','斜侧','拇指侧','小指侧','掌心']:['正面','斜侧','朝左','朝右','背面'])[i]);
 document.querySelectorAll('[data-hand]').forEach(b=>b.setAttribute('aria-pressed',Number(b.dataset.hand)===side));
 dirty=true;
}
document.querySelectorAll('[data-hand]').forEach(b=>b.onclick=()=>inspect(+b.dataset.hand));
document.querySelectorAll('[data-turn]').forEach(b=>b.onclick=()=>{toggle(false);turn=hand?hand*({'0':-.82,'-45':-.18,'-90':.76,'90':-2.38,'180':2.32})[b.dataset.turn]:Number(b.dataset.turn)*Math.PI/180;tilt=0;dirty=true});
document.querySelectorAll('[data-focus]').forEach(b=>b.onclick=()=>{
 inspect(0);[focus,zoom]=b.dataset.focus.split(',').map(Number);tilt=0;dirty=true;
});
btn.onclick=()=>toggle(!spin);
document.querySelector('#wire').onclick=e=>{wire=!wire;model.traverse(o=>{if(o.isMesh)o.material.wireframe=wire});e.target.setAttribute('aria-pressed',wire);dirty=true};
canvas.onpointerdown=e=>{toggle(false);drag=[e.clientX,e.clientY];canvas.setPointerCapture(e.pointerId)};
canvas.onpointermove=e=>{if(!drag)return;turn+=(e.clientX-drag[0])*.009;tilt=T.MathUtils.clamp(tilt+(e.clientY-drag[1])*.007,-1.36,1.36);drag=[e.clientX,e.clientY];dirty=true};
canvas.onpointerup=canvas.onpointercancel=()=>drag=null;
canvas.onwheel=e=>{
 const prev=zoom;zoom=T.MathUtils.clamp(zoom*Math.exp(-e.deltaY*.001),hand?6:.85,hand?15:6);
 focus=T.MathUtils.clamp(focus+2.03*(.5-e.clientY/innerHeight)*(1/prev-1/zoom),.1,1.58);
 if(zoom<=1.02)focus=.86;dirty=true
};
let last=performance.now();
function frame(t){if(spin){turn+=Math.min(t-last,60)*.00052;dirty=true}last=t;if(dirty&&model)paint();requestAnimationFrame(frame)}
requestAnimationFrame(frame);
window.shot=(a,x=0,z=1,f=.86,side=0)=>{if(hand!==side)inspect(side);turn=a;tilt=x;zoom=z;focus=f;paint();return canvas.toDataURL('image/jpeg',.965).split(',')[1]};

