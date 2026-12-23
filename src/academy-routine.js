import { MathUtils } from 'three';
import { academy } from './academy-plan.js';

// Local x, z, dwell seconds, then a point of interest to look at.
// The librarian returns to the book, the pupil visits both sides of the
// entrance, the mentor watches the valley, and Nora uses the west arcade.
const tours = {
  lia: [[4.9,2.4,2.4,6,4],[2.4,4.2,3.6,0,2.4],[1.55,2.33,5.8,0,2.4]],
  pupil: [[-2.6,.2,1.5,-5,2],[-1.9,-2.6,2.2,0,-6],[2.3,-1.7,1.4,4,1],[2.48,1.28,3.1,0,2.4]],
  mentor: [[-2.3,4.3,4.8,-1,8],[2.35,4.3,3.2,5,8],[-1.55,2.33,5.5,0,2.4]],
  nora: [[-5.65,1.25,3.1,-7,3],[-5.3,3.8,2.7,-4,6],[-2.48,1.28,3.9,0,2.4]],
};
const delay={lia:4.6,pupil:1.2,mentor:6.7,nora:2.9};
const angle=x=>Math.atan2(Math.sin(x),Math.cos(x));
const dist=(a,b)=>Math.hypot(b.x-a.x,b.z-a.z);
const bearing=(a,b)=>Math.atan2(b.x-a.x,b.z-a.z);
const world=(x,z)=>({x:academy.x+x,z:academy.z+z});

// Use the actual displayed stone transforms, including rubble after a blast.
// Rebuild a small list for the court only, independent of the player's physics.
function court(ruin,paving){
  const floor=paving[0].pos[2]+paving[0].size[2]/2;
  const slabs=paving.map(tile=>({tile,instance:ruin.pieceInstance(tile.id)}));
  const blocks=[];
  function refresh(){
    const m=ruin.mesh.instanceMatrix.array;
    blocks.length=0;
    for(const s of slabs){
      const i=s.instance*16,[x,y,z]=s.tile.pos;
      s.ok=Math.hypot(m[i+12]-x,m[i+13]-z,m[i+14]+y)<.035 && m[i+9]>.995*s.tile.size[2];
      if(!s.ok)blocks.push({x,z:-y,w:s.tile.size[0]/2,h:s.tile.size[1]/2});
    }
    for(let i=0;i<ruin.mesh.count*16;i+=16){
      const x=m[i+12],z=m[i+14],y=m[i+13]-floor;
      if(Math.abs(x-academy.x)>12||Math.abs(z-academy.z)>10)continue;
      const height=(Math.abs(m[i+1])+Math.abs(m[i+5])+Math.abs(m[i+9]))*.5;
      if(y+height<.09||y-height>1.8)continue;
      const w=(Math.abs(m[i])+Math.abs(m[i+4])+Math.abs(m[i+8]))*.5;
      const h=(Math.abs(m[i+2])+Math.abs(m[i+6])+Math.abs(m[i+10]))*.5;
      blocks.push({x,z,w,h});
    }
  }
  function support(p){
    return slabs.find(({tile:t})=>Math.abs(p.x-t.pos[0])<=t.size[0]/2+1e-5 &&
      Math.abs(p.z+t.pos[1])<=t.size[1]/2+1e-5);
  }
  function clear(p){
    if(Math.abs(p.x-academy.x)>6.05||p.z<academy.z-3.6||p.z>academy.z+4.8)return false;
    for(const b of blocks){
      const dx=Math.max(0,Math.abs(p.x-b.x)-b.w),dz=Math.max(0,Math.abs(p.z-b.z)-b.h);
      if(dx*dx+dz*dz<.36*.36)return false;
    }
    return true;
  }
  return {refresh,support,clear};
}

// Find a detour on a half-metre grid, then take the longest unobstructed
// straight sections. The normal case (a clear line) needs no grid search.
function route(start,goal,clear){
  function line(a,b){
    const n=Math.ceil(dist(a,b)/.14);
    for(let j=1;j<=n;j++){
      const t=j/n;
      if(!clear({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t}))return false;
    }
    return true;
  }
  if(!clear(goal))return [];
  if(line(start,goal))return [goal];
  const queue=[start],seen=new Set(),previous=new Map();
  for(let k=0;k<queue.length;k++){
    const p=queue[k];
    if(dist(p,goal)<.8&&line(p,goal)){
      const path=[goal];
      for(let q=p;q!==start;q=previous.get(q))path.unshift(q);
      const result=[];
      for(let a=start;path.length;){
        let i=path.length-1;
        while(i>0&&!line(a,path[i]))i--;
        a=path[i];result.push(a);path.splice(0,i+1);
      }
      return result;
    }
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
      if(!i&&!j)continue;
      const x=Math.round((p.x-academy.x)*2)+i,z=Math.round((p.z-academy.z)*2)+j;
      const key=x*64+z;
      if(seen.has(key))continue;
      const q=world(x/2,z/2);
      if(!clear(q)){seen.add(key);continue}
      if(!line(p,q))continue;
      seen.add(key);previous.set(q,p);queue.push(q);
    }
  }
  return [];
}

export function routines(actors,ruin,paving){
  const ground=court(ruin,paving);
  let refreshIn=0;
  for(const a of actors){
    a.home=a.root.position.clone();
    a.homeYaw=a.root.rotation.y;
    a.stops=tours[a.id].map(([x,z,wait,fx,fz])=>({...world(x,z),wait,look:world(fx,fz)}));
    a.cruise=a.mixer.timeScale*1.23/a.actions.walk.getClip().duration;
  }
  function reset(){
    refreshIn=0;
    for(const a of actors){
      a.root.position.copy(a.home);a.root.rotation.y=a.homeYaw;
      Object.assign(a,{state:'rest',wait:delay[a.id],look:null,next:0,path:[],retry:0,speed:0,
        travel:0,stopsMade:0,attention:false,greeted:false,attentionLeft:0,turn:0,blocked:0,detours:0,seated:true});
    }
  }
  reset();
  function step(dt,player){
    refreshIn-=dt;
    if(refreshIn<=0){ground.refresh();refreshIn=.12}
    for(const a of actors){
      const p=a.root.position,slab=ground.support(p);
      a.seated=!!slab?.ok;
      if(!a.seated){a.state='hidden';a.speed=0;a.path=[];continue}
      a.tile=slab.tile;a.instance=slab.instance;
      if(dt<=0)continue;
      const sameLevel=Math.abs(player.y-p.y)<1.45;
      const distance=sameLevel?dist(p,player):Infinity;
      if(distance>2.55){a.greeted=false;a.attentionLeft=0}
      if(distance<1.85&&!a.greeted){
        a.greeted=true;a.attentionLeft=2.7;
      }
      const goal=a.stops[a.next];
      let aim=a.root.rotation.y,move=0;
      if(a.attentionLeft>0){
        a.attentionLeft-=dt;
        if(!a.attention)a.path=[];
        a.attention=true;a.state='watch';
        if(dist(p,player)>.1)aim=bearing(p,player);
      }else if(a.wait>0){
        a.attention=false;a.state='rest';a.wait-=dt;
        if(a.look)aim=bearing(p,a.look);
      }else{
        a.attention=false;a.retry-=dt;
        const free=q=>ground.clear(q)&&(!sameLevel||dist(q,player)>Math.min(distance-.00001,.94))&&
          actors.every(b=>b===a||!b.seated||dist(q,b.root.position)>.83);
        if(!a.path.length&&a.retry<=0){
          a.path=route(p,goal,free);
          if(a.path.length>1)a.detours++;
          a.retry=.48;
        }
        const target=a.path[0];
        a.state='yield';
        if(target&&dist(p,target)<.012){
          a.path.shift();
          if(!a.path.length){
            a.next=(a.next+1)%a.stops.length;a.wait=goal.wait;a.look=goal.look;
            a.stopsMade++;a.state='rest';
          }
        }else if(target){
          aim=bearing(p,target);
          const gap=dist(p,target),ahead=Math.min(.53,gap);
          const probe={x:p.x+Math.sin(aim)*ahead,z:p.z+Math.cos(aim)*ahead};
          if(!free(probe)){
            a.path=[];a.retry=.16;
          }else{
            const error=Math.abs(angle(aim-a.root.rotation.y));
            a.state=error>.38?'turn':'walk';
            const want=a.state==='walk'?Math.min(a.cruise,Math.sqrt(4*gap)):0;
            const speed=MathUtils.damp(a.speed,want,8,dt);
            move=error>.38?0:Math.min(gap,speed*dt);
            const q={x:p.x+Math.sin(aim)*move,z:p.z+Math.cos(aim)*move};
            if(move>0&&!free(q)){a.state='yield';move=0;a.path=[]}
            if(move>0){
              p.x=q.x;p.z=q.z;a.travel+=move;
            }
          }
        }
        if(a.state==='yield'){
          a.blocked+=dt;
          // An occupied destination should not hold up the rest of the tour.
          if(a.blocked>2.8){a.next=(a.next+1)%a.stops.length;a.blocked=0;a.path=[];a.retry=0}
        }else a.blocked=0;
      }
      a.speed=move/dt;
      const limit=(a.attention?2.75:3.05)*dt;
      a.turn=MathUtils.clamp(angle(aim-a.root.rotation.y),-limit,limit);
      a.root.rotation.y+=a.turn;
    }
  }
  return {step,reset};
}
