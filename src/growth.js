import * as T from 'three';

// A cupped blade, rooted at the origin and opening towards +Z.
function blade() {
  const positions = [], colors = [], indices = [];
  for (let j = 0; j <= 10; j++) {
    const t = j / 10, width = Math.sin(Math.PI * t) ** 0.75;
    for (let i = 0; i <= 6; i++) {
      const u = i / 3 - 1, k = j * 7 + i;
      positions.push(u * width * .33, .26*t*t + width*(.13*u*u + (i === 3 ? .035 : 0)), t);
      const rim = Math.abs(u) ** 6, light = .32 + .63*t + .25*rim;
      colors.push(light + .26, light*light, light*.96);
      if (i && j) indices.push(k-8,k-1,k,k-8,k,k-7);
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function createGrowth(scene, world, fx, camera) {
  const beds = [], pose = new T.Object3D(), tint = new T.Color();
  let age = 0, fading = 0, anchor = null;
  function batch(geo, count, name, vertexColors = false) {
    const mesh = new T.InstancedMesh(geo,new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors}),count);
    mesh.name = name;
    mesh.frustumCulled = false;
    mesh.visible = false;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    scene.add(mesh);
    return mesh;
  }
  const petals = batch(blade(), 40*32, 'GrowthPetals', true);
  const stems = batch(new T.CylinderGeometry(.055,.105,1,7),40,'GrowthStems');
  const hearts = batch(new T.SphereGeometry(1,10,6),40,'GrowthHearts');
  const batches = [petals, stems, hearts];
  function put(mesh,x,y,z,yaw,pitch,w,h,l,color) {
    pose.position.set(x,y,z);
    pose.rotation.set(pitch,yaw,0,'YXZ');
    pose.scale.set(w,h,l);
    pose.updateMatrix();
    mesh.setMatrixAt(mesh.count,pose.matrix);
    mesh.setColorAt(mesh.count++,tint.setHex(color));
  }
  function clear() {
    anchor = null;
    age = fading = beds.length = 0;
    for (const m of batches) m.visible = false;
  }
  function update(dt, target, radius) {
    if (target && (!anchor || fading || Math.hypot(target.x-anchor.x,target.z-anchor.z)>2.4)) {
      clear();
      anchor = {x:target.x,z:target.z};
      for (let i=0;i<40;i++) {
        const a = i*2.39996, r = i ? 2.9 + i*.198 : 0;
        const x = anchor.x + Math.cos(a)*r, z = anchor.z + Math.sin(a)*r;
        beds.push({x,z,y:world.ground(x,z)-.12,r,a,size:i ? .17+.16*Math.sin(i*13)**2 : .32, t:0});
      }
    }
    if (!anchor) return;
    age += dt;
    if (!target) fading += dt;
    if (fading>2) return clear();
    for (const m of batches) m.count = 0;
    const ease = v => T.MathUtils.smoothstep(v,0,1);
    for (const b of beds) {
      if (!b.t && (!target || b.r>radius)) continue;
      const {x,y,z,a,r} = b;
      const before = b.t;
      b.t += dt;
      const distance = Math.hypot(x-camera.position.x,z-camera.position.z);
      const clearance = r ? ease((distance-1.6)/2.8) : .28+.72*ease((distance-1)/5);
      const s = b.size * clearance * ease(b.t/.48) * (1-ease((fading-.85-r*.04)/.65));
      if (!s) continue;
      const h = s*(1.15+.18*Math.sin(a)), top = y+h;
      put(stems,x,y+h/2,z,0,0,s,h,s,0x438534);
      for (let layer=0;layer<3;layer++) {
        const n = [7,14,10][layer], leaf = layer===0;
        const open = ease((b.t-.21-layer*.13)/.56);
        for (let i=0;i<n;i++) {
          const yaw = a+i*2*Math.PI/n+layer*.32;
          const pitch = leaf ? -.23+.18*Math.sin(i*7) : -1.28+open*(layer===1?1.37:.92)+.045*Math.sin(age*3+yaw);
          const len = s*(leaf?1.29:layer===1?1:.74);
          put(petals,x,leaf?y+h*.28:top,z,yaw,pitch,len,len,len,
            leaf ? (i%2?0x70de44:0x27ac69) : layer===1 ? (i%2?0xff699e:0xff91bd) : 0xffeed6);
        }
      }
      put(hearts,x,top+.12*s,z,0,0,.27*s,.24*s,.27*s,0xffda48);
      if (before<.74 && b.t>=.74) {
        for (let i=0;i<(r?5:64);i++) {
          const angle = i*2.4, speed = s*(1+Math.random()*2);
          fx.spawn({kind:4,x,y:top,z,vx:Math.cos(angle)*speed,vz:Math.sin(angle)*speed,vy:2+Math.random()*5,
            grav:-5,drag:.6,life:1.8,size:[.23,.08],spin:angle%9,rot:angle,colour:i%2?[1,.55,.72]:[1,.9,.37]});
        }
      }
    }
    for (const m of batches) {
      m.visible = m.count>0;
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
  }
  return {update,clear};
}

// Each cell belongs to one metre-wide strip. Visit it once as the front passes.
export function createRestoration(scene, world, fire, ruin, fx) {
  const S = world.state, size = S.N*S.cell;
  const centre = new T.Vector3(), strips = [];
  const geometry = new T.BufferGeometry(), segments = 240;
  const vertices = new T.BufferAttribute(new Float32Array(segments*3*3),3);
  const colors = [], indices = [];
  for(let i=0;i<segments;i++) {
    colors.push(0,0,0, .55,1,.42, 0,0,0);
    const k = i*3, n = (k+3)%(segments*3);
    for(let j=0;j<2;j++) indices.push(k+j,n+j,k+j+1,n+j,n+j+1,k+j+1);
  }
  geometry.setIndex(indices);
  geometry.setAttribute('position', vertices);
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  const wave = new T.Mesh(geometry,new T.MeshBasicMaterial({
    vertexColors:true, transparent:true, blending:T.AdditiveBlending, depthWrite:false, side:T.DoubleSide
  }));
  wave.name='RestorationFront';
  wave.visible=wave.frustumCulled=false;
  scene.add(wave);
  let age=0, reach=0, cursor=0, radius=0;
  function clear() {
    wave.visible=false;
    strips.length=age=cursor=radius=0;
  }
  function begin(feet) {
    if(wave.visible) return;
    centre.set(feet.x,world.ground(feet.x,feet.z),feet.z);
    const dx=centre.x-S.x0, dz=centre.z-S.z0;
    reach=Math.ceil(Math.hypot(Math.max(dx,size-dx),Math.max(dz,size-dz)))+1;
    for(let k=0;k<S.N*S.N;k++) {
      const r=Math.floor(Math.hypot((k%S.N+.5)*S.cell-dx,(Math.floor(k/S.N)+.5)*S.cell-dz));
      (strips[r]??=[]).push(k);
    }
    wave.visible=true;
  }
  function update(dt) {
    if(!wave.visible) return;
    age+=dt;
    const t=Math.min(1,age/4.5);
    radius=reach*(.18*t+.82*t*t);
    while(cursor<Math.floor(radius)) {
      const strip=strips[cursor++];
      if(strip) for(const k of strip) fire.reviveCell(k);
    }
    S.touch();
    for(const tree of world.trees) {
      if(!tree || !(tree.burnt||tree.burning||tree.frost||tree.warm)) continue;
      if(t<1 && Math.hypot(tree.x-centre.x,tree.z-centre.z)>radius) continue;
      tree.burnt=tree.frost=tree.burning=tree.warm=0;
      world.treeChanged(tree);
    }
    if(t===1) {
      // Foundations and welds must be restored together, after filling craters.
      world.unbare(0);
      world.unboil?.();
      ruin?.reset();
      clear();
      return;
    }
    for(let i=0;i<segments;i++) {
      const a=i*Math.PI*2/segments, dx=Math.cos(a), dz=Math.sin(a);
      for(let j=0;j<3;j++) {
        const r=Math.max(0,radius+(j===0?-5:j===1?0:1.2));
        const x=centre.x+r*dx, z=centre.z+r*dz;
        const y=Math.max(world.water,world.ground(x,z));
        vertices.setXYZ(i*3+j,x,y+(j===1 ? .65 : .12),z);
        if(j===1 && Math.random()<dt*1.5) fx.spawn({kind:5,x,y:y+.3,z,
          vx:dx,vy:4+Math.random()*6,vz:dz,life:.8,size:[.075,.015],colour:[.65,1,.36],rot:32});
      }
    }
    vertices.needsUpdate=true;
  }
  return {begin,clear,update,centre,get active(){return wave.visible},get radius(){return radius}};
}
