import * as T from 'three';
import {shade,tau} from '../pass/masonry.js';
import {noise} from '../pass/valley.js';

// Bark coordinates follow the limb, including a bend or a nearly horizontal
// fork. Wrap both dimensions so a long limb never gets a transverse seam.
export function barkMap(){
  const n=512,data=new Uint8Array(n*n*4);
  const grain=(x,y,w,h)=>{
    x-=Math.floor(x/w)*w;y-=Math.floor(y/h)*h;
    const u=T.MathUtils.smoothstep(x,0,w),v=T.MathUtils.smoothstep(y,0,h);
    return T.MathUtils.lerp(T.MathUtils.lerp(noise(x,y),noise(x-w,y),u),
      T.MathUtils.lerp(noise(x,y-h),noise(x-w,y-h),u),v);
  };
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const x=i/n,y=j/n;
    const u=x+.071*grain(x*6,y*4,6,4)+.017*grain(x*17,y*11,17,11);
    const broad=grain(u*18,y*4,18,4),b=grain(u*41,y*9,41,9);
    const fine=grain(u*104,y*24,104,24),fleck=grain(x*156,y*140,156,140);
    const split=1-T.MathUtils.smoothstep(Math.abs(b+.23*fine-.61),.018,.103);
    const value=T.MathUtils.clamp(.16+.43*broad+.28*fine+.31*fleck-.36*split,0,1);
    const k=(j*n+i)*4;
    data[k]=data[k+1]=data[k+2]=Math.round(255*value);data[k+3]=255;
  }
  const map=new T.DataTexture(data,n,n);
  map.wrapS=map.wrapT=T.RepeatWrapping;map.generateMipmaps=true;
  map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter;
  map.anisotropy=4;map.needsUpdate=true;
  return map;
}

// Transport one section along the centreline. Adjacent sections share their
// vertices, including at a knuckle. Each daughter starts inside the parent.
export function grow(batch,points,radii,sides,phase,tone){
  const path=points.map(p=>new T.Vector3(...p));
  const steps=(path.length-1)*(sides>=8?3:1);
  const curve=sides>=8?new T.CatmullRomCurve3(path):null;
  let axis,prev,run=phase;
  const u=new T.Vector3(),v=new T.Vector3(),p=new T.Vector3();
  for(let j=0;j<=steps;j++){
    const t=j/steps,f=t*(path.length-1),k=Math.min(Math.floor(f),path.length-2);
    const centre=curve?curve.getPoint(t):path[j];
    const r=T.MathUtils.lerp(radii[k],radii[k+1],f-k);
    axis=curve?curve.getTangent(t):new T.Vector3().subVectors(path[Math.min(j+1,steps)],path[Math.max(j-1,0)]).normalize();
    if(!j)u.set(Math.abs(axis.x)<.8?1:0,0,Math.abs(axis.x)<.8?0:1);
    u.addScaledVector(axis,-axis.dot(u)).normalize();v.crossVectors(axis,u);
    if(j)run+=centre.distanceTo(prev);
    const base=batch.pos.length/3;
    for(let i=0;i<=sides;i++){
      const a=tau*i/sides,twist=a+phase+.45*t;
      const radius=r*(1+.083*Math.sin(3*twist)+.051*Math.cos(5*twist+.8*t)+.043*Math.sin(7*twist));
      p.copy(centre).addScaledVector(u,radius*Math.cos(a)).addScaledVector(v,radius*Math.sin(a));
      batch.pos.push(p.x,p.y,-p.z);
      const occlusion=sides===16?.43+.42*Math.sin(Math.PI*t**.68):sides>=8?.55:.38;
      const col=shade(tone,(.95+.095*Math.cos(twist*5))*(j===0?.73:1)*occlusion);
      if(sides===16&&t<.24)col.lerp(shade(0x414225),.56*(1-t/.24));
      batch.rgb.push(col.r,col.g,col.b);
      batch.uv.push(i/sides*Math.max(1,Math.round(radii[0]*4))+phase,run*.67);
      if(j&&i){
        const b=base+i,c=b-sides-1;
        batch.idx.push(c-1,b-1,b,c-1,b,c);
      }
    }
    prev=centre;
  }
}
