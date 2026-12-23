import * as T from 'three';
import {level} from './trail.js';

const {sin,cos,abs,min,max,hypot}=Math;
const NX=12, NY=16, W=NX+1, N=W*(NY+1), step=1/90;
const V=()=>new T.Vector3();
const index=(i,j)=>i*W+j;

// Sew a gathered shoulder yoke over the pinned row. The folded hood lies
// over the seam, so there is no separate, straight upper edge in silhouette.
function shoulderWrap(body){
  const colors=[0x526077,0x394359,0x303c52];
  for(let layer=0;layer<3;layer++){
    const g=new T.PlaneGeometry(1,1,44,8),pos=g.attributes.position;
    const edge=[];
    for(let j=0;j<=44;j++)for(let i=0;i<=8;i++){
      const k=j/22-1,v=i/8,arc=1-k*k;
      const x=k*(.215+.097*v+.027*layer);
      const y=1.676-.112*k*k-.056*layer*arc-v*(.066+arc*(.036+.026*layer))
        +.028*sin(k*4+layer*.8)*arc;
      const z=.037+.204*arc+.015*layer+v*.109+.047*sin(Math.PI*v)*arc+.018*sin(11*k+v+layer);
      pos.setXYZ(i*45+j,x,y,z);
      if(i===8)edge.push(new T.Vector3(x,y,z+.003));
    }
    g.computeVertexNormals();
    const panel=new T.Mesh(g,new T.MeshStandardMaterial({color:colors[layer],roughness:.97,side:T.DoubleSide}));
    panel.name='FoldedCowl';panel.castShadow=panel.receiveShadow=true;body.add(panel);
    const piping=new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(edge),48,layer===2?.006:.004,5,false),
      new T.MeshStandardMaterial({color:layer===2?0xb79860:0x212a3c,roughness:.72}));
    body.add(piping);
  }
}

// A coarse, fixed-step cloth in torso space. Constrain warp, weft and bias
// separately, then interpolate the folds on the denser render mesh.
export function mantle(body,root,map){
  shoulderWrap(body);
  const cols=NX*3,rows=NY*2,g=new T.PlaneGeometry(1,1,cols,rows);
  const cloth=new T.Mesh(g,new T.MeshStandardMaterial({map,roughness:.97,side:T.DoubleSide,vertexColors:true}));
  cloth.name='TravelMantle';cloth.castShadow=cloth.receiveShadow=true;cloth.frustumCulled=false;
  body.add(cloth);
  const color=new T.BufferAttribute(new Float32Array(g.attributes.position.count*3),3);
  g.setAttribute('color',color);
  const pos=Array.from({length:N},V),last=Array.from({length:N},V),rest=Array.from({length:N},V);
  const links=[];
  function seam(a,b,weight){
    links.push({v:pos[a],q:pos[b],moveV:a>=W,moveQ:b>=W,
      length:rest[a].distanceTo(rest[b]),weight:weight*(b<W||a<W?1:.5)});
  }
  for(let i=0;i<=NY;i++)for(let j=0;j<=NX;j++){
    const n=index(i,j),u=i/NY,k=2*j/NX-1;
    rest[n].set(k*(.302+.188*u+.025*sin(u*Math.PI))-.189*u*u,
      1.56-.047*k*k-u*(1.12-.085*k*k)+.009*u*sin(7*k),
      .238-.111*k*k+(.238+.094*k*k)*sin(u*1.51)+.046*u*u);
    if(j)seam(n,n-1,.79);
    if(i)seam(n,n-W,1);
    if(j&&i){seam(n,n-W-1,.32);seam(n-1,n-W,.32)}
    if(i>1)seam(n,n-2*W,.43);
    if(j>1)seam(n,n-2,.27);
  }
  const delta=V(),temp=V(),previous=V(),velocity=V(),inertia=V();
  let elapsed=0,previousYaw=0,turn=0,initial=true;
  const metrics=cloth.userData.metrics={};
  function reset(){
    for(let n=0;n<N;n++){pos[n].copy(rest[n]);last[n].copy(rest[n])}
    previous.copy(root.position);previousYaw=root.rotation.y;
    velocity.set(0,0,0);inertia.set(0,0,0);turn=elapsed=0;initial=false;
  }
  function integrate(t,forward,side,spin){
    const gust=sin(t*1.38)+.45*sin(t*2.25+.6);
    const drag=Math.exp(-step*4.1);
    for(let n=W;n<N;n++){
      const a=pos[n],b=last[n],r=rest[n],u=Math.floor(n/W)/NY,k=2*(n%W)/NX-1;
      delta.subVectors(a,b).multiplyScalar(drag);b.copy(a);
      const eddy=sin(t*4.2-5.7*u+1.5*k)+.5*sin(t*7-8*u-3*k);
      const drive=min(1,max(0,forward/6.6));
      const lateral=-2.8-1.88*gust-.95*eddy-side*1.79-spin*5.3;
      const lift=drive*drive*(6.2+eddy*1.6)+1.3*abs(side)/4.2-1.4*k;
      const pressure=2.03+drive*drive*14.4+1.31*eddy+1.12*gust;
      delta.x+=step*step*((r.x-a.x)*(12+19*(1-u))+u*(lateral-inertia.x*.31));
      delta.y+=step*step*(-10.4+lift*u+(r.y-a.y)*3.2);
      delta.z+=step*step*((r.z-a.z)*(6+19*(1-u))+u*(pressure-inertia.z*.49+spin*k*1.24));
      a.add(delta);
    }
    for(let pass=0;pass<5;pass++){
      for(let l=0;l<links.length;l++){
        const {v,q,length,weight,moveV,moveQ}=links[pass%2?links.length-1-l:l];
        delta.subVectors(q,v);
        const d=delta.length();
        delta.multiplyScalar((1-length/max(.0001,d))*weight);
        if(moveV)v.add(delta);
        if(moveQ)q.sub(delta);
      }
      // Rounded coat and kicking heels. Keep the fabric behind the arms
      // on a lateral stop without letting the skirt wrap through the body.
      for(let n=W;n<N;n++){
        const a=pos[n],u=Math.floor(n/W)/NY;
        const guard=.215+.141*T.MathUtils.smoothstep(u,.17,.52)+.102*u+.085*u*min(1,abs(forward)/4);
        a.z=max(a.z,guard-.077*min(1,(a.x/.52)**2));
        a.x=T.MathUtils.clamp(a.x,rest[n].x-.66*u,rest[n].x+.59*u);
      }
    }
  }
  const at=(i,j)=>pos[index(min(NY,i),min(NX,j))];
  const flat=V(),p=V();
  return (t,dt)=>{
    if(!root.visible){initial=true;return}
    if(initial||previous.distanceToSquared(root.position)>1.8||dt<=0)reset();
    const yaw=root.rotation.y;
    temp.subVectors(root.position,previous).multiplyScalar(1/max(dt,.001)).clampLength(0,7);
    previous.copy(root.position);
    delta.subVectors(temp,velocity).multiplyScalar(1/max(dt,.001)).clampLength(0,32);
    inertia.lerp(delta,1-Math.exp(-dt*12)); velocity.copy(temp);
    const angle=yaw-previousYaw;
    const rate=T.MathUtils.clamp(Math.atan2(sin(angle),cos(angle))/dt,-3,3);
    turn=T.MathUtils.damp(turn,rate,12,dt);previousYaw=yaw;
    const forward=-sin(yaw)*temp.x-cos(yaw)*temp.z,side=cos(yaw)*temp.x-sin(yaw)*temp.z;
    // Resolve world acceleration in the moving frame without accumulating rotation.
    const ax=inertia.x,az=inertia.z;
    inertia.x=ax*cos(yaw)-az*sin(yaw);inertia.z=ax*sin(yaw)+az*cos(yaw);
    elapsed+=dt;
    while(elapsed>=step){integrate(t-elapsed,forward,side,turn);elapsed-=step}
    inertia.x=ax;inertia.z=az;
    const speed=min(1,hypot(side,forward)/6.6);
    let low=Infinity;
    body.updateWorldMatrix(true,false);
    for(let i=0;i<=rows;i++){
      const u=i/rows,r=Math.floor(i/2),v=i/2-r;
      for(let j=0;j<=cols;j++){
        const k=2*j/cols-1,c=Math.floor(j/3),f=j/3-c,n=i*(cols+1)+j;
        p.lerpVectors(at(r,c),at(r,c+1),f).lerp(flat.lerpVectors(at(r+1,c),at(r+1,c+1),f),v);
        const wave=.47*sin(3*t-u*6+k)+.21*sin(5*t-u*9+4*k);
        const pleat=sin(14.6*k+1.7*u+.79*sin(k*5.4+u*2.7)+u*wave);
        const bias=sin(7.3*k-.8*u+wave*u);
        const fold=(.018+.029*u)*pleat+(.009+.021*u)*bias;
        p.z+=fold+.018*u*u*sin(21*k-3*u+wave);
        p.y+=u*u*(.014*bias+.013*pleat+.04*wave-.038*k);
        p.x+=u*(.013*pleat+.03*speed*wave);
        if(u>.64){
          flat.copy(p).applyMatrix4(body.matrixWorld);
          const clearance=flat.y-level(-flat.z);
          if(clearance<.067)p.y+=(.067-clearance)/body.matrixWorld.elements[5];
          low=min(low,max(.067,clearance));
        }
        g.attributes.position.setXYZ(n,p.x,p.y,p.z);
        const ao=(.79+.17*pleat+.095*bias)*(.63+.37*T.MathUtils.smoothstep(u,.02,.29));
        color.setXYZ(n,ao,ao,ao);
      }
    }
    metrics.low=low;metrics.turn=turn;metrics.speed=speed;
    g.attributes.position.needsUpdate=color.needsUpdate=true;
    g.computeVertexNormals();
  };
}
