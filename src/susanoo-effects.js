// 刀尖轨迹、觉醒流焰和雷弧合用一个可复用的带状网格。
import * as THREE from 'three';
const V=()=>new THREE.Vector3();
const {sin,cos,PI}=Math,TAU=2*PI;
const noise=n=>{const v=sin(n*127.1+311.7)*43758.5453;return v-Math.floor(v)-.5;};

export function createGuardEffects(root){
  const geo=new THREE.BufferGeometry(),capacity=2400;
  const pos=new THREE.BufferAttribute(new Float32Array(capacity*6),3).setUsage(THREE.DynamicDrawUsage);
  const data=new THREE.BufferAttribute(new Float32Array(capacity*8),4).setUsage(THREE.DynamicDrawUsage);
  const indices=[];
  for(let j=0;j<capacity-1;j++){
    const i=j*2;indices.push(i,i+1,i+2,i+1,i+3,i+2);
  }
  geo.setIndex(indices);geo.setAttribute('position',pos);geo.setAttribute('band',data);geo.setDrawRange(0,0);
  const mat=new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,
    vertexShader:`
      attribute vec4 band; varying vec4 b;
      void main(){ b=band; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader:`
      varying vec4 b;
      void main(){
        // MSAA samples on tapered edges may extrapolate the varying past the strip.
        float v=clamp(b.x,0.,1.);
        float d=abs(v*2.-1.);
        float core=exp(-d*d*160.);
        vec3 tint=mix(vec3(.51,.085,1.2),vec3(.13,.54,1.18),b.z);
        vec3 col=tint*(1.-d)*(1.-d)+vec3(1.1,1.18,1.5)*core*1.7;
        if(b.w>2.5){
          col=vec3(.54,.045,1.)*pow(max(0.,1.-d),1.75)+vec3(.24,.033,.41)*core;
        }else if(b.w>1.5){
          col=tint*(.34+.79*(1.-d))+vec3(.71,.41,1.)*exp(-abs(d-.8)*15.);
        }else if(b.w>.5){
          float line=exp(-abs(v-.955)*60.);
          col=tint*(.04+.76*v*v)+vec3(1.3,1.,1.5)*line;
        }
        gl_FragColor=vec4(col,clamp(b.y,0.,1.));
      }`
  });
  mat.forceSinglePass=true;
  const mesh=new THREE.Mesh(geo,mat);mesh.name='Guard.Arcs';mesh.renderOrder=13;mesh.frustumCulled=false;root.add(mesh);
  let size=0;
  // Zero-width, zero-alpha pairs separate strips without temporary objects or extra draws.
  function pair(a,b,p,blue,sweep=0,start=false){
    if(start&&size){
      const i=size*2;
      for(let j=0;j<2;j++){
        pos.copyAt(i+j,pos,i-1);pos.setXYZ(i+j+2,a.x,a.y,a.z);
        data.setXYZW(i+j,0,0,blue,0);data.setXYZW(i+j+2,0,0,blue,0);
      }
      size+=2;
    }
    const i=size++*2;
    pos.setXYZ(i,a.x,a.y,a.z);pos.setXYZ(i+1,b.x,b.y,b.z);
    data.setXYZW(i,0,p,blue,sweep);data.setXYZW(i+1,1,p,blue,sweep);
  }
  const a=V(),b=V(),p=V(),q=V(),r=V(),tangent=V(),side=V(),eye=V(),origin=V(),end=V();
  const trail=Array.from({length:20},()=>({time:-1,base:V(),tip:V()}));
  let cursor=0;
  function bolt(from,to,seed,chaos,width,alpha,blue,n=21){
    tangent.subVectors(to,from).normalize();
    eye.subVectors(cameraEye,from);
    side.crossVectors(eye,tangent).normalize();
    for(let i=0;i<=n;i++){
      const u=i/n,m=sin(PI*u)*chaos,s=seed+17*i;
      p.lerpVectors(from,to,u);
      p.x+=noise(s)*m;p.y+=noise(s+1)*m;p.z+=noise(s+2)*m;
      const w=width*(1-.62*u)*(.94+noise(s+3)*.5);
      pair(a.copy(p).addScaledVector(side,w),b.copy(p).addScaledVector(side,-w),alpha,blue,0,i===0);
    }
  }
  const cameraEye=V();
  function update({camera,guard,t,rise,attack,charge,boom,impact,radius,projectile}){
    size=0;cameraEye.copy(camera.position);
    const feet=guard.titan.position;
    if(rise<1){
      // Curved half-ribs wrap from the spine, then contract into the breastplate.
      const gather=THREE.MathUtils.smootherstep(rise,.21,.55);
      for(let j=0;j<5;j++)for(let s=-1;s<=1;s+=2){
        const build=THREE.MathUtils.smootherstep(rise-.013*j,0,.116);
        const width=(1.2+.17*j)*(1+1.31*gather);
        const h=.44+j*.53+gather*(6.41+.68*j);
        for(let i=0;i<=28;i++){
          const v=i/28,turn=build*v*2.97,angle=guard.titan.rotation.y;
          const x=s*sin(turn)*width,z=-cos(turn)*width*.76;
          const y=h+sin(turn)*.36-v*.24;
          p.set(x*cos(angle)+z*sin(angle),y,z*cos(angle)-x*sin(angle)).add(feet);
          const w=(.055+.142*Math.sqrt(sin(v*PI)))*build*(1+gather);
          a.copy(p);b.copy(p);a.y-=w;b.y+=w;
          pair(a,b,(1-gather)*build*.89,.18,2,i===0);
        }
      }
      // Updraft spirals widen at the crest and separate as the pinions unfurl.
      for(let j=0;j<13;j++){
        const turn=TAU*j/13, start=(rise*1.6+j*.17)%1;
        for(let i=0;i<=20;i++){
          const v=i/20,h=(v*.52+start-.36),angle=turn+h*1.5+rise*2.4;
          const radial=1.83+5*rise+2.5*h+.75*sin(4*h+turn);
          p.set(feet.x+cos(angle)*radial,feet.y+Math.max(0,h)*(2+29*rise),feet.z+sin(angle)*radial);
          const w=(1.3+.58*sin(turn))*sin(PI*v);
          q.set(-sin(angle)*w,0,cos(angle)*w);
          pair(a.copy(p).add(q),b.copy(p).sub(q),Math.max(0,1-rise*rise)*Math.max(0,sin(PI*v))*.86,j%2*.47,0,i===0);
        }
      }
    }
    if(attack>.13&&attack<.68&&charge===0){
      const h=trail[cursor];h.time=t;h.base.copy(guard.bladeBase);h.tip.copy(guard.bladeEnd);
      cursor=(cursor+1)%trail.length;
    }
    let first=true;
    for(let i=0;i<trail.length;i++){
      const h=trail[(cursor+i)%trail.length],age=(t-h.time)/.155;
      if(age>=1||h.time<0)continue;
      pair(h.base,h.tip,(1-age)**1.25,.18,1,first);first=false;
    }
    const flicker=Math.floor(t*21)*67;
    // Rising tongues of chakra follow the body in flight instead of being left at the cast point.
    if(rise>.41){
      const strength=THREE.MathUtils.smootherstep(rise,.41,.92);
      for(let j=0;j<32;j++){
        const angle=j*2.4,phase=(t*.72+j*.73)%1;
        const x=(j%2===0?1:-1)*(1.9+1.7*sin(angle)),z=1.6*cos(angle);
        const base=1.1+(j%6)*1.23+phase*2.9;
        const h=2.8+sin(j*4.2),w=(.44+.31*cos(j*3.1))*sin(phase*PI);
        for(let i=0;i<=9;i++){
          const v=i/9,swirl=sin(v*5.-t*5.7+j)*(.11+.23*v);
          p.set(x+swirl,base+h*v,z+.18*sin(v*6.-t+j)).applyMatrix4(guard.titan.matrixWorld);
          side.setFromMatrixColumn(camera.matrixWorld,0).multiplyScalar(w*(1.-v)*1.78);
          pair(a.copy(p).sub(side),b.copy(p).add(side),strength*sin(PI*v)*(.38+.29*charge),0,3,i===0);
        }
      }
    }
    if(charge>0){
      const {arrowStart,arrowTip,bowGrip}=guard;
      // Nine streams converge first, then the bow and wings carry the discharge.
      for(let j=0;j<9;j++){
        const phase=THREE.MathUtils.smootherstep(charge,.025*j,.68+.025*j);
        if(phase<=0||phase>=1)continue;
        for(let i=0;i<=21;i++){
          const v=i/21,u=Math.max(0,phase-(1-v)*.33),angle=j*TAU/9+u*.83;
          const radius=(1-u)*(21+4*cos(j*3));
          p.set(radius*cos(angle),radius*sin(angle),-radius*.32).applyQuaternion(guard.titan.quaternion).add(arrowStart);
          side.setFromMatrixColumn(camera.matrixWorld,1).multiplyScalar((.24+v*.94)*sin(PI*v));
          pair(a.copy(p).sub(side),b.copy(p).add(side),sin(phase*PI)*v*.82,j%2*.64,0,i===0);
        }
      }
      for(let j=0;j<2;j++){
        const tip=guard.wingTips[j];
        q.copy(tip).lerp(bowGrip,.5);q.y+=4+charge*2.3;
        bolt(tip,q,flicker+33*j,1.85,.32,.66*charge,.21);
        bolt(q,bowGrip,flicker+71*j,2.2,.44,.88*charge,.96);
      }
      for(let j=0;j<3;j++)bolt(arrowStart,arrowTip,flicker+97*j,.47+1.26*charge,.19+.31*charge,.53+charge*.37,j%2);
      for(let j=0;j<7;j++){
        const turn=j*TAU/7+t*2.8,dist=(2.7+1.42*sin(t*3+j))*charge;
        end.set(cos(turn)*dist,sin(turn)*dist,sin(turn*2)*dist).add(bowGrip);
        bolt(bowGrip,end,flicker+192*j,dist*.39,.21,.73*charge,j%2,12);
      }
    }
    if(projectile){
      origin.set(0,0,-11*projectile.scale.z).applyQuaternion(projectile.quaternion).add(projectile.position);
      end.set(0,0,12.7*projectile.scale.z).applyQuaternion(projectile.quaternion).add(projectile.position);
      for(let j=0;j<4;j++)bolt(origin,end,flicker+30*j,1.9,.76,.91,j%2);
    }
    if(boom>=0){
      const power=1-THREE.MathUtils.smootherstep(boom,.27,1.43);
      for(let j=0;j<6;j++){
        const angle=TAU*j/6+boom*1.2;
        origin.set(cos(angle)*radius*.49,56+12*sin(j),sin(angle)*radius*.49).add(impact);
        bolt(impact,origin,flicker+441*j,6+j*.86,j===0?4.4:1.33,power*(j===0?1:.68),j%2,30);
      }
      for(let j=0;j<15;j++){
        const angle=TAU*j/15+.2;
        q.set(cos(angle)*radius*.69,radius*(.45+.29*noise(j)),sin(angle)*radius*.69).add(impact);
        r.set(cos(angle)*radius*1.15,-1.8,sin(angle)*radius*1.15).add(impact);
        bolt(impact,q,flicker+92*j,4.8,1.08,.76*power,j%2,14);
        bolt(q,r,flicker+32*j,5.4,.82,.85*power,j%2,13);
      }
    }
    mesh.visible=size>1;geo.setDrawRange(0,Math.max(0,size-1)*6);
    if(mesh.visible){
      for(const attr of [pos,data]){
        attr.clearUpdateRanges();attr.addUpdateRange(0,size*2*attr.itemSize);attr.needsUpdate=true;
      }
    }
  }
  return {update,clear(){for(const h of trail)h.time=-1;mesh.visible=false;geo.setDrawRange(0,0);}};
}
