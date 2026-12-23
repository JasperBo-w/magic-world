// A display travels with its tray, including in slow motion and during rewind.
// Build the relief in local, Y-up metres. One batch shares the town's lighting.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { shadowed, TILT } from './air.js';

// Keep the original solid wood inside the staves and beneath the planks.
// Only drawing uses these dimensions. The physics still sees the full cargo.
export function marketCoreSize(kind, size) {
  if (kind === 'cask' || kind === 'tapCask') return [.34,.34,.84];
  if (kind === 'innBox' || kind === 'grainBox' || kind === 'orchardBox')
    return size.map(v => v-.092);
  return size;
}

export function relief(kind) {
  const parts = [];
  const wood = '#77412b', honey = '#c6803d', brass = '#eca944', cream = '#fff1be', iron = '#342532';
  const add = (g, c, x, y, z, rx = 0, ry = 0, rz = 0, glow = 0) => {
    const tint = new THREE.Color(c);
    const dye = new Float32Array(g.attributes.position.count * 4);
    for (let i = 0; i < dye.length; i += 4) {
      tint.toArray(dye, i);
      dye[i+3] = glow;
    }
    g.setAttribute('dye', new THREE.BufferAttribute(dye, 4));
    g.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z);
    parts.push(g);
  };
  const box = (c,x,y,z,w,h,d,angle=0) => add(new THREE.BoxGeometry(w,h,d),c,x,y,z,0,0,angle);
  const oval = (c,x,y,z,w,h,d,a=0) => add(new THREE.SphereGeometry(1,8,5).scale(w,h,d),c,x,y,z,0,0,a);
  const ring = (c,x,y,z,r,t,rx=0) => add(new THREE.TorusGeometry(r,t,5,16),c,x,y,z,rx);
  const fruit = (type,x,y,z,i) => {
    const pear = type === 'pears', apple = type === 'apples';
    const palette = pear ? ['#a7c735','#dbde4c','#90bc39'] :
      apple ? ['#f63722','#c41324','#f45128'] : ['#ff8a16','#ffb320','#f7800c'];
    oval(palette[i%3],x,y,z,.072,pear ? .084 : .07,.072);
    if (pear) oval('#c8d741',x+.01,y+.052,z,.05,.065,.05,-.25);
    const top = y + (pear ? .11 : .065);
    if (pear || apple) box(wood,x+.008,top+.009,z,.012,.038,.012,-.26);
    if (i%2 === 0) oval(i%4 ? '#528329' : '#76a633',x+.036,top+.018,z,.042,.012,.021,.45);
  };
  const bread = (type,x,y,z,i) => {
    if (type === 'pretzels') {
      const a = -0.22 + .11*i;
      for (const e of [-1,1]) {
        ring('#bc5a20',x+e*.044,y,z,.055,.021,.37);
        box('#e28334',x+e*.017,y+.008,z+.022,.024,.128,.03,e*.69+a);
      }
    } else {
      const long = type === 'loaves';
      const h = long ? .23 : .081, a = long ? -.26 : .12;
      oval(i%2 ? '#e18e35' : '#f1a747',x,y,z,long ? .083 : .092,h,.076,a);
      for (let j=-1;j<=1;j++) oval('#ffe3a0',x+j*h*.087,y+j*h*.33,z+.073,.05,.012,.009,-.34);
    }
  };
  const tray = (type, cx, base) => {
    box('#543626',cx,base,0,.635,.018,.53);
    for (const e of [-1,1]) {
      box(honey,cx,base+.029,e*.26,.65,.065,.024);
      box(wood,cx+e*.306,base+.028,0,.026,.073,.51);
      for (const side of [-1,1]) box(brass,cx+side*.277,base+.026,e*.274,.025,.065,.008);
    }
    if (['apples','pears','oranges'].includes(type)) {
      for (let j=0;j<3;j++) for (let i=0;i<4;i++)
        fruit(type,cx+(i-1.5)*.144,base+.076,(j-1)*.147,i+5*j);
      for (let i=0;i<3;i++) fruit(type,cx+(i-1)*.145,base+.19,.044*Math.cos(i*3),i+2);
    } else {
      // Raised back shelf: both rows of bread rest on wood.
      box(wood,cx,base+.043,-.107,.58,.086,.203);
      box(honey,cx,base+.084,-.107,.58,.016,.213);
      for (let row=0;row<2;row++) for (let i=0;i<3;i++) {
        const h = type === 'loaves' ? .225 : .08;
        bread(type,cx+(i-1)*.18+(row ? -.016 : .014),base+h+(1-row)*.085,row ? .105 : -.092,i+row*3);
      }
    }
  };
  if (kind === 'cask' || kind === 'tapCask') {
    const tap = kind === 'tapCask', n = 18, step = 2*Math.PI/n;
    const oak = tap ? ['#99512c','#c26c32','#b86029','#d38a43'] : ['#723c28','#a6572a','#934c2b','#b36734'];
    // Barrel belly and bevels follow the same profile for every stave and hoop.
    const radius = y => .316-.058*(y/.45)**2;
    const profile = (ys,dr=0) => ys.map(y=>new THREE.Vector2(radius(y)+dr,y));
    const sides = [-.45,-.38,-.21,0,.21,.38,.45];
    add(new THREE.LatheGeometry(profile(sides,-.008),n), '#44271c',0,0,0);
    for(let i=0;i<n;i++) {
      const a = (i-.5)*step;
      add(new THREE.LatheGeometry(profile(sides),1,a+.004,step-.008),oak[(i*7+Math.floor(i/3))%4],0,0,0);
    }
    for(const y of [-.397,-.204,.204,.397]) {
      const band = profile([y-.027,y-.021,y+.021,y+.027],.011);
      band[0].x -= .012;
      band[3].x -= .012;
      add(new THREE.LatheGeometry(band,n,step*.5),'#39404a',0,0,0);
      for (let i=0;i<n;i+=3) {
        const a=i*step, r=radius(y)+.008;
        oval('#d59b51',r*Math.sin(a),y,r*Math.cos(a),.013,.013,.013);
      }
    }
    for(const side of [-1,1]) {
      add(new THREE.CylinderGeometry(.255,.255,.025,n), '#b8753b',0,side*.43,0,0,step*.5);
      ring(wood,0,side*.436,0,.247,.013,Math.PI/2);
      for(const x of [-.16,-.08,0,.08,.16])
        box('#6a391f',x,side*.443,0,.005,.002,2*Math.sqrt(.235**2-x*x));
    }
    add(new THREE.CylinderGeometry(.039,.036,.018,10),wood,.11,.446,.09);
    if(tap) {
      const metal = '#e9a441';
      add(new THREE.CylinderGeometry(.081,.081,.042,12),iron,0,-.068,.312,Math.PI/2);
      add(new THREE.CylinderGeometry(.059,.059,.031,12),metal,0,-.068,.345,Math.PI/2);
      add(new THREE.CylinderGeometry(.032,.033,.131,10),metal,0,-.068,.41,Math.PI/2);
      add(new THREE.CylinderGeometry(.028,.036,.135,10),metal,0,-.098,.465);
      add(new THREE.CylinderGeometry(.017,.017,.089,8),brass,0,-.006,.428);
      box('#962932',0,.044,.428,.152,.035,.043);
      ring(brass,0,-.164,.465,.035,.008,Math.PI/2);
    }
  } else if (kind === 'innBox' || kind === 'grainBox' || kind === 'orchardBox') {
    const inn = kind === 'innBox', grain = kind === 'grainBox';
    const w = inn ? .7 : .78, h = inn ? .7 : .76, d = inn ? .7 : .84;
    const rim = inn ? '#ca8548' : '#e5a860';
    const plank = inn ? ['#834324','#a65a30','#98542b'] : ['#ac6836','#bb773b','#98552c'];
    const label = inn ? '#3f3448' : grain ? '#126861' : '#a22b35';
    // Each face is built flat in XY, then turned to its own side of the load.
    for(let face=0;face<6;face++) {
      const start=parts.length, top=face>=4;
      const a=top?w:face%2?d:w, b=top?d:h, z=(top?h:face%2?w:d)*.5;
      for(let i=0;i<5;i++) box(plank[(i+face)%3],(i-2)*a/5,0,z-.039,a/5-.004,b-.064,.026);
      for(const e of [-1,1]) {
        box(rim,0,e*(b/2-.038),z-.016,a-.006,.07,.03);
        box(rim,e*(a/2-.038),0,z-.016,.07,b-.144,.03);
        for(const side of [-1,1]) {
          const x=e*(a/2-.04), y=side*(b/2-.04);
          box(iron,x,y,z-.007,.073,.073,.015);
          oval(brass,x,y,z,.013,.013,.007);
        }
      }
      const brace=Math.hypot(a-.165,b-.165);
      box(rim,0,0,z-.014,brace,.059,.022,(face%2?-1:1)*Math.atan2(b-.165,a-.165));
      if(!top && face%2===0) {
        box(honey,0,0,z-.001,.216,.216,.018,Math.PI/4);
        box(label,0,0,z+.01,.194,.194,.008,Math.PI/4);
        if(inn) {
          ring(brass,.048,.001,z+.02,.035,.009);
          box(cream,-.008,-.004,z+.022,.089,.11,.013);
          box(brass,-.008,.043,z+.03,.102,.018,.009);
        } else if(grain) {
          box(cream,0,-.013,z+.022,.009,.146,.01);
          for(const e of [-1,1]) for(let i=-1;i<=1;i++) oval(cream,e*.023,i*.034,z+.021,.013,.029,.009,-e*.76);
        } else {
          for(const e of [-1,1]) oval(cream,e*.023,-.012,z+.021,.039,.05,.01,-e*.2);
          oval(brass,.015,.055,z+.024,.034,.014,.009,.56);
        }
      }
      for(let i=start;i<parts.length;i++) {
        if(top) parts[i].rotateX(face===4?-Math.PI/2:Math.PI/2);
        else parts[i].rotateY(face*Math.PI/2);
      }
    }
  } else if (kind === 'fruitFlag' || kind === 'wheatFlag') {
    const orchard = kind === 'fruitFlag', cloth = orchard ? '#9d2028' : '#086664';
    // Embroidered merchant emblems on both faces, so the lane reads from the arrival side.
    for (const e of [-1,1]) {
      const z = e*.314;
      box(cloth,0,.169,z,.584,.582,.026);
      box(cloth,0,-.022,z,.412,.412,.025,Math.PI/4);
      for (const side of [-1,1]) {
        box(brass,side*.265,.207,z+e*.016,.016,.498,.01);
        box(brass,side*.132,-.151,z+e*.016,.016,.388,.01,-side*Math.PI/4);
        oval(brass,side*.237,.409,z+e*.021,.024,.024,.015);
      }
      if (orchard) {
        for (const side of [-1,1]) oval(cream,side*.061,.088,z+e*.021,.116,.144,.018,side*-.21);
        box(brass,.004,.235,z+e*.025,.019,.135,.02,-.23);
        oval(brass,.068,.29,z+e*.024,.083,.037,.022,.41);
      } else {
        box(brass,0,.044,z+e*.021,.018,.387,.016);
        for (let i=0;i<3;i++) for (const side of [-1,1])
          oval(cream,side*.058,.026+i*.087,z+e*.025,.035,.076,.015,-side*.72);
        oval(cream,0,.284,z+e*.024,.034,.065,.016);
      }
    }
  } else if (kind === 'orchard' || kind === 'bakery') {
    const types = kind === 'orchard' ? ['oranges','apples','pears'] : ['rolls','loaves','pretzels'];
    types.forEach((type,i) => tray(type,(i-1)*.75,.048));
  } else if (kind === 'pottery') {
    for (let i=-3;i<=3;i++) {
      const x = i*.337, h = i%2 ? .32 : .49, c = i%2 ? '#bd5135' : '#1b8382';
      oval(c,x,.045+h*.42,0,.15,h*.44,.15);
      add(new THREE.CylinderGeometry(.079,.095,h*.24,12),c,x,.045+h*.85,0);
      ring(brass,x,.045+h*.963,0,.081,.015,Math.PI/2);
      ring(cream,x,.045+h*.5,0,.148,.012,Math.PI/2);
      ring(c,x+.13,.045+h*.66,0,.07,.016);
      add(new THREE.CylinderGeometry(.064,.064,.01,12),iron,x,.052+h*.97,0);
    }
  } else if (kind === 'madder' || kind === 'turquoise') {
    const red = kind === 'madder', cloth = red ? '#bd3a31' : '#197d78';
    // Match the stripe phase of the original awning, including the half stripes at its ends.
    for (let i=-7;i<=7;i++) {
      const c = i%2 ? cloth : '#fbe8b4';
      const x = i*.2;
      if (Math.abs(i)<7) oval(c,x,-.128,.006,.101,.09,.045);
    }
    box('#eebc59',0,-.116,.049,2.8,.018,.012);
    // A pair of tied herb bunches or twists of baked dough hangs below the eaves.
    for (const e of [-1,1]) {
      const x = e*.964;
      box(wood,x,-.244,-.033,.018,.265,.018);
      if (red) {
        for (let j=-2;j<=2;j++) {
          oval(j%2?'#3b832e':'#84ab35',x+j*.032,-.408,-.04,.039,.137,.038,j*.26);
          oval(j%2?'#bd1620':'#f34921',x+j*.045,-.53+Math.abs(j)*.016,-.008,.027,.103,.03,j*.24);
        }
      } else {
        for (let j=0;j<3;j++) ring(j%2?'#e69b38':'#db742b',x+.035*Math.sin(j*3),-.347-j*.123,-.015,.084,.03,j*.48);
      }
      box(brass,x,-.305,-.019,.093,.041,.056);
    }
  } else if (kind === 'bracket') {
    for (const x of [-.87,.82]) box(iron,x,0,0,.09,.215,.212);
    oval(brass,.99,0,0,.103,.13,.13);
    box(wood,-.705,-.315,0,.8,.106,.125,.78);
  } else if (kind === 'tankard') {
    for (const e of [-1,1]) {
      const face = (c,x,y,z,w,h,d,a=0) => box(c,e*x,y,e*z,w,h,d,e*a);
      face('#123d3b',0,0,.086,1.32,1.23,.022);
      for (const j of [-1,1]) {
        face(honey,0,j*.593,.109,1.36,.084,.07);
        face(honey,j*.64,0,.109,.081,1.15,.07);
        face(brass,0,j*.529,.119,1.19,.024,.024);
        face(brass,j*.585,0,.119,.024,1.076,.024);
        for (const k of [-1,1]) {
          oval(brass,j*.626,k*.587,e*.155,.037,.037,.019);
          face(brass,j*.456,k*.355,.119,.072,.072,.03,Math.PI/4);
        }
      }
      ring(brass,e*.21,-.052,e*.146,.172,.045);
      face('#f4a12d',-.05,-.051,.166,.456,.572,.081);
      for (const x of [-.19,-.05,.09]) face('#a65122',x,-.065,.212,.023,.455,.014);
      for (const y of [-.308,.165]) face(cream,-.05,y,.221,.504,.062,.035);
      for (let i=-2;i<=2;i++) oval(cream,e*(i*.102-.057),.24+.048*Math.cos(i*2),e*.215,.104,.102,.066);
      oval(cream,-e*.186,.132,e*.24,.051,.124,.028);
      for (const j of [-1,1]) face(brass,j*.37,-.351,.142,.041,.243,.029,j*.63);
    }
  } else if (kind === 'frontFlowers' || kind === 'laneFlowers') {
    const lane = kind === 'laneFlowers';
    const greens = ['#347448','#639533','#92bc44','#296748'];
    const blooms = lane ? ['#ed3957','#fff3cc','#ff792a'] : ['#ffbe29','#fff3cc','#dc3953'];
    // The local origin is the plaster panel between the rail and the window.
    box('#512e25',0,-.024,.224,1.12,.218,.304);
    box('#12504a',0,-.025,.38,1.126,.186,.035);
    for (const e of [-1,1]) {
      box(honey,0,e*.087-.024,.39,1.15,.035,.038);
      box(wood,e*.548,-.026,.223,.037,.225,.32);
      box(iron,e*.41,-.05,.408,.052,.246,.025);
      box(iron,e*.41,-.15,.241,.052,.037,.34);
      oval(brass,e*.41,-.015,.425,.018,.018,.012);
    }
    box(brass,0,-.021,.404,.094,.094,.016,Math.PI/4);
    // Faceted leaves, flowers and hanging shoots. Only the centre of each bloom is round.
    const leaf = (c,x,y,z,w,h,d,a) =>
      add(new THREE.SphereGeometry(1,5,3).scale(w,h,d),c,x,y,z,0,0,a);
    for (let i=0;i<13;i++) {
      const x=(i-6)*.084, y=.128+.037*Math.sin(4*i), z=.244+.061*Math.sin(7*i);
      leaf(greens[i%4],x,y,z,.08,.137,.087,.8*Math.cos(i*2));
      leaf(greens[(i+1)%4],x,.098,.35,.043,.125,.049,(i%2?1:-1)*1.09);
      if(i%4===2) continue;
      const cy=y+.064+(i%2)*.065, cz=.338+.048*Math.cos(i*3);
      const c=blooms[(i+(i>5?1:0))%3];
      box('#497329',x,(cy+.08)/2,cz-.023,.012,cy-.08,.012);
      for(let j=0;j<5;j++) {
        const a=j*Math.PI*.4+i;
        leaf(c,x-.043*Math.sin(a),cy+.043*Math.cos(a),cz,.034,.043,.027,a);
      }
      leaf('#ffb11a',x,cy,cz+.024,.031,.031,.021,0);
    }
    for(const [x,n] of [[-.49,6],[-.23,3],[.32,5]]) {
      for(let j=0;j<n;j++) {
        const a=j%2?1:-1;
        leaf(greens[(j+1)%4],x+a*.032+.025*Math.sin(j),.092-j*.061,.433,
          .046,.083,.034,a*.73);
      }
    }
    if (lane) for (const g of parts) g.rotateY(Math.PI);
  } else if (kind === 'oakDoor') {
    for(let i=-2;i<=2;i++) box(i%2?'#984827':'#874021',i*.194,0,.056,.187,2.02,.038);
    for(const e of [-1,1]) {
      box(wood,e*.468,0,.088,.075,2.04,.05);
      box(wood,0,e*.968,.089,.934,.09,.052);
      box(iron,-.297,e*.784,.113,.381,.054,.027);
      box(iron,-.109,e*.784,.113,.078,.078,.026,.785);
      for(const x of [-.44,-.29,-.11]) oval(brass,x,e*.784,.133,.017,.017,.015);
    }
    box(brass,0,.371,.083,.368,.368,.034,Math.PI/4);
    box('#193e39',0,.371,.108,.311,.311,.026,Math.PI/4);
    for(const e of [-1,1]) box(honey,0,.371,.128,.022,.314,.017,e*.785);
    box(iron,.295,-.066,.102,.099,.149,.037,.785);
    oval(brass,.295,-.033,.134,.036,.036,.044);
    ring(brass,.295,-.103,.166,.07,.014);
  } else if (kind === 'porch') {
    box(wood,0,.244,.142,1.816,.142,.154);
    for (let i=-4;i<=4;i++) {
      const x=i*.208;
      const teal = i%2 ? '#196964' : '#12504a';
      add(new THREE.BoxGeometry(.209,.08,1.08),teal,x,.267,.563,.364);
      box(teal,x,.004,1.064,.209,.16,.065);
      oval(teal,x,-.065,1.064,.104,.102,.034);
      box(brass,x,-.067,1.102,.054,.054,.014,.785);
    }
    box(honey,0,.067,1.098,1.898,.051,.051);
    for(const e of [-1,1]) {
      const x=e*.746;
      box(wood,x,-.138,.138,.096,.712,.136);
      add(new THREE.BoxGeometry(.096,.1,.917),wood,x,.191,.555,.364);
      add(new THREE.BoxGeometry(.084,.083,.75),wood,x,-.171,.401,-.78);
      const z=.768;
      box(iron,x,-.045,z,.024,.274,.026);
      ring(brass,x,-.186,z,.058,.013);
      add(new THREE.CylinderGeometry(.164,.109,.295,6), '#ffb845', x,-.437,z,0,0,0,1);
      for(let j=0;j<6;j++) {
        const a=j*Math.PI/3;
        add(new THREE.CylinderGeometry(.013,.013,.306,5),iron,
          x+.137*Math.sin(a),-.437,z+.137*Math.cos(a),.183,a);
      }
      add(new THREE.CylinderGeometry(.057,.202,.087,6),iron,x,-.252,z);
      add(new THREE.CylinderGeometry(.132,.061,.069,6),iron,x,-.615,z);
      oval(brass,x,-.677,z,.036,.055,.036);
    }
    for(const g of parts) g.translate(0,-.13,0);
  } else if (kind === 'flue') {
    box('#332834',0,.098,0,.62,.02,.67);
    for (const e of [-1,1]) {
      box('#865244',e*.33,.18,0,.082,.20,.78);
      box('#aa6245',0,.18,e*.35,.58,.20,.082);
    }
  } else tray(kind,0,.107);
  return mergeGeometries(parts);
}

function makeSmoke(air) {
  const mat = new THREE.ShaderMaterial({
    transparent:true, depthWrite:false, uniforms:air.uniforms,
    vertexShader: TILT + `
      uniform float uNow;
      uniform vec4 uWind;
      varying vec2 p;
      varying float life;
      void main(){
        float id = float(gl_InstanceID);
        float t = fract(uNow*.175 + id/17.);
        vec3 center = vec3(0.,.22+t*4.7,0.);
        center.xz += uWind.xy*(t*t*3.7) + vec2(sin(t*8.+id*4.),cos(t*6.+id))*t*.35;
        vec4 mv = modelViewMatrix * vec4(center,1.);
        mv.xy += position.xy*(.75+2.7*t);
        if(uTiltMotion.x != 0.) mv=tiltView(mv);
        gl_Position = projectionMatrix*mv;
        p = uv*2.-1.;
        life = smoothstep(0.,.1,t)*(1.-smoothstep(.22,1.,t));
      }`,
    fragmentShader: `
      uniform vec3 uSkyCol;
      varying vec2 p;
      varying float life;
      void main(){
        float fade = max(0.,1.-dot(p,p));
        gl_FragColor=vec4(vec3(.18,.15,.14)+.49*uSkyCol,.215*life*fade*fade);
        #include <colorspace_fragment>
      }`
  });
  const smoke = new THREE.InstancedMesh(new THREE.PlaneGeometry(),mat,17);
  smoke.name = 'Tavern smoke';
  smoke.boundingSphere = new THREE.Sphere(new THREE.Vector3(0,2,0),7);
  return smoke;
}

export function createMarket(scene, air, pieces, ids, details) {
  const smoke = makeSmoke(air);
  scene.add(smoke);
  return createDisplays(scene,air,ids,details,relief,'Market displays',(kind,id,p,q)=>{
    if (kind !== 'flue') return;
    const [x,y,z] = pieces[id].pos;
    smoke.visible = Math.hypot(p.x-x,p.y-z,p.z+y)<.22 && Math.abs(q.w)>.985;
    smoke.position.copy(p);
  });
}

export function createDisplays(scene,air,ids,details,shape,name,onPose) {
  const links = [];
  const shapes = new Map();
  ids.forEach((id,k) => {
    const kind = details.get(id);
    if (!kind) return;
    if (!shapes.has(kind)) shapes.set(kind,shape(kind));
    links.push({kind,k,id});
  });
  const material = shadowed(air, {
    key:'market-relief',
    vertexPars:'attribute vec4 dye; varying vec4 vDye; varying vec3 vWorld, vNw;',
    vertex:`
      vec3 transformed = position;
      vDye = dye;
      vWorld = (modelMatrix * batchingMatrix * vec4(position,1.)).xyz;
      vNw = mat3(modelMatrix * batchingMatrix) * normal;`,
    fragmentPars:'varying vec4 vDye; varying vec3 vWorld, vNw; uniform vec4 uStreetLights[6];',
    fragment:`
      vec3 n = normalize(vNw);
      vec3 radiance = lit(vDye.rgb,smoothstep(-.1,.62,dot(n,uSun))*outgoingLight.g,.97+.45*n.y);
      radiance += vDye.rgb*(vec3(.16,.12,.085)+lamps(vWorld));
      radiance += vDye.rgb*vDye.a*(.32+1.65*(1.-smoothstep(.08,.5,uSunCol.g)));
      for(int i=0;i<6;i++){
        vec4 lamp = uStreetLights[i];
        float a = max(0.,1.-distance(lamp.xyz,vWorld)/6.);
        radiance += vDye.rgb*vec3(1.9,.92,.32)*lamp.w*a*a;
      }
      float ice = smoothstep(.55,.98,texture2D(tState,mapUv(vWorld.xz)).g);
      radiance = mix(radiance,uFrost*(.48+.28*n.y),ice*.74);
      gl_FragColor=vec4(air(radiance+cutSeam(vWorld),vWorld),1.);`
  });
  const vertices = [...shapes.values()].reduce((n,g)=>n+g.attributes.position.count,0);
  const indices = [...shapes.values()].reduce((n,g)=>n+g.index.count,0);
  const batch = new THREE.BatchedMesh(links.length,vertices,indices,material);
  batch.name = name;
  batch.frustumCulled = false; // BatchedMesh culls each moving display separately.
  batch.castShadow = batch.receiveShadow = true;
  for (const [kind,g] of shapes) {
    shapes.set(kind,batch.addGeometry(g));
    g.dispose();
  }
  for (const link of links) link.instance = batch.addInstance(shapes.get(link.kind));
  batch.userData.displays = links;
  scene.add(batch);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3();
  return (pos,rot) => {
    for (const {id,k,kind,instance} of links) {
      const a = 3*k, b = 4*k;
      p.set(pos[a],pos[a+2],-pos[a+1]);
      q.set(rot[b],rot[b+2],-rot[b+1],rot[b+3]);
      batch.setMatrixAt(instance,m.makeRotationFromQuaternion(q).setPosition(p));
      onPose(kind,id,p,q);
    }
  };
}
