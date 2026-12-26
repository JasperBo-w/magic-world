import * as T from 'three';

const {sin,cos,PI}=Math;
const {lerp}=T.MathUtils;

// One atlas for the great sail, mizzen, jibs and the cut pennants. A compass
// rose and a pair of swept wings echo the gate and the ship's gilded prow.
function sailcloth(){
  const canvas=document.createElement('canvas');canvas.width=2048;canvas.height=1024;
  const g=canvas.getContext('2d'),ink='#0e4149',jade='#17616a',gilt='#b87b29',silk='#fff0c1';
  function path(points,fill,line,w=1){
    g.beginPath();
    for(const [x,y] of points)g.lineTo(x,y);
    if(fill){g.closePath();g.fillStyle=fill;g.fill()}
    if(line){g.strokeStyle=line;g.lineWidth=w;g.stroke()}
  }
  function circle(r,line,w,fill){
    g.beginPath();g.arc(0,0,r,0,PI*2);
    if(fill){g.fillStyle=fill;g.fill()}
    g.strokeStyle=line;g.lineWidth=w;g.stroke();
  }
  function rose(x,y,s){
    g.save();g.translate(x,y);g.scale(s,s*.87);
    circle(262,ink,7);circle(251,gilt,7);circle(232,ink,12);circle(202,gilt,5);
    for(let i=0;i<48;i++){
      g.rotate(PI/24);path([[0,-225],[0,i%3?-214:-196]],null,gilt,i%3?4:8);
    }
    for(const k of [-1,1]){
      g.save();g.scale(k,1);
      for(let i=0;i<5;i++){
        const y=i*36-39,b=443-i*43;
        path([[101,y+73],[b-100,y-26],[b,y-108+i*11],[b-48,y-21],[b-94,y+9],[154,y+73]],i%2?jade:ink,gilt,4);
      }
      g.restore();
    }
    circle(172,gilt,12,ink);circle(140,silk,3);
    for(let i=0;i<8;i++){
      g.rotate(PI/4);
      const r=i%2?324:152;
      for(const s of [-1,1])path([[0,0],[s*49,-61],[0,-r]],s>0?silk:'#d29233',gilt,3);
    }
    circle(46,gilt,7,jade);circle(26,silk,5);g.restore();
  }
  for(const [x,w,kind] of [[0,1024,'main'],[1024,512,'aft'],[1536,384,'jib'],[1920,128,'flag']]){
    g.save();g.translate(x,0);g.scale(w/1024,1);
    g.beginPath();g.rect(0,0,1024,1024);g.clip();
    const aft=kind==='aft',flag=kind==='flag',jib=kind==='jib',dark=aft||flag;
    const grad=g.createLinearGradient(0,0,171,1024);
    grad.addColorStop(0,flag?'#b52022':aft?ink:'#d3ae6e');grad.addColorStop(.28,flag?'#db362a':aft?jade:'#fff4cc');
    grad.addColorStop(.74,flag?'#a4101a':aft?'#135560':'#efd49d');grad.addColorStop(1,flag?'#78111a':aft?'#072b37':'#cb985a');
    g.fillStyle=grad;g.fillRect(0,0,1024,1024);
    if(!flag){
      for(const [a,b,col] of [[0,65,dark?'#102c36':ink],[14,9,gilt],[48,9,gilt],[76,5,gilt],[91,3,dark?silk:jade]]){
        g.strokeStyle=col;g.lineWidth=b;g.strokeRect(a,a,1024-2*a,1024-2*a);
      }
      for(let i=0;i<12;i++){
        const u=94+i*70;
        path([[u,946],[u+35,895-i%2*32],[u+70,946]],dark?gilt:jade,gilt,3);
        path([[u+24,935],[u+35,913],[u+46,935]],silk);
      }
      if(!jib){
        if(aft){g.save();g.translate(512,445);g.scale(1,.65);g.translate(-512,-445);rose(512,445,1);g.restore()}
        else rose(512,469,.9);
      }else for(let i=0;i<3;i++)path([[121,121+i*55],[903,137+i*55],[902,158+i*55],[121,142+i*55]],i===1?gilt:jade);
      for(let i=0;i<9;i++){
        const k=56+i*114;
        path([[k,0],[k-9,516],[k,1024]],null,'#44240835',5);
        path([[k+4,0],[k-5,516],[k+4,1024]],null,'#fff5c75a',3);
      }
    }else{
      for(const y of [48,974])path([[0,y],[1024,y]],null,'#ffd060',34);
      path([[35,512],[154,394],[195,111],[232,394],[372,512],[232,630],[195,912],[154,630]],silk,gilt,9);
    }
    g.restore();
  }
  // Fine warp and weft fade into the fabric with mip distance.
  for(let y=0;y<1024;y+=4){g.fillStyle=y%12?'#45250809':'#fff2ca16';g.fillRect(0,y,1920,2)}
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;return map;
}

export function shipSails(group){
  const pos=[],uv=[],idx=[],waves=[];
  function cloth(x0,x1,n,m,shape,flag=false){
    const base=pos.length/3;
    for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
      const u=i/n,v=j/m,[x,y,z]=shape(u,v);
      pos.push(x,y,z);uv.push(lerp(x0+3,x1-3,u)/2048,1-(3+1018*v)/1024);
      // Cloth is pinned at its corners. Wind travels from the head to
      // the clew. Masts, gaffs, stays and the fixed tack never slide.
      const full=sin(PI*u),k=sin(PI*v);
      waves.push([flag?u:full*(.06+.17*v)+k*.092,x*1.97+y*.36,flag]);
      if(i&&j){
        const a=base+j*(n+1)+i;
        idx.push(a-n-2,a-n-1,a,a-n-2,a,a-1);
      }
    }
  }
  function gaff(x,top,heel,length,height,d,z0,lo,hi){
    cloth(lo,hi,26,24,(u,v)=>{
      const billow=sin(PI*u),b=sin(PI*v);
      return [x-u*lerp(length,length+d,v)+.27*b*u-.19*v,
        lerp(top-height*u,heel+.69*u+.87*billow,v)-.19*billow*(1-v),
        z0+billow*(.38+1.24*b)+.14*sin(u*PI*9+.9*v)*billow*(.28+.72*v)+.076*b];
    });
  }
  gaff(3.13,15.65,2.77,7.34,2.29,1.7,.22,0,1024);
  gaff(-6.45,11.46,4.14,5.79,1.91,.52,.16,1024,1536);
  for(const [head,foot,x,tip,y,sag] of [[14.98,3.49,3.79,11.93,4.04,1.08],[14.38,4.1,5.26,16.28,4.65,.56]]){
    cloth(1536,1920,18,14,(u,v)=>{
      const tail=x>5?7.93:.52,luff=lerp(x,x+tail,v),b=sin(PI*u);
      return [lerp(luff,tip,u),lerp(lerp(head,foot,v),y,u)+b*lerp(-.44,.55,v),
        -.19-(x>5?.4:0)-sag*b*(.22+sin(PI*v))-.08*b*sin(21*u+v)];
    });
  }
  for(const [x,y,w,h] of [[3.36,17.04,5.82,.91],[-6.19,12.37,4.15,.73],[-12.16,6.73,3.32,.84]]){
    cloth(1920,2048,24,6,(u,v)=>[x-w*u*(1-(1-2*Math.abs(v-.5))*.26),
      y+(.5-v)*h+.19*sin(u*5.3)-.36*u,.11+u*.13],true);
  }
  const geo=new T.BufferGeometry(),coords=new T.Float32BufferAttribute(pos,3);
  coords.setUsage(T.DynamicDrawUsage);geo.setAttribute('position',coords);
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(idx);geo.computeVertexNormals();
  const map=sailcloth();
  const sails=new T.Mesh(geo,new T.MeshStandardMaterial({map,emissiveMap:map,emissive:0xffffff,emissiveIntensity:.16,
    side:T.DoubleSide,roughness:.84}));
  sails.name='Morning Star • embroidered canvas';sails.castShadow=true;sails.receiveShadow=true;
  group.add(sails);
  return (t,wind)=>{
    for(let i=0;i<waves.length;i++){
      const [k,a,flag]=waves[i],j=3*i;
      if(flag){
        coords.array[j+1]=pos[j+1]+k*(.16*sin(a*.72+t*5)+.067*sin(a+t*8));
        coords.array[j+2]=pos[j+2]+k*(.4*sin(a*.9+t*6)+.11*sin(a*1.51+t*7));
      }else coords.array[j+2]=pos[j+2]+k*(.53*sin(a+t*2.4)+.24*sin(1.9*a+t*4.7)+wind);
    }
    coords.needsUpdate=true;
  };
}
