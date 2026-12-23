import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import sourceMesh from '../game/geometry.json' with {type:'json'};
const tau=Math.PI*2, V=(...p)=>new T.Vector3(...p);
const blend=(x,a,b)=>T.MathUtils.smoothstep(x,a,b);
export const cast=[
 {name:'莉娅',role:'图书员',id:'lia',ink:'#99663b'},
 {name:'米娅',role:'见习生',id:'pupil',ink:'#ad4347'},
 {name:'伊芙',role:'星象课教员',id:'mentor',ink:'#24756a'}
];
// These GLBs preserve the game mesh's order of triangle batches, including
// the duplicated vertices introduced by rigging and shape keys.
export function parts(mesh){
 let first=0;
 const spans=sourceMesh.report.filter(p=>p.group===mesh.material.name).map(p=>{
  const start=first;first+=p.reduced*3;
  return {name:p.name,index:mesh.geometry.index.array.subarray(start,first)};
 });
 if(first!==mesh.geometry.index.count)throw Error(mesh.name+' 部件不匹配');
 return spans;
}
// The stockings share the trouser material. Keep every connected island reaching
// the boot unchanged, so tapering the outer garment never pinches the calf.
function stockings(pos,indices){
 const sock=new Set();
 for(const i of indices)if(pos.getY(i)<.4)sock.add(i);
 let count;
 do{
  count=sock.size;
  for(let j=0;j<indices.length;j+=3){
   const a=indices[j],b=indices[j+1],c=indices[j+2];
   if(sock.has(a)||sock.has(b)||sock.has(c))sock.add(a).add(b).add(c);
  }
 }while(count!==sock.size);
 return sock;
}
function tailor(mesh,pupil){
 const spans=parts(mesh),g=mesh.geometry=mesh.geometry.clone();
 const {position:pos,color:c}=g.attributes;
 const keep=[];
 for(const {name,index} of spans){
  if(/library keys|courier pouch|Sea silk|^Sun gold$/.test(name))continue;
  if(pupil&&/cape|open book|winged setting|Jade|Chignon/.test(name))continue;
  const socks=name.includes('stockings')?stockings(pos,index):null;
  for(const v of index)keep.push(v);
  for(const i of new Set(index)){
   let x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
   const r=c.getX(i),b=c.getZ(i),green=c.getY(i);
   const paint=(hex,f)=>{const col=new T.Color(hex).multiplyScalar(f);c.setXYZ(i,Math.min(1,col.r),Math.min(1,col.g),Math.min(1,col.b))};
   if(mesh.name==='Chestnut'){
    if(pupil){
     const crop=1-blend(y,1.47,1.62);
     pos.setXYZ(i,x*(1-.17*crop),y+.057*crop,z*(1-.12*crop));
     paint(0x26334c,.42+r*5.3);
    }else{
     const lift=blend(-z,.079,.127)*blend(y,1.564,1.613);
     pos.setXYZ(i,x*(1-.08*lift),y-.046*lift,z+.013*lift);
     paint(0xe3cda7,.42+r*2.35);
    }
   }else if(name==='Lagoon')paint(pupil?0xcc6334:0x52799d,.15+green*3);
   else if(name.includes('stockings')){
    const panel=green>r*1.35;
    if(pupil){
     // Narrow the pleated legs about their own centres, keeping the sock tops inside.
     const k=socks.has(i)?0:1-blend(y,.51,.96);
     const center=Math.sign(x)*(.133-.154*(y-.485));
     pos.setXYZ(i,T.MathUtils.lerp(x,center,.47*k),y,z*(1-.43*k));
     paint(panel?0xd46746:0x563343,.34+green*(panel?3.4:16));
    }else paint(panel?0xcda466:0x164d50,.32+green*(panel?3.6:16));
   }else if(name.includes('ruffled')&&!pupil&&y<1.42)paint(0x204044,.2+r*.83);
   else if(name.includes('cape')&&b>r*.83)paint(0x15625e,.18+r*19);
   else if(name.includes('bishop')){
    if(r<.17&&b>r*.85)paint(pupil?0x86303b:0x133c42,.21+r*16);
    else if(!pupil&&green>.17)paint(0xc6dccd,.33+r*.68);
   }else if(name.startsWith('Saddle')){
    if(!pupil)paint(0x382b35,.26+r*4.4);
    else paint(0x6e3934,.24+r*4.5);
   }else if(name.startsWith('Jade'))paint(0xffac44,.22+green*1.4);
  }
 }
 g.setIndex(keep);mesh.visible=keep.length>0;
}
// Accessories are authored in bind space and attached to a joint via its inverse bind.
function ornaments(model,pupil){
 const skin=model.getObjectByName('Twill').skeleton;
 function mount(bone,draw){
  const chunks=[];
  function add(g,hex){
   const q=g.index?g.toNonIndexed():g;
   q.deleteAttribute('uv');
   const col=new T.Color(hex),rgb=[];
   for(let i=0;i<q.attributes.position.count;i++)rgb.push(col.r,col.g,col.b);
   q.setAttribute('color',new T.Float32BufferAttribute(rgb,3));chunks.push(q);
  }
  function oval(o,s,rot,hex){
   const g=new T.SphereGeometry(1,24,14);g.scale(...s);g.rotateZ(rot);g.translate(...o);add(g,hex);
  }
  function cord(points,r,color,loop=false){
   const path=new T.CatmullRomCurve3(points.map(p=>V(...p)),loop);
   add(new T.TubeGeometry(path,Math.max(12,points.length*2),r,7,loop),color);
  }
  function panel(rows,color,closed=false){
   const vs=[],idx=[],n=rows[0].length;
   rows.forEach((row,j)=>row.forEach((p,i)=>{
    vs.push(...p);
    if(!j||(!closed&&!i))return;
    const a=j*n+(i+n-1)%n,b=j*n+i;
    idx.push(a-n,b-n,a,a,b-n,b);
   }));
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vs,3));g.setIndex(idx);g.computeVertexNormals();add(g,color);
  }
  draw(oval,cord,panel);
  const joint=model.getObjectByName(bone),i=skin.bones.indexOf(joint);
  const geo=mergeGeometries(chunks).applyMatrix4(skin.boneInverses[i]);
  const obj=new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true}));
  obj.name=bone+'Trim';joint.add(obj);
 }
 const gold=0xe5ae57,red=0xba3544,navy=0x142e37;
 if(pupil){
  mount('Head',(oval,cord,panel)=>{
   const arch=(z,r)=>Array.from({length:39},(_,i)=>{
    const a=(i/38-.5)*Math.PI;
    return [r*Math.sin(a),1.59+.111*Math.cos(a),z-.018*Math.cos(a)];
   });
   panel([arch(-.014,.099),arch(.003,.1),arch(.019,.099)],red);
   for(const d of [-.014,.019])cord(arch(d,.1),.0016,gold);
   for(const s of [-1,1]){
    const loop=Array.from({length:14},(_,j)=>{
     const t=j/13;
     return [0,.5,1].map(u=>[.089+.052*t+.005*Math.sin(u*Math.PI),1.659+s*.032*t+(u-.5)*(.014+.031*t),.04+.013*Math.sin(t*Math.PI)-.02*t]);
    });
    panel(loop,red);cord(loop.map(r=>r[1]),.0016,0xe66959);
   }
   oval([.09,1.659,.044],[.011,.013,.01],0,gold);
   for(const y of [1.599,1.587])cord([[-.081,y,.058],[-.09,y+.005,.043],[-.095,y+.009,.029]],.0023,gold);
  });
  mount('Chest',(oval,cord,panel)=>{
   for(const s of [-1,1]){
    oval([s*.032,1.413,.06],[.037,.024,.026],s*.28,red);
    const rows=[[1.414,.069,.007],[1.38,.092,.018],[1.341,.121,.024],[1.295,.13,.039]].map(([y,z,x])=>
     [-1,0,1].map(u=>[s*x+.015*u,y-.009*Math.abs(u),z-.004*Math.abs(u)]));
    panel(rows,red);cord(rows.map(row=>row[1]),.0013,0xfbaa6b);
   }
   oval([0,1.411,.084],[.014,.016,.015],0,gold);
   oval([0,1.411,.095],[.009,.011,.005],0,0x7b2132);
  });
 }else{
  mount('Head',(oval,cord,panel)=>{
   const ring=(r,h,x=0,flop=0)=>Array.from({length:80},(_,i)=>{
    const a=tau*i/80;
    return [x+r*Math.sin(a),h+r*.10*Math.sin(a)+flop*(.013*Math.cos(a*3+.8)+.016*Math.cos(a)),r*.94*Math.cos(a)-.019];
   });
   const brim=(r,dh=0)=>ring(r,1.659+dh-.028*Math.sin((r-.105)*17),0,(r-.105)*8);
   panel([.089,.115,.135,.17,.199,.224,.231].map(r=>brim(r)),navy,true);
   cord(brim(.23),.0031,gold,true);cord(brim(.217,.001),.0015,0xb08248,true);
   const crown=[[.123,1.645,0],[.117,1.685,0],[.092,1.723,-.003],[.078,1.75,-.008],[.074,1.76,-.016],[.055,1.808,-.025],[.035,1.84,-.05],[.024,1.85,-.083],[.012,1.852,-.11],[.001,1.831,-.145]];
   panel(crown.map(p=>ring(...p)),0x1e4046,true);
   panel([ring(.123,1.664),ring(.114,1.695),ring(.107,1.707)],0x783943,true);
   for(const p of [[.123,1.665],[.107,1.706]])cord(ring(...p),.002,gold,true);
   oval([-.048,1.678,.087],[.023,.023,.008],0,gold);
   oval([-.048,1.678,.093],[.016,.016,.006],0,0x147575);
   // Spectacles and curved temple arms.
   for(const s of [-1,1]){
    const lens=Array.from({length:32},(_,i)=>{
     const a=tau*i/32;
     return [s*(.034+.026*Math.cos(a)),1.564+.021*Math.sin(a),.083-.01*Math.cos(a)];
    });
    cord(lens,.0017,0x89552d,true);
    cord([[s*.06,1.564,.073],[s*.075,1.57,.047],[s*.08,1.566,.004]],.0016,gold);
   }
   cord([[-.008,1.565,.093],[0,1.569,.096],[.008,1.565,.093]],.0016,gold);
  });
 }
}
export function dress(model,id){
 if(id==='lia')return;
 const pupil=id==='pupil';
 model.traverse(o=>{if(o.isSkinnedMesh)tailor(o,pupil)});
 ornaments(model,pupil);
}
