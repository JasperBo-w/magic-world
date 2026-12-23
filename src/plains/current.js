import * as T from 'three';
import {stream} from './land.js';

// The bed render is 32 texels/m, ordered by increasing x and -z. Solve at
// half that resolution once, with zero flux through dry faces. Discharge is
// depth weighted, so a shallow shelf carries less than the open channel.
const rate=16,width=96*rate,height=40*rate,size=width*height;
const {min,max,abs,sqrt,hypot}=Math;
const clamp=x=>max(0,min(1,x));
function sample(a,x,y){
  const i=Math.floor(x),j=Math.floor(y),k=j*width+i;
  x-=i;y-=j;
  return (a[k]*(1-x)+a[k+1]*x)*(1-y)+(a[k+width]*(1-x)+a[k+width+1]*x)*y;
}

export function solveCurrent(renderer,bed,level){
  const pixels=new Uint8Array(bed.width*bed.height*4);
  renderer.readRenderTargetPixels(bed,0,0,bed.width,bed.height,pixels);
  const grid=()=>new Float32Array(size);
  const depth=grid(),head=grid(),conduct=grid(),east=grid(),north=grid(),inv=grid();
  const wet=[];
  let distance=0;
  for(let i=1;i<width-1;i++){
    const x=(i+.5)/rate-48,d=stream(x),slope=(stream(x+.1)-stream(x-.1))*5;
    const len=hypot(1,slope);
    distance+=len/rate;
    for(let j=max(2,Math.floor((d-9.5)*rate));j<min(height-2,(d-.5)*rate);j++){
      const k=j*width+i,t=8*(2*j*width+i),row=bed.width*4;
      const top=(pixels[t]+pixels[t+4]+pixels[t+row]+pixels[t+row+4])/1020-.75;
      const h=level-top;
      if(h<.018)continue;
      depth[k]=h;conduct[k]=h*sqrt(h);
      head[k]=distance+((j+.5)/rate+5-d)*slope/len;
      wet.push(k);
    }
  }
  // Symmetric face conductance conserves flux across each shared edge.
  const face=(a,b)=>2*a*b/(a+b);
  for(const k of wet){
    east[k]=face(conduct[k],conduct[k+1]);
    north[k]=face(conduct[k],conduct[k+width]);
  }
  const solve=[];
  for(const k of wet){
    const sum=east[k]+east[k-1]+north[k]+north[k-width];
    if(sum>0&&k%width>1&&k%width<width-2){
      inv[k]=1/sum;solve.push(k);
    }
  }
  // Relax the potential between the inlet and outlet. Alternating sweeps
  // avoid favouring either bank at the point where the streams rejoin.
  for(let pass=0;pass<160;pass++){
    const step=pass%2?-1:1;
    let i=step===1?0:solve.length-1;
    for(let n=0;n<solve.length;n++,i+=step){
      const k=solve[i];
      const next=(east[k]*head[k+1]+east[k-1]*head[k-1]+north[k]*head[k+width]+north[k-width]*head[k-width])*inv[k];
      head[k]+=1.91*(next-head[k]);
    }
  }
  const u=grid(),v=grid(),speed=grid(),source=grid(),rise=grid();
  for(const k of wet){
    const scale=rate*.82/depth[k];
    const a=scale*(east[k]*(head[k+1]-head[k])+east[k-1]*(head[k]-head[k-1]));
    const b=scale*(north[k]*(head[k+width]-head[k])+north[k-width]*(head[k]-head[k-width]));
    const limit=min(1,2.08/max(.01,hypot(a,b)));
    u[k]=a*limit;v[k]=b*limit;speed[k]=hypot(u[k],v[k]);
  }
  // Energy is injected where a moving sheet meets a ledge or divides
  // around a rock. Carry it downstream instead of pinning foam to stones.
  for(const k of wet){
    const shear=.5*(hypot(u[k+1]-u[k-1],v[k+1]-v[k-1])+
                     hypot(u[k+width]-u[k-width],v[k+width]-v[k-width]));
    const shelf=clamp((.45-depth[k])*2.8);
    source[k]=clamp((shear-.057)*2.55+.43*shelf)*clamp(speed[k]*1.48);
    rise[k]=(.021*(1-speed[k]*speed[k])+.012*shelf)*clamp(depth[k]*9);
  }
  let wake=source.slice(),next=grid();
  for(let pass=0;pass<32;pass++){
    for(const k of wet){
      const x=k%width,y=(k-x)/width;
      const drift=sample(wake,x-.84*u[k],y-.84*v[k]);
      const diffuse=.25*(wake[k+1]+wake[k-1]+wake[k+width]+wake[k-width]);
      next[k]=max(source[k],.82*drift+.134*diffuse);
    }
    [wake,next]=[next,wake];
  }
  const data=new Uint8ClampedArray(size*4);
  for(let k=0;k<size;k++){
    data[4*k]=128+59*u[k];data[4*k+1]=128-59*v[k];
    data[4*k+2]=255*wake[k];
    data[4*k+3]=128;
  }
  for(const k of wet){
    data[4*k+3]+=1680*(.5*rise[k]+.125*(rise[k-1]+rise[k+1]+rise[k-width]+rise[k+width]));
  }
  const current=new T.DataTexture(new Uint8Array(data.buffer),width,height);
  current.minFilter=current.magFilter=T.LinearFilter;current.needsUpdate=true;
  return {current,...foamPaths(wet,depth,source,u,v)};
}

// Integrate detached foam with the same velocity as the ripples. A row is
// a continuous trajectory, independent of render FPS and of the camera.
function foamPaths(wet,depth,source,u,v){
  let seed=8442;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const count=760,samples=81;
  const tracks=new Float32Array(count*samples*4),seeds=new Float32Array(count*4);
  // Only a broken wave should release bubbles. A fast, smooth stretch
  // can carry them through, but should not sprout white flecks on its own.
  const sites=wet.filter(k=>source[k]>.19&&depth[k]>.075&&u[k]>.26&&abs(k%width-width*.5)<38*rate);
  let used=0;
  for(let j=0;j<count*16 && used<count && sites.length;j++){
    const k=sites[Math.floor(rand()*sites.length)];
    if(rand()>source[k])continue;
    let x=k%width,y=(k-x)/width;
    const dt=(3.3+3.1*rand())/(samples-1);
    let n=0;
    for(;n<samples;n++){
      const dx=sample(u,x,y),dy=sample(v,x,y);
      if(hypot(dx,dy)<.16||sample(depth,x,y)<.042||x>width-8)break;
      const index=4*(used*samples+n);
      tracks[index]=(x+.5)/rate-48;tracks[index+1]=-5-(y+.5)/rate;
      tracks[index+2]=dx;tracks[index+3]=-dy;
      const mx=x+.5*dt*rate*dx,my=y+.5*dt*rate*dy;
      x+=dt*rate*sample(u,mx,my);y+=dt*rate*sample(v,mx,my);
    }
    if(n<31)continue;
    seeds.set([rand(),(n-1)*dt,n-1,rand()**2*(.62+.38*source[k])],used*4);
    used++;
  }
  const paths=new T.DataTexture(tracks,samples,count,T.RGBAFormat,T.FloatType);
  paths.needsUpdate=true;
  return {paths,seeds:seeds.subarray(0,used*4)};
}
