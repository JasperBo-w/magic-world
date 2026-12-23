import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {shoulderWidth} from './academy-plan.js';

const gold='#efb754', light='#ffdf8d', ink='#202040', indigo='#382f69',
  plum='#643d84', marble='#f6e4ca', jade='#4cded9', iris='#ac82ff';
const pi=Math.PI;

// The cover and page block are rigid. Each turning leaf bends along the
// binding, with its outer edge trailing the spine as the page rolls over.
export function createCodex(scene,air,surface){
  const root=new THREE.Group(),book=new THREE.Group();
  root.name='Academy codex';
  root.add(book);scene.add(root);
  const vellum=surface(air,'',`
    vec2 uv=abs(v-.5);
    float frame=step(.453,max(uv.x,uv.y))-step(.464,max(uv.x,uv.y));
    vec3 c=mix(vec3(1.,.785,.429),vec3(1.39,1.18,.79),1.-uv.x*1.5);
    gl_FragColor=vec4(mix(c,vec3(.64,.286,.039),frame),1.);`);
  const metal=surface(air,'',`
    gl_FragColor=vec4(vec3(.93,.432,.057)*(.91+.25*N.y)+vec3(1.,.86,.51)*pow(rim,2.),1.);`);
  const leather=surface(air,'',`gl_FragColor=vec4(.082,.027,.194,1.);`);
  const runes=surface(air,'',`
    gl_FragColor=vec4(.009,.114,.21,1.);`);
  const mount=(g,m,parent=book)=>{const o=new THREE.Mesh(g,m);parent.add(o);return o;};
  const covers=[],gilt=[],leaves=[],lines=[];
  for(const e of [-1,1]){
    const lay=(arr,g,x,y,z)=>arr.push(g.translate(e*x,y,z).rotateZ(e*.248));
    lay(covers,new THREE.BoxGeometry(.974,.081,1.281),.49,-.141,0);
    lay(leaves,new THREE.BoxGeometry(.902,.132,1.182),.458,-.036,0);
    lay(gilt,new THREE.BoxGeometry(.983,.028,1.299),.49,-.105,0);
    for(const t of [-1,1])lay(gilt,new THREE.BoxGeometry(.142,.098,.183),.913,-.134,t*.557);
    for(let i=0;i<9;i++){
      for(let j=0;j<7;j++){
        const n=(i*31+j*13+e*5+97)%11;
        if(n===0 || (j>4 && i%4===0))continue;
        const x=.158+j*.095,z=.435-i*.064;
        lay(lines,new THREE.BoxGeometry(.04+.003*n,.006,.009),x,.035,z);
        lay(lines,new THREE.BoxGeometry(.009,.006,.036).rotateY((n-5)*.18),x-.017,.035,z-.009);
        if(n%2)lay(lines,new THREE.BoxGeometry(.008,.006,.025).rotateY(-.57),x+.022,.035,z-.008);
      }
    }
    lay(gilt,new THREE.TorusGeometry(.158,.013,5,24).rotateX(pi/2),.45,.043,-.327);
    for(let i=0;i<4;i++)lay(lines,new THREE.BoxGeometry(.011,.012,.242).rotateY(i*pi/4),.45,.042,-.327);
    lay(gilt,new THREE.TorusGeometry(.083,.008,5,18).rotateX(pi/2),.45,.053,-.327);
  }
  gilt.push(new THREE.CylinderGeometry(.087,.087,1.298,10).rotateX(pi/2).translate(0,-.097,0));
  mount(mergeGeometries(covers),leather);mount(mergeGeometries(gilt),metal);
  mount(mergeGeometries(lines),runes);mount(mergeGeometries(leaves),vellum);
  const leaf=new THREE.PlaneGeometry(1,1,22,5),p=leaf.attributes.position,uv=leaf.attributes.uv;
  leaf.boundingSphere=new THREE.Sphere(new THREE.Vector3(),1.3);
  mount(leaf,vellum);
  const motes=[];
  for(let i=0;i<27;i++)motes.push(new THREE.OctahedronGeometry(.013+i%3*.008)
    .scale(1,2.63,1).translate(1.04+.24*Math.sin(i*9),.09+(i*13%27)*.061,0).rotateY(i*2.4));
  const glints=mount(mergeGeometries(motes),surface(air,`
    p.y+=.17*sin(uNow*1.61+p.x*6.7+p.y*3.); `,`
    gl_FragColor=vec4(.2,1.36,1.52,1.);`),root);
  return {root,animate(t){
    glints.rotation.y=t*.28;
    book.position.y=.86+.084*Math.sin(t*1.49);
    book.rotation.set(-.59,.113*Math.sin(t*.82),.053*Math.sin(t*1.11),'YXZ');
    const u=((t%3.4)+3.4)%3.4/3.4;
    for(let i=0;i<p.count;i++){
      const r=uv.getX(i),z=uv.getY(i)-.5;
      const f=THREE.MathUtils.smoothstep(u,.09+r*.145+.062*z,.68+r*.145+.062*z);
      const a=.248+f*(pi-.496);
      p.setXYZ(i,.899*r*Math.cos(a),.049+.899*r*Math.sin(a),z*1.16);
    }
    p.needsUpdate=true;
  }};
}

// Local ornament is batched with the existing stonework, one transform per
// supporting body. The two broad faces of the portal can both be approached.
export function academyCarving(kind,{add,box,parts,star,lamp,arch}){
  const key=kind.slice(7);
  const cyl=(c,y,rt,rb,h,n=8)=>add(new THREE.CylinderGeometry(rt,rb,h,n).rotateY(pi/n),c,0,y,0);
  const ring=(c,x,y,z,r,t)=>add(new THREE.TorusGeometry(r,t,6,40),c,x,y,z);
  function sides(n,fn){
    for(let i=0;i<n;i++){
      const start=parts.length;
      fn();
      for(let j=start;j<parts.length;j++)parts[j].rotateY(i*2*pi/n);
    }
  }
  function rosette(y,z,r){
    const circle=(c,d,a,glow=0)=>add(new THREE.CylinderGeometry(a,a,.056,40).rotateX(pi/2),c,0,y,d,glow);
    circle(ink,z,r);
    ring(marble,0,y,z,r*1.08,.092*r);
    ring(gold,0,y,z+.068,r,.042*r);
    for(let j=0;j<12;j++){
      const a=j*pi/6;
      add(new THREE.OctahedronGeometry(1).scale(.146*r,.38*r,.08).translate(0,.567*r,0).rotateZ(a),
        j%2?iris:jade,0,y,z+.054,.71);
      add(new THREE.BoxGeometry(.023*r,.77*r,.05).translate(0,.57*r,0).rotateZ(a+pi/12),gold,0,y,z+.086);
    }
    circle(plum,z+.095,.28*r,.52);
    ring(light,0,y,z+.146,.29*r,.03*r);
    star(0,y,z+.173,.31*r);
  }
  function lancet(x,y,z,r){
    // Pointed coloured panes with a deep reveal, sill and paired tracery.
    for(const [s,c,d,a] of [[1.19,marble,0,0],[1.04,ink,.063,0],[.88,iris,.097,.58]]){
      const shape=new THREE.Shape();
      shape.moveTo(-s,-2);shape.lineTo(-s,.76);
      shape.quadraticCurveTo(-s,1.49,0,2.32*s);
      shape.quadraticCurveTo(s,1.49,s,.76);shape.lineTo(s,-2);shape.closePath();
      const g=new THREE.ExtrudeGeometry(shape,{depth:.085,bevelEnabled:false,curveSegments:6});
      add(g.scale(r,r,1),c,x,y,z+d,a);
    }
    for(const e of [-1,1]){
      box(ink,x+e*.43*r,y-.4*r,z+.19,.054,2.98*r,.056);
      box(ink,x+e*.43*r,y-.13*r,z+.193,.068,1.64*r,.064,e*.54);
      box(ink,x+e*.43*r,y-.13*r,z+.193,.068,1.64*r,.064,-e*.54);
    }
    box(gold,x,y-2*r,z+.07,2.62*r,.114,.32);
    box(ink,x,y-.96*r,z+.182,r*1.92,.058,.058);
    add(new THREE.OctahedronGeometry(.41*r).scale(1,1.38,.26),jade,x,y+1.13*r,z+.22,.94);
  }
  if(key==='BorderL'||key==='BorderR'){
    const e=key==='BorderL'?-1:1;
    box(indigo,-e*.344,.098,0,.55,.012,1.266);
    for(const t of [.128,.468])box(gold,-e*t,.107,0,.032,.009,1.266);
    for(const z of [-.42,0,.42])add(new THREE.BoxGeometry(.117,.01,.117).rotateY(pi/4),gold,-e*.3,.11,z);
  }else if(key==='Runner'||key==='StarTile'){
    box(indigo,0,.098,0,1.24,.012,1.266);
    if(key==='StarTile'){
      for(const r of [.41,.55])add(new THREE.TorusGeometry(r,.015,5,40).rotateX(pi/2),gold,0,.115,0);
      for(let j=0;j<8;j++)add(new THREE.OctahedronGeometry(1).scale(.074,.009,j%2?.32:.5).rotateY(j*pi/4),
        j%2?jade:light,0,.122,0);
    }
  }else if(key==='Glass'||key==='Banner'){
    sides(4,()=>{
      for(const e of [-1,1]){
        box(marble,e*1.55,0,1.846,.255,4.31,.26);
        box(gold,e*1.55,0,1.987,.038,4.29,.034);
      }
      if(key==='Glass'){
        for(const e of [-1,1])lancet(e*.61,-.15,1.815,.484);
        rosette(1.41,1.825,.444);
      }else{
        box(indigo,0,.3,1.825,2.1,3.43,.09);
        for(const e of [-1,1]){
          box(gold,e*.937,.3,1.883,.045,3.4,.023);
          box(plum,e*.78,.3,1.878,.12,3.4,.025);
          box(gold,e*.48,-1.622,1.892,1.09,.058,.05,e*.42);
        }
        box(indigo,0,-1.29,1.83,1.31,1.31,.063,pi/4);
        ring(gold,0,.36,1.917,.68,.037);
        star(0,.36,1.964,.85);
        for(const y of [1.61,-.89,-1.29])box(light,0,y,1.941,.16,.16,.047,pi/4);
      }
    });
  }else if(key==='Plinth'||key==='Belt'||key==='SmallBelt'){
    const small=key==='SmallBelt',w=small?1.98:3.84,l=small?2.57:3.84;
    box(indigo,0,0,0,w,.457,l);
    for(const e of [-1,1])box(gold,0,e*.194,0,w+.08,.061,l+.08);
    if(key==='Plinth')box(marble,0,-.36,0,3.86,.22,3.86);
  }else if(key.startsWith('Roof')||key==='Turret'){
    const j=key==='Turret'?-1:Number(key.at(-1));
    const radii=[2.94,1.79,1.18,.63,.058];
    const a=j<0?1.59:radii[j],b=j<0?.055:radii[j+1],h=j<0?3.65:1.72;
    cyl(j%2?indigo:'#423275',0,b,a,h);
    cyl(gold,-h/2+.05,a-(a-b)*.1/h,a+.045,.1);
    cyl(plum,-h/2+.22,a-(a-b)*.29/h+.02,a-(a-b)*.15/h+.02,.14);
    for(let i=0;i<8;i++){
      const g=new THREE.CylinderGeometry(.026,.044,Math.hypot(h,a-b),5)
        .rotateZ(Math.atan2(a-b,h)).translate((a+b)/2,0,0).rotateY((i+.5)*pi/4);
      add(g,gold,0,0,0);
    }
    if(j<0)add(new THREE.OctahedronGeometry(.235).scale(1,2.7,1),gold,0,2,0);
  }else if(key==='Finial'){
    cyl(gold,.18,.018,.129,2.29);
    ring(gold,0,0,0,.56,.041);
    add(new THREE.OctahedronGeometry(.27).scale(1,2.33,1),jade,0,.03,0,1.42);
    star(0,1.29,0,.39);
  }else if(key==='Flank'){
    sides(2,()=>{
      lancet(0,.41,1.204,.61);
      lamp(0,-1.75,1.46,.33);
      box(gold,0,-1.35,1.318,.097,.095,.44);
    });
  }else if(key.startsWith('Haunch')){
    // Slice the ellipse at the actual mortar joints, including the curved
    // underside. Each section follows its own block when the lintel breaks.
    const j=Number(key.at(-1)),width=shoulderWidth(j*.75);
    for(const [outer,inner,depth,c] of [[0,1,1.645,marble],[.02,.095,1.707,indigo],[.102,.134,1.72,gold]]){
      const g=new THREE.BoxGeometry(1,1,depth,1,16,1),v=g.attributes.position;
      for(let i=0;i<v.count;i++){
        const t=v.getY(i)+.5,y=(j+t)*.75;
        const w=shoulderWidth(y);
        const offset=inner===1?(v.getX(i)+.5)*w:Math.min(w,(v.getX(i)+.5)*(inner-outer)+outer);
        v.setXYZ(i,width/2-w+offset,(t-.5)*.75,v.getZ(i));
      }
      g.computeVertexNormals();
      if(key.includes('L'))g.rotateY(pi);
      add(g,c,0,0,0);
    }
  }else if(key==='Arch'){
    for(const e of [-1,1]){
      box(indigo,0,0,e*.829,6.52,.683,.136);
      box(gold,0,.24,e*.919,6.54,.085,.059);
      for(let i=-5;i<=5;i++)box(i%2?gold:jade,i*.541,0,e*.927,.19,.19,.052,pi/4);
      star(0,-.38,e*1.02,.45);
    }
  }else if(key==='Rose'){
    sides(2,()=>{
      box(ink,0,0,.696,6.51,2.95,.08);
      rosette(0,.825,1.52);
      for(const e of [-1,1]){
        lancet(e*2.5,-.19,.753,.521);
        box(gold,e*1.854,0,.824,.09,2.98,.144);
      }
    });
  }else if(key==='Crest'){
    box(marble,0,0,0,6.64,.51,2.12);
    box(gold,0,.134,0,6.66,.092,2.16);
  }else if(key==='Ridge'||key==='Canopy'){
    const main=key==='Ridge',h=main?.95:.72;
    const g=new THREE.BoxGeometry(main?6.5:2.82,h,main?2.26:2.56);
    const v=g.attributes.position;
    for(let i=0;i<v.count;i++)if(v.getY(i)>0)v.setZ(i,v.getZ(i)*.075);
    g.computeVertexNormals();
    if(!main)g.rotateY(pi/2);
    add(g,indigo,0,0,0);
    box(gold,0,h/2,0,main?6.5:.142,.114,main?.153:2.82);
    if(main){
      for(let i=-2;i<=2;i++){
        const h=1.18-.38*Math.abs(i);
        add(new THREE.OctahedronGeometry(.2).scale(1,h*4,1),gold,i*.96,.5+h*.76,0);
      }
      star(0,2.43,0,.726);
    }
  }else if(key==='Column'){
    for(const e of [-1,1]){
      box(indigo,0,e*1.55,0,1.09,.47,1.09);
      box(gold,0,e*1.29,0,1,.085,1);
      for(const side of [-1,1])box(marble,e*.395,0,side*.395,.21,2.68,.21);
    }
  }else if(key==='ArcadeL'||key==='ArcadeR'){
    arch(0,-1.02,key==='ArcadeL'?-.88:.88,.994,.84,.68);
    box(gold,0,0,0,2.8,.097,2.44);
    lamp(0,-.606,0,.216);
    for(const g of parts)g.rotateY(pi/2);
  }else if(key==='Rail'||key==='SideRail'){
    const w=key==='Rail'?3:2.07;
    box(indigo,0,.03,0,w,.54,.45);
    box(gold,0,.303,0,w,.045,.48);
    box(marble,0,.465,0,w,.137,.544);
    for(const e of [-1,1])for(let i=-2;i<=2;i++)box(i%2?jade:gold,i*w/5,.026,e*.233,.215,.215,.039,pi/4);
    if(key==='SideRail')for(const g of parts)g.rotateY(pi/2);
  }else if(key==='Light'){
    box(indigo,0,.59,0,.94,.334,.94);
    box(gold,0,.77,0,.96,.065,.96);
    cyl('#92612d',.862,.249,.307,.135);
    lamp(0,1.38,0,.4);
  }else if(key==='Dais'){
    cyl(indigo,.062,1.27,1.36,.232);
    cyl(gold,.16,1.291,1.306,.056);
  }else if(key==='Stand'){
    sides(4,()=>{
      box(ink,0,0,.52,.73,.844,.064);
      star(0,0,.567,.38);
    });
  }else if(key==='Lectern'){
    box(indigo,0,.023,0,1.65,.23,1.42);
    box(gold,0,.115,0,1.68,.049,1.45);
    add(new THREE.TorusGeometry(.536,.019,5,40).rotateX(pi/2),jade,0,.15,0,1.3);
  }
}
