import * as T from 'three';
import {Batch,frame,tau,shade} from '../pass/masonry.js';
import {gateT,floorY} from './viaduct-route.js';
import {glint} from './letter-magic.js';

const {sin,cos,PI}=Math,{smoothstep:step}=T.MathUtils;
const north=frame(0,0,0);
const ice=shade(0x40fcff,2.42),day=shade(0xffc05c,2.43),deep=shade(0x086979,.72);

function dial(size,large){
  const gilt=new Batch(),r=size;
  function q(a,k,z=0){return north(r*k*cos(a),r*k*sin(a),z)}
  for(let i=0;i<64;i++){
    const a=i*tau/64,b=a+tau/64;
    if(i%4<3){
      const mid=(a+b)/2;
      gilt.face([q(a,.915),q(mid,i%4===1?1.052:.963),q(b,.915)],i%4===1?day:ice);
      gilt.quad(q(a,.868),q(a,.899),q(b,.899),q(b,.868),ice);
    }
    gilt.quad(q(a,.68),q(a,.711),q(b,.711),q(b,.68),day);
    gilt.quad(q(a,.721),q(a,.883),q(b,.883),q(b,.721),deep);
    if(i%4===0){
      const mid=a+tau/32;
      for(const s of [-1,1])gilt.face([q(mid,.863,.01),q(mid+s*.091,.799,.01),q(mid,.73,.01)],s>0?ice:day);
    }
  }
  for(let i=0;i<8;i++){
    const a=i*PI/4,len=i%2?.61:.98;
    for(const s of [-1,1])gilt.face([q(a,len,.017),q(a+s*PI/8,.131,.02),north(0,0,.113*r)],s>0?day:ice);
  }
  if(large)for(let i=0;i<24;i++){
    const a=i*PI/12;
    gilt.face([q(a-.027,1.083),q(a,i%3?1.146:1.268),q(a+.027,1.083)],i%3?day:ice);
  }
  return gilt;
}

// This texture belongs to the metalwork, so the name follows perspective,
// remains at the gate after returning and never becomes part of the HUD.
function inscription(mount){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=1024;
  const g=canvas.getContext('2d'),map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  const face=new T.Mesh(new T.PlaneGeometry(2.08,2.08),new T.MeshBasicMaterial({map,
    transparent:true,depthWrite:false,color:new T.Color(2.08,1.81,1.46)}));
  face.position.z=.023;mount.add(face);face.visible=false;
  const split=new Intl.Segmenter('zh',{granularity:'grapheme'});
  let last='';
  return name=>{
    if(last===name)return;
    last=name;face.visible=!!name;
    if(!name)return;
    const letters=Array.from(split.segment(name),c=>c.segment);
    const spacing=Math.min(.267,2.39/letters.length),arc=spacing*letters.length/2;
    g.resetTransform();g.clearRect(0,0,1024,1024);g.translate(512,512);
    g.beginPath();g.arc(0,0,395,PI/2-arc-.12,PI/2+arc+.12);
    g.strokeStyle='#042b37';g.lineWidth=83;g.lineCap='round';g.stroke();
    g.font='bold 71px "Microsoft YaHei",serif';g.textAlign='center';g.textBaseline='middle';
    g.fillStyle='#ffdf90';
    for(let i=0;i<letters.length;i++){
      g.save();g.rotate(arc-spacing*(i+.5));g.fillText(letters[i],0,397,74);g.restore();
    }
    for(const s of [-1,1]){
      g.save();g.rotate(s*(arc+.096));g.translate(0,395);g.rotate(PI/4);g.fillRect(-10,-10,20,20);g.restore();
    }
    map.needsUpdate=true;
  };
}

// Mount the reply directly on the five existing bronze roses, in the same
// bridge frame as academy-portal.js. Nothing here changes the door collider.
export function gateSeal(root,map){
  const group=new T.Group(),mat=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
  group.name='星穹学院 • 门印';root.add(group);group.position.set(gateT,floorY(gateT,0),0);
  const seals=[];
  function place(z,h,large,delay){
    const mount=new T.Group(),mesh=dial(large?1.017:.332,large).mesh(mat,mount,false);
    mount.position.set(large?-.392:-.304,h,z);mount.rotation.y=-PI/2;
    group.add(mount);
    const halo=glint(mount,map,large?0x44efff:0x67f7ff,large?4.5:1.59);
    halo.position.z=.21;
    seals.push({mount,mesh,halo,delay,large});
  }
  place(0,5.814,true,0);
  let engrave;
  for(const s of [-1,1]){
    place(1.105*s,3.395,false,.43);
    place(1.105*s,1.3215,false,.92);
  }
  const count=92,geo=new T.BufferGeometry(),pos=new T.Float32BufferAttribute(new Float32Array(3*count),3);
  const colours=new T.Float32BufferAttribute(new Float32Array(4*count),4);
  geo.setAttribute('position',pos);geo.setAttribute('color',colours);
  const shower=new T.Points(geo,new T.PointsMaterial({map,size:.35,vertexColors:true,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
  shower.frustumCulled=false;group.add(shower);
  return (age,clock,name)=>{
    const t=age-2.03;
    group.visible=t>0;
    if(!group.visible){engrave?.('');return}
    if(t>.38&&name){
      engrave??=inscription(seals[0].mount);
      engrave(name);
    }
    for(const {mount,mesh,halo,delay,large} of seals){
      const a=t-delay,k=step(a,0,.39),pulse=step(a,0,.31)*(1-step(a,.33,1.46));
      mount.visible=k>0;
      mesh.scale.setScalar(k*(1+.096*pulse));
      mesh.rotation.z=(1-step(a,0,1.36))*(large?1.57:-.78);
      halo.material.opacity=.38+.076*sin(clock*2.4-delay)+pulse*.97;
      halo.material.rotation=clock*.56;
    }
    shower.visible=t<3.17;
    if(!shower.visible)return;
    for(let i=0;i<count;i++){
      const a=t-.68*((i*11)%count)/count,s=i%2?-1:1,k=step(a,0,1.68),phase=i*32.46;
      pos.setXYZ(i,-.52-.441*sin(k*PI)-.16*cos(phase+k*5),
        5.81-5.42*k+.67*sin(PI*k+.31*sin(phase)),s*(1.12*step(k,0,.41)+.26*sin(k*10+phase)+.29*sin(PI*k)));
      colours.setXYZW(i,i%3?1.62:3.8,i%3?3.4:2.9,i%3?3.5:1.02,step(a,0,.17)*(1-step(a,1.29,2.44)));
    }
    pos.needsUpdate=colours.needsUpdate=true;
  };
}
