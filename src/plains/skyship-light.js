import * as T from 'three';
import {Batch,frame,shade} from '../pass/masonry.js';
import {glintMap,glint} from './letter-magic.js';
import {gateSeal} from './skyship-seal.js';
const {sin,cos,PI}=Math,{smoothstep:step}=T.MathUtils;

export function guideLight(root){
  const node=new T.Group();node.name='飞帆星灯';root.add(node);
  const brass=new Batch(),gem=new Batch(),gilt=shade(0xffb843,1.87),opal=shade(0x50eeff,3.6);
  const p=frame(0,0,0),at=(i,r,d=0)=>p(cos(i*PI/8)*r,sin(i*PI/8)*r,d);
  for(let i=0;i<16;i++){
    if(i%2===0)for(const s of [-1,1]){
      const q=i%4===0?.372:.239;
      brass.face([at(i,q),at(i+s,.11),p(0,0,.083)],s>0?gilt:0x99522a);
      brass.face([at(i,q),at(i+s,.11),p(0,0,-.083)],s>0?0xffdc88:gilt);
    }
    for(const s of [-1,1])gem.face([at(i,.11),at(i+1,.11),p(0,0,s*.167)],i%2?opal:0xffe9a0);
    brass.rod(at(i,.227),at(i+1,.227),.011,gilt);
  }
  const metal=new T.MeshStandardMaterial({vertexColors:true,metalness:.16,roughness:.51,side:T.DoubleSide});
  const shine=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
  const rose=brass.mesh(metal,node,false);gem.mesh(shine,node,false);
  const map=glintMap(),seal=gateSeal(root,map),halo=glint(node,map,0x78faff,2.31);
  const aura=glint(node,map,0xffdf73,1.42);
  // A lacquered blue edge keeps the warm core readable even against a
  // white cloud. Twin ribbons follow the actual route, including reversals.
  const rim=new T.Mesh(new T.TorusGeometry(.287,.027,6,32),new T.MeshBasicMaterial({color:0x095563}));
  node.add(rim);
  const ribbons=[-1,1].map(s=>{
    const g=new T.BufferGeometry(),length=30,indices=[],colors=[];
    const coords=new T.Float32BufferAttribute(new Float32Array(length*6),3);
    for(let i=0;i<length;i++){
      const k=1-i/length;
      for(let j=0;j<2;j++)colors.push(s>0?.064:2.67,s>0?1.38:1.46,s>0?1.8:.25,k*k);
      const a=i*2;if(i)indices.push(a-2,a-1,a,a-1,a,a+1);
    }
    g.setIndex(indices);g.setAttribute('position',coords);g.setAttribute('color',new T.Float32BufferAttribute(colors,4));
    const strip=new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true}));
    strip.frustumCulled=false;root.add(strip);
    return {s,strip,coords,length};
  });
  const count=56,tail=new T.BufferGeometry(),positions=new T.Float32BufferAttribute(new Float32Array(count*3),3);
  const colours=new T.Float32BufferAttribute(new Float32Array(count*4),4);
  tail.setAttribute('position',positions);tail.setAttribute('color',colours);
  const dust=new T.Points(tail,new T.PointsMaterial({map,vertexColors:true,size:.43,transparent:true,blending:T.AdditiveBlending,depthWrite:false}));
  dust.frustumCulled=false;dust.name='Starbridge • light trail';root.add(dust);
  let next=0,timer=0;
  const ages=new Float32Array(count),pos=node.position;
  function reset(){
    node.visible=dust.visible=false;ages.fill(2);next=timer=0;seal(-1,0);
    for(const {strip} of ribbons)strip.visible=false;
  }
  function update(t,e,arrival,dt,name){
    seal(arrival,t,name);
    if(arrival>3.75)return;
    const p=step(e,0,.24)*(1-step(e,1.66,2.04)),q=step(e,6.19,6.69);
    const impact=step(arrival,1.8,2.24)*(1-step(arrival,2.25,3.61));
    const k=((p+q)*(1+.19*sin(t*3.6))+.81*impact)*(1-step(arrival,2.14,2.74));
    node.visible=k>0;node.rotation.y=-PI/2+.34*sin(t*2)*(1-step(arrival,.8,2.23));
    rose.rotation.z=.29*sin(t*2.65)+e*.71;
    rim.rotation.x=.56*sin(2.62*t);rim.rotation.y=.73*cos(2.62*t);
    node.scale.setScalar((p*.69+q*(1.18+.13*step(arrival,1,2.37)))*(1-step(arrival,2.14,2.74)));
    halo.scale.setScalar(2.12+impact*3.94);halo.material.opacity=k*.58;
    aura.material.opacity=k*.55;aura.material.rotation=t*.73;
    for(const {s,strip,coords,length} of ribbons){
      const active=e<1.82||e>6.53&&(arrival<0||arrival<2.67);
      if(!active){strip.visible=false;continue}
      if(!strip.visible){
        for(let i=0;i<length*2;i++)coords.setXYZ(i,pos.x,pos.y,pos.z);
        strip.visible=true;
      }
      // Exponential smoothing gives the same time constant across refresh
      // rates. Integrate short steps so a long frame can't stretch a kink.
      const steps=Math.ceil(dt*90),factor=1-Math.exp(-53*dt/steps);
      for(let q=0;q<steps;q++){
        for(let i=2;i<length*2;i++){
          const j=i*3;
          for(let c=0;c<3;c++)coords.array[j+c]+=(coords.array[j+c-6]-coords.array[j+c])*factor;
        }
        for(let i=0;i<2;i++){
          const r=s*.132+(i-.5)*.066;
          coords.setXYZ(i,pos.x+r*.3,pos.y+r*cos(8*t),pos.z+r*sin(8*t));
        }
      }
      coords.needsUpdate=true;strip.material.opacity=.92*(1-step(arrival,2.13,2.67));
    }
    dust.visible=e<3.21||q>0&&arrival<3.58;
    timer+=dt;
    const moving=e<2||e>6.34&&e<9.76||arrival>=0&&arrival<2.39;
    const rate=moving?.019:.061;
    while(timer>=rate){
      timer-=rate;
      if(!node.visible)continue;
      positions.setXYZ(next,pos.x,pos.y,pos.z);ages[next]=0;next=(next+1)%count;
    }
    for(let i=0;i<count;i++){
      const a=ages[i]+=dt;
      if(a>1.08){colours.setW(i,0);continue}
      const w=i*14.19;
      positions.setXYZ(i,positions.getX(i)+.22*dt*cos(w),positions.getY(i)+dt*(.35+.35*sin(w)),
        positions.getZ(i)+dt*(.48*cos(w*.7)+.13));
      colours.setXYZW(i,i%3?3.2:.7,i%3?1.6:2.98,i%3?.43:3.31,(1-step(a,0,1.08))*.86);
    }
    positions.needsUpdate=colours.needsUpdate=true;
  }
  return {position:pos,reset,update};
}
