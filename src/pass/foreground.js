import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import mossUrl from './maps/rock_moss_set_02.glb?url';
import fernUrl from './maps/fern_02.glb?url';
import mossColor from './maps/moss.webp';
import mossNormal from './maps/moss-normal.webp';
import fernColor from './maps/fern.webp';
import fernNormal from './maps/fern-normal.webp';
import paving from './maps/cobbles.webp';
import pavingNormal from './maps/cobbles-normal.webp';
import pavingSurface from './maps/cobbles-arh.webp';

export async function loadForeground(){
  const loader=new T.TextureLoader(), gltf=new GLTFLoader();
  async function texture(url,color=false,ground=false){
    const map=await loader.loadAsync(url);
    if(color)map.colorSpace=T.SRGBColorSpace;
    map.flipY=ground;
    if(ground)map.wrapS=map.wrapT=T.RepeatWrapping;
    map.anisotropy=ground?12:4;
    return map;
  }
  const [rocks,plants,stone,stoneN,leaf,leafN,map,normalMap,surface]=await Promise.all([
    gltf.loadAsync(mossUrl),gltf.loadAsync(fernUrl),texture(mossColor,true),texture(mossNormal),
    texture(fernColor,true),texture(fernNormal),texture(paving,true,true),
    texture(pavingNormal,false,true),texture(pavingSurface,false,true)
  ]);
  const rock=new T.MeshStandardMaterial({map:stone,normalMap:stoneN,roughness:.91});
  rock.color.setRGB(1.14,1.14,1.21);
  rock.normalScale.setScalar(.77);
  rock.emissiveMap=stone;
  rock.emissive.setRGB(.17,.18,.21);
  const fern=new T.MeshStandardMaterial({map:leaf,normalMap:leafN,side:T.DoubleSide,
    roughness:.78,alphaTest:.38,alphaToCoverage:true});
  fern.color.setRGB(1.14,1.15,1.02);
  fern.normalScale.setScalar(.6);
  return {rocks:rocks.scene.children,plants:plants.scene.children,rock,fern,map,normalMap,surface};
}

// Distribute the scans in pockets. All instances of a shape share its geometry and atlas.
export function verge(scene,assets,center,level,time){
  const {rocks,plants,rock,fern}=assets;
  fern.onBeforeCompile=shader=>{
    shader.uniforms.windTime=time;
    shader.vertexShader='uniform float windTime;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float flex=max(position.y,0.);
      transformed.x+=flex*flex*.13*sin(instanceMatrix[3].z*1.7+position.x*3.+windTime*2.);
    `);
    // Thin fronds transmit some of the warm backlight even under the arch.
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      outgoingLight+=diffuseColor.rgb*vec3(.25,.23,.095)*(.6+.4*abs(normal.y));
      #include <opaque_fragment>
    `);
  };
  const dummy=new T.Object3D();
  function plantGroup(name,models,mat,layout){
    models.forEach(({geometry},index)=>{
      const rows=layout.filter(r=>r[0]===index);
      if(!rows.length)return;
      const mesh=new T.InstancedMesh(geometry,mat,rows.length);
      mesh.name=name+'-'+index;
      rows.forEach(([,offset,d,y,s,angle,stretch=1],i)=>{
        dummy.position.set(center(d)+offset,level(d)+y,-d);
        dummy.rotation.set(0,angle,0);
        dummy.scale.set(s,s*stretch,s);
        dummy.updateMatrix();
        mesh.setMatrixAt(i,dummy.matrix);
      });
      mesh.castShadow=mat===rock;mesh.receiveShadow=true;
      mesh.computeBoundingSphere();
      scene.add(mesh);
    });
  }
  // [shape, lateral offset, distance along trail, footing, scale, yaw, vertical scale]
  plantGroup('moss',rocks,rock,[
    [3,-4.11,1.94,-.08,1.49,-.34,1.18],[2,-3.21,1.32,-.1,1.02,1.05],
    [1,-3.28,3.43,-.12,1.38,-1.8,1.25],[0,-2.75,3.13,-.08,.64,.12],
    [2,-3.68,5.19,-.19,1.68,.48,1.13],[0,-2.96,5.92,-.14,.96,-.62],
    [3,-3.83,8.36,-.16,1.21,1.05],[1,-3.54,9.95,-.15,1.36,.5],
    [2,-4.09,12.44,-.24,1.61,-.3],[0,-2.89,11.87,-.08,.58,2.6],
    [1,-3.34,-1.39,-.13,1.22,.1],[3,-3.69,-2.43,-.12,1.07,-.8],
    [0,-2.8,-2.82,-.085,.67,.65],[2,-3.19,-4.15,-.1,1.04,2.3],
    [2,3.72,-3.71,-.15,1.29,.65],[3,4.91,-3.09,-.13,.89,-.6],
    [0,2.97,-3.03,-.07,.67,2.11],[1,3.76,-1.93,-.17,1.14,.72],
    [2,3.46,.86,-.13,.85,2.6],[0,2.73,1.28,-.09,.54,.4],
    [1,2.72,5.06,-.12,.64,1.32],[0,2.69,7.24,-.09,.55,.31],
    [2,2.79,12.14,-.06,.45,-1.69],[0,-3.02,14.08,-.1,.88,-.2]
  ]);
  const clumps=[
    [0,-2.32,-2.13,.002,2.08,-1.04],[1,-2.37,-3.06,.01,1.78,2.32],
    [0,-2.44,-1.21,.002,1.55,.75],[2,-2.31,-1.73,.01,1.49,.29],
    [0,-2.76,.73,.01,1.7,2.7],[1,-2.6,2.51,.02,1.42,-1.16],
    [0,3.11,-3.36,.002,1.63,1.51],[1,2.7,-3.7,.01,1.48,.49],
    [0,2.93,-2.21,.002,1.58,-1.86],[2,2.38,-2.7,.01,1.15,.39]
  ];
  for(let i=0;i<42;i++){
    const d=-5+i*.49+.29*Math.sin(3*i);
    const s=i%3===0?1:-1;
    clumps.push([i%4,s*(2.39+.23*Math.sin(17*i)),d,.006,.84+.43*Math.cos(i*7.1),i*2.4]);
  }
  plantGroup('fern',plants,fern,clumps);
}

// Heights and normals use the same scale and orientation. A finer mesh near
// the camera carries the worn crowns of the stones without moving the walker.
export function pave(scene,assets,center,level,skyMap){
  const {map,normalMap,surface}=assets;
  const mat=new T.MeshStandardMaterial({map,normalMap,roughnessMap:surface,vertexColors:true});
  mat.normalScale.setScalar(.7);
  mat.onBeforeCompile=shader=>{
    shader.uniforms.skyMap={value:skyMap};
    shader.fragmentShader='uniform sampler2D skyMap;\n'+shader.fragmentShader
      .replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        vec2 p=vMapUv*3.85;
        float height=texture2D(roughnessMap,vMapUv).b;
        float rut=abs(abs(p.x+.12*sin(p.y*2.))-.88);
        float bed=.34+.16*sin(2.3*p.y+sin(5.*p.x))+.10*sin(7.*p.x+4.3*p.y)
          +.105*cos(p.y*1.07-3.4*p.x)-.14*smoothstep(2.,11.,p.y);
        float puddle=(1.-smoothstep(.0,.086,height+rut*.55-bed))*(1.-smoothstep(.24,.63,rut));
        float damp=1.-smoothstep(.19,.73,height+rut*.34);
        diffuseColor.rgb*=mix(.58,1.28,smoothstep(.12,.59,height))*(1.-.3*damp);
        roughnessFactor=mix(clamp(roughnessFactor,.46,.95),.24,puddle);
      `)
      .replace('#include <normal_fragment_maps>',`
        #include <normal_fragment_maps>
        normal=normalize(mix(normal,normalize(mat3(viewMatrix)*vec3(0.,1.,-.14)),puddle*.97));
      `)
      .replace('#include <opaque_fragment>',`
        vec3 ray=reflect(-normalize(vViewPosition),normal)*mat3(viewMatrix);
        vec2 st=vec2(.695+atan(ray.x,-ray.z)*.159155,.5+asin(clamp(ray.y,-1.,1.))*.31831);
        vec3 reflected=vec3(.14,.235,.35)+min(vec3(1.4),texture2D(skyMap,st).rgb*.24);
        float fresnel=pow(1.-max(0.,dot(normal,normalize(vViewPosition))),4.);
        // Broken light under the arch, opening onto the unshaded descent.
        float cover=smoothstep(-1.7,1.25,-p.y+.26*p.x+.35*sin(p.x*3.+p.y));
        outgoingLight*=mix(.73,.16,cover);
        reflected*=1.-.38*cover;
        outgoingLight=mix(outgoingLight,reflected,puddle*(.13+.54*fresnel));
        #include <opaque_fragment>
      `);
  };
  const canvas=document.createElement('canvas');
  const n=canvas.width=canvas.height=512,ctx=canvas.getContext('2d');
  ctx.drawImage(surface.image,0,0,n,n);
  const data=ctx.getImageData(0,0,n,n).data;
  const positions=[],colors=[],uv=[],indices=[],width=112;
  let row=0;
  for(let step=0;step<=1400;step+=step<640?1:4,row++){
    const d=step*.05-16;
    for(let i=0;i<=width;i++){
      const x=6.3*(i/width-.5),u=x/3.85,v=d/3.85;
      const h=data[4*((Math.floor((1-v)*n)&511)*n+(Math.floor(u*n)&511))+2]/255;
      const rut=Math.exp(-Math.pow((Math.abs(x)-.88)/.26,2));
      const y=(h-.5)*.046-.018*rut-.004*Math.abs(x);
      const shoulder=T.MathUtils.smoothstep(Math.abs(x)+.12*Math.sin(3*d),1.41,2.59);
      const tint=(.83+.12*Math.sin(x*2.3+d)*Math.cos(2.1*d)+.07*Math.sin(d*.46))*(1-.55*shoulder);
      positions.push(center(d)+x,level(d)+y,-d);uv.push(u,v);
      colors.push(tint*1.13,tint,tint*(1-.38*shoulder));
      if(i&&row){
        const j=row*(width+1)+i,k=j-width-1;
        indices.push(k-1,k,j,k-1,j,j-1);
      }
    }
  }
  const geometry=new T.BufferGeometry();
  for(const [key,array,size] of [['position',positions,3],['color',colors,3],['uv',uv,2]])
    geometry.setAttribute(key,new T.Float32BufferAttribute(array,size));
  geometry.setIndex(indices);geometry.computeVertexNormals();
  const mesh=new T.Mesh(geometry,mat);
  mesh.receiveShadow=true;mesh.name='road';scene.add(mesh);
}
