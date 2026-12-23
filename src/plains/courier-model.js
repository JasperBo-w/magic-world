import * as T from 'three';

const {sin,cos,PI,abs,pow}=Math;
const {smoothstep:step,lerp,clamp}=T.MathUtils;
const vec=(x,y,z)=>new T.Vector3(x,y,z);
const hue=c=>new T.Color(c);
const ink=0x102539,navy=0x173c5a,lapis=0x246581,sea=0x4496a5,
  frost=0x92c7c4,cream=0xf1e4c8,brass=0xc0873e;

function paint(w,h,brush){
  const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
  let seed=7561;
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  brush(canvas.getContext('2d'),rand,w,h);
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;map.wrapS=T.RepeatWrapping;
  return map;
}

// The throat lies at the middle of the unwrapped skin, the seam at the nape.
// Paint in the direction of the small contour feathers, including the fine
// breaks at the borders of the eye stripe, bib and spotted flanks.
function down(face){
  return paint(1024,512,(ctx,rand,w,h)=>{
    const base=ctx.createImageData(w,h),p=base.data;
    const palette=[0xf7ecd1,0xb7b5a4,0x13253b,0x254d67,0x337992,0xa8d9d1,0x09192a]
      .map(c=>[(c>>16)&255,(c>>8)&255,c&255]);
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const a=abs(x/w-.5)*2,v=1-y/h,u=a+.008*sin(47*a+v*12)+.005*sin(223*a+19*v);
      const c=[...palette[0]];
      function mix(i,b){
        for(let k=0;k<3;k++)c[k]=lerp(c[k],palette[i][k],b);
      }
      if(face){
        const crown=.72-.31*a-.12*step(u,.56,.9);
        mix(1,.46*(1-v));mix(3,step(v,crown-.08,crown+.02));
        mix(2,step(v,.59,.78));mix(4,.88*step(v,.76,.99));
        const line=.50+.103*sin(3.78*u-.86);
        mix(6,step(v,line-.088,line-.052)*(1-step(v,line+.042,line+.125))*(1-step(a,.48,.84)));
        mix(2,(1-step(abs(u-.263+.12*(v-.46)),.021,.092))*step(v,.15,.46)*(1-step(v,.51,.63)));
        mix(5,.88*step(u,.18,.34)*(1-step(u,.6,.85))*(1-step(abs(v-line-.119),.009,.051)));
        mix(0,.93*step(u,.19,.32)*(1-step(u,.41,.76))*(1-step(abs(v-line-.132),.006,.024)));
        mix(4,.78*step(u,.58,.97)*step(v,.36,.77));
      }else{
        const border=.39-.101*v+.044*sin(PI*v);
        mix(1,.77*(1-step(v,.03,.55))+.22*step(a,.09,.35));
        mix(3,step(u,border-.08,border+.08));mix(2,.84*step(u,.42,.94));
        mix(4,.78*step(v,.61,.95)*step(u,.29,.65));
      }
      const fibre=(rand()-.5)*16+4*sin(283*u-15*v)+2.5*cos(861*u-62*v);
      const j=(y*w+x)*4;
      for(let k=0;k<3;k++)p[j+k]=c[k]+fibre;
      p[j+3]=255;
    }
    ctx.putImageData(base,0,0);
    if(!face){
      for(let j=0;j<10;j++)for(let i=-6;i<=6;i++){
        const x=.5+(i+.5*(j%2))*.027+(rand()-.5)*.016,y=.89-j*.064+(rand()-.5)*.035;
        if(abs(x-.5)>.161||abs(x-.5)<.04&&j>4)continue;
        const r=(.48+.52*rand())*(.5+.5*sin(j*.28)),dx=(x-.5)*49;
        ctx.save();ctx.translate(x*w,y*h);ctx.rotate(-dx*.039);ctx.scale(r,r);
        ctx.fillStyle='rgba(47,53,64,'+(.28+.48*rand())+')';
        ctx.beginPath();ctx.moveTo(0,6);ctx.bezierCurveTo(-2,0,-4,-2,-3,-12);
        ctx.quadraticCurveTo(-1,-20,0,-26);ctx.quadraticCurveTo(1,-15,4,-10);
        ctx.quadraticCurveTo(6,-2,0,6);ctx.fill();ctx.restore();
      }
    }
    for(let i=0;i<49000;i++){
      const x=rand()*w,y=rand()*h,a=(x/w-.5)*2,b=abs(a),v=1-y/h;
      const angle=Math.sign(a)*((face?1.34:.47)*sin(PI*b)+.22*sin(11*v+5*b));
      const len=(.26+.74*rand())*(face?17:26),s=sin(angle)*len,t=cos(angle)*len;
      const src=base.data,j=4*(Math.floor(y)*w+Math.floor(x)),c=rand()>.52?45:-43;
      ctx.strokeStyle='rgba('+[src[j]+c,src[j+1]+c,src[j+2]+c,.12+rand()*.32].join(',')+')';
      ctx.lineWidth=.35+rand()*1.05;ctx.beginPath();ctx.moveTo(x,y);
      ctx.quadraticCurveTo(x+s*.36+1,y+.48*t,x+s,y+t);ctx.stroke();
    }
  });
}

function coat(){
  const bib=down(false),mask=down(true);
  const map=paint(1024,1024,(ctx,rand,w,h)=>{
    // Map both painted regions onto a continuous throat. Heights are
    // measured relative to the sternum, as in the contour table below.
    const row=y=>h*(.261-y)/.403;
    ctx.drawImage(bib.image,0,row(.221),w,h-row(.221));
    const bottom=row(.058);
    for(let j=0;j<bottom;j++){
      ctx.globalAlpha=1-step(j,row(.155),row(.085));
      ctx.drawImage(mask.image,0,j*512/bottom,w,512/bottom,0,j,w,1);
    }
  });
  bib.dispose();mask.dispose();return map;
}

function vaneMap(){
  return paint(256,512,(ctx,rand,w,h)=>{
    const grad=ctx.createLinearGradient(0,0,w,0);
    for(const [k,c] of [[0,'#999'],[.13,'#eee'],[.48,'#c9c9c9'],[.51,'#a3a3a3'],[.84,'#fff'],[1,'#aaa']])grad.addColorStop(k,c);
    ctx.fillStyle=grad;ctx.fillRect(0,0,w,h);
    for(const s of [-1,1])for(let i=0;i<680;i++){
      const y=rand()*(h+175),a=69+rand()*28;
      ctx.lineWidth=.55+rand()*.96;
      ctx.strokeStyle=rand()<.4?'rgba(16,17,21,.21)':'rgba(255,255,255,.45)';
      ctx.beginPath();ctx.moveTo(128,y);ctx.quadraticCurveTo(128+90*s,y-a*.66,128+131*s,y-a*1.61);ctx.stroke();
    }
    ctx.fillStyle='#f3ebd5';ctx.beginPath();ctx.moveTo(125,h);ctx.lineTo(128,15);ctx.lineTo(130,h);ctx.fill();
  });
}

// Collect neighbouring patches into a single draw. Optional shapes share
// the same topology, so every folded feather keeps its identity in flight.
function patches(){
  const positions=[],uv=[],colors=[],index=[],targets=[];
  function grid(nx,ny,point){
    const offset=positions.length/3;
    for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
      const a=i/nx,b=j/ny,[p,col,u=a,v=b,...morph]=point(a,b);
      positions.push(...p);uv.push(u,v);colors.push(col.r,col.g,col.b);
      morph.forEach((q,k)=>(targets[k]??=[]).push(...q));
      const n=offset+j*(nx+1)+i;
      if(i&&j)index.push(n-nx-2,n-1,n,n-nx-2,n,n-nx-1);
    }
  }
  function finish(parent,mat,name,Type=T.Mesh){
    const attr=(a,n=3)=>new T.Float32BufferAttribute(a,n);
    const geo=new T.BufferGeometry();geo.setIndex(index);
    geo.setAttribute('position',attr(positions));geo.setAttribute('color',attr(colors));
    geo.setAttribute('uv',attr(uv,2));geo.computeVertexNormals();
    if(targets.length){
      geo.morphAttributes.position=[];geo.morphAttributes.normal=[];
      for(const values of targets){
        const alt=new T.BufferGeometry();alt.setIndex(geo.index);alt.setAttribute('position',attr(values));
        alt.computeVertexNormals();geo.morphAttributes.position.push(alt.attributes.position);
        geo.morphAttributes.normal.push(alt.attributes.normal);
      }
    }
    const mesh=new Type(geo,mat);mesh.name=name;parent.add(mesh);return mesh;
  }
  return {grid,finish};
}

// Horizontal contour sections [height, half width, breast, back].
function loft(parent,head,mat,sections){
  const b=patches(),white=hue(0xffffff);
  const line=new T.CatmullRomCurve3(sections.map(([y,x,f])=>vec(x,y,f)),false,'catmullrom',.42);
  const back=new T.CatmullRomCurve3(sections.map(([y,,,z])=>vec(0,y,z)),false,'catmullrom',.42);
  b.grid(64,(sections.length-1)*5,(a,t)=>{
    const {x,y,z}=line.getPoint(t),theta=(a-.5)*2*PI;
    return [[x*sin(theta),y,lerp(z,back.getPoint(t).z,(1-cos(theta))*.5)],white,a,
      (y-sections[0][0])/(sections.at(-1)[0]-sections[0][0])];
  });
  const skin=b.finish(parent,mat,'Breast and mantle',T.SkinnedMesh);
  const geo=skin.geometry,points=geo.attributes.position,indices=[],weights=[];
  for(let i=0;i<points.count;i++){
    const y=points.getY(i),z=points.getZ(i);
    const neck=step(y,lerp(.057,.14,step(z,-.208,-.053)),.177);
    indices.push(0,1,0,0);weights.push(1-neck,neck,0,0);
  }
  geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(indices,4));
  geo.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4));
  const spine=new T.Bone();skin.add(spine);spine.add(head);
  head.position.set(0,.155,-.129);
  skin.bind(new T.Skeleton([spine,head]));
  // The saddle and the leatherwork use this same surface, including the
  // taper at the back of the neck.
  const samples=Array.from({length:201},(_,i)=>{
    const {x,y,z}=line.getPoint(i/200);return [y,x,z,back.getPoint(i/200).z];
  });
  return (angle,y,offset=0)=>{
    const i=clamp(samples.findIndex(p=>p[0]>=y),1,200),a=samples[i-1],b=samples[i];
    const mix=k=>lerp(a[k],b[k],(y-a[0])/(b[0]-a[0]));
    return [(mix(1)+offset)*sin(angle),y,lerp(mix(2),mix(3),(1-cos(angle))*.5)-offset*cos(angle)];
  };
}

// The raised rachis and both vanes taper independently. Colour bands follow
// the arc of the feather across the paired vanes, including the underside.
function plume(batch,surface,color,tip,band=0,n=16){
  const base=hue(color),end=hue(tip);
  batch.grid(8,n,(u,t)=>{
    const s=u*2-1,edge=abs(s),d=t-.043*edge;
    const width=pow(Math.max(.00001,sin(PI*pow(t,1.16))),.47)*(.88+.12*t);
    const c=base.clone().lerp(end,.72*step(d,.34,.96)).multiplyScalar(.76+.39*step(t,.05,.63));
    if(band)c.lerp(hue(band),.91*step(d,.655,.73)*(1-step(d,.76,.815)));
    c.lerp(end,.7*step(d,.91,.975));
    const ridge=(1-edge*edge)*width+.17*(1-edge)*sin(PI*t);
    const [p,...morph]=surface(t,s*width,ridge);
    return [p,c,.012+u*.976,t,...morph];
  });
}

function wing(root,mat){
  const b=patches(),shoulder=[.068,.071,-.092];
  // Span and chord form a curved sheet. In repose the leading edge sweeps
  // round the shoulder and the long primaries cross above the tail.
  function surface(u,v,h){
    const x=clamp(u,0,1),y=clamp(v,0,1),bend=sin(PI*x);
    const arc=sin(PI*y),base=.134+.025*sin(PI*(.15+1.08*x))-.082*x*x;
    const closed=[base-.048*(2*y-1)**2+.006*arc+h-.044*(1-step(x,0,.18)),
      .121+.026*sin(PI*x*1.4)-.154*x-(.175+.028*bend)*(1-.87*x*x)*y,
      -.125+.464*x+.183*y*(1-.76*x)+.012*arc];
    const span=.066+.854*x+(1-x)*(.085+.09*bend)*y;
    const z=-.108-.092*bend+.201*x**3+(.312+.048*bend-.253*x**3)*y;
    const top=.066+.031*bend+.046*arc*(1-.75*x)+h-.038*y;
    const relative=p=>p.map((q,i)=>q-shoulder[i]);
    const radius=Math.max(0,span-.416)*step(span,.34,.63);
    const flex=a=>relative([span+radius*(cos(a)-1),top+radius*sin(a),z+.042*radius*abs(a)]);
    return [relative(closed),flex(0),flex(.84),flex(-.84)];
  }
  // The soft leading edge closes the silhouette between the upper and
  // lower coverts. Each successive row overlaps the quills of the next.
  b.grid(40,12,(u,v)=>{
    const [p,...m]=surface(u*.95,v*.74,.002);
    return [p,hue(navy),u,v,...m];
  });
  for(let i=0;i<21;i++){
    const x=i/20,outer=i>=10,q=Math.max(0,(i-10)/10);
    const toe=.015+.978*x,rootU=.012+.65*x-.12*q;
    const reach=.986-.057*sin(PI*x)-.038*cos(2*i)-.19*q**4;
    plume(b,(t,s,r)=>{
      const u=lerp(rootU,toe,t)+s*(outer?.043:.046)+.018*sin(PI*t);
      const v=lerp(.18+.024*sin(i),reach,t)-s*(outer?.119:.022)*(.3+.7*q);
      return surface(u,v,.003+.0052*r+.00038*i);
    },outer?ink:navy,outer?0x60809b:lapis,outer&&i<19?0x528b9a:0,20);
  }
  for(const [row,count,a,z,depth,base,light] of [
    [0,14,.12,.713,.014,0x15354d,0x518799],[1,13,.074,.526,.021,lapis,0x72aebb],
    [2,12,.02,.368,.027,0x224760,0x5096a4],[3,11,0,.224,.029,navy,0x357889]
  ]){
    for(let i=0;i<count;i++){
      const f=i/(count-1),x=.015+f*(.79-.075*row);
      const end=z+.048*sin(PI*f)-.14*f**3+.016*sin(i*12.43+row);
      plume(b,(t,s,r)=>surface(x*(.72+.28*t)+s*.055,lerp(a,end,t)-s*.037,
        depth+.007*r+.00028*i),base,light,row===1&&i<13?0xa8cebf:0,12);
    }
  }
  const right=new T.Group();root.add(right);right.position.set(...shoulder);
  b.finish(right,mat,'Right wing');
  const mirror=new T.Group();root.add(mirror);mirror.scale.x=-1;
  const left=right.clone();left.children[0].name='Left wing';mirror.add(left);
  return (spread,stroke,flex)=>{
    for(const joint of [left,right]){
      joint.rotation.z=stroke*spread;
      const weights=joint.children[0].morphTargetInfluences;
      weights[0]=spread*(1-abs(flex));weights[1]=spread*Math.max(flex,0);weights[2]=spread*Math.max(-flex,0);
    }
  };
}

// Tapered sweeps for the bill, eyelids, feet and small harness fittings.
function tube(b,rows,tint,sides=9){
  const path=new T.CatmullRomCurve3(rows.map(([x,y,z])=>vec(x,y,z)),false,'catmullrom',.42);
  const n=(rows.length-1)*4,points=[],tangent=path.getTangent(0);
  let cross=vec(1,0,0);
  if(abs(tangent.x)>.9)cross.set(0,1,0);
  for(let i=0;i<=n;i++){
    const t=i/n,axis=path.getTangent(t),second=axis.clone().cross(cross).normalize();
    cross=second.clone().cross(axis).normalize();
    const j=Math.min(rows.length-2,i>>2),k=i/4-j;
    const scale=m=>lerp(rows[j][m]??rows[j][3],rows[j+1][m]??rows[j+1][3],k);
    points.push([path.getPoint(t),cross.clone().multiplyScalar(scale(3)),second.multiplyScalar(scale(4))]);
  }
  b.grid(sides,n,(u,t)=>{
    const [p,a,c]=points[Math.round(t*n)],angle=u*2*PI;
    return [p.clone().addScaledVector(a,cos(angle)).addScaledVector(c,sin(angle)).toArray(),
      typeof tint==='function'?tint(t,u):hue(tint)];
  });
}

function face(head,plumes,satin,metal){
  const bill=patches(),eyes=patches(),trim=patches();
  // Separate mandibles, with a dark hooked tip curling over the lower bill.
  tube(bill,[[0,.019,-.085,.038,.026],[0,.019,-.115,.032,.024],[0,.014,-.139,.023,.021],
    [0,.008,-.157,.014,.016],[0,-.004,-.168,.009,.009],[0,-.022,-.17,.001,.001]],
    (t,v)=>hue(0xc28738).lerp(hue(0x303841),step(t,.27,.62)).lerp(hue(0x111825),step(t,.68,.95))
      .multiplyScalar(.87+.19*cos(PI*2*v)),24);
  tube(bill,[[0,-.009,-.084,.03,.015],[0,-.007,-.116,.027,.009],[0,-.007,-.141,.017,.007],
    [0,-.008,-.165,.001]],0x252632,16);
  for(const s of [-1,1]){
    tube(bill,[[s*.028,.022,-.118,.0002],[s*.0275,.026,-.123,.0032],[s*.026,.025,-.129,.0003]],0x291f18);
    tube(bill,[[s*.0338,.002,-.105,.0002],[s*.0245,-.001,-.123,.0015],[s*.011,-.006,-.153,.0004]],0x191722);
    const normal=vec(.805*s,.055,-.591).normalize(),side=vec(.592*s,0,.806);
    const centre=vec(.069*s,.027,-.077);
    const point=(x,y,d)=>centre.clone().addScaledVector(normal,d).addScaledVector(side,x).add(vec(0,y,0));
    // The iris sits in a dark rim. The corneal highlight is separate from
    // the amber radial streaks and the shaded upper lid.
    eyes.grid(56,18,(u,t)=>{
      const a=2*PI*u,x=.0195*t*cos(a),y=.0178*t*sin(a)+.003*t*cos(a);
      const c=hue(0x080e16).lerp(hue(0xe2a03a),step(t,.46,.55))
        .lerp(hue(0x734523),step(t,.49,.82)).lerp(hue(0x111921),step(t,.78,.87));
      c.multiplyScalar((.99-.48*sin(a)*t)*(.92+.14*sin(29*a+3*t)+.08*cos(17*a)));
      return [point(x,y,.004+.0075*(1-t*t)).toArray(),c];
    });
    for(const top of [-1,1]){
      const rim=[];
      for(let i=0;i<=10;i++){
        const a=PI*i/10,x=-.021*cos(a),y=top*.018*sin(a)-.0034*cos(a);
        rim.push([...point(x,y,.004).toArray(),.0015+(top>0?.0024:.001)*sin(a)]);
      }
      tube(bill,rim,top>0?0x101926:0x624a33);
    }
    tube(trim,[[...point(-.005,.0056,.0114).toArray(),.0002],[...point(-.003,.0064,.0118).toArray(),.0021],
      [...point(.0003,.006,.0114).toArray(),.0002]],0xfff5cc);
    tube(bill,[[...point(-.026,.013,-.001).toArray(),.002],[...point(-.01,.021,.003).toArray(),.005],
      [...point(.013,.027,.002).toArray(),.004],[...point(.034,.03,-.001).toArray(),.0002]],0x162e42);
  }
  bill.finish(head,satin,'Beak and orbital rims');eyes.finish(head,metal,'Amber irises');
  trim.finish(head,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}),'Catchlights');
  const crest=patches();
  for(let i=-5;i<=5;i++){
    const k=abs(i)/5;
    plume(crest,(t,s,r)=>[[
      i*(.009+.004*t)+.019*s,.085-.015*k+.022*t-.046*k*t+.015*sin(PI*t)+.005*r-s*.012*i/5,
      -.042+.023*k+(.252-.066*k+.016*sin(5*i))*t+.012*t*t
    ]],navy,i===0?frost:k<.6?0x65b6b5:lapis,0,16);
  }
  for(const s of [-1,1]){
    for(let i=0;i<5;i++){
      const y=.058-.010*i;
      plume(crest,(t,q,r)=>{
        const z=-.055+(.168-.005*i)*t;
        return [[s*(.069+.024*sin(PI*(.83*t+.117))-.024*t*t+.004*r-.005*q),
          y+.024*t-.007*i*t+.014*q,z]];
      },i===0?frost:i<4?ink:navy,i===0?cream:i<4?lapis:sea);
    }
  }
  crest.finish(head,plumes,'Crown and ear coverts');
}

function train(body,mat){
  const tail=new T.Group();tail.position.set(0,.005,.108);body.add(tail);
  const b=patches();
  for(let i=-5;i<=5;i++){
    const f=i/5,k=abs(f),length=.39+.088*k*k;
    plume(b,(t,s,r)=>{
      const y=.023-.02*k+.017*sin(PI*t)-.101*t+.004*r;
      return [[f*(.017+.059*t)+.029*s,y,t*length],
        [f*(.028+.193*t)+.036*s,y+.093*t-.019*k,t*(length-.045*k)]];
    },k<.7?navy:ink,k===1?0xbbd3bd:0x477e92,k===1?0xb9924f:0x729fa4,20);
  }
  const fan=b.finish(tail,mat,'Banded rectrices');
  return (spread,beat,phase)=>{
    fan.morphTargetInfluences[0]=spread;
    tail.rotation.x=.108+.033*sin(phase)+.066*beat;
  };
}

function feet(bird,mat){
  const legs=new T.Group();bird.add(legs);
  const skin=patches(),nails=patches(),rings=patches();
  // Position the toes in the perch frame, then rotate them back to the bird.
  // The feet stay put during breathing and taper around the 67 mm rail.
  const local=(x,y,z,r)=>[x*cos(2.42)-z*sin(2.42),y-.235,x*sin(2.42)+z*cos(2.42),r];
  for(const s of [-1,1]){
    const x=-s*.068,heel=local(x,.014,0,.012);
    const knee=[.055*s,-.144,.045-.021*s,.013];
    tube(skin,[[.058*s,-.073,.012,.029],knee,heel],t=>hue(0x805532).lerp(hue(0xc58a45),step(t,.28,.87)),13);
    for(let i=1;i<9;i++){
      const t=i/10,p=knee.map((v,k)=>lerp(v,heel[k],t));
      const a=[];
      for(let j=0;j<=8;j++){
        const v=j*PI/4;a.push([p[0]+.0118*cos(v),p[1]-.003*sin(v),p[2]+.0108*sin(v),.001]);
      }
      tube(rings,a,i===4&&s===1?0xffd47b:0xa97643,5);
    }
    for(const i of [-1,0,1,2]){
      const rear=i===2,angle=rear?-1.12:1.25-.21*abs(i),dx=rear?.021:.024*i-.017;
      const toe=[];
      for(let j=0;j<=6;j++){
        const u=j/6,a=angle*u,r=.076-.005*u;
        toe.push(local(x+dx*u,r*cos(a)-.067,r*sin(a),.0082-.0035*u+.0012*cos(4*PI*u)));
      }
      tube(skin,toe,t=>hue(0xc69451).lerp(hue(0x705034),t*.47+.14*sin(6*PI*t)),10);
      const claw=[toe.at(-1)];
      for(let j=1;j<=4;j++){
        const u=j/4,a=angle+(rear?-.49:.48)*u;
        claw.push(local(x+dx*(1+.12*u),.073*cos(a)-.067,(.073-.009*u*u)*sin(a),.0056*(1-u)+.00025));
      }
      tube(nails,claw,0x302b2a,9);
    }
  }
  skin.finish(legs,mat,'Tarsi and gripping toes');nails.finish(legs,mat,'Talons');
  rings.finish(legs,mat,'Leg scales');legs.position.y=.235;
  return legs;
}

function mantle(body,surface,mat){
  const b=patches();
  for(let j=0;j<5;j++){
    const n=12-j;
    for(let i=0;i<n;i++){
      const f=(i+.5-n*.5)/(n*.5),a=PI+f*(1.245-.058*j);
      const y=.074+.023*j-.023*f*f;
      plume(b,(t,s,r)=>[surface(a+s*.178+.072*f*t,
        y-(.068+.009*sin(2.91*i+j))*t,.003+j*.0016+.005*r)],
        j===4?lapis:navy,j===4?0x5797a1:0x376883,0,10);
    }
  }
  b.finish(body,mat,'Mantle coverts');
}

function harness(body,mat,metal,surface){
  const leather=patches(),gold=patches();
  const neck=(x,y,h)=>surface(x,.012+.13*(1-(1-abs(x)/PI)**2)+y,h);
  leather.grid(96,6,(u,v)=>[neck((u-.5)*PI*2,(v-.5)*.018,.005+.002*sin(PI*v)),hue(0x60361e)]);
  for(const s of [-1,1]){
    const rim=Array.from({length:49},(_,i)=>[...neck((i/24-1)*PI,s*.008,.0055),.00135]);
    tube(gold,rim,brass,6);
    for(const a of [.39,.76,1.13]){
      tube(gold,[[...neck(s*a,0,.005),.003],[...neck(s*a,0,.008),.004],
        [...neck(s*a,0,.01),.0001]],0xe3b269);
    }
  }
  // A capped parchment tube with twin leather straps and the academy seal.
  tube(leather,[[-.071,.009,-.203,.0002],[-.07,.009,-.203,.014],[0,.009,-.203,.014],
    [.07,.009,-.203,.014],[.071,.009,-.203,.0002]],0xdac79e,14);
  for(const s of [-1,1]){
    for(const [x,r,w,col] of [[.07,.016,.005,brass],[.052,.014,.003,0x6e4528],[.025,.015,.004,0xa96b2d]]){
      const q=s*x;
      tube(gold,[[q-w,.009,-.203,.01],[q-w*.78,.009,-.203,r],[q+w*.78,.009,-.203,r],[q+w,.009,-.203,.01]],col,12);
    }
  }
  const centre=vec(0,.023,-.219);
  for(const [r,z,thick,col] of [[.03,0,.0035,brass],[.024,-.001,.002,0xdca651]]){
    const ring=[];
    for(let i=0;i<=24;i++)ring.push(centre.clone().add(vec(r*cos(i*PI/12),r*sin(i*PI/12),z)).toArray().concat(thick));
    tube(gold,ring,col);
  }
  tube(leather,[[0,.023,-.21,.001],[0,.023,-.217,.029],[0,.023,-.22,.026],[0,.023,-.221,.0001]],0x16374a,24);
  for(let i=0;i<8;i++){
    const a=i*PI/4,r=i%2?.015:.028;
    tube(gold,[[0,.023,-.223,.004],[cos(a)*r,.023+sin(a)*r,-.223,.0004]],0xe0b15d,6);
  }
  leather.finish(body,mat,'Harness and scroll');gold.finish(body,metal,'Compass seal and brass caps');
  const jewel=new T.Mesh(new T.OctahedronGeometry(.011),new T.MeshStandardMaterial({
    color:0x3abfc5,emissive:0x136773,metalness:.33,roughness:.18,flatShading:true}));
  jewel.position.set(0,.023,-.226);jewel.scale.y=1.27;body.add(jewel);
}

export function courierModel(bird){
  const body=new T.Group(),head=new T.Bone();bird.add(body);
  const material=(map,roughness,metalness=0)=>new T.MeshStandardMaterial({
    map,roughness,metalness,side:T.DoubleSide,vertexColors:true
  });
  const feather=material(vaneMap(),.75),satin=material(null,.59),metal=material(null,.32,.32);
  const surface=loft(body,head,material(coat(),.86),[
    [-.142,.002,.025,.029],[-.133,.048,-.049,.12],[-.105,.092,-.115,.185],
    [-.062,.119,-.163,.245],[-.009,.132,-.19,.268],[.05,.131,-.204,.229],
    [.094,.119,-.217,.16],[.129,.103,-.231,.072],[.152,.096,-.241,.013],
    [.174,.095,-.245,-.017],[.202,.09,-.237,-.026],[.224,.077,-.221,-.045],
    [.246,.051,-.193,-.069],[.258,.023,-.163,-.1],[.261,.002,-.133,-.129]
  ]);
  face(head,feather,satin,metal);mantle(body,surface,feather);harness(body,satin,metal,surface);
  const wings=wing(body,feather),tail=train(body,feather),legs=feet(bird,satin);
  return (t,phase,k,lift,flap,beat)=>{
    const spread=step(t,.105,.405),push=step(t,.2,.51);
    const breath=sin(phase);
    body.position.y=.235+.0035*breath*(1-lift);
    const scan=Math.tanh(2.5*sin(phase*.34-1.5));
    head.rotation.set(.042*sin(phase*1.73)-.16*k,(1-k)*(-.085+.29*scan+.04*sin(phase*1.2)),.049*cos(phase));
    const stroke=.155+.855*cos(flap)*beat;
    wings(spread,stroke,.79*cos(flap-1.19)*beat);
    tail(spread,cos(flap)*beat*lift,phase);
    legs.rotation.x=-1.29*push;
    legs.position.y=.235+.067*sin(PI*step(t,0,.29))+.028*push;
    legs.scale.setScalar(1-.32*push);
  };
}
