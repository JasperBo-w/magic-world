import * as T from 'three';
import {Batch,shade,cos,sin,tau,landscapeMaterial} from './masonry.js';

// Branches are generated once per stand. Each fir has a trunk, asymmetric
// whorls and several drooping shoots per bough. Two crossed planes retain
// their depth and shadows when walking along the parapet.
export function conifers(scene){
  const trees=new Batch();
  let seed=64138;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const canvas=document.createElement('canvas');
  canvas.width=1024;canvas.height=512;
  const ctx=canvas.getContext('2d');
  function twig(x,y,u,v,width,tint){
    ctx.strokeStyle='rgb('+tint+','+tint+','+tint+')';ctx.lineWidth=width;
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v);ctx.stroke();
  }
  for(let t=0;t<4;t++){
    const root=128+t*256,lean=(random()-.5)*33;
    ctx.fillStyle='#73706a';ctx.beginPath();
    ctx.moveTo(root-6,511);ctx.lineTo(root+lean,4);ctx.lineTo(root+6,511);ctx.fill();
    for(let j=0;j<180;j++){
      const y=437-j*2.39,x=root+lean*(1-y/512),s=j%2?1:-1;
      const length=Math.pow(y/455,.78)*(57+random()*55),slope=(random()-.15)*.59;
      const shade=105+random()*76;
      twig(x,y,x+s*length,y+slope*length,3,shade);
      for(let k=0;k<=length;k+=1.7){
        const a=k/length;
        const v=y+slope*k+Math.sin(a*3.14)*length*.11;
        const f=(random()*.6+.5)*(.27*(1-a)*length+6);
        const col=Math.round(shade+46*a+random()*29);
        twig(x+s*k,v-2,x+s*(k+f*.35),v+f,3.5,col);
        twig(x+s*k,v,x+s*(k+f*.25),v-f*(.23+random()*.53),3,col+13);
      }
    }
  }
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  const mat=landscapeMaterial({map,alphaTest:.315,alphaToCoverage:true},0,'needles');
  return {
    plant(x,y,d,h,paint=0x334336){
      const tone=shade(paint,.81+random()*1.31);
      const width=h*(.19+random()*.116),phase=tau*random(),i=Math.floor(random()*4);
      for(let side=0;side<2;side++){
        const a=phase+side*Math.PI/2,u=width*cos(a),v=width*sin(a);
        const bottom=y-.13*h,top=y+h;
        trees.quad([x-u,bottom,d-v],[x+u,bottom,d+v],[x+u,top,d+v],[x-u,top,d-v],tone);
        const j=trees.uv.length-8;
        trees.uv.splice(j,8,i/4,0,(i+1)/4,0,(i+1)/4,1,i/4,1);
      }
    },
    finish(){trees.mesh(mat,scene).name='forest'}
  };
}
