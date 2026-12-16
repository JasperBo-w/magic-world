import * as T from 'three';

// Reuse one strip buffer for swept flames, pressure fronts and implosion streaks.
export function createElements(scene, world) {
  const {sin,cos,PI}=Math, clamp=T.MathUtils.clamp;
  const root=new T.Group();
  root.name='ElementCasts';
  scene.add(root);
  const geo=new T.BufferGeometry(), steps=24, limit=192;
  const attr=()=>new T.BufferAttribute(new Float32Array(limit*(steps+1)*6),3).setUsage(T.DynamicDrawUsage);
  const pos=attr(), rgb=attr(), indices=[];
  geo.setAttribute('position',pos);
  geo.setAttribute('color',rgb);
  for(let k=0;k<limit;k++) for(let j=0;j<steps;j++){
    const i=2*(k*(steps+1)+j);
    indices.push(i,i+1,i+2,i+2,i+1,i+3);
  }
  geo.setIndex(indices);
  const sheet=new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,forceSinglePass:true}));
  sheet.frustumCulled=false;
  root.add(sheet);
  const crystal=new T.CylinderGeometry(.001,.19,1,5).translate(0,.5,0).toNonIndexed();
  const tint=[];
  for(let i=0;i<crystal.attributes.position.count;i++){
    const tip=crystal.attributes.position.getY(i), light=.35+.18*(Math.floor(i/3)%4);
    tint.push(.04+tip*.8,light*.7+tip*.4,1);
  }
  crystal.setAttribute('color',new T.Float32BufferAttribute(tint,3));
  const ice=new T.InstancedMesh(crystal,new T.MeshBasicMaterial({vertexColors:true}),48);
  ice.frustumCulled=false;
  root.add(ice);
  const obj=new T.Object3D(), axis=new T.Vector3(), right=axis.clone(), up=axis.clone(), v=axis.clone();
  let count=0, now=0;
  function strip(r,g,b,curve){
    if(count>=limit)return;
    let i=count++*(steps+1)*2;
    for(let j=0;j<=steps;j++){
      const t=j/steps, f=sin(PI*t);
      curve(t,f);
      const l=.28+.72*f;
      rgb.setXYZ(i,r*l,g*l,b*l);
      rgb.setXYZ(i+1,r*.12,g*.12,b*.12);
      i+=2;
    }
  }
  let cursor=0;
  function edge(x,y,z,dx,dy,dz){
    pos.setXYZ(cursor++,x-dx,y-dy,z-dz);
    pos.setXYZ(cursor++,x+dx,y+dy,z+dz);
  }
  function coil(p,d,r,len,flame){
    axis.copy(d).normalize();
    right.set(0,1,0);
    if(Math.abs(axis.y)>.98)right.set(1,0,0);
    right.cross(axis).normalize();
    up.crossVectors(axis,right);
    for(let j=0;j<7;j++){
      const hot=j%2===0;
      strip(flame?3:.32,flame?(hot?1.35:.19):1.2,flame?.035:1.1,(t,f)=>{
        const a=now*(flame?11:-8)+j*2.4+t*5;
        const radius=r*f*(.55+.12*j)*(1-.48*t);
        v.copy(p).addScaledVector(axis,r*.42-t*len)
          .addScaledVector(right,cos(a)*radius).addScaledVector(up,sin(a)*radius);
        const w=f*r*(flame?.39:.1);
        edge(v.x,v.y,v.z,right.x*w, right.y*w+sin(a)*w,right.z*w);
      });
    }
  }
  function clear(){
    cursor=count=ice.count=0;
    root.visible=false;
  }
  clear();
  const flares=[];
  let falling=false;
  return {
    impact(p,big){
      if(flares.length<4) flares.push({p:p.clone(),age:0,size:2+3*big});
    },
    drop(){falling=true},
    clear(){clear();flares.length=0;falling=false},
    begin(dt,blast){
      clear();
      now+=dt;
      if(falling && blast.phase!=='fall'){
        falling=false;
        if(blast.phase==='boom') flares.push({p:blast.centre.clone(),age:0,size:22});
      }
      for(let i=flares.length-1;i>=0;i--){
        const e=flares[i], large=e.size>10;
        e.age+=dt;
        const u=e.age/(large?1.15:.42);
        if(u>=1){flares.splice(i,1);continue}
        for(let j=0;j<(large?36:13);j++){
          const angle=j*2.4, length=e.size*(.76+.24*cos(j*71));
          strip(3,1.2,.14,(t,f)=>{
            const k=(1-(1-u)**3)*(.22+.78*t), a=angle+.52*k;
            const r=length*k, w=length*.064*f*(1-u);
            edge(e.p.x+r*cos(a),e.p.y+.2+length*k*(.18+.7*sin(j*7)**2-.28*u),e.p.z+r*sin(a),-w*sin(a),w,w*cos(a));
          });
        }
      }
    },
    charge(p,d,q,fire){coil(p,d,.055+.095*q,.07+.11*q,fire)},
    bolt(b){coil(b.p,b.v,.24+.37*b.big,Math.min(b.life*26,2.4+3*b.big),true)},
    frost(p,r,hold){
      for(let j=0;j<48;j++){
        const a=j*2.39996, u=Math.sqrt((j+.5)/48);
        const h=clamp((hold-u*.38)*5,0,1)*(.4+.65*u)*(.72+.32*sin(j*47))*(.55+r*.18);
        const x=p.x+cos(a)*r*u*.85,z=p.z+sin(a)*r*u*.85;
        obj.position.set(x,Math.max(world.water,world.ground(x,z))-.06,z);
        obj.rotation.set(.15+.63*u,PI/2-a,j%2?.12:-.12,'YXZ');
        
        obj.scale.setScalar(h);
        obj.updateMatrix();
        ice.setMatrixAt(ice.count++,obj.matrix);
      }
    },
    gust(g,y,fade){
      for(let j=0;j<6;j++){
        const wave=(now*1.6+j/6)%1, width=g.wide*(.69+.32*wave);
        strip(.44,1.45,1.17,(t,f)=>{
          const s=2*t-1, back=width*.68*s*s+wave*3;
          const x=g.x-g.dz*s*width-g.dx*back,z=g.z+g.dx*s*width-g.dz*back;
          const h=y+.34+wave*1.7+.5*sin(4*s+now*5+j)+.8*s*s;
          const w=fade*f*(1-wave)*.34;
          edge(x,h,z,g.dx*w,w,g.dz*w);
        });
      }
    },
    gather(p,q){
      for(let j=0;j<18;j++){
        const phase=(now*(.6+q)+j*.618)%1;
        strip(3,.38+q*.65,.055,(t,f)=>{
          const u=phase*.68+t*.32,a=j*2.4+u*1.6+now;
          const r=(1-u)*(12-7*q),w=q*f*.26;
          edge(p.x+r*cos(a),p.y+.4+u*u*(6+j%5)*(1-.78*q),p.z+r*sin(a),w*cos(a),w,w*sin(a));
        });
      }
    },
    end(){
      root.visible=!!(count||ice.count);
      sheet.visible=count>0;
      ice.visible=ice.count>0;
      if(ice.visible)ice.instanceMatrix.needsUpdate=true;
      if(count){
        geo.setDrawRange(0,count*steps*6);
        for(const a of [pos,rgb]){
          a.clearUpdateRanges(); a.addUpdateRange(0,cursor*3); a.needsUpdate=true;
        }
      }
    }
  };
}

