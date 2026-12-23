import * as T from 'three';

const {sin,cos,PI,sqrt}=Math;
const {smoothstep:step}=T.MathUtils;
const sky=(a,b)=>new T.Vector3(sin(a)*cos(b),sin(b),-cos(a)*cos(b));
const bearing=.731,altitude=.535;
const pole=sky(bearing,altitude),east=sky(bearing+PI/2,0),north=east.clone().cross(pole);
const project=(x,y)=>pole.clone().addScaledVector(east,x).addScaledVector(north,y).normalize();
const radius=1490;

// A forked tail and two swept wings recall the courier. Every vertex is a
// direction on the sky sphere, so the chart follows the sky through the pan.
const chart=[[0,0],[.069,.026],[.119,.016],[.156,.028],
  [-.083,.093],[-.191,.137],[-.136,.043],[-.06,.005],
  [-.029,-.058],[-.112,-.132],[-.107,-.073],[-.171,-.083],[-.096,-.026],
  [.084,-.079],[.21,-.115],[.146,-.046],[.061,-.014]];
const lines=[[0,1],[1,2],[2,3],[0,4],[4,5],[5,6],[6,7],[7,0],
  [0,13],[13,14],[14,15],[15,16],[16,1],[0,8],[8,9],[9,10],[10,11],[11,12],[12,7]];
const points=chart.map(([x,y])=>project(x,y).multiplyScalar(radius));
export const labelDirection=project(.006,-.185);

export function constellation(scene,night){
  const group=new T.Group();group.name='First light';group.visible=false;scene.add(group);
  const clock={value:0},reveal={value:-1},size={value:1},rise={value:0};
  let seed=581144;
  const rand=()=>(seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
  const stars=[],specs=[];
  function add(v,r,lum,kind=0){
    stars.push(v.x,v.y,v.z);specs.push(r,lum,rand()*9,kind);
  }
  // Independent seed: revisiting the sky never alters terrain generation.
  for(let i=0;i<14300;i++){
    const a=rand()*PI*2,b=Math.asin(rand()),r=rand()**8;
    add(sky(a,b).multiplyScalar(radius),2.1+3.5*r,(.27+2.24*r)*step(b,.064,.29));
  }
  for(let i=0;i<3300;i++){
    const a=rand()*1.98+.075,b=.55+.59*(a-1.015)+(rand()+rand()+rand()-1.5)*.23;
    if(b>.13)add(sky(a,b).multiplyScalar(radius),1.8+rand()*1.9,.22+rand()*.6);
  }
  for(let i=1;i<points.length;i++){
    const stroke=lines.findIndex(([a,b])=>a===i||b===i);
    add(points[i],i%4?15:19,1.04,2+stroke);
  }
  const head=stars.length/3;add(points[0],162,1,1);
  const geo=new T.BufferGeometry(),xyz=new T.Float32BufferAttribute(stars,3);
  geo.setAttribute('position',xyz);geo.setAttribute('spec',new T.Float32BufferAttribute(specs,4));
  const opts={transparent:true,blending:T.AdditiveBlending,depthWrite:false};
  const spark=new T.ShaderMaterial({...opts,uniforms:{clock,night,reveal,size,rise},
    vertexShader:`
      attribute vec4 spec;
      uniform float clock,night,reveal,size,rise;
      varying vec3 tone; varying float kind,lit;
      void main(){
        kind=spec.w;
        float twinkle=.8+.2*sin(clock*(1.13+.13*spec.z)+31.*spec.z);
        tone=mix(vec3(.48,.71,1.),vec3(1.,.74,.46),smoothstep(3.,8.,spec.z));
        lit=spec.y*twinkle*smoothstep(.48,1.,night);
        float diameter=spec.x;
        if(kind>1.5){
          float k=smoothstep(0.,.24,reveal-.055*(kind-2.)-.107);
          lit*=.09+2.6*k;diameter*=.26+.74*k;tone=vec3(1.,.79,.42);
        }else if(kind>.5){
          lit=rise*(1.04+.13*twinkle);tone=vec3(1.,.69,.29);
          diameter*=.76+.24*rise;
        }
        gl_PointSize=max(1.,size*diameter);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec3 tone; varying float kind,lit;
      void main(){
        vec2 p=gl_PointCoord*2.-1.;float r=length(p);
        if(r>1.)discard;
        vec3 c;
        if(kind<.5)c=tone*exp(-6.9*r*r);
        else {
          float k=kind<1.5?1.:0.;
          float b=mix(19.,61.,k);
          float beam=exp(-abs(p.x*p.y)*b*7.)*pow(1.-r,2.);
          float diagonal=exp(-abs(p.x*p.x-p.y*p.y)*b*4.)*pow(1.-r,6.);
          c=tone*(.55*exp(-4.6*r)+1.9*beam+.74*diagonal);
          c+=vec3(1.,.91,.66)*(7.*exp(-b*r)+1.4*exp(-b*.34*r));
        }
        gl_FragColor=vec4(c*lit,1.);
      }`
  });
  const skyPoints=new T.Points(geo,spark);skyPoints.frustumCulled=false;group.add(skyPoints);
  // Fine pen strokes have a luminous leading edge as the drawing unfolds.
  const ink=[],coords=[];
  function stroke(a,b,t,weight,width){
    const delta=b.clone().sub(a),n=delta.clone().cross(a).normalize().multiplyScalar(width);
    for(const [u,v] of [[0,-1],[0,1],[1,-1],[1,-1],[0,1],[1,1]]){
      const p=a.clone().addScaledVector(delta,u).addScaledVector(n,v);
      ink.push(p.x,p.y,p.z);coords.push(t+u*.16,v,weight);
    }
  }
  lines.forEach(([a,b],i)=>stroke(points[a],points[b],.055*i,1,1.42));
  // Fragmented brass graduation ring. Leave breaks at the wing tips.
  for(let i=0;i<180;i++){
    const a=PI*i/90,b=a+.031;
    const at=(a,r)=>project(r*cos(a),r*sin(a)).multiplyScalar(radius);
    if(Math.abs(sin(a))>.33&&Math.abs(cos(a))>.14)stroke(at(a,.189),at(b,.189),1.1,.36,1.02);
    if(i%3===0)stroke(at(a,.194),at(a,i%15?.199:.209),1.16,.67,1.3);
  }
  const outline=new T.BufferGeometry();
  outline.setAttribute('position',new T.Float32BufferAttribute(ink,3));
  outline.setAttribute('pen',new T.Float32BufferAttribute(coords,3));
  const line=new T.Mesh(outline,new T.ShaderMaterial({...opts,side:T.DoubleSide,forceSinglePass:true,
    uniforms:{night,reveal},vertexShader:`
      attribute vec3 pen; varying vec3 v;
      void main(){v=pen;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`
      uniform float night,reveal;varying vec3 v;
      void main(){
        float age=reveal-v.x;
        float alpha=smoothstep(0.,.17,age)*(1.-smoothstep(.04,1.,abs(v.y)));
        gl_FragColor=vec4(vec3(.87,.51,.19)*(.77+2.3*exp(-8.*abs(age-.16))),v.z*alpha*night);
      }`
  }));
  group.add(line);
  // Let the first night frame initialise the stroke buffers. With negative
  // reveal the shader writes no light, then the mesh can sleep until naming.
  let penReady=false;
  line.onAfterRender=()=>{penReady=true};
  const pos=new T.Vector3();
  const origin=scene.getObjectByName('Academy').localToWorld(new T.Vector3(122,139,-213));
  return {group,update(camera,age,draw,scale){
    group.visible=night.value>0;
    if(!group.visible)return;
    group.position.copy(camera.position);
    clock.value=age;size.value=scale;
    reveal.value=draw;line.visible=draw>=0||!penReady;
    const k=step(age,.95,3.2);
    rise.value=step(age,.81,1.57)*night.value*(1+1.7*step(draw,0,.24)*(1-step(draw,.24,1.42)));
    pos.copy(origin).sub(camera.position).normalize().lerp(pole,k);
    pos.y+=sin(k*PI)*.114;
    pos.normalize().multiplyScalar(radius);
    xyz.setXYZ(head,pos.x,pos.y,pos.z);xyz.clearUpdateRanges();xyz.addUpdateRange(head*3,3);xyz.needsUpdate=true;
  }};
}
