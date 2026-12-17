// 局部 +Z 朝前。按关节合批，铠片、嵌线和发光刃共用同一套查克拉材质。
import * as THREE from 'three';

const V = (x=0,y=0,z=0) => new THREE.Vector3(x,y,z);
const X=V(1), Y=V(0,1), Z=V(0,0,1), DOWN=V(0,-1);
const {sin,cos,PI} = Math;
const ease = (x)=>THREE.MathUtils.smootherstep(x,0,1);
const mix = THREE.MathUtils.lerp;
const ink=0x260847, deep=0x45118c, violet=0x7736ce, iris=0x9c4cf6, lilac=0xd193ff;
const edgeLight=0xb565ff, pale=0xeccaff, ice=0x7cdeff, star=0xf3fbff;
const group=(parent,x=0,y=0,z=0)=>{
  const g=new THREE.Group(); parent.add(g); g.position.set(x,y,z); return g;
};

function astralSurface(){
  const mat=new THREE.ShaderMaterial({
    side:THREE.DoubleSide, transparent:true, depthWrite:true,
    uniforms:{ time:{value:0},alpha:{value:0},pulse:{value:0},rise:{value:0},baseY:{value:0} },
    vertexShader:`
      attribute vec4 pigment;
      varying vec4 tint;
      varying vec3 norm, eye, local;
      varying float height;
      uniform float baseY;
      void main(){
        tint=pigment;
        vec4 p=vec4(position,1.);
        local=position;
        height=(modelMatrix*p).y-baseY;
        norm=normalMatrix*normal;
        eye=-(modelViewMatrix*p).xyz;
        gl_Position=projectionMatrix*vec4(-eye,1.);
      }`,
    fragmentShader:`
      varying vec4 tint;
      varying vec3 norm,eye,local;
      varying float height;
      uniform float time,alpha,pulse,rise;
      void main(){
        float line=rise-height+.31*sin(local.x*3.+time*5.);
        if(line<0. || alpha<.005) discard;
        vec3 n=normalize(norm), v=normalize(eye);
        n*=gl_FrontFacing?1.:-1.;
        float rim=pow(max(0.,1.-abs(dot(n,v))),3.);
        float light=dot(n,normalize(vec3(-.45,.78,.39)));
        float wash=.5+.5*sin(2.3*height-3.*time+1.8*sin(local.x*2.+local.z));
        float streak=pow(max(0.,sin(height*1.8+local.x*.73-time*2.2)),18.);
        float facet=.53+.30*smoothstep(-.6,.18,light)+.46*smoothstep(.42,.52,light);
        vec3 c=tint.rgb*(facet*.8+.25*wash+.31*streak+.24*pulse);
        c+=vec3(.55,.149,.91)*rim*(.68+.32*wash);
        float flow=pow(.5+.5*sin(height*3.4+local.x*1.3-time*4.+sin(local.z*2.+time)),8.);
        c+=vec3(.135,.033,.25)*flow*(.67+pulse);
        float glow=tint.a;
        c=mix(c,tint.rgb*(1.12+.23*sin(time*3.+height)+glow*.46+pulse*.55),min(1.,glow));
        c+=vec3(.53,.25,.85)*(1.-smoothstep(0.,.55,line))*2.;
        gl_FragColor=vec4(c,alpha*min(1.,.46+.42*rim+.35*glow+.12*wash));
      }`
  });
  mat.forceSinglePass=true;
  return mat;
}

// One non-indexed faceted surface per moving part. A section is [x,y,z,halfWidth,halfDepth].
function sculpt(parent,mat,draw,name){
  const pos=[], pigment=[], color=new THREE.Color();
  function tri(a,b,c,tone,glow=0){
    pos.push(...a,...b,...c); color.setHex(tone);
    for(let i=0;i<3;i++)pigment.push(color.r,color.g,color.b,glow);
  }
  function quad(a,b,c,d,tone,glow){tri(a,b,c,tone,glow);tri(a,c,d,tone,glow);}
  function loft(rings,tones,n=10,glow=0){
    let prev;
    rings.forEach(([x,y,z,w,d],i)=>{
      const row=Array.from({length:n},(_,j)=>[x+sin(2*PI*j/n)*w,y,z+cos(2*PI*j/n)*d]);
      for(let j=0;j<n;j++){
        const k=(j+1)%n;
        const tone=Array.isArray(tones)?tones[Math.max(0,i-1)%tones.length]:tones;
        if(prev)quad(prev[j],prev[k],row[k],row[j],tone,glow);
        if(i===0||i===rings.length-1)tri(row[j],row[k],[x,y,z],tone,glow);
      }
      prev=row;
    });
  }
  // A folded plate with two differently coloured faces, along a curved centre ridge.
  function vane(path,axis,normal,a,b,glow=0){
    let prev;
    for(const [x,y,z,w,d=0] of path){
      const p=V(x,y,z);
      const l=p.clone().addScaledVector(axis,-w).toArray(),r=p.clone().addScaledVector(axis,w).toArray();
      const h=p.clone().addScaledVector(normal,d).toArray(),k=p.addScaledVector(normal,-d).toArray();
      if(prev){
        quad(prev.l,prev.h,h,l,a,glow);quad(prev.h,prev.r,r,h,b,glow);
        quad(prev.r,prev.k,k,r,b,glow);quad(prev.k,prev.l,l,k,a,glow);
      }
      prev={l,r,h,k};
    }
  }
  function wire(points,r,tone,glow=0){
    let last;
    for(let i=0;i<points.length;i++){
      const p=V(...points[i]);
      const tangent=V(...points[Math.min(points.length-1,i+1)]).sub(V(...points[Math.max(0,i-1)])).normalize();
      const a=V().crossVectors(tangent,Math.abs(tangent.z)>.92?Y:Z).normalize();
      const b=V().crossVectors(tangent,a);
      const row=[a,b,a.clone().negate(),b.clone().negate()].map(v=>p.clone().addScaledVector(v,r).toArray());
      if(last)for(let j=0;j<4;j++)quad(last[j],last[(j+1)%4],row[(j+1)%4],row[j],tone,glow);
      last=row;
    }
  }
  function jewel(x,y,z,w,h,tone,glow=0){
    vane([[x,y-h,z,0],[x,y,z,w,w*.48],[x,y+h,z,0]],X,Z,tone,tone,glow);
  }
  draw({loft,vane,wire,jewel,quad,tri});
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('pigment',new THREE.Float32BufferAttribute(pigment,4));
  g.computeVertexNormals();
  const mesh=new THREE.Mesh(g,mat); mesh.name=name; mesh.renderOrder=8; parent.add(mesh); return mesh;
}

export function createChakraGuard(root){
  const mat=astralSurface(), u=mat.uniforms, titan=group(root);
  const hips=group(titan,0,4.85), torso=group(hips,0,.48), head=group(torso,0,4.24,.16);
  const sides=[-1,1];
  // A separate upper skeleton grows out of the small rib shield before the armour seals.
  const boneMat=astralSurface(), bone=boneMat.uniforms;
  const frame=sculpt(titan,boneMat,({loft,wire,vane})=>{
    for(let i=0;i<11;i++){
      const y=4.31+.48*i,z=-1.11+.22*cos(i*.58);
      loft([[0,y-.24,z,.28,.21],[0,y+.09,z,.48,.37],[0,y+.22,z,.31,.23]],[iris,lilac],8,.61);
    }
    for(const s of sides){
      for(let j=0;j<6;j++){
        const y=4.44+j*.68,w=1.45+j*.245;
        const path=Array.from({length:17},(_,i)=>{
          const a=i*2.98/16;
          return [s*sin(a)*w,y+.63*sin(a)-.24*i/16,-cos(a)*w*.58];
        });
        wire(path,.175,iris,.57);
        wire(path.map(([x,y,z])=>[x,y+.126,z]),.049,pale,.93);
      }
      wire([[0,8.99,-.94],[1.43*s,9.22,-.79],[2.96*s,8.56,-.11],[3.62*s,6.18,-.4]],.31,lilac,.48);
      for(const f of sides)wire([[3.62*s,6.24,-.4],[s*(3.42+.2*f),5.31,1.04],[2.47*s,5.6,2.83]],.156,iris,.65);
      for(let j=0;j<4;j++)wire([[2.47*s,5.6,2.83],[2.29*s,5.03+j*.31,3.51],[1.74*s,5.1+j*.24,3.87]],.11,lilac,.73);
      vane([[.08*s,10.23,1,.03],[.5*s,10.38,1,.19,.04],[.96*s,10.64,.64,0]],Y,Z,0xffd136,0xfff6bd,2);
      wire([[.99*s,10.31,.49],[.86*s,9.78,.7],[.54*s,9.33,.82],[0,9.27,.88]],.143,lilac,.58);
    }
    loft([[0,9.68,.04,.62,.73],[0,10.16,.05,1,.89],[0,10.95,-.06,1.13,1.11],[0,11.57,-.14,.64,.75],[0,11.72,-.14,.25,.26]],[deep,ink,violet,iris],12);
    for(let j=-3;j<=3;j++)wire([[j*.145,9.76,.93],[j*.135,9.42,.95]],.059,pale,.8);
  },'Guard.Skeleton');
  frame.renderOrder=7;
  frame.visible=false;
  sculpt(hips,mat,({loft,vane,wire,jewel})=>{
    loft([[0,-.86,0,1.5,.98],[0,-.2,0,1.64,1.14],[0,.24,0,1.53,1],[0,.57,0,1.35,.92]],[deep,violet,ink]);
    for(let i=0;i<10;i++){
      const a=(i+.5)*PI/5, x=sin(a),z=cos(a);
      const axis=V(z,0,-x),normal=V(x,0,z);
      const path=[[1.43,.34,.42],[1.73,-.24,.53],[2.05,-1.35,.62],[2.26,-1.96+.45*Math.abs(x),.51],[2.28,-2.28+.5*Math.abs(x),.02]];
      vane(path.map(([r,y,w])=>[r*x,y,r*z*.75,w,.16]),axis,normal,violet,deep);
      for(let j=0;j<3;j++){
        const r=1.8+.2*j,y=-.33-.46*j;
        wire([[-.53,y+.12],[0,y-.11],[.53,y+.12]].map(([q,h])=>[x*r+z*q,h,.76*z*r-x*q]),.039,j===0?edgeLight:iris,.52);
      }
    }
    for(const s of sides)jewel(0,-.05,1.28*s,.46,.47,edgeLight,.45);
  },'Guard.Tassets');

  sculpt(torso,mat,({loft,vane,wire,jewel})=>{
    loft([[0,-.2,0,1.23,.91],[0,.9,0,1.41,.96],[0,2.56,0,2.34,1.28],[0,3.36,0,2.51,1.26],[0,3.92,0,1.29,.9],[0,4.53,0,.74,.71]],[ink,deep,violet,deep,ink],12);
    for(const f of sides){
      for(const s of sides){
        for(let i=0;i<4;i++){
          const y=.2+i*.57,w=1.47+.29*i, z=f*(1.04+.111*i);
          const path=[[0,y,z,.08],[s*w*.43,y+.22,z*.99,.31,.21],[s*w*.84,y+.49,z*.71,.34,.22],[s*w,y+1.04,z*.32,.02]];
          vane(path,Y,Z,i%2?deep:violet,iris);
          wire(path.map(([x,y,z,w])=>[x,y-w*.85,z+f*.061]),.045,i===3?edgeLight:lilac,.56);
        }
        vane([[0,2.17,1.47*f,.03],[1.18*s,2.92,1.31*f,.6,.37],[2.28*s,3.58,.74*f,.5,.29],[2.87*s,4.08,.5*f,.02]],Y,Z,deep,violet);
        wire([[0,2.01,1.6*f],[1.29*s,2.61,1.62*f],[2.43*s,3.33,1.08*f]],.078,edgeLight,.5);
        wire([[0,1.8,1.54*f],[1.29*s,2.4,1.55*f],[2.22*s,3.03,1.13*f]],.038,pale,.7);
      }
      // A segmented luminous spine remains visible inside the translucent armour.
      for(let i=0;i<7;i++){
        const y=.22+i*.5,z=f*(1.13+.15*y);
        loft([[0,y-.24,z,.16,.09],[0,y+.07,z,.33,.2],[0,y+.19,z,.26,.15]],[violet,lilac],6,.42);
      }
    }
    for(const s of sides){
      for(let i=0;i<3;i++){
        const x=s*(2.78+i*.23),y=3.99-i*.48;
        loft([[x,y-.63,0,1.12,1.03],[x,y-.54,0,1.17,1.08],[x,y-.06,0,1.02,.99],[x,y+.3,0,.7,.65]],[i===0?edgeLight:iris,i%2?deep:violet,iris],8);
        for(const f of sides){
          vane([[1.8*s,y-.23,.55*f,.02],[3*s,y-.13,1.12*f,.52,.16],[3.86*s,y+.15,.85*f,.39,.1],[4.56*s,y+.92,.52*f,.01]],Y,Z,deep,iris);
          wire([[2.13*s,y-.43,.93*f],[3.03*s,y-.65,1.13*f],[3.88*s,y-.25,.89*f],[4.56*s,y+.92,.52*f]],.046,i===0?edgeLight:lilac,.67);
        }
      }
    }
    loft([[0,3.52,0,1.33,1.09],[0,4.13,-.08,1.63,1.16],[0,4.27,-.11,1.61,1.12]],[deep,edgeLight],10);
  },'Guard.Cuirass');
  sculpt(head,mat,({loft,vane,wire,jewel})=>{
    loft([[0,-.33,.3,.35,.51],[0,.1,.23,.78,.85],[0,.97,0,1.07,1.05],[0,1.63,-.12,.84,.78],[0,1.98,-.23,.22,.36]],[deep,ink,violet,iris],10);
    for(let i=0;i<3;i++){
      const y=.02+i*.39;
      loft([[0,y-.18,-.52,1.39-i*.11,.99],[0,y-.1,-.49,1.36-i*.1,1.03],[0,y+.35,-.41,1.08,.89]],[i===0?edgeLight:iris,deep],10);
    }
    for(const s of sides){
      vane([[.08*s,.69,1.11,.045],[.43*s,.79,1.09,.095,.05],[.95*s,1,.69,.01]],Y,Z,0xffbd36,0xfff287,2.3);
      vane([[0,.84,1.16,.04],[.67*s,1.14,.96,.23,.16],[1.5*s,1.74,.29,0]],Y,Z,violet,iris);
      vane([[.41*s,-.41,.92,.01],[.74*s,.29,.83,.26,.2],[1.09*s,.98,.44,.21,.12],[1.32*s,1.4,.06,0]],X,Z,iris,deep);
      wire([[.1*s,.49,1.21],[.47*s,.22,1.07],[.81*s,.51,.93]],.049,edgeLight,.6);
      // Recurved crescent crest, open above the visor.
      const crest=[[.06*s,1.17,1.02,.03],[.68*s,1.54,.83,.23,.24],[1.4*s,1.91,.46,.32,.18],[1.91*s,2.63,.09,.19,.13],[2.05*s,3.35,-.23,0]];
      vane(crest,X,Z,edgeLight,pale,.44);
      vane([[.76*s,1.35,.37,.11],[1.46*s,1.62,-.13,.23,.22],[2.51*s,2.31,-.72,0]],Y,Z,violet,lilac);
      for(let i=0;i<3;i++)vane([[s*.73,1.15,-.31,.2],[s*(1.03+.14*i),.48,-1.04,.37,.2],[s*(1.16+.25*i),-.93+i*.32,-1.45-i*.36,0]],X,Z,deep,iris);
    }
    for(const s of sides)wire([[0,.84,1.24],[s*.47,1.51,1.12],[0,2.29,.78]],.062,pale,.84);
    vane([[0,-.31,1.01,0],[0,.27,1.23,.35,.55],[0,.78,1.13,.11,.14]],X,Z,deep,violet);
    for(let i=-2;i<=2;i++){
      const x=.148*i;
      vane([[x,.25,1.23-.31*Math.abs(x),.062],[x,.04-.25*Math.abs(x),1.24-.31*Math.abs(x),0]],X,Z,lilac,pale,.76);
    }
  },'Guard.Crown');
  function wing(s){
    const pivot=group(torso,s*1.32,3.34,-1.6);
    // The outer primaries sweep past the shoulder. Shorter coverts overlap at the root.
    const rows=[group(pivot),group(pivot)];
    rows.forEach((row,j)=>sculpt(row,mat,({vane,wire,jewel})=>{
      const n=j?7:9;
      for(let i=0;i<n;i++){
        const q=i/(n-1),a=1.02-1.84*q;
        const axis=V(-s*sin(a),cos(a),0);
        const length=(j?5.9:10.15)*(1-.27*q),x0=1.1+q*1.21,y0=1.32-q*1.96,z0=(j?-.76:0)-q*.29;
        const point=(t,w,h)=>{
          const lift=length*(.23*t*t-.085*sin(t*PI));
          return [s*(x0+cos(a)*length*t+.55*sin(PI*t)),y0+sin(a)*length*t+lift*(1-q*1.2),z0-1.17*t-.43*sin(PI*t),w,h];
        };
        const width=(j?.61:.92)*(1-.32*q);
        const feather=[point(0,.12,.07),point(.24,width*.87,.25),point(.51,width,.28),point(.75,width*.67,.19),point(.92,width*.22,.07),point(1,0,0)];
        vane(feather,axis,Z,j?deep:violet,j?violet:iris);
        for(const f of sides){
          const edge=feather.map(([x,y,z,w,h])=>[x+axis.x*w*.86,y+axis.y*w*.86,z+f*h*.19]);
          wire(edge,j?.03:.047,j?iris:lilac,.66);
          const stripe=feather.slice(1).map(([x,y,z,w,h])=>[x,y,z+f*(h+.018),w*(j?.12:.073),.025]);
          vane(stripe,axis,Z,j?iris:lilac,j?lilac:ice,.74);
        }
      }
      if(j){
        const spar=[[0,-.6,-.42,.09],[1.34*s,.86,-.78,.67,.43],[2.95*s,2.82,-1.22,.84,.44],[4.55*s,3.77,-1.63,.51,.33],[6.54*s,4.68,-1.92,.02]];
        vane(spar,Y,Z,deep,iris);
        for(const f of sides)wire(spar.map(([x,y,z,w,h=0])=>[x,y+w*.56,z+f*h*.58]),.082,edgeLight,.49);
        jewel(2.84*s,2.74,-1.73,.31,.65,pale,.89);
      }
    },j?'Guard.Coverts':'Guard.Primaries'));
    return {pivot,rows,s};
  }
  const wings=sides.map(wing);
  const wingTips=sides.map(()=>V()),seat=V();
  function limb(s){
    const thigh=group(titan,1.07*s,4.62,0),shin=group(thigh,0,-2.25),foot=group(shin,0,-2.03);
    sculpt(thigh,mat,({loft,jewel})=>{
      loft([[0,-2.43,0,.43,.53],[0,-1.87,0,.68,.64],[0,-.48,0,.85,.8],[0,0,0,.62,.54]],[violet,deep,ink],8);
      jewel(0,-2.1,.67,.58,.85,iris);jewel(0,-2.1,.81,.29,.59,edgeLight,.36);
    },'Guard.Cuisses');
    sculpt(shin,mat,({loft,vane})=>{
      loft([[0,-2,0,.46,.46],[0,-1.66,0,.52,.56],[0,-.37,-.05,.65,.71],[0,-.27,-.05,.71,.74],[0,.01,0,.54,.53]],[ink,violet,edgeLight,deep],8);
      for(const f of sides)vane([[0,-1.94,.51*f,0],[0,-.65,.66*f,.4,.17],[0,.14,.57*f,0]],X,Z,deep,iris);
    },'Guard.Greaves');
    sculpt(foot,mat,({loft})=>loft([[0,-.35,.36,.66,1.09],[0,-.24,.36,.67,1.1],[0,.11,.26,.62,.94],[0,.44,0,.39,.55]],[edgeLight,deep,violet],8),'Guard.Sabatons');
    const upper=group(titan),fore=group(titan),hand=group(titan);
    sculpt(upper,mat,({loft})=>{
      loft([[0,-1,0,.53,.55],[0,-.86,0,.61,.64],[0,-.81,0,.63,.66],[0,-.4,0,.76,.72],[0,0,0,.58,.6]],[ink,edgeLight,deep,violet],8);
    },'Guard.Upper');
    sculpt(fore,mat,({loft,vane})=>{
      loft([[0,-1,0,.43,.45],[0,-.88,0,.52,.55],[0,-.82,0,.54,.57],[0,-.32,0,.8,.74],[0,-.13,0,.79,.74],[0,.01,0,.5,.54]],[deep,edgeLight,violet,iris,deep],8);
      for(const f of sides)vane([[0,-.97,.46*f,0],[0,-.3,.77*f,.49,.16],[0,.23,.65*f,0]],X,Z,deep,lilac);
    },'Guard.Vambrace');
    sculpt(hand,mat,({loft})=>{
      loft([[0,-.49,0,.39,.38],[0,-.29,0,.55,.53],[0,.32,0,.55,.52],[0,.55,0,.4,.4]],[deep,violet,deep],8);
      for(let i=0;i<4;i++){
        const z=i*.231-.34;
        loft([[-.13*s,-.5,z,.24,.101],[-.13*s,-.24,z,.42,.133],[-.13*s,.19,z,.38,.121]],[deep,iris],6);
      }
      loft([[-.41*s,-.23,.2,.17,.21],[-.49*s,.18,.26,.25,.2],[-.24*s,.38,.19,.14,.12]],violet,6);
    },'Guard.Fist');
    const shoulder=V(),elbow=V(),axis=V(),pole=V();
    function segment(part,a,b){
      part.position.copy(a); axis.subVectors(b,a); part.scale.y=axis.length();
      part.quaternion.setFromUnitVectors(DOWN,axis.normalize());
    }
    function reach(target,draw){
      shoulder.set(s*2.81,3.1,.04).applyQuaternion(torso.quaternion).add(torso.position).add(hips.position);
      axis.subVectors(target,shoulder);
      const length=axis.length(); axis.normalize();
      pole.set(s*.8,-1+draw*(s>0?1.68:.65),-.85);
      pole.addScaledVector(axis,-pole.dot(axis)).normalize();
      elbow.lerpVectors(shoulder,target,.49).addScaledVector(pole,Math.sqrt(Math.max(.025,6.76-length*length*.25)));
      segment(upper,shoulder,elbow); segment(fore,elbow,target);
      hand.position.copy(target);
    }
    return {s,thigh,shin,foot,reach,hand};
  }
  const [left,right]=sides.map(limb);
  const sword=group(right.hand);
  sculpt(sword,mat,({vane,wire,jewel})=>{
    wire([[0,0,-1.82],[0,0,.95]],.2,deep);
    for(let i=0;i<8;i++)wire([[0,-.19,-1.65+i*.27],[.2,0,-1.52+i*.27],[0,.19,-1.39+i*.27]],.041,edgeLight,.46);
    for(const s of sides){
      vane([[0,0,.88,.16],[0,s*.57,.88,.3,.22],[0,s*1.27,1.56,0]],Z,X,edgeLight,iris,.52);
      jewel(0,s*.54,.82,.11,.22,pale,1);
    }
    const blade=[[0,0,.93,.31,.15],[0,.01,1.46,.59,.17],[0,-.16,6.4,.49,.14],[0,-.08,10.2,.39,.1],[0,.22,13.3,.25,.08],[0,.69,14.52,0,0]];
    vane(blade,Y,X,iris,lilac,.65);
    wire(blade.map(([x,y,z,w])=>[x,y+w,z]),.071,star,1.6);
    wire(blade.map(([x,y,z,w])=>[x,y-w,z]),.046,ice,.86);
    for(const s of sides)wire(blade.map(([,y,z,,h])=>[s*h,y,z]),.042,deep,.24);
  },'Guard.Moonblade');

  const bow=group(left.hand);
  sculpt(bow,mat,({vane,wire,jewel})=>{
    for(const s of sides){
      const arc=[[0,0,0,.17,.22],[0,1.09*s,.33,.39,.26],[0,2.28*s,.58,.45,.27],[0,3.14*s,.27,.34,.18],[0,4.37*s,-.89,.22,.17],[0,5.22*s,-.8,0]];
      vane(arc,Z,X,violet,iris,.3);
      for(const d of sides)wire(arc.map(([x,y,z,w])=>[x,y,z+w*d]),.064,d<0?ice:edgeLight,.98);
      vane([[0,1.27*s,.57,.05],[0,2.15*s,1.14,.27,.19],[0,3.85*s,1.56,0]],Z,X,edgeLight,pale,.53);
      jewel(0,2.3*s,.57,.44,.73,ice,1.35);
    }
  },'Guard.Stormbow');
  const cordMat=new THREE.MeshBasicMaterial({color:0xc6faff,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending});
  const cordGeo=new THREE.CylinderGeometry(.037,.037,1,5);
  const strings=sides.map(()=>{const m=new THREE.Mesh(cordGeo,cordMat);m.renderOrder=11;bow.add(m);return m;});
  const nock=group(bow);
  const missile=sculpt(nock,mat,({vane,wire})=>{
    wire([[0,0,0],[0,0,10.56]],.112,star,1.8);
    for(const axis of [X,Y]){
      const normal=axis===X?Y:X;
      vane([[0,0,8.4,.02],[0,0,9.7,.91,.21],[0,0,12.7,0]],axis,normal,ice,star,1.35);
      for(const s of sides){
        vane([[0,0,0,.02],[0,0,.39,.47,.09],[0,0,2.36,.01]],axis,normal,iris,ice,.95);
        wire([axis.clone().multiplyScalar(s*1.17).add(V(0,0,8.65)).toArray(),[0,0,12.7]],.068,ice,1.7);
      }
    }
  },'Guard.Bolt');
  const projectile=missile.clone(); projectile.name='Guard.FlyingBolt'; root.add(projectile);
  projectile.visible=bow.visible=false;
  const lv=V(),rv=V(),stringPoint=V(),nockLocal=V(),bowDirection=V(),weaponDir=V(),bladeAim=V();
  const inv=new THREE.Quaternion(),bowQ=new THREE.Quaternion();
  const bladeBase=V(),bladeEnd=V(),arrowStart=V(),arrowTip=V(),bowGrip=V();
  const dir=(yaw,elev,out)=>out.set(sin(yaw)*cos(elev),sin(elev),cos(yaw)*cos(elev));
  let stride=0;
  function animate({dt,t,alpha,surge,rise,walker,draw,charge,attack,combo,target,recoil,chase}){
    u.time.value=t;u.alpha.value=alpha;u.pulse.value=surge;
    u.rise.value=rise>.9?1000:mix(-1,38,ease((rise-.33)/.56));u.baseY.value=titan.position.y;
    const growth=ease((rise-.19)/.4);
    frame.visible=rise>.18&&rise<.735;
    if(frame.visible){
      bone.time.value=t;bone.baseY.value=u.baseY.value;
      bone.rise.value=35;bone.pulse.value=.31;
      bone.alpha.value=ease((rise-.18)/.14)*(1-ease((rise-.53)/.205));
      frame.scale.setScalar(.37+.63*growth);
      frame.position.y=-1.41*(1-growth);
    }
    const air=!walker.grounded, speed=Math.min(1,walker.speed/6.2);
    stride+=dt*(1.05+speed*4.83);
    const breath=sin(t*2.15),step=sin(stride)*speed;
    const open=ease((rise-.67)/.31);
    const spread=1-open;
    const bend=.49*spread+.15*draw;
    const bob=air?.22*sin(2.9*t):Math.abs(step)*.18;
    hips.position.y=4.85+bob+.055*breath-bend;
    for(const limb of [left,right]){
      const {s,thigh,shin,foot}=limb;
      const walk=s*step;
      thigh.position.y=4.62+bob-bend;
      thigh.rotation.x=air?-.54+s*.21:-.16-.43*walk-.9*bend;
      thigh.rotation.z=s*(.115+.06*draw);
      shin.rotation.x=air?.89:.27+Math.max(0,walk)*.48+1.7*bend;
      foot.rotation.x=-thigh.rotation.x-shin.rotation.x+(air?.48:0);
    }
    // Wind-up, contact and follow-through. The release event uses the same clock.
    const overhead=combo===2, reverse=combo===1;
    const wind=ease(attack/.205),slice=ease((attack-(overhead?.25:.17))/(overhead?.38:.39));
    const recover=1-ease((attack-.6)/.4),swing=wind*recover*(1-draw);
    const sweep=reverse?(-1.33+slice*2.77):(1.48-2.92*slice);
    const yaw=overhead?.08:sweep, elev=overhead?1.43-1.98*slice:reverse?-.44+.94*slice:.28-.45*slice;
    const turn=(overhead?-.32:yaw*.39)*swing;
    torso.rotation.set(.14*spread+.04*breath+.2*swing*(overhead?slice:0)-.12*recoil,
      turn+draw*.76-.054*step,-.065*draw-.055*swing);
    head.rotation.set(.41*spread+.035*breath+.11*draw,-torso.rotation.y*.84,-torso.rotation.z*.76);
    for(const {s,pivot,rows} of wings){
      const bloom=ease((rise-.63)/.26);
      pivot.visible=bloom>.01;
      pivot.scale.setScalar(Math.max(.001,bloom));
      const flap=air?.31*sin(t*5.3):.059*breath;
      const tuck=s<0?(.69*chase+.33*draw+.19*swing):(.41*chase+.16*draw+.25*swing);
      pivot.rotation.order='YXZ';
      pivot.rotation.set(-.09+.05*step, s*(.16+flap+.55*spread+.49*tuck)-torso.rotation.y*.86,
        s*(-.28-.85*spread-.85*tuck+.15*sin(open*PI)+.48*flap));
      rows[0].rotation.z=s*(.035*sin(t*2.15-.64)-.21*spread-.12*tuck);
      rows[1].rotation.z=s*.046*breath;
    }
    // Inverse-transform the actual crosshair target into the arm rig.
    inv.copy(titan.quaternion).invert();
    bowDirection.subVectors(target,titan.position).applyQuaternion(inv).divideScalar(titan.scale.x).sub(lv.set(-2.54,8.32,5.86)).normalize();
    bowQ.setFromUnitVectors(Z,bowDirection);
    const pull=1.43+3.08*ease(charge);
    lv.set(-3.53,4.15+.14*breath,1.47-.52*step);
    lv.lerp(stringPoint.set(-2.54,8.32,5.86).addScaledVector(bowDirection,-.42*recoil),draw);
    left.hand.quaternion.copy(bowQ);
    bow.rotation.z=-.3*draw;
    bow.visible=draw>.01;
    bow.scale.setScalar(Math.max(.01,draw));
    nock.position.z=-pull;
    nock.visible=charge>0;
    nock.scale.setScalar(.65+.35*charge);
    const actualPull=recoil>0?mix(.95,pull,1-recoil):pull;
    for(let i=0;i<2;i++){
      stringPoint.set(0,4.37*sides[i],-.89);
      const cord=strings[i];
      cord.position.lerpVectors(stringPoint,nockLocal.set(0,0,-actualPull),.5);
      nockLocal.sub(stringPoint);
      cord.scale.y=nockLocal.length();cord.quaternion.setFromUnitVectors(Y,nockLocal.normalize());
    }
    nockLocal.set(0,0,-actualPull*draw).applyQuaternion(bowQ).add(lv);
    rv.set(3.56,4.07+.13*breath,1.76+.42*step);
    const cut=dir(yaw,elev,bladeAim);
    rv.lerp(stringPoint.set(1.76,7.95,1.8).addScaledVector(cut,3.14),swing);
    rv.lerp(nockLocal,draw);
    left.reach(lv,draw);right.reach(rv,draw);
    dir(.84,.31+.05*breath,weaponDir).lerp(cut,swing).normalize();
    right.hand.quaternion.setFromUnitVectors(Z,weaponDir);
    right.hand.rotateZ(mix(-.12,overhead?0:reverse?1.09:-1.42,swing));
    sword.visible=draw<.6&&rise>.61; sword.scale.setScalar(Math.max(.001,ease((rise-.61)/.26)*(1-ease(draw/.61))));
    titan.updateMatrixWorld(true);
    seat.set(0,1.02,1.11).applyMatrix4(head.matrixWorld);
    seat.lerpVectors(titan.position,seat,ease((rise-.18)/.54));
    for(let i=0;i<2;i++)wingTips[i].set(sides[i]*6.35,4.62,-1.9).applyMatrix4(wings[i].rows[1].matrixWorld);
    bladeBase.set(0,0,1.22).applyMatrix4(sword.matrixWorld);
    bladeEnd.set(0,.69,14.52).applyMatrix4(sword.matrixWorld);
    arrowStart.setFromMatrixPosition(nock.matrixWorld);
    bowGrip.setFromMatrixPosition(bow.matrixWorld);
    arrowTip.set(0,0,12.7).applyMatrix4(nock.matrixWorld);
  }
  return { titan,projectile,animate,bladeBase,bladeEnd,arrowStart,arrowTip,bowGrip,wingTips,seat,
    reset(){stride=0; frame.visible=bow.visible=projectile.visible=false;u.alpha.value=0;cordMat.opacity=0;},
    show(){cordMat.opacity=1;},
  };
}
