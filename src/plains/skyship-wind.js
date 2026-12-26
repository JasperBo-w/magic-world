import * as T from 'three';
import {Batch,frame,tau,shade} from '../pass/masonry.js';
import {glintMap,glint} from './letter-magic.js';

const {sin,cos}=Math;

// Open brass gimbals hang below the keel. The inner ring carries the same
// eight diamonds as the road. Its pivot is also the star's release point.
export const beaconY=-5.23;
export function skyDrive(ship,enamel){
  const brass=new Batch(),orbit=new Batch(),pivot=new T.Group();
  pivot.position.y=beaconY;ship.add(pivot);
  const shine=new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true});
  const gold=0xf0af49,gilt=0xffcf79;
  for(let j=0;j<2;j++){
    const r=j?1.51:2.21,b=j?orbit:brass;
    const point=(a,k=1,h=0)=>[r*cos(a)*k,h,r*sin(a)*k];
    for(let i=0;i<64;i++){
      const a=i*tau/64,c=(i+1)*tau/64;
      b.rod(point(a),point(c),j?.035:.048,j?shade(0xffb644,1.86):gold,5);
      if(!j)b.rod(point(a,.936),point(c,.936),.02,gilt,4);
      if(i%8===0){
        const wide=point(a,1.18),near=point(a,.89),below=point(a,1,-.159);
        for(const s of [-1,1]){
          const side=point(a+s*.062);
          b.face([near,side,below],s>0?gilt:gold);b.face([below,side,wide],s<0?gilt:gold);
        }
      }
    }
  }
  const fitting=frame(0,0,0);
  brass.lathe(fitting,[[.042,-1.19],[.28,-.71],[.47,-.56],[.17,-.49],[.32,.55],[.59,.68],[.47,1.31]],8,gold);
  const core=new Batch();
  core.lathe(fitting,[[.08,-.91],[.64,-.12],[.58,.37],[.17,.82]],8,shade(0x5cffff,3.47));
  core.mesh(shine,pivot,false);brass.mesh(enamel,pivot,false);
  const rotor=orbit.mesh(shine,pivot,false);
  const map=glintMap(),aura=glint(pivot,map,0x48ecff,7.76);
  const flecks=new T.BufferGeometry(),count=132;
  const xyz=new T.Float32BufferAttribute(new Float32Array(count*3),3),colors=new T.Float32BufferAttribute(new Float32Array(count*4),4);
  flecks.setAttribute('position',xyz);flecks.setAttribute('color',colors);
  const motes=new T.Points(flecks,new T.PointsMaterial({map,vertexColors:true,transparent:true,depthWrite:false,size:1.08,blending:T.AdditiveBlending}));
  motes.frustumCulled=false;ship.add(motes);
  const tail=new T.BufferGeometry(),idx=[],col=[],n=38,pos=new T.Float32BufferAttribute(new Float32Array(4*n*2*3),3);
  for(let j=0;j<4;j++)for(let i=0;i<n;i++){
    const k=i/(n-1),a=2*(j*n+i);
    const teal=j%2===0;
    for(let m=0;m<2;m++)col.push(teal?.31:3.18,teal?2.38:1.87,teal?3.81:.41,(1-k)**1.7);
    if(i)idx.push(a-2,a-1,a,a-1,a,a+1);
  }
  tail.setIndex(idx);tail.setAttribute('position',pos);tail.setAttribute('color',new T.Float32BufferAttribute(col,4));
  const wakes=new T.Mesh(tail,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,forceSinglePass:true,transparent:true,depthWrite:false}));
  wakes.frustumCulled=false;ship.add(wakes);
  return (t,wind,signal)=>{
    pivot.rotation.y=t*.71;pivot.rotation.z=.19*sin(t*1.39);
    rotor.rotation.z=.72+signal*.86;rotor.rotation.x=.31*sin(t*1.14);
    aura.material.opacity=.79+signal*1.63;aura.material.rotation=t*.32;
    aura.scale.setScalar(7.1+signal*5.84);
    const len=12.26+wind*8.1,twist=1.7+wind;
    for(let j=0;j<4;j++)for(let i=0;i<n;i++){
      const k=i/(n-1),s=j<2?-1:1,a=j%2*Math.PI+t*twist+k*8.73,
        x=-7.94-k*len,z=s*(1.69+4.21*k+sin(a)*k*1.23),y=-3.28+k*(cos(a)*1.46+.9)-sin(k*4.6)*.92;
      const w=(j%2?.047:.094)*(1-k)*(1+wind);
      pos.setXYZ(2*(j*n+i),x,y+w,z+w*s);pos.setXYZ(2*(j*n+i)+1,x,y-w,z-w*s);
    }
    pos.needsUpdate=true;wakes.material.opacity=.61+.25*wind;
    for(let i=0;i<count;i++){
      const k=(i*.371+t*(.281+.094*wind)+sin(i*31.42)*.084)%1,s=i%2?-1:1,a=i*91.32+4.3*k;
      const keel=i%4===0;
      if(keel)xyz.setXYZ(i,-k*3.3+sin(a),beaconY-5.17*k,cos(a)*1.46);
      else xyz.setXYZ(i,-8.14-k*len,-3.2+k*(sin(a)*2.05+.74)-sin(k*4.6)*.92,s*(1.69+k*(cos(a)*2.08+4.21)));
      colors.setXYZW(i,i%3?1.66:4.12,i%3?3.45:2.37,i%3?4.21:.66,(1-k)**1.3*(.7+signal*.5));
    }
    xyz.needsUpdate=colors.needsUpdate=true;
  };
}
