import * as T from 'three';

const {sin, cos, PI, min, max} = Math;
const tau = 2*PI;

// All travelling fronts and the current staff vortex share a single draw call.
// A fine white lip, translucent jade underside and soft edge stay legible on snow.
export function createWind(root, world) {
  const segments = 32, capacity = 120, rows = segments+1;
  const geo = new T.BufferGeometry();
  const buffer = n => new T.BufferAttribute(new Float32Array(capacity*rows*4*n),n).setUsage(T.DynamicDrawUsage);
  const position = buffer(3), color = buffer(4), indices = [];
  geo.setAttribute('position',position);
  geo.setAttribute('color',color);
  for(let k=0;k<capacity;k++) for(let j=0;j<segments;j++) {
    const first = 4*(k*rows+j);
    for(let i=first;i<first+3;i++) indices.push(i,i+1,i+4,i+4,i+1,i+5);
  }
  geo.setIndex(indices);
  const mesh = new T.Mesh(geo,new T.MeshBasicMaterial({
    transparent:true,vertexColors:true,side:T.DoubleSide,forceSinglePass:true,depthWrite:false
  }));
  mesh.name='WindFront';
  mesh.frustumCulled=false;
  root.add(mesh);
  let used=0, clock=0;
  function ribbon(alpha,curve) {
    if(used>=capacity || alpha<=0) return;
    let i=4*rows*used++;
    for(let j=0;j<=segments;j++,i+=4) {
      const t=j/segments, f=sin(PI*t);
      curve(t,f);
      const a=alpha*min(1,4*f);
      position.setXYZ(i,   p.x-n.x,p.y-n.y,p.z-n.z);
      position.setXYZ(i+1, p.x-.31*n.x,p.y-.31*n.y,p.z-.31*n.z);
      position.setXYZ(i+2, p.x,p.y,p.z);
      position.setXYZ(i+3, p.x+.19*n.x,p.y+.19*n.y,p.z+.19*n.z);
      color.setXYZW(i,0,.45,.46,0);
      color.setXYZW(i+1,.013,.62,.51,.65*a);
      color.setXYZW(i+2,1.25,1.85,1.55,a);
      color.setXYZW(i+3,.46,1,.85,0);
    }
  }
  const p=new T.Vector3(), n=p.clone(), side=p.clone(), up=p.clone();
  function charge(tip,dir,q,third) {
    side.set(-dir.z,0,dir.x).normalize();
    up.crossVectors(side,dir);
    const size=(third ? .38 : .135)*(.58+.7*q);
    // Draw air from beyond the gem, tightening the spiral as it approaches.
    for(let k=0;k<7;k++){
      const phase=k*2.4-clock*5, outer=k<3;
      ribbon(outer ? .84 : .6,(t,f)=>{
        const a=phase+t*(outer?4.5:3.4);
        const r=size*(outer?1.72:1.3)*(.15+.85*(1-t));
        p.copy(tip).addScaledVector(dir,size*(1-t)*(.9+.3*sin(k)))
          .addScaledVector(side,r*cos(a)).addScaledVector(up,r*sin(a));
        n.copy(side).multiplyScalar(cos(a)).addScaledVector(up,sin(a))
          .multiplyScalar(size*f*(outer ? .30 : .105));
      });
    }
  }

  // Sample the actual shoreline and slopes once across the front. Interpolating
  // between stations keeps the curls coherent as they roll across uneven ground.
  const heights=new Float32Array(17);
  function gust(g,fade){
    const q=(g.wide-4.5)/4.5, age=g.t, distance=g.speed*age;
    const open=1-Math.exp(-age*4.6);
    const span=g.wide*(.12+.88*open);
    const height=(.76+.62*q)*(.4+.6*open);
    const trail=min(distance*.78,5+q*4);
    const dissolve=max(0,age/g.life-.7)/.3;
    for(let i=0;i<17;i++){
      const u=(i-8)/8, back=.22*span*u*u;
      const x=g.x-g.dz*u*span-g.dx*back, z=g.z+g.dx*u*span-g.dz*back;
      heights[i]=max(world.water,world.ground(x,z));
    }
    function place(s,y,back,nx,ny,depth=0){
      const index=min(15.999,max(0,8+8*s/span)), i=Math.floor(index);
      const floor=heights[i]+(heights[i+1]-heights[i])*(index-i);
      p.set(g.x-g.dz*s-g.dx*back,floor+y,g.z+g.dx*s-g.dz*back);
      n.set(-g.dz*nx+g.dx*depth,ny,g.dx*nx+g.dz*depth);
    }

    // A low, bow-shaped leading edge peels off into two counter-rotating wakes.
    for(let k=0;k<4;k++){
      const beat=age*7+k*1.6;
      ribbon(fade*(k===0 ? .98 : .78),(t,f)=>{
        const u=2*t-1, wing=u*u, crest=.5+.5*cos(beat-6*wing+u);
        const y=.28+height*(.28+wing*1.05+.33*crest+.18*k+.42*dissolve);
        const w=height*f*(k===0 ? 1.03 : k===2 ? .52 : .18);
        place(span*u*(.92+.03*k),y,trail*(.34*wing+.1*k+.055*sin(beat+u*4)),
          -.3*u*w,w,1.55*w);
      });
    }
    for(const sign of [-1,1]){
      const beat=age*8+sign*.6, roll=age*6+.35*sign;
      const radius=height*(.92+.12*sin(beat));
      const centre=.57*span;
      const rise=.18+.45*dissolve;
      for(let k=0;k<4;k++){
        const main=k===0;
        ribbon(fade*(main?1:.76),(t,f)=>{
          const a=main ? -.82+t*5.5+.24*sin(beat) : roll+2.1*k+t*3.4;
          const r=radius*(main ? 1.3-.66*t : 1.17-.48*t);
          const x=sin(a), y=-cos(a);
          const back=main ? trail*(.09+.36*t) : trail*(.14+.61*t);
          const w=radius*f*(main ? .74 : k===2 ? .35 : .15);
          place(sign*(centre+r*(x+.46*y)+span*.12*t),rise+radius*1.18+r*y+height*.42*t,
            back,sign*w*x,w*y,w*.55);
        });
      }
      // Fast, broken filaments skate along the surface and lift into the curl.
      for(let k=0;k<7;k++){
        const phase=(age*1.85+k*.618)%1;
        ribbon(fade*sin(PI*phase)*.94,(t,f)=>{
          const u=.54*(1-phase)+.46*t;
          const s=span*(.09+.092*k+.17*u*u);
          const w=f*height*(k%3 ? .15 : .31);
          place(sign*s,.14+height*(.07*k+u*u*(.18+.12*k)),trail*u,sign*w,.32*w);
        });
      }
    }
    return span;
  }
  return {
    charge, gust,
    begin(dt=0){used=0; clock+=dt; mesh.visible=false;},
    end(){
      mesh.visible=used>0;
      if(!used)return false;
      geo.setDrawRange(0,used*segments*18);
      for(const attr of [position,color]){
        attr.clearUpdateRanges();
        attr.addUpdateRange(0,used*rows*4*attr.itemSize);
        attr.needsUpdate=true;
      }
      return true;
    }
  };
}
