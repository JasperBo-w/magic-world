import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const navy='#182e61',blue='#265889',jade='#187482',gold='#ecac42',ivory='#fff0cd',
  stone='#edd5ad',copper='#945629',wood='#603526',glass='#ffbc5d',tau=2*Math.PI;

// Side suffixes are in map space. Model once facing +Z, then turn the
// complete relief around its own block in the shared court batch.
export function entranceCarving(kind,{parts,add,box,lamp,star,arch}){
  const face=kind.slice(-1),type=kind.slice(0,-1);
  function bevel(c,y,r1,r2,h,n=8){
    add(new THREE.CylinderGeometry(r1,r2,h,n).rotateY(Math.PI/n),c,0,y,0);
  }
  function rod(c,a,b,r){
    const v=new THREE.Vector3(...b).sub(new THREE.Vector3(...a));
    const g=new THREE.CylinderGeometry(r,r,v.length(),5);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),v.normalize()));
    add(g,c,...a.map((x,i)=>(x+b[i])/2));
  }
  if(kind.startsWith('spireCap')){
    const i=Number(face),radii=[3.45,2.39,1.82,1.34,.93,.56,.093];
    const a=radii[i],b=radii[i+1];
    bevel(i%2?'#214977':'#183862',0,b,a,1.314);
    bevel(gold,-.616,a-.004,a+.042,.083);
    bevel(jade,-.497,a-(a-b)*.115,a-(a-b)*.065,.084);
    for(let j=0;j<8;j++){
      const t=(j+.5)*tau/8,u=Math.cos(t),v=Math.sin(t);
      rod(gold,[u*a,-.655,v*a],[u*b,.655,v*b],.038);
      if(i===0 && j%2===0){
        const x=Math.sign(u)*1.96,z=Math.sign(v)*1.96;
        add(new THREE.CylinderGeometry(.36,.26,.94,8),stone,x,-.27,z);
        add(new THREE.ConeGeometry(.52,2.56,8),blue,x,1.48,z);
        add(new THREE.SphereGeometry(.127,8,6),gold,x,2.78,z);
      }
    }
  }else if(kind==='gateNeedle'){
    bevel(gold,.12,.025,.175,1.82);
    add(new THREE.TorusGeometry(.48,.056,6,32),gold,0,.86,0);
    star(0,.86,0,.78);
    add(new THREE.OctahedronGeometry(.19).scale(1,2.4,1),'#73efff',0,1.75,0,1.1);
  }else if(kind==='buttress'){
    for(const y of [-5.54,-1.02,3.32,5.76]){
      box(stone,0,y,0,.64,.3,.54);
      box(gold,0,y+.17,0,.65,.06,.56);
    }
    for(const s of [-1,1])box(stone,0,0,s*.17,.2,11.77,.108);
  }else if(type==='standard'){
    box(navy,0,0,.063,1.71,6.47,.062);
    box(gold,0,3.17,.12,2.12,.102,.152);
    for(const e of [-1,1]){
      box(gold,e*.77,0,.108,.038,6.39,.028);
      box(jade,e*.68,0,.105,.096,6.36,.02);
      for(const h of [1.77,-1.77]) box(gold,e*.31,h,.13,.045,.99,.025,e*Math.sign(h)*.71);
      box(gold,0,e*2.47,.13,.185,.185,.033,.785);
    }
    add(new THREE.TorusGeometry(.558,.024,5,40),gold,0,0,.115);
    star(0,0,.16,.869);
    box(gold,0,-3.16,.106,1.64,.09,.031);
    for(let i=-3;i<=3;i++)box(gold,i*.226,-3.33,.096,.043,.29-.042*Math.abs(i),.043);
  }else if(type==='lancet'){
    box(navy,0,1.198,-.132,.96,2.16,.17);
    for(const s of [-1,1]){
      box(stone,s*.49,1.12,.025,.115,1.92,.32);
      add(new THREE.BoxGeometry(.277,1.69,.076),glass,s*.171,1.088,-.016,1.12);
      box(blue,0,1.05,.031,.798,.079,.084);
      box(stone,s*.24,2.32,.037,.136,.811,.338,s*.721);
      box(copper,s*.94,.19,.28,.088,.103,.94);
      lamp(s*.94,.635,.669,.279);
    }
    star(0,2.13,.054,.339);
  }else if(type==='gallery'){
    box(blue,0,0,.08,4.41,.77,.088);
    for(const h of [-.4,.4])box(gold,0,h,.119,4.64,.093,.21);
    for(let i=-4;i<=4;i++)box(i%2?jade:gold,i*.473,0,.14,.267,.267,.061,.785);
    for(const e of [-1,1]){
      arch(e,.916,.024,.881,.95,.35);
      lamp(e,1.235,-.06,.247);
      box(copper,e,1.745,-.06,.037,.48,.037);
    }
  }else if(kind==='springer'){
    for(const e of [-1,1])box(gold,0,0,e*.466,.079,3.97,.04);
    for(const y of [-1.76,1.78])box(stone,0,y,0,.646,.396,1.326);
  }else if(type==='vault'||kind.startsWith('archStone')){
    // Each springer course carries its own wedge stones and brass edging.
    const cap=type==='vault', row=Number(type.at(-1));
    const lo=cap?8:2*row,hi=cap?15:lo+2;
    const dx=cap?0:3.7-[.27,.36,.61,1.15][row]/2;
    const dy=cap?-3.385:-.39-.78*row;
    for(let j=lo;j<hi;j++){
      const key=j===11,block=new THREE.BoxGeometry(1,1,key?1.36:1.167,3,1,1),p=block.attributes.position;
      for(let k=0;k<p.count;k++){
        const t=(j+.5+p.getX(k)*.967)*Math.PI/23;
        const d=(p.getY(k)+.5)*(key?1.03:.661);
        p.setXYZ(k,dx-(3.41+d)*Math.cos(t),dy+(3.25+d-(key?.201:0))*Math.sin(t),p.getZ(k));
      }
      block.computeVertexNormals();
      add(block,key?gold:j%2?stone:ivory,0,0,0);
    }
    if(cap)for(const e of [-1,1]){
      box(navy,e*2.88,-.54,.464,1.606,1.26,.092);
      star(e*2.88,-.513,.526,.463);
    }
    for(const r of [3.419,4.062])for(const e of [-1,1]){
      const g=new THREE.TorusGeometry(r,.047,6,(hi-lo)*4,Math.PI*(hi-lo)/23)
        .rotateZ(Math.PI*(1-hi/23)).scale(1,.956,1);
      add(g,gold,dx,dy,e*.605);
    }
    if(cap)add(new THREE.OctahedronGeometry(.342).scale(.83,1.43,.55),'#4dfaff',0,-.162,.747,1.1);
    if(face==='R')for(const g of parts)g.rotateY(Math.PI);
  }else if(kind==='gateCourse'||kind==='sealBase'){
    for(const e of [-1,1]){
      box(blue,0,0,e*2,1.482,.431,.15);
      for(const h of [-.2,.2]) box(gold,0,h,e*2.08,1.486,.052,.14);
      for(let i=-1;i<=1;i++)box(gold,i*.485,0,e*2.092,.147,.147,.056,.785);
    }
    if(kind==='sealBase'){
      bevel(blue,.215,.73,.68,.025);
      bevel(gold,.23,.66,.71,.017);
    }
  }else if(kind==='merlon'){
    box(stone,0,.4,0,1.143,.18,.672);
    box(gold,0,.514,0,1.051,.061,.592);
    lamp(0,.94,0,.244);
  }else if(['doorway','display','upper','alley','gable'].includes(type)){
    const z=.153,door=type==='doorway',shop=type==='display',upper=type==='upper';
    if(type==='gable'){
      for(const e of [-1,1]){
        box(wood,e*1.01,-.028,.09,.108,2.823,.114,e*.785);
        box(wood,e*1.74,-.74,.09,.15,.926,.158);
      }
      add(new THREE.TorusGeometry(.453,.063,6,32),gold,0,-.29,.19);
      star(0,-.29,.257,.466);
    }else{
      box(wood,0,-1.386,z,1.63,.178,.178);
      if(door){
        box(wood,0,-.305,z,1.196,2.33,.182);
        for(let i=-2;i<=2;i++)box('#874928',.207*i,-.323,.257,.19,2.239,.044);
        for(const y of [-1.01,.404])box(copper,0,y,.306,1.14,.094,.079);
        add(new THREE.TorusGeometry(.096,.02,6,16),gold,.302,-.39,.349);
        star(0,.074,.321,.254);
      }else{
        const w=shop?1.212:.824,h=shop?1.637:1.204;
        box(wood,0,.022,z,w+.149,h+.251,.114);
        add(new THREE.BoxGeometry(w,h,.077),shop?'#ffb342':'#ffd27c',0,.025,.214,.69);
        box(wood,0,.027,.272,.061,h,.055);
        box(wood,0,.226,.272,w,.086,.055);
        box(wood,0,-h*.5-.068,.24,w+.25,.127,.329);
        if(!shop)for(const e of [-1,1])box(jade,e*.594,.01,.221,.208,1.398,.088);
      }
      if(shop||door||upper){
        box(wood,-.734,0,.177,.139,2.94,.144);
        box(wood,0,1.442,.236,1.602,.171,.257);
      }
      if(shop||door){
        for(let i=-2;i<=2;i++){
          const c=i%2?ivory:face==='E'?jade:navy;
          add(new THREE.BoxGeometry(.32,.09,1.15).rotateX(.322),c,i*.32,1.146,.665);
          box(c,i*.32,.85,1.202,.32,.258,.078);
        }
        if(door)lamp(0,.574,.67,.194);
      }
    }
  }else return false;
  const angle={E:Math.PI/2,W:-Math.PI/2,S:Math.PI,N:0}[face];
  if(angle)for(const g of parts)g.rotateY(angle);
  return true;
}

// A double-sided wind rose with a stationary north point, moving inner
// scale and two open, swept wings. It extinguishes with the centre slab.
export function createSeal(scene,air,surface){
  const seal=new THREE.Group();
  seal.name='Gate compass';
  scene.add(seal);
  const metal=surface(air,'',`
    float glint=pow(max(0.,dot(reflect(-V,N),uSun)),14.);
    vec3 c=mix(vec3(.53,.168,.021),vec3(1.48,.924,.273),.56+.41*N.y);
    gl_FragColor=vec4(c*(.85+.36*uSunCol)+vec3(1.,.79,.45)*(.37*rim+1.6*glint),1.);`);
  const crystal=surface(air,'',`
    float facet=dot(N,normalize(vec3(.45,.72,.3)));
    vec3 c=mix(vec3(.006,.217,.54),vec3(.215,1.78,1.89),.54+.42*facet);
    gl_FragColor=vec4(c+vec3(.64,1.,1.)*pow(rim,2.)+.14*sin(uNow*2.),1.);`);
  const mesh=(g,m)=>{
    const o=new THREE.Mesh(g,m);
    seal.add(o);
    return o;
  };
  const scales=[],frame=[],gems=[],wings=[];
  for(const r of [1.58,1.69])frame.push(new THREE.TorusGeometry(r,.039,7,80));
  for(let i=0;i<48;i++){
    const a=tau*i/48;
    scales.push(new THREE.BoxGeometry(i%6?.03:.081,i%6?.092:.208,.079).translate(0,1.385,0).rotateZ(a));
    if(i%6===0)frame.push(new THREE.SphereGeometry(.124,8,6).translate(0,1.63,0).rotateZ(a));
  }
  for(let i=0;i<8;i++){
    const a=i*tau/8,h=i%2?1.04:i%4?1.91:2.26;
    frame.push(new THREE.ConeGeometry(.319,h,4).rotateY(Math.PI/4).translate(0,h/2,0).rotateZ(a));
    for(const e of [-1,1])gems.push(new THREE.ConeGeometry(.139,h*.77,4).rotateY(Math.PI/4)
      .translate(0,h*.385,0).rotateX(-e*.098).translate(0,0,e*.209).rotateZ(a));
  }
  for(const e of [-1,1]){
    for(let j=0;j<3;j++){
      const blade=new THREE.Shape();
      const end=3.91-.52*j,y=1.26-.69*j;
      blade.moveTo(1.68,-.37*j);
      blade.quadraticCurveTo(2.76-.29*j,y-.824,end,y);
      blade.quadraticCurveTo(2.92-.37*j,y-.411,1.74,.172-.37*j);
      blade.closePath();
      const g=new THREE.ExtrudeGeometry(blade,{depth:.104,bevelSegments:2,bevelSize:.034,bevelThickness:.042,curveSegments:12});
      if(e<0)g.rotateY(Math.PI);
      // Non-indexed extrusion has its own hard bevel normals.
      wings.push(g.translate(0,0,-e*.052));
    }
    gems.push(new THREE.SphereGeometry(.333,8,6).scale(.92,1.366,.74).translate(0,0,e*.364));
  }
  mesh(mergeGeometries(frame),metal);
  mesh(mergeGeometries(wings),metal);
  mesh(mergeGeometries(gems),crystal);
  const scale=mesh(mergeGeometries(scales),metal);
  const halo=mesh(new THREE.PlaneGeometry(6,6),surface(air,'',`
    float d=length(v-.5);
    float f=max(0.,1.-2.*d);
    float arc=exp(-abs(d-.265)*93.);
    gl_FragColor=vec4(.072,.83,1.,.52*f*f+.31*arc);`,true));
  halo.material.blending=THREE.AdditiveBlending;
  halo.material.forceSinglePass=true;
  return (active,base,t)=>{
    seal.visible=active;
    if(!active)return;
    seal.position.copy(base);
    seal.position.y+=4.73+.132*Math.sin(t*1.25);
    scale.rotation.z=t*.31;
    seal.rotation.y=.177*Math.sin(t*.64);
  };
}
