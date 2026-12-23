import * as T from 'three';
import {level} from './trail.js';
import {mantle} from './mantle.js';
import {footing} from './footing.js';

// Cut the travelling mantle as a fan. The collar is fixed to the existing torso
// joint. The lower panels open into folds as the walker picks up speed.
function embroidery(){
  const canvas=document.createElement('canvas');canvas.width=512;canvas.height=768;
  const c=canvas.getContext('2d');
  const dye=c.createLinearGradient(0,0,0,768);
  dye.addColorStop(0,'#354055');dye.addColorStop(.43,'#3e4a60');dye.addColorStop(1,'#273548');
  c.fillStyle=dye;c.fillRect(0,0,512,768);
  c.strokeStyle='#a68856';c.lineWidth=5;
  c.strokeRect(8,-12,496,767);c.lineWidth=2;c.strokeRect(17,-6,478,747);
  function rosette(x,y,r){
    c.save();c.translate(x,y);
    for(const a of [.69,.76]){
      c.beginPath();c.arc(0,0,r*a,0,Math.PI*2);c.stroke();
    }
    for(let i=0;i<8;i++){
      c.beginPath();c.moveTo(0,0);c.lineTo(-r*.105,-r*.32);
      c.lineTo(0,-r*(i%2?.74:1));c.lineTo(r*.105,-r*.32);c.closePath();c.stroke();
      c.rotate(Math.PI/4);
    }
    c.restore();
  }
  c.save();c.translate(256,263);c.scale(1.24,.81);
  c.lineWidth=3.4;rosette(0,0,84);
  c.lineWidth=1.65;
  for(let j=0;j<32;j++){
    c.beginPath();c.moveTo(0,66);c.lineTo(0,j%4?70:77);c.stroke();c.rotate(Math.PI/16);
  }
  c.restore();
  c.lineWidth=2.5;
  for(let i=0;i<9;i++)rosette(48+52*i,716,i%2?11:17);
  c.lineWidth=1.25;
  for(let i=0;i<9;i++){
    const x=48+52*i;
    c.beginPath();c.moveTo(x-26,716);c.lineTo(x,692);c.lineTo(x+26,716);c.lineTo(x,740);c.closePath();c.stroke();
  }
  c.setLineDash([4,4]);c.strokeRect(25,-10,462,742);
  const wool=c.getImageData(0,0,512,768);
  let seed=371;
  for(let y=0;y<768;y++)for(let x=0;x<512;x++){
    seed=Math.imul(seed,1664525)+1013904223>>>0;
    const nap=(seed/4294967296-.5)*31+Math.sin(x*2+y)*4;
    const dust=Math.max(0,(y-495)/275)**2;
    for(let k=0;k<3;k++)wool.data[(512*y+x)*4+k]+=nap+dust*(26-k*12);
  }
  c.putImageData(wool,0,0);
  const texture=new T.CanvasTexture(canvas);
  texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4;return texture;
}

// Overlapping tapered locks soften the hard crown of the existing hair.
// Stop at the temples to keep the face and ears clear.
function nape(head){
  const xyz=[],rgb=[],idx=[],{sin,cos,PI}=Math;
  const shade=new T.Color();
  for(let layer=0;layer<3;layer++)for(let j=0;j<23;j++){
    const phase=j*19.82+layer*8.62;
    const a=(j-11)*.137+.045*sin(phase);
    const tip=1.64+.275*layer+.19*sin(phase*.718)+.094*cos(17*a)-.27*a*a;
    const tint=.74+.21*cos(phase)+.14*sin(j*3.85);
    const base=xyz.length/3;
    for(let i=0;i<=9;i++){
      const t=i/9,b=.19*layer+t*(tip-.19*layer);
      const bend=a-.26*(1-t)+.13*sin(t*3.1+phase)*t;
      const width=(.22-.041*layer)*(.08+.92*(1-t**3));
      for(let k=-2;k<=2;k++){
        const u=k/2,angle=bend+u*width;
        const lift=.013*sin(t*PI)-u*u*.009+.019*t**4;
        const x=(.177+lift)*sin(b)*sin(angle);
        const y=.027+(.207+.012*cos(phase)+lift)*cos(b)-.023*t*t;
        const z=.012+(.192+lift+.006*layer)*sin(b)*cos(angle);
        xyz.push(x,y,z);
        shade.setHex(layer===0?0x634838:layer===1?0x4a332a:0x39271f)
          .multiplyScalar(tint*(1-.43*u*u)*(.75+.36*sin(PI*t)));
        rgb.push(shade.r,shade.g,shade.b);
        const n=base+i*5+k+2;
        if(i&&k>-2)idx.push(n-6,n-5,n,n-6,n,n-1);
      }
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));g.setIndex(idx);g.computeVertexNormals();
  const hair=new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,roughness:.86,side:T.DoubleSide}));
  hair.castShadow=hair.receiveShadow=true;head.add(hair);
}

export function traveller(avatar,scene){
  const torso=avatar.body.getObjectByName('PartTorso');
  if(!torso)return ()=>{};
  // The traveller's weathered palette applies only to the pass.
  const fabric=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.78});
  avatar.body.traverse(o=>{
    if(!o.name.startsWith('Part')||!o.geometry?.attributes.color)return;
    const attr=o.geometry.attributes.color;
    for(let i=0;i<attr.count;i++){
      const r=attr.getX(i),g=attr.getY(i),b=attr.getZ(i);
      if(r>g*3.1 && b>g && r>b*1.28)attr.setXYZ(i,.05*r+.012,.064*r+.017,.084*r+.02);
      else if(o.name==='PartHead'){
        // The model has ivory, lavender and dark underlayers in the hair.
        if(r>.77 && r<.89 && b>.64)attr.setXYZ(i,.153,.109,.073);
        else if(b>g && b>r && b>.12)attr.setXYZ(i,.25*r,.188*g,.093*b);
      }else if(r>g && g>b*1.54)attr.setXYZ(i,r*.56,g*.57,b*.64);
    }
    o.material=fabric;
  });
  nape(avatar.body.getObjectByName('PartHead').parent);
  const fit=footing(avatar.body),drape=mantle(torso.parent,avatar.body,embroidery());
  const shadow=new T.Mesh(new T.PlaneGeometry(1.55,1.01),new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 v;void main(){vec2 p=(v-.5)*2.;float a=max(0.,1.-dot(p,p));gl_FragColor=vec4(.036,.031,.051,.62*a*a);}`
  }));
  scene.add(shadow);

  return (t,dt,speed)=>{
    const f=avatar.body.position,d=-f.z;
    shadow.position.set(f.x,level(d)+.028,f.z);
    shadow.rotation.x=-Math.PI/2+Math.atan(level(d+.5)-level(d-.5));
    shadow.visible=avatar.body.visible;
    if(avatar.body.visible)fit(t,dt,speed);
    drape(t,dt);
  };
}
