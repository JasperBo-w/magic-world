import * as THREE from 'three';
import {mergeGeometries,mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js';

const ink='#191932', indigo='#292555', cherry='#88233d', red='#b33546', wood='#552836',
  oak='#9d5032', gold='#f7b951', parchment='#ffe4ae', teal='#207483', ice='#83e6ff';
const pi=Math.PI,tau=2*pi,leather=['#973546','#21616b','#4d395e','#284577',cherry,'#97512a','#24504f'];

// Each shelf, window and book follows its own structural piece. The local
// +Z face points into the street, except for the two side bookcases.
export function atlasCarving(kind,{parts,add,box,lamp,star}){
  const ring=(x,y,z,r,t,c=gold)=>add(new THREE.TorusGeometry(r,t,5,48),c,x,y,z);
  const dot=(x,y,z,r,c=parchment)=>add(new THREE.OctahedronGeometry(r),c,x,y,z,1);
  function volumes(x,y,z,width,n,seed,scale=1){
    const pitch=width/n;
    for(let j=0;j<n;j++){
      const k=seed+j, u=x+pitch*(j+.5-n/2),h=(.228+.023*((k*3+(k>>1))%6))*scale;
      const w=pitch*.96,front=z+.1+(k%3)*.009;
      box(leather[(k*3+(k>>2))%7],u,y+h/2,front-.103,w,h,.206);
      for(const v of [.034,h-.032])box(gold,u,y+v,front+.003,w,.013,.009);
      if(k%3)box(k%2?parchment:oak,u,y+h*.63,front+.006,w*.56,.048,.009);
    }
  }
  function emblem(x,y,z,r){
    for(const e of [-1,1]){
      box(gold,x+e*.45*r,y,z,.95*r,.87*r,.036,e*.24);
      add(new THREE.BoxGeometry(.82*r,.75*r,.024).rotateZ(e*.24),parchment,x+e*.45*r,y+.046*r,z+.034,.53);
      for(let j=-1;j<=1;j++)box(oak,x+e*.45*r,y+r*(.05+j*.16),z+.049,.55*r,.039*r,.009,e*.24);
    }
    star(x,y+.81*r,z,.37*r);
  }
  if(kind==='atlasEntry'){
    box(cherry,0,0,.167,1.6,.58,.136);
    for(const e of [-1,1]){
      box(wood,e*.765,-1.18,.063,.087,2.94,.412);
      box(gold,e*.765,-1.18,.283,.023,2.91,.026);
      box(gold,e*.488,0,.241,.467,.024,.027);
      box(wood,e*.629,-.367,.104,.104,.492,.309,-e*.79);
    }
    box(wood,0,-.252,.095,1.62,.085,.441);
    emblem(0,-.049,.252,.215);
  }else if(kind==='atlasWindow'||kind==='atlasSign'){
    const sign=kind==='atlasSign';
    box(wood,0,0,.171,1.6,2.94,.113);
    box(ink,0,-.075,.241,1.375,1.944,.074);
    for(const e of [-1,1]){
      box(oak,e*.712,-.09,.321,.094,2.11,.406);
      box(gold,e*.712,-.09,.534,.023,2.04,.022);
      box(cherry,e*.34,-1.244,.239,.627,.316,.056);
      box(gold,e*.34,-1.244,.279,.109,.109,.029,pi/4);
    }
    for(let k=0;k<3;k++){
      const y=-.975+k*.482;
      box(oak,0,y,.444,1.39,.068,.359);
      box(gold,0,y,.629,1.39,.016,.019);
      volumes(0,y+.034,.473,1.285,11,7*k+(sign?5:0),1.14);
    }
    for(let j=-6;j<=6;j++){
      const x=j*.095;
      box('#ffb951',x,.516,.282,.084,.63-.009*j*j,.036);
    }
    ring(0,.517,.343,.29,.023);
    star(0,.517,.355,.238);
    if(sign){
      box(wood,.16,1.959,1.222,.108,.11,2.29);
      box(gold,.16,1.959,2.376,.153,.155,.083);
      box(wood,.16,1.582,.193,.154,.86,.209);
      add(new THREE.BoxGeometry(.073,.082,.86).rotateX(-.684),oak,.16,1.635,.551);
      for(const e of [-1,1])box(gold,.16,1.677,1.79+e*.327,.033,.56,.033);
      const first=parts.length;
      box(wood,0,0,0,1.067,.845,.144);
      for(const side of [-1,1]){
        const start=parts.length;
        box(cherry,0,0,.075,1.018,.792,.029);
        for(const e of [-1,1]){
          box(gold,0,e*.385,.106,1.024,.035,.025);
          box(gold,e*.49,0,.106,.035,.753,.025);
          dot(e*.392,.274,.108,.039);
        }
        emblem(0,-.092,.117,.396);
        if(side<0)for(const g of parts.slice(start))g.rotateY(pi);
      }
      for(const g of parts.slice(first))g.rotateY(pi/2).translate(.16,1.024,1.79);
    }
  }else if(kind==='atlasDial'){
    box(ink,0,0,.163,1.6,2.94,.082);
    // A navigator's brass dial and a field of enamel stars behind the whale.
    for(const e of [-1,1]){
      box(wood,e*.769,0,.223,.081,2.94,.156);
      box(gold,e*.71,0,.212,.017,2.94,.032);
      box(oak,e*.631,.698,.338,.081,.054,.294);
      lamp(e*.631,.864,.462,.118);
    }
    for(const r of [.307,.573,.665])ring(0,.164,.23,r,.014);
    for(let j=0;j<40;j++){
      const a=tau*j/40;
      box(gold,-.618*Math.sin(a),.164+.618*Math.cos(a),.23,j%5?.012:.026,j%5?.048:.107,.016,a);
      const t=j*2.4,r=.58*Math.sqrt((j+.5)/40);
      dot(Math.cos(t)*r,.164+Math.sin(t)*r,.228,.009+(j%3)*.005,ice);
    }
    for(const e of [-1,1]){
      for(let j=0;j<3;j++)box(j%2?teal:indigo,e*(.137+j*.207),-.951,.232,.19,.78,.048);
      star(e*.481,-.813,.261,.088);
    }
    star(0,1.066,.251,.243);
  }else if(['atlasStack','atlasNorth','atlasSouth'].includes(kind)){
    const w=kind==='atlasStack'?.65:1.265;
    box(ink,0,0,-.097,2*w,2.68,.169);
    for(const e of [-1,1]){
      box(wood,e*(w-.043),0,.029,.086,2.68,.346);
      box(gold,e*(w-.043),0,.207,.02,2.62,.019);
      box(oak,e*(w-.083)/2,-1.098,.091,w-.091,.444,.21);
      box(wood,e*(w-.083)/2,-1.098,.205,w-.18,.328,.037);
      dot(e*.194,-1.098,.254,.037,gold);
    }
    for(let j=0;j<=5;j++){
      const y=-.866+.422*j;
      box(oak,0,y,.046,2*w,.054,.37);
      box(gold,0,y,.237,2*w,.014,.014);
      if(j===5)break;
      const n=w>.7?3:2;
      for(let l=0;l<n;l++){
        const span=(2*w-.17)/n,x=(l+.5-n/2)*span,k=j*n+l+(kind==='atlasNorth'?1:4);
        if(k%5===0){
          for(let i=0;i<4;i++){
            const dx=x+Math.sin(i*4)*.033;
            box(leather[(k+i)%7],dx,y+.068+i*.075,.108,.42,.074,.235);
            box(parchment,dx,y+.068+i*.075,.226,.387,.049,.01);
          }
        }else volumes(x,y+.027,.106,span-.039,n===3?7:5,k*7);
      }
    }
    box(cherry,0,1.297,.01,2*w,.092,.417);
  }else if(kind==='atlasDesk'){
    box(wood,0,0,.408,1.82,.862,.052);
    for(let j=-2;j<=2;j++){
      box(cherry,j*.342,-.026,.444,.315,.611,.032);
      box(gold,j*.342,-.026,.469,.131,.131,.028,pi/4);
      box(ink,j*.342,-.026,.486,.084,.084,.012,pi/4);
    }
    for(const e of [-1,1]){
      box(oak,0,e*.395,0,1.904,.115,.883);
      box(gold,0,e*.397,.447,1.899,.023,.027);
      for(let j=0;j<3;j++){
        add(new THREE.CylinderGeometry(.048,.048,.39,10).rotateX(pi/2),parchment,e*(.601+.104*j),.504,-.049);
        add(new THREE.CylinderGeometry(.051,.051,.043,10).rotateX(pi/2),red,e*(.601+.104*j),.504,-.049);
      }
    }
  }else if(kind==='atlasBook'){
    // Cupped leaves with a deep central gutter, raised corners and ribbon.
    for(const e of [-1,1]){
      const start=parts.length;
      box(cherry,e*.269,-.05,0,.551,.043,.655);
      box(parchment,e*.265,.013,0,.52,.088,.616);
      box(indigo,e*.266,.061,0,.473,.009,.567);
      for(const x of [.049,.481])box(gold,x*e,.069,0,.008,.008,.52);
      for(const z of [-.259,.259])box(gold,.266*e,.069,z,.439,.008,.009);
      add(new THREE.TorusGeometry(.149,.005,5,36).rotateX(pi/2),gold,.266*e,.071,-.053);
      for(let i=0;i<12;i++){
        const a=i*2.4,r=.134*Math.sqrt((i+1)/12);
        dot(.266*e+r*Math.sin(a),.076,-.053+r*Math.cos(a),i%3?.008:.014,ice);
      }
      for(let k=0;k<3;k++)add(new THREE.TorusGeometry(.05+k*.032,.002,4,32)
        .scale(1,.55,1).rotateZ(e*(.3+k*.45)).rotateX(pi/2),gold,.266*e,.073,-.053);
      for(let i=0;i<3;i++)box(parchment,e*.266,.071,.134+i*.034,.314-.027*i,.006,.009);
      for(const g of parts.slice(start))g.rotateZ(e*.128);
    }
    box(red,0,.067,.218,.035,.015,.446);
    box(gold,0,.066,.433,.051,.018,.062);
  }
  if(['atlasEntry','atlasSign','atlasWindow'].includes(kind)){
    const y=kind==='atlasEntry'?.27:1.45;
    for(let j=-2;j<=2;j++){
      const x=j*.32,c=j%2?red:cherry;
      add(new THREE.BoxGeometry(.32,.074,1.031).rotateX(.328),c,x,y-.165,.63);
      box(c,x,y-.408,1.108,.32,.194,.066);
      box(gold,x,y-.493,1.151,.32,.022,.023);
      box(gold,x,y-.43,1.147,.049,.049,.021,pi/4);
    }
  }
  const angle=kind==='atlasNorth'?0:kind==='atlasSouth'?pi:-pi/2;
  if(angle)for(const g of parts)g.rotateY(angle);
}

// The body, fins, flukes and constellation share the same bend in book space.
// Cross-sections are [x, height, depth, vertical radius, transverse radius].
export function createStarWhale(scene,air,surface){
  const group=new THREE.Group();
  group.name='Atlas whale';
  scene.add(group);
  const mantle=[],marks=[],stars=[];
  function loft(sections,n=14){
    const p=[],idx=[];
    sections.forEach(([x,y,z,h,r],i)=>{
      for(let j=0;j<n;j++){
        const a=tau*j/n;
        p.push(x,y+h*Math.cos(a),z+r*Math.sin(a));
        if(i){
          const k=(i-1)*n+j,l=(i-1)*n+(j+1)%n;
          idx.push(k,l,k+n,k+n,l,l+n);
        }
      }
    });
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
    g.setIndex(idx);g.computeVertexNormals();
    mantle.push(g);
  }
  loft([[-.616,.027,0,.002,.002],[-.603,.026,0,.071,.073],[-.568,.025,0,.126,.119],
    [-.481,.023,0,.168,.157],[-.343,.017,0,.188,.175],[-.2,.013,0,.182,.163],
    [-.054,.008,0,.149,.142],[.127,.002,0,.107,.103],[.27,0,0,.067,.064],
    [.405,.026,0,.036,.048],[.488,.066,0,.03,.043],[.537,.089,0,.004,.004]],24);
  for(const e of [-1,1]){
    loft([[-.245,-.076,e*.129,.011,.007],[-.184,-.093,e*.172,.036,.056],
      [-.081,-.147,e*.244,.029,.071],[.026,-.204,e*.314,.017,.051],[.144,-.222,e*.363,.001,.001]]);
    loft([[.391,.025,e*.025,.003,.004],[.469,.051,e*.062,.029,.07],
      [.51,.069,e*.094,.026,.091],[.558,.082,e*.152,.021,.076],
      [.607,.114,e*.213,.012,.045],[.647,.142,e*.255,.002,.002]]);
    marks.push(new THREE.SphereGeometry(.022,12,8).translate(-.383,.012,.17*e));
    stars.push(new THREE.SphereGeometry(.009,8,6).translate(-.39,.019,.189*e));
    const curve=new THREE.CatmullRomCurve3([[-.616,.002,.009],[-.572,-.015,.119],[-.469,-.042,.151],[-.358,-.053,.165],[-.298,-.043,.163]].map(([x,y,z])=>new THREE.Vector3(x,y,z*e)));
    marks.push(new THREE.TubeGeometry(curve,18,.004,5,false));
  }
  loft([[.021,.108,0,.001,.005],[.105,.13,0,.036,.019],[.174,.168,0,.025,.013],[.211,.199,0,.001,.001]]);
  const chain=[[-.289,.086,.164],[-.207,.035,.174],[-.133,.077,.153],[-.046,.009,.152],
    [.058,.049,.121],[.125,-.027,.113],[.237,.012,.084],[.34,.026,.067],[.448,.059,.055]];
  chain.forEach((p,i)=>{
    stars.push(mergeVertices(new THREE.OctahedronGeometry(i%3?.012:.021)).translate(...p));
    if(i)stars.push(new THREE.TubeGeometry(new THREE.LineCurve3(new THREE.Vector3(...chain[i-1]),new THREE.Vector3(...p)),4,.003,4,false));
  });
  const swim=`
    v=p.xy;
    float tail=smoothstep(-.21,.69,p.x);
    p.y+=smoothstep(.36,.6,p.x)*p.z*(.42+.26*sin(3.1*uNow));
    p.y+=tail*(.153*sin(3.1*uNow-3.7*p.x)+.05)+.034*sin(1.6*uNow);
    p.z+=tail*.052*sin(1.55*uNow-3.*p.x);
    p.y+=smoothstep(.18,.39,abs(p.z))*(1.-tail)*.084*sin(3.1*uNow);
  `;
  function layer(geo,fragment){
    const shape=mergeGeometries(geo),mesh=new THREE.Mesh(shape,surface(air,swim,fragment));
    shape.computeBoundingSphere();shape.boundingSphere.radius+=.27;
    group.add(mesh);
  }
  layer(mantle,`
    float y=v.y+.008*sin(31.*v.x+uNow);
    vec3 c=mix(vec3(.022,.064,.46),vec3(.016,.68,1.17),(1.-smoothstep(-.045,.17,y)));
    float throat=.72+.21*cos(137.*y+v.x*13.);
    c=mix(c,vec3(.58,.92,1.)*throat,1.-smoothstep(-.078,-.05,y));
    vec2 cell=v*56.;
    float speck=fract(sin(dot(floor(cell),vec2(12.9898,78.233)))*43758.5453);
    float spark=1.-smoothstep(.025,.28,length(fract(cell)-.5));
    c+=vec3(.66,.89,1.)*spark*smoothstep(.88,1.,speck)*(.64+.36*sin(uNow*3.+floor(cell.x)));
    gl_FragColor=vec4(c*(.76+.24*N.y)+vec3(.34,.86,1.)*pow(rim,2.3),1.);`);
  layer(marks,'gl_FragColor=vec4(.004,.013,.092,1.);');
  layer(stars,'gl_FragColor=vec4(2.,1.68,.75,1.);');
  const sparks=new THREE.InstancedMesh(new THREE.OctahedronGeometry(1),surface(air,`
    float i=float(gl_InstanceID),t=fract(uNow*(.26+.08*sin(i))+i*.618);
    float a=i*4.87+t*2.82, r=.13+.52*t;
    p*=vec3(.008,.021,.008)*sin(t*3.14159)*(1.+.47*cos(i));
    p+=vec3(r*cos(a),-.595+t*1.06,.52*r*sin(a));`,`
    gl_FragColor=vec4(.52,1.4,1.9,1.);`),49);
  sparks.boundingSphere=new THREE.Sphere(new THREE.Vector3(),1);
  group.add(sparks);
  return group;
}
