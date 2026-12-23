import * as T from 'three';
import {Batch,frame,range,shade,rand} from '../pass/masonry.js';
import {noise} from '../pass/valley.js';
import {pastureShader,groundLighting} from './daylight.js';
import {plotShader} from './pastures.js';
import {morningSun} from '../pass/light.js';
import {soil,center,bank,bedWidth,across,along,span,crown,halfDeck,bridgePoint as point,stream,
  bridgeX,bridgeD,c,s,laneDistance,yardWear,waystone} from './land.js';

const {abs,cos,sin,PI}=Math;
const {smoothstep:step}=T.MathUtils;
// The ground and the plants sample the same irregular wheel tracks and banks.
export function cover(x,d){
  const a=abs(x-center(d)+.085*sin(1.3*d)+.14*(noise(x*3,d*3)-.5));
  const worn=abs(a-(.67+.068*cos(d*.57)));
  const track=step(worn,.28,.56)*(.68+.32*step(a,.9,1.55));
  const shore=step(bank(x,d)-bedWidth(x),.23,1.24);
  const clear=abs(along(x,d))<span+.14 && abs(across(x,d))<halfDeck+.1;
  return clear?0:track*shore;
}

// Bake the small stones once. The dark lee of each pebble is aligned with
// the morning sun in world XZ. Mipmaps carry the fine gravel into the bend.
function gravelMap(){
  const n=1024,data=new Uint8Array(n*n);
  let seed=51341;
  const next=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  for(let i=0;i<data.length;i++)data[i]=106+next()*43;
  for(let i=0;i<13200;i++){
    const x=next()*n,z=next()*n,r=1.15+6.3*next()**4;
    const a=next()*PI,ax=cos(a),az=sin(a),ratio=.54+.44*next(),tone=98+next()*86;
    const size=Math.ceil(1.9*r);
    for(let j=-size;j<=size;j++)for(let k=-size;k<=size;k++){
      const u=(k+Math.floor(x)-x)/r,v=(j+Math.floor(z)-z)/r;
      const along=u*ax+v*az,across=(v*ax-u*az)/ratio;
      const d=along*along+across*across+.16*across*along*along;
      const p=((Math.floor(x)+k)&(n-1))+n*((Math.floor(z)+j)&(n-1));
      const lit=u*morningSun.x+v*morningSun.z;
      if(d<1)data[p]=T.MathUtils.clamp(tone+105*lit+next()*19,25,255);
      else if(d+1.18*lit<1.26)data[p]*=.46;
    }
  }
  const map=new T.DataTexture(data,n,n,T.RedFormat);
  map.wrapS=map.wrapT=T.RepeatWrapping;map.generateMipmaps=true;
  map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter;
  map.anisotropy=8;map.needsUpdate=true;
  return map;
}

// Top-down thatch over the existing terrain. Bake an irregular fan of
// curved leaves per root, wrapping individual strokes across the tile edges.
// The mip chain integrates the thin tips before they fall below one pixel.
function meadowMap(){
  const n=1024,data=new Uint8Array(n*n);
  let seed=765431;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  data.fill(103);
  for(let i=0;i<21400;i++){
    const x=n*random(),y=n*random(),angle=random()*6.28,shade=74+random()*77;
    for(let j=0;j<11;j++){
      const a=angle+(random()-.5)*3.3,l=6+random()*18,w=1+random()*1.4;
      const dx=cos(a),dy=sin(a),curl=(random()-.5)*.95,tone=shade+random()*71;
      const X=x+random()*7,Y=y+random()*7;
      for(let k=0;k<l;k++){
        const t=k/l,u=k*(dx-t*curl*dy)+t*t*5,v=k*(dy+t*curl*dx);
        const lit=tone*(.49+.81*t);
        for(let s=0;s<w*(1.-t*t);s++){
          const idx=(Math.floor(X+u-s*dy)&1023)+n*(Math.floor(Y+v+s*dx)&1023);
          data[idx]=Math.min(255,lit);
        }
      }
    }
  }
  const map=new T.DataTexture(data,n,n,T.RedFormat);
  map.wrapS=map.wrapT=T.RepeatWrapping;map.generateMipmaps=true;
  map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter;
  map.anisotropy=8;map.needsUpdate=true;
  return map;
}

const noiseShader=`
float hash2(vec2 p){
  vec3 q=fract(p.xyx*vec3(.1031,.103,.0973));q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
float patchValue(vec2 p){
  vec2 a=floor(p),b=fract(p);b=b*b*(3.-2.*b);
  return mix(mix(hash2(a),hash2(a+vec2(1,0)),b.x),mix(hash2(a+vec2(0,1)),hash2(a+1.),b.x),b.y);
}`;
// Evaluate the same pigment at a grass root and on the ground beneath.
// Neither the camera nor the wind moves a boundary between wet and dry turf.
export const swardShader=noiseShader+plotShader+`
vec3 swardAt(vec3 land,float a,out vec2 bend,out vec2 q,out float sweep){
  vec2 p=land.xz;
  bend=vec2(patchValue(p*.021+3.4),patchValue(p*.034-7.5))-.5;
  q=mat2(.862,.507,-.507,.862)*p+6.3*bend;
  sweep=patchValue(q*vec2(.038,.166)+vec2(.11,.41)*a);
  float ripeness=.43*patchValue(q*.019+bend*.33)+.35*a+.22*sweep;
  ripeness+=.14*smoothstep(.5,8.5,land.y)-.086;
  vec3 grass=mix(vec3(.044,.104,.034),vec3(.158,.225,.054),smoothstep(.16,.58,ripeness));
  return mix(grass,vec3(.348,.311,.092),smoothstep(.46,.87,ripeness));
}`;
const pattern=swardShader+`
float field(vec2 p){
  float value=patchValue(p);
  vec2 width=fwidth(p);
  return mix(value,.5,smoothstep(.45,1.6,max(width.x,width.y)));
}`;
function landMaterial(mats,pasture,streamGravel,assets,parcels){
  const mat=new T.MeshLambertMaterial({side:T.DoubleSide});
  const gravel=gravelMap(),thatch=meadowMap();
  mat.onBeforeCompile=sh=>{
    sh.uniforms.roughRock={value:mats.cliff.map};
    sh.uniforms.soilNormal={value:mats.cliff.normalMap};
    sh.uniforms.gravel={value:gravel};
    sh.uniforms.thatch={value:thatch};
    sh.uniforms.streamGravel={value:streamGravel};
    sh.uniforms.flags={value:assets.map};
    sh.uniforms.flagNormal={value:assets.normalMap};
    sh.uniforms.flagSurface={value:assets.surface};
    sh.uniforms.marker={value:new T.Vector2(waystone.x,-waystone.d)};
    sh.uniforms.pasture=pasture;
    sh.uniforms.parcels=parcels;
    sh.vertexShader='attribute vec3 trail; attribute vec2 laneInfo; varying vec2 farm; varying vec3 land,strip;\n'+sh.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      land=position;strip=trail;farm=laneInfo;
    `);
    sh.fragmentShader='uniform sampler2D roughRock,soilNormal,gravel,thatch,streamGravel,flags,flagNormal,flagSurface; uniform vec2 marker; varying vec2 farm; varying vec3 land,strip;\n'+pastureShader+pattern+'\n'+sh.fragmentShader.replace('#include <color_fragment>',`
      vec2 p=land.xz;
      float dist=distance(cameraPosition,land);
      float a=field(p*.055+4.1),b=field(p*vec2(.16,.43)+a*1.1),h=field(p*.51+.23*b);
      float g=field(p*vec2(1.8,4.7)+h*2.);
      float mineral=dot(texture2D(roughRock,p*.43+.03*h).rgb,vec3(.31,.58,.11));
      float grain=dot(texture2D(roughRock,p*.113).rgb,vec3(.31,.58,.11));
      float tufts=.38*a+.32*b+.17*h+.13*g;
      vec3 grass=mix(vec3(.048,.079,.023),vec3(.327,.279,.063),smoothstep(.27,.71,tufts));
      grass=mix(grass,vec3(.29,.345,.092),smoothstep(.48,.82,h)*.49);
      grass*=.64+.43*h+.28*g+min(.41,grain*.87);
      grass*=mix(.6,.92,smoothstep(3.,27.,dist));
      float band=field(vec2(p.x*.046,p.y*.105)+vec2(.6,.26)*a);
      grass*=mix(vec3(.66,.78,.65),vec3(1.14,1.07,.89),smoothstep(.34,.68,band));
      // The meadow continues between the three-dimensional clumps. Broad
      // bands of seed heads follow the contours and break around damp hollows.
      vec2 bend,q;
      float sweep;
      vec3 sward=swardAt(land,a,bend,q,sweep);
      float drift=field(q*vec2(.17,.68)+vec2(.27,.84)*sweep);
      float fibre=texture2D(thatch,p/13.7+bend*.064).r;
      float loose=texture2D(thatch,mat2(.6,.8,-.8,.6)*p/6.39).r;
      float fleck=field(q*vec2(.62,1.83)+.47*vec2(h,b));
      float seed=smoothstep(.56,.84,.31*b+.39*drift+.30*fleck);
      sward=mix(sward,vec3(.52,.418,.145),seed*.39);
      // Swaths bend around the folds of the hill. Integrate narrow rows
      // into the colour of the stubble before they become subpixel.
      vec3 plots=fieldUse(p,h);
      float east=smoothstep(-22.,17.,p.x);
      float across=.84*p.x+mix(-.54,.54,east)*p.y+.56*land.y+1.64*bend.x;
      float rows=across*2.43+.57*b+.35*h;
      float cut=.5+.5*sin(rows)*(1.-smoothstep(1.6,5.,fwidth(rows)));
      float heads=field(vec2(across*1.4,q.y*.37)+.44*vec2(h,drift));
      sward=fieldColor(sward,plots,a,heads,cut);
      // Alternating sunlit seed heads and the darker furrows between them.
      float furrow=(1.51*p.x+.64*p.y+.39*land.y+.51*bend.y)*5.4;
      float gleam=(1.-smoothstep(1.3,4.8,fwidth(furrow)))*sin(furrow+.7*h);
      sward*=1.+plots.r*(.14*gleam+.45*(heads-.5)+.26*(fleck-.5));
      sward*=1.02+.14*(sweep-.5)+.26*(drift-.5)+.21*(h-.5)+.24*(g-.5)+.27*(fleck-.5);
      sward*=.89+.22*field(q*vec2(.39,.23)+bend*2.6);
      sward*=clamp(1.+1.24*(fibre-.55)+.68*(loose-.55),.51,1.58);
      grass=mix(grass,sward,smoothstep(12.,37.,dist));
      float chips=texture2D(gravel,p*.283).r;
      float fines=texture2D(gravel,p*.615).r;
      float crumble=(field(p*9.+h*4.)-.5)*(1.-smoothstep(10.,32.,dist));
      float lane=abs(strip.x+.135*(h-.5)+.09*(g-.5)+.15*(grain-.2)+.11*crumble);
      lane+=smoothstep(24.,90.,dist)*(.29*(b-.5)+.34*(drift-.5)+.22*(fleck-.5));
      float rut=abs(lane-.68-.064*sin(p.y*.57));
      float mark=1.-smoothstep(.195,.455,rut+.16*(g-.5)+.105*crumble+.17*(chips-.5));
      float dry=1.-smoothstep(.95,1.58,lane+.23*(b-.45));
      vec3 dirt=mix(vec3(.125,.083,.058),vec3(.44,.316,.218),.49*h+.51*g);
      dirt*=.48+min(.83,2.28*mineral)+.55*grain+.31*crumble;
      float shoulder=smoothstep(.12,.4,rut);
      float grit=clamp(1.+(chips-.5)*(1.53+.54*shoulder)+(fines-.5)*.84,.23,2.35);
      dirt*=grit*(1.-.18*(1.-smoothstep(.0,.17,rut)));
      grass*=mix(1.,grit*(.62+.57*g),1.-smoothstep(1.05,1.75,lane));
      float path=max(mark,dry*(.14+.29*g))*(1.-smoothstep(1.35,2.0,lane));
      float roadFar=smoothstep(21.,61.,dist);
      float wearLine=1.-smoothstep(.18,.52,rut+.1*(g-.5)+.06*(h-.5));
      float verge=smoothstep(.75,1.35,lane)*(1.-smoothstep(1.38,2.34,lane+.45*(b-.5)));
      grass=mix(grass,vec3(.248,.237,.078)*(.68+.64*drift),verge*roadFar*.48);
      dirt*=mix(vec3(1.),vec3(1.74,1.61,1.21)*(.84+.32*fleck),roadFar);
      path=mix(path,max(.93*wearLine,dry*(.19+.22*b+.12*drift)),roadFar);
      path*=smoothstep(.31,.84,strip.y)*smoothstep(4.75,6.1,abs(strip.z));
      path*=1.-smoothstep(299.,309.,-land.z);
      float sideLane=farm.x+.24*(h-.5)+.13*(g-.5)+.13*crumble;
      float wheel=abs(sideLane-.54-.07*sin(p.x*.54));
      float cart=1.-smoothstep(.14,.39,wheel+.12*(chips-.5));
      float apron=1.-smoothstep(.84,1.37,sideLane+.31*(b-.5));
      cart=mix(.29+.21*g+.55*cart,.92,smoothstep(18.,71.,dist))*apron;
      float yard=smoothstep(.11,.82,farm.y+.26*(h-.5)+.23*(g-.5)) * smoothstep(.01,.18,farm.y);
      path=max(path,max(cart,yard*(.75+.24*g)));
      dirt*=1.+.16*yard;
      vec3 ground=mix(grass,dirt,path);
      // Blend the worn crowns into the existing wheel ruts. The same
      // height sample that exposes the stones also shades their joints.
      float paving=0.;
      vec2 flagRelief=vec2(0.);
      vec2 rel=p-marker;
      if(abs(rel.y)<14. && abs(rel.x)<10.){
        vec2 q=vec2(strip.x*.955,-rel.y+.29*strip.x);
        float plinth=length(rel*vec2(.92,1.15));
        float reach=1.-smoothstep(6.,12.,abs(rel.y-2.)+2.9*(h-.5));
        float wear=1.-smoothstep(.89,1.76,lane+.38*(g-.5)+.54*(h-.5));
        vec2 uv=q*.234+.012*vec2(b,h);
        vec3 bed=texture2D(flagSurface,uv).rgb;
        float gritBed=bed.b+.17*(h-.5)+.09*(g-.5)+.055*(chips-.5);
        float stoneEdge=reach*wear;
        float soilMix=1.-smoothstep(.54,1.56,plinth+.28*(g-.5));
        float apron=1.-smoothstep(.45,.99,abs(rel.y-1.13+.39*rel.x)+.21*(h-.5));
        apron*=smoothstep(-.27,.46,rel.x)*(1.-smoothstep(2.25,3.8,rel.x));
        ground=mix(ground,dirt*vec3(.8,.79,.72),max(soilMix,apron*.83));
        stoneEdge=max(stoneEdge,apron*.7);
        paving=stoneEdge*smoothstep(.49,.68,gritBed+.28*stoneEdge);
        vec3 rock=texture2D(flags,uv).rgb*vec3(.98,.98,.97);
        float joints=smoothstep(.18,.53,bed.b);
        rock*=mix(.42,1.05,joints)*(.77+.35*h+.09*grit);
        rock=mix(rock,dirt,.32*(1.-joints)+.15*g);
        ground=mix(ground,rock,paving);
        ground*=1.-.49*(1.-smoothstep(.65,1.23,plinth+.12*g));
        flagRelief=(texture2D(flagNormal,uv).xy*2.-1.)*vec2(1.,-1.);
      }
      if(land.z < -275. && yard>.001){
        vec2 q=p+vec2(29.,294.);
        vec2 uv=mat2(.94,.34,-.34,.94)*q*.212+.019*vec2(b,g);
        float bed=texture2D(flagSurface,uv).b;
        float passage=1.-smoothstep(1.2,3.1,abs(q.y-.18*q.x)+.49*(a-.5));
        float wear=yard*(.46+.48*passage+.26*b);
        paving=yard*smoothstep(.52,.71,bed+.31*wear+.18*(h-.5)+.12*(g-.5));
        vec3 flag=texture2D(flags,uv).rgb*vec3(1.16,1.,.86)*(.55+.5*h+.24*grit);
        ground=mix(ground,mix(flag,dirt,.13+.34*(1.-wear)),paving);
        flagRelief=mat2(.94,.34,-.34,.94)*(texture2D(flagNormal,uv).xy*2.-1.);
      }
      vec3 shingle=mix(vec3(.071,.064,.057),vec3(.24,.19,.131),g)*(.31+3.1*mineral)*grit;
      float tidemark=(1.-smoothstep(.055,.36,land.y+.13*(g-.5)))*(1.-smoothstep(.42,.87,strip.y));
      vec3 damp=mix(texture2D(streamGravel,p*.243).rgb,texture2D(streamGravel,p*.671).rgb,.29);
      shingle=mix(shingle,damp*vec3(.57,.59,.56),tidemark);
      ground=mix(shingle,ground,smoothstep(.12,.88,strip.y+.27*crumble+.13*g));
      if(land.z < -309. && land.x > -108. && land.x < 4.){
        vec3 n=abs(normalize(cross(dFdx(land),dFdy(land))));
        vec2 uv=vec2(land.x+.61*land.z,land.y-.14*land.z);
        float steep=1.-smoothstep(.38,.93,n.y);
        float split=field(uv*vec2(.39,.087)+.68*field(uv*.49));
        float seam=field(uv*vec2(.13,.94)+.18*split);
        vec3 weights=pow(n,vec3(4.));
        weights/=max(.001,weights.x+weights.y+weights.z);
        vec3 tex=texture2D(roughRock,land.zy*.128).rgb*weights.x
          +texture2D(roughRock,land.xz*.128).rgb*weights.y+texture2D(roughRock,land.xy*.128).rgb*weights.z;
        vec3 rock=mix(vec3(.123,.151,.192),vec3(.29,.303,.354),split)*(.57+.76*seam);
        rock*=clamp(mix(vec3(dot(tex,vec3(.32,.5,.18))),tex,.29)*5.28,vec3(.31),vec3(1.76));
        rock*=mix(vec3(1.),vec3(.54,.64,.35),smoothstep(.53,.82,split-.19*steep+.17*seam));
        ground=mix(ground,rock,smoothstep(309.,314.,-land.z)*max(steep,smoothstep(6.,14.,land.y)*.82));
      }
      diffuseColor.rgb=ground*fieldLight(land);
    `).replace('#include <lights_fragment_begin>',groundLighting).replace('#include <normal_fragment_maps>',`
      // Break up the smooth wheel tracks with small sun-facing grain.
      // Fade subpixel relief before it can flicker in the distance.
      vec2 relief=texture2D(soilNormal,p*.85+.018*h).xy*2.-1.;
      float exposed=max(path,1.-smoothstep(.12,.94,strip.y));
      vec2 bumps=mix(relief*exposed,flagRelief*.82,paving);
      vec3 gritNormal=mat3(viewMatrix)*vec3(bumps.x,0.,bumps.y);
      normal=normalize(normal+gritNormal*.89*(1.-smoothstep(8.,26.,dist)));
    `).replace('#include <opaque_fragment>',`
      float mist=1.-exp(-.00166*max(0.,dist-38.)-.0011*max(0.,dist-218.));
      outgoingLight=mix(outgoingLight,vec3(.257,.353,.456),mist);
      #include <opaque_fragment>
    `);
  };
  return mat;
}
export function meadow(scene,mats,pasture,streamGravel,assets,parcels){
  const axis=(a,b)=>{
    const ar=[];
    for(let v=-720;v<a-32;v+=5)ar.push(v);
    for(let v=a-32;v<a;v+=1)ar.push(v);
    for(let i=0;i<=(b-a)*4;i++)ar.push(a+i/4);
    for(let v=b+1;v<b+33;v++)ar.push(v);
    for(let v=b+33;v<=770;v+=5)ar.push(v);
    return ar;
  };
  // Keep every original vertex over the baked stream bed. Only densify
  // the old coarse grid west of the water map and beyond the first walk.
  const extend=(grid,lo,hi)=>{
    const points=new Set(grid);
    for(let v=lo;v<=hi;v+=.5)points.add(v);
    return [...points].sort((a,b)=>a-b);
  };
  const xs=extend(axis(-39,39),-114,-39),ds=extend(axis(-16,109),109,382),n=xs.length,sz=n*ds.length;
  const pos=new Float32Array(3*sz),trail=new Float32Array(3*sz),laneInfo=new Float32Array(2*sz);
  const faces=new Uint32Array((n-1)*(ds.length-1)*6);
  let k=0;
  for(let j=0;j<ds.length;j++)for(let i=0;i<n;i++){
    const x=xs[i],d=ds[j],v=i+j*n;
    pos.set([x,soil(x,d),-d],v*3);
    trail.set([x-center(d),bank(x,d)-bedWidth(x),along(x,d)],v*3);
    laneInfo.set([laneDistance(x,d),yardWear(x,d)],v*2);
    if(i&&j){faces.set([v-n-1,v-n,v,v-n-1,v,v-1],k);k+=6}
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.BufferAttribute(pos,3));
  geo.setAttribute('trail',new T.BufferAttribute(trail,3));
  geo.setAttribute('laneInfo',new T.BufferAttribute(laneInfo,2));
  geo.setIndex(new T.BufferAttribute(faces,1));geo.computeVertexNormals();
  const grass=new T.Mesh(geo,landMaterial(mats,pasture,streamGravel,assets,parcels));grass.name='Plain';grass.receiveShadow=true;scene.add(grass);
}

// Follow the bridge, including both ramps. The wheel paths wear through
// the moss while silt from the banks collects at the foot of the parapets.
function wornDeck(mat){
  const setup=mat.onBeforeCompile;
  mat.onBeforeCompile=(sh,renderer)=>{
    setup(sh,renderer);
    sh.uniforms.bridgeAxes={value:new T.Vector4(bridgeX,-bridgeD,c,s)};
    sh.fragmentShader='uniform vec4 bridgeAxes;\n'+sh.fragmentShader.replace('#include <opaque_fragment>',`
      vec2 offset=localStonePos.xz-bridgeAxes.xy;
      float deckStation=dot(offset,vec2(bridgeAxes.w,-bridgeAxes.z));
      float u=abs(dot(offset,bridgeAxes.zw));
      float gritOnDeck=stain(localStonePos.xz*17.);
      float dust=.22*gritOnDeck+.32*stain(localStonePos.xz*4.)+.46*stain(localStonePos.xz*1.3);
      float rut=abs(u-.61-.048*sin(deckStation*1.3)+.24*(dust-.5));
      float worn=1.-smoothstep(.14,.36,rut+.13*(gritOnDeck-.5));
      float abutment=smoothstep(3.65,6.3,abs(deckStation)+1.12*(dust-.43));
      float verge=smoothstep(.95,1.76,u+.31*(dust-.5));
      vec3 lichen=vec3(.26,.35,.085);
      float mossCover=smoothstep(.49,.78,dust+.18*verge+.14*abutment-.37*worn);
      outgoingLight*=mix(vec3(1.),lichen,mossCover);
      outgoingLight*=.78+.53*worn-.23*verge;
      vec3 clay=mix(vec3(.064,.069,.021),vec3(.249,.162,.093),worn);
      float gravel=.46+.76*gritOnDeck+.73*stain(localStonePos.xz*47.);
      vec3 silt=clay*(.24+1.27*dust)*gravel*fieldLight(localStonePos);
      outgoingLight=mix(outgoingLight,silt,.87*abutment);
      #include <opaque_fragment>
    `);
  };
  return mat;
}

export function footbridge(scene,mats){
  const body=new Batch(3.6),stones=new Batch(2.15),road=new Batch(3.1);
  const p=(t,y,u)=>point(u,y,t);
  const arch=t=>-.31+1.78*Math.sqrt(Math.max(0,1-(t/3.78)**2));
  const block=(m,a,b,lo,hi,l,r,col)=>{
    const base=(t,y,u)=>p(t,y,u);
    m.solid(base,[[a,lo(a)],[b,lo(b)],[b,hi(b)],[a,hi(a)]],r-l,col,(r+l)*.5);
  };
  for(let i=0;i<64;i++){
    const a=span*(i/32-1),b=span*((i+1)/32-1);
    block(body,a,b,arch,t=>crown(t)-.095,-halfDeck,halfDeck,0xa49b80);
    road.quad(p(a,crown(a),-halfDeck),p(a,crown(a),halfDeck),p(b,crown(b),halfDeck),p(b,crown(b),-halfDeck),0xdbc39d);
    for(const side of [-1,1]){
      const z=side*halfDeck;
      block(stones,a,b,t=>crown(t)-.14,t=>crown(t)+.008,z-.076,z+.076,0xcab992);
      const mid=side*(halfDeck-.13);
      block(body,a,b,t=>crown(t)-.02,t=>crown(t)+.555,mid-.14,mid+.14,0x71634a);
    }
  }
  for(let i=0;i<25;i++){
    const a=i*PI/25+.002,b=(i+1)*PI/25-.002;
    const q=(theta,dr)=>[cos(theta)*(3.78+dr),-.31+sin(theta)*(1.78+dr)];
    stones.solid(p,[q(a,-.035),q(b,-.035),q(b,i===12?.44:.33),q(a,i===12?.44:.33)],4.32,shade(0xc2b394,range(.71,1.07)));
  }
  for(const side of [-1,1]){
    const z=side*(halfDeck-.13);
    for(let i=0;i<20;i++){
      const a=-span+i*.65,b=a+.646;
      for(const [y,h,w,col] of [[0,.245,.33,0xa6997d],[.245,.24,.316,0xc4b498],[.485,.136,.4,0xedd9b3]]){
        const stone=shade(col,range(.69,1.16)),v=noise(a*2.1+side,y*10);
        const edge=.012+.018*v,top=y+h+(y>.48?.038*(v-.5):0);
        const plane=(u,h,t)=>p(t,crown(t)+h,z+u);
        // A narrow chamfer catches the low sun between individual blocks.
        const w2=w*.5+.014*(v-.5);
        stones.solid(plane,[[-w2,y],[w2,y],[w2,top-edge],[w2-edge,top],
          [-w2+edge,top],[-w2,top-edge]],b-a-.006,stone,(a+b)*.5);
      }
    }
    for(const a of [-6.39,-3.33,3.33,6.39]){
      const y=crown(a);
      stones.box(p,a,y-.27,z,.46,1.05,.45,0xb9a889);
      stones.box(p,a,y+.76,z,.54,.115,.54,0xdbc79d);
      stones.box(p,a,y+.86,z,.415,.07,.415,0xc3b595);
    }
  }
  body.mesh(mats.wall,scene).name='Bridge arch';
  stones.mesh(mats.carving,scene).name='Bridge coping';
  road.mesh(wornDeck(mats.ashlar),scene).name='Bridge deck';
}

export function bankStones(scene,assets,mats){
  const dummy=new T.Object3D();
  const plots=assets.rocks.map(()=>[]),pebbles=new Batch(1.9);
  const scatter=(x,d,r,h=1)=>{
    if(abs(along(x,d))<span+.45 && abs(across(x,d))<halfDeck+.21)return;
    if((r<.59 || abs(x)>30) && r<1.1){
      const y=soil(x,d)-.14*r,p=frame(x,y,d,rand()*Math.PI);
      const base=(a,b,k)=>p(a,b,k*.78);
      const tint=shade(0x978f7e,range(.51,1.32));
      if(bank(x,d)<bedWidth(x)+1.26){
        const tilt=.17*sin(x*4.7+d*1.9);
        const rounded=(a,b,k)=>base(a*(1+.1*sin(k*13+d)),b+tilt*a,k*(1+.11*sin(a*14+x)));
        pebbles.lathe(rounded,[[.63*r,-.54*r],[.83*r,-.16*r],[.78*r,.19*h*r],
          [.59*r,.395*h*r],[.31*r,.502*h*r],[.01*r,.54*h*r],[0,.54*h*r]],11,tint);
      }else pebbles.lathe(base,[[.58*r,-.43*r],[.79*r,.06*r],[.51*r,.43*h*r],[0,.57*h*r]],6,tint);
    }else plots[Math.floor(rand()*plots.length)].push([x,d,r,h]);
  };
  for(let i=0;i<1190;i++){
    const x=range(-54,54),sign=rand()<.5?-1:1;
    scatter(x,stream(x)+sign*(bedWidth(x)+range(-.85,1.21)),range(.13,.64),range(.6,1.13));
  }
  for(let i=0;i<125;i++){
    const d=range(-8,112),x=center(d)+range(1.9,22)*(i%2?1:-1);
    scatter(x,d,range(.16,.91));
  }
  for(const row of [[3.5,4.7,1.15],[4.4,4.6,.73],[-5,4,.92],[2.94,3.57,.46]])scatter(...row);
  pebbles.mesh(mats.cliff,scene,false).name='Bank stones';
  plots.forEach((rows,i)=>{
    const mesh=new T.InstancedMesh(assets.rocks[i].geometry,assets.rock,rows.length);
    rows.forEach(([x,d,r,h],j)=>{
      dummy.position.set(x,soil(x,d)-r*.105,-d);
      dummy.rotation.set(range(-.16,.16),rand()*6.28,range(-.18,.18));dummy.scale.set(r,r*h,r);
      dummy.updateMatrix();mesh.setMatrixAt(j,dummy.matrix);
    });
    mesh.receiveShadow=mesh.castShadow=true;mesh.name='Mossy stones';scene.add(mesh);
  });
  const grit=new Batch(.42);
  for(let i=0;i<3000;i++){
    const d=range(-6,106),x=center(d)+range(-1.63,1.63);
    if(abs(along(x,d))<span || bank(x,d)<bedWidth(x)+.8)continue;
    const r=range(.009,.051),p=frame(x,soil(x,d)-.008,d,rand()*PI);
    grit.lathe(p,[[r,0],[r*.76,r*.42],[.01,r*.65]],5,shade(0xb5a38a,range(.43,1.29)));
  }
  grit.mesh(mats.carving,scene,false);
}
