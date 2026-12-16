import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { ShaderMaterial, Color } from 'three';

function crystalMaterial(tint, time, pulse, glow) {
  return new ShaderMaterial({
    uniforms: { tint: {value:tint}, time, pulse, glow },
    vertexShader: `
      varying vec3 local, eye, face;
      void main(){
        local = position / vec3(.06,.129,.06);
        vec4 p = modelViewMatrix * vec4(position,1.);
        eye = -p.xyz;
        face = normalMatrix * normal;
        gl_Position = projectionMatrix*p;
      }`,
    fragmentShader: `
      varying vec3 local, eye, face;
      uniform float time, pulse;
      uniform vec3 tint, glow;
      void main(){
        vec3 n=normalize(face), v=normalize(eye);
        float rim=pow(1.-abs(dot(n,v)),2.);
        vec3 ray=refract(-v,n,.68);
        vec3 p=local+ray*.35;
        float veins=pow(abs(sin(dot(p,vec3(5.,7.,3.))+sin(p.z*6.+time*.6))),12.);
        float core=exp(-5.*dot(p.xy,p.xy));
        float shine=pow(max(0.,dot(reflect(-v,n),normalize(vec3(.5,.7,.5)))),16.);
        vec3 col=mix(vec3(.095,.04,.42),tint,.35+.36*abs(n.y)+.2*veins);
        col=mix(col,glow,.34*pulse);
        col+=vec3(.48,.81,1.)*(.82*core+.56*rim+.19*veins+shine+.2*pulse);
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`
  });
}

let asset;
// The exported grip is at zero and the crystal pivot is 1.098 m above it.
export function mountVesper(parent, heart, scale, keep = [], glow = {value:new Color('#a3deff')}) {
  const time = {value:0}, pulse = {value:0};
  const fallback = parent.children.filter(o => !keep.includes(o));
  let prism, band, shards, drops;
  asset ??= new GLTFLoader().loadAsync('/staff/vesper.glb').then(({scene}) => {
    const materials = new Set();
    scene.traverse(o => { if (o.isMesh) materials.add(o.material); });
    for (const m of materials) {
      if (m.metalness > .5) {
        m.metalness = .32;
        m.emissive.copy(m.color).multiplyScalar(.18);
      }
    }
    return scene;
  });
  asset.then(source => {
    const model = source.clone();
    model.name = 'Vesper';
    model.scale.setScalar(scale);
    model.position.copy(heart).y -= 1.098 * scale;
    prism = model.getObjectByName('Prism');
    prism.traverse(o => {
      if (o.isMesh) o.material = crystalMaterial(o.material.color, time, pulse, glow);
    });
    band = model.getObjectByName('Ecliptic');
    shards = model.getObjectByName('Splinters');
    drops = ['DropL','DropR'].map(name => model.getObjectByName(name));
    parent.add(model);
    for (const o of fallback) o.visible = false;
  }).catch(error => console.warn('Vesper 加载失败，保留原法杖', error));
  return (t, lift, swing, charge) => {
    if (!prism) return;
    time.value = t;
    pulse.value = Math.max(0, Math.min(1, charge));
    prism.position.y = 1.098 + lift / scale;
    prism.rotation.y = t * .7;
    prism.scale.setScalar(1 + Math.min(.1, charge * .08));
    band.rotation.y = Math.sin(t * .84) * .23;
    shards.position.y = prism.position.y + .008 * Math.sin(t * 2);
    shards.rotation.y = .16 * Math.cos(t);
    drops.forEach((o,i) => {
      const angle = swing + .07 * Math.sin(t * 2.3 + i);
      o.rotation.z = i ? Math.max(-.23, angle) : Math.min(.16, angle);
      o.rotation.x = .09 * Math.cos(t * 1.6 + i);
    });
  };
}
