import * as T from 'three';

// +Y points towards the tip. The origin is the centre of the closed right hand.
// Batch the fixed metalwork and each independent rotor separately, sharing both
// views' geometry. Material indices select the finish in the same metal shader.
const { PI, sin, cos } = Math;
const gold=0, bronze=1, steel=2, red=3, leather=4, ruby=5, edge=6;
const tipY=1.68, pitch=.372;
const speeds=[0,1,-1.17,1.32];
const V=(...p)=>new T.Vector3(...p);
function forge(build){
  const xyz=[],finish=[];
  function triangle(a,b,c,id){
    xyz.push(...a,...b,...c);
    finish.push(id,id,id);
  }
  function quad(a,b,c,d,id){triangle(a,b,c,id);triangle(a,c,d,id);}
  function lathe(profile,n=32){
    for(let i=1;i<profile.length;i++){
      const [y,r]=profile[i-1],[h,s,id]=profile[i];
      for(let j=0;j<n;j++){
        const a=j*2*PI/n,b=(j+1)*2*PI/n;
        const p=[r*sin(a),y,r*cos(a)],q=[r*sin(b),y,r*cos(b)];
        const u=[s*sin(b),h,s*cos(b)],v=[s*sin(a),h,s*cos(a)];
        if(r)triangle(p,q,u,id);
        if(s)triangle(p,u,v,id);
      }
    }
  }
  // Loft a bevelled ridge down each quillon, with independent front and back facets.
  function ridge(path,id,side=1,z=0){
    let last;
    for(const [x,y,w,d] of path){
      const ring=[[x*side,y+w,z],[x*side,y,z+d],[x*side,y-w,z],[x*side,y,z-d]];
      if(last)for(let k=0;k<4;k++){
        const j=(k+1)%4;
        quad(last[k],ring[k],ring[j],last[j],id===gold&&k===1?bronze:id);
      }
      last=ring;
    }
  }
  build(lathe,ridge,quad);
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  g.setAttribute('finish',new T.Float32BufferAttribute(finish,1));
  g.computeVertexNormals();
  return g;
}

function hilt(lathe,ridge){
  lathe([[-.264,0],[-.221,.049,gold],[-.196,.058,bronze],[-.18,.046,edge],
    [-.174,.031,gold],[-.153,.031,bronze],[-.149,.024,gold],[.142,.024,leather],
    [.151,.043,gold],[.17,.043,bronze],[.183,.076,gold],[.214,.103,bronze],
    [.254,.121,gold],[.266,.115,edge],[.273,.091,bronze],[.293,.091,steel],
    [.293,.077,gold],[1.397,.063,red],[1.397,0,steel]],16);
  for(let i=-6;i<=6;i++){
    const y=i*.021;
    lathe([[y-.004,.024],[y,.026,bronze],[y+.003,.024,gold]],12);
  }
  for(const s of [-1,1]){
    // Split, swept wings with daylight visible through the forks.
    ridge([[.017,.216,.052,.055],[.115,.209,.054,.044],[.209,.249,.046,.035],
      [.29,.323,.028,.021],[.365,.46,0,0]],gold,s);
    ridge([[.074,.19,.024,.025],[.168,.162,.027,.021],[.239,.174,.023,.015],
      [.298,.223,0,0]],gold,s);
    ridge([[.071,.22,.023,.034],[.135,.272,.02,.018],[.165,.369,.017,.014],
      [.164,.46,0,0]],gold,s);
    for(const face of [-1,1]){
      ridge([[.073,.205,.008,.004],[.128,.202,.023,.009],[.203,.241,.014,.005],
        [.266,.299,0,0]],steel,s,.032*face);
      ridge([[.083,.205,0,0],[.139,.204,.007,.005],[.231,.269,0,0]],red,s,.039*face);
      ridge([[0,.222,.118,.024],[.095,.224,0,0]],gold,s,.094*face);
      ridge([[0,.222,.087,.018],[.072,.224,0,0]],steel,s,.115*face);
      ridge([[0,.222,.069,.029],[.049,.224,0,0]],ruby,s,.127*face);
      ridge([[0,.222,.044,.009],[.016,.224,0,0]],red,s,.15*face);
      ridge([[0,-.209,.042,.012],[.027,-.207,0,0]],ruby,s,.049*face);
    }
  }
}

function drum(index){
  return forge((lathe,ridge,quad)=>{
    const r=.122-index*.009, h=pitch/2;
    lathe([[-h,0],[-h,.68*r,steel],[-h+.009,.91*r,red],[-h+.018,r,bronze],
      [-h+.024,r,edge],[-h+.031,r*.956,steel],[-h+.04,r,red],
      [h-.04,r,steel],[h-.032,r*.956,red],[h-.025,r,steel],[h-.018,r,gold],
      [h-.008,r*.91,bronze],[h,r*.68,red],[h,0,steel]],48);
    // Unroll a cylindrical surface, trace an angular double meander, then
    // wrap the strips back around the drum. Subdivide the circumferential
    // runs so the inlay stays above the forged facets, even at grazing angles.
    for(let j=0;j<4;j++){
      const angle=j*PI/2, span=r*PI/2;
      function mark(points,w,id,offset){
        function wrap(x,y){
          const a=angle+(index===1?-x:x)/r;
          return [(r+offset)*sin(a),y,(r+offset)*cos(a)];
        }
        for(let k=1;k<points.length;k++){
          const [x0,y0]=points[k-1],[x1,y1]=points[k];
          const dx=(x1-x0)*span,dy=y1-y0,l=Math.hypot(dx,dy);
          const sx=dy/l*w,sy=-dx/l*w,steps=Math.max(1,Math.ceil(Math.abs(dx)/.009));
          for(let n=0;n<steps;n++){
            const x=x0*span+dx*n/steps,y=y0+dy*n/steps;
            const a=x+dx/steps,b=y+dy/steps;
            quad(wrap(x-sx,y-sy),wrap(x+sx,y+sy),wrap(a+sx,b+sy),wrap(a-sx,b-sy),id);
          }
        }
      }
      const path=[[.08,-.146],[.08,-.068],[.47,-.014],[.47,.056],[.73,.094],[.73,.146]];
      mark(path,.017,ruby,.001);
      mark(path,.009,red,.002);
      mark([[.33,-.146],[.33,-.102],[.76,-.044],[.76,.02],[1.08,.066]],.0055,red,.0017);
      mark([[.08,.146],[.08,.067],[.27,.093],[.27,.146]],.004,gold,.0015);
      mark([[.62,-.145],[.81,-.119],[.81,-.082],[.62,-.108],[.62,-.145]],.0038,red,.002);
    }
    if(index===2){
      lathe([[h-.006,0],[h-.006,.085,steel],[h+.016,.101,gold],[h+.025,.084,bronze],
        [h+.038,.078,red],[h+.09,.068,steel],[h+.258,0,steel]],8);
      for(let i=0;i<8;i++){
        const a=i*PI/4;
        const pt=(r,y,d)=>[r*sin(a)+d*cos(a),h+y,r*cos(a)-d*sin(a)];
        quad(pt(.079,.036,-.01),pt(.079,.036,.01),pt(.069,.09,.006),pt(.069,.09,-.006),gold);
        quad(pt(.069,.09,-.006),pt(.069,.09,.006),pt(.001,.257,.0004),pt(.001,.257,-.0004),red);
      }
    }
  });
}

function metal(){
  return new T.ShaderMaterial({
    side:T.DoubleSide,
    uniforms:{power:{value:0},time:{value:0}},
    vertexShader:`
      attribute float finish;
      varying float kind,along;
      varying vec3 N,V;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        N=normalMatrix*normal; V=-p.xyz; kind=finish; along=position.y;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      varying float kind,along;
      varying vec3 N,V;
      uniform float power,time;
      void main(){
        vec3 v=normalize(V), n=normalize(N);
        if(dot(n,v)<0.)n=-n;
        vec3 r=reflect(-v,n);
        float rim=pow(1.-max(0.,dot(n,v)),3.);
        float sky=smoothstep(-.55,.65,r.y);
        float strip=pow(max(0.,1.-abs(r.y-.22*r.x-.24)),14.);
        float key=pow(max(dot(r,normalize(vec3(-.45,.68,.58))),0.),18.);
        float gleam=strip+key+.45*rim;
        vec3 c=vec3(.64,.255,.035)*(.62+sky)+vec3(1.6,1.02,.31)*gleam;
        if(kind<.5)c+=vec3(.31,.16,.023);
        else if(kind<1.5)c*=.68;
        else if(kind<2.5)c=vec3(.009,.006,.015)+vec3(.041,.039,.063)*sky+
          vec3(.23,.21,.28)*gleam+vec3(.13,.005,.018)*power*rim;
        else if(kind<3.5)c=vec3(.38,.002,.009)+vec3(3.25,.108,.032)*power*
          (.9+.1*sin(14.*time-28.*along));
        else if(kind<4.5)c=vec3(.067,.012,.014)*(.55+sky+gleam);
        else if(kind<5.5)c=vec3(.21,.002,.014)*(.45+sky+2.*gleam+power)+vec3(.86,.18,.08)*key;
        else c=vec3(1.5,.74,.16)+vec3(1.,.91,.56)*gleam;
        gl_FragColor=vec4(c,1.);
      }`
  });
}

// Three tapered wakes peel off the seams and wind in opposite directions.
function wakes(){
  const pos=[],uv=[],idx=[];
  for(let k=0;k<3;k++)for(let j=0;j<=56;j++){
    const t=j/56, a=(k===1?-1:1)*t*4.9+2.1*k;
    const r=.112+.085*sin(t*PI)-k*.009;
    const y=.31+k*pitch+t*.33;
    const n=pos.length/3;
    for(const side of [-1,1]){
      const d=side*.021*sin(t*PI);
      pos.push((r+d)*sin(a),y+d,(r+d)*cos(a));
      uv.push(t,side);
    }
    if(j)idx.push(n-2,n-1,n,n,n-1,n+1);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(idx);
  return g;
}

function wakeMaterial(){
  return new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
    uniforms:{spin:{value:0},power:{value:0}},
    vertexShader:`
      varying vec2 coord;
      uniform float spin;
      void main(){
        coord=uv;
        float a=spin*(position.y>.68 && position.y<1.05 ? -1.17 : 1.);
        vec3 p=position;
        p.xz=mat2(cos(a),-sin(a),sin(a),cos(a))*p.xz;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying vec2 coord;
      uniform float power;
      void main(){
        float line=1.-abs(coord.y);
        vec3 c=vec3(1.4,.002,.025)*line+vec3(2.,.31,.04)*pow(line,8.);
        gl_FragColor=vec4(c,power*sin(coord.x*3.14159));
      }`
  });
}
let pieces,wakeGeometry;
const gripTurn=new T.Quaternion().setFromAxisAngle(V(0,0,1),Math.PI/2);
export function createEaBlade(parent,first=false){
  pieces??=[forge(hilt),drum(0),drum(1),drum(2)];
  const sword=new T.Group(),tmp=V(),q=new T.Quaternion(),inv=new T.Quaternion();
  sword.name='EaBlade';
  sword.visible=false;
  parent.add(sword);
  const meshes=pieces.map((g,i)=>{
    const mesh=new T.Mesh(g,metal());
    mesh.name=i?'EaRotor'+i:'EaHilt';
    if(i)mesh.position.y=.306+(i-.5)*pitch;
    sword.add(mesh);
    return mesh;
  });
  const wake=new T.Mesh(wakeGeometry??=wakes(),wakeMaterial());
  wake.name='EaWakes';
  sword.add(wake);
  const tip=new T.Object3D();
  tip.name='EaTip';tip.position.y=tipY;sword.add(tip);
  const raised=new T.Quaternion().setFromEuler(new T.Euler(first?-.68:-.25,0,first?.07:-.44,'ZXY'));
  const low=new T.Quaternion().setFromEuler(new T.Euler(-1.26,.18,-.69,'ZXY'));
  const aim=new T.Quaternion(),roll=new T.Quaternion(),axis=V(0,1,0);
  const point=new T.Euler();
  return function update(m,rig,wrist){
    sword.visible=!!m;
    if(!m)return;
    const {draw,thrust,charge,spin,time,fade}=m;
    aim.setFromEuler(point.set(-PI/2-(first?-.09:m.pitch),first?.22:0,0,'YXZ'));
    sword.quaternion.copy(low).slerp(raised,draw).slerp(aim,thrust);
    // The fist closes across the palm's local X axis. Drive the wrist with
    // the same rotation as the weapon, compensating for the two arm joints.
    // Fingers wrap away from the elbow; the world rig hangs from -Y,
    // whereas the viewmodel forearm extends down from the wrist.
    roll.setFromAxisAngle(axis,first?-.63:1.38);
    q.copy(sword.quaternion).multiply(roll).multiply(gripTurn);
    if(first){
      wrist.quaternion.copy(q);
      const mount=rig.root.parent;
      mount.position.set(0,0,0);
      parent.worldToLocal(rig.anchor('palm',tmp));
      mount.position.set(.26+.045*draw-.115*thrust,-.33+.173*draw+.044*thrust+.003*sin(time*4),
        -.62-.055*draw-.14*thrust).sub(tmp);
    }else{
      parent.getWorldQuaternion(inv);
      wrist.parent.getWorldQuaternion(wrist.quaternion).invert().multiply(inv).multiply(q);
    }
    wrist.updateWorldMatrix(true,true);
    parent.worldToLocal(rig.anchor('palm',sword.position));
    const scale=first?.5:.96;
    sword.scale.set(scale*fade,scale*fade*(.48+.52*draw),scale*fade);
    for(let i=0;i<meshes.length;i++){
      const mesh=meshes[i],u=mesh.material.uniforms;
      u.time.value=time;
      u.power.value=fade*(.05+.95*T.MathUtils.smoothstep(charge,.13*i,.54+.15*i));
      if(i){
        mesh.rotation.y=spin*speeds[i]+i*.48;
        mesh.position.y=.306+(i-.5)*pitch+(i-1)*.017*charge;
      }
    }
    wake.visible=charge>.45;
    wake.material.uniforms.spin.value=spin;
    wake.material.uniforms.power.value=T.MathUtils.smoothstep(charge,.45,1)*fade*.64;
    tip.position.y=tipY+.017*charge;
    if(!first)tip.getWorldPosition(m.tip);
  };
}
