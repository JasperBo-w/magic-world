import * as THREE from 'three';

// A hit is anchored in world space. Ink, hot edges and splinters share one
// mesh per contact, driven by real time even after the last punch freezes FX.
export function createPunchMarks(scene, camera) {
  const marks = Array.from({ length: 5 }, (_, index) => {
    const final = index === 4;
    const points = [], colors = [], motion = [];
    const ink = new THREE.Color(0x180e24), gold = new THREE.Color(0xffaa13);
    const white = new THREE.Color(0xfff9db);
    let seed = 418 + index;
    const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    function stroke(a, x, y, tip, width, bend, color, drift, z) {
      const c = Math.cos(a), s = Math.sin(a);
      function vertex(r, w) {
        points.push(c*r - s*w, s*r + c*w, z);
        colors.push(color.r,color.g,color.b);
        motion.push(c*drift,s*drift,drift*(.5-r));
      }
      const shoulder = x + (tip-x)*.19;
      vertex(x,y); vertex(shoulder,y+width); vertex(tip,y+bend);
      vertex(x,y); vertex(tip,y+bend); vertex(shoulder,y-width*.53);
    }
    for (let i=0; i<12; i++) {
      const a=i*Math.PI/6 + rnd()*.28 + index*.7;
      const len=(i%3===0 ? 1.38 : .39+rnd()*.62);
      const width=.086+rnd()*.117, bend=.28*(rnd()-.5);
      stroke(a,0,0,len,width,bend,ink,.12,0);
      stroke(a,0,0,len*.89,width*.68,bend*.89,gold,.12,.002);
      stroke(a,0,0,len*.65,width*.39,bend*.61,white,.12,.004);
      for (let j=0;j<(final?4:2);j++) {
        const b=a+rnd()*.46, r=.18+rnd()*.32, speed=.38+rnd()*.89;
        const end=r+.04+rnd()*.32;
        stroke(b,r,0,end,.012+rnd()*.029,.043,j%2 ? ink : gold,speed,.006);
        stroke(b,r,.006,end*.94,.009,.036,white,speed,.008);
      }
    }
    const geo = new THREE.BufferGeometry();
    const pos = new THREE.Float32BufferAttribute(points,3).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('position',pos);
    geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    const mesh = new THREE.Mesh(geo,new THREE.MeshBasicMaterial({
      vertexColors:true, transparent:true, depthWrite:false,
      side:THREE.DoubleSide, forceSinglePass:true, toneMapped:false
    }));
    mesh.visible=false;
    mesh.frustumCulled=false;
    mesh.renderOrder=30+index;
    scene?.add(mesh);
    return {mesh, points, motion, pos, age:0, duration:final ? .335 : .154, radius:final?1.04:.53};
  });
  return {
    hit(index, point, right) {
      const mark=marks[index], mesh=mark.mesh;
      mark.age=0;
      mesh.position.copy(point).addScaledVector(right,[.15,-.19,.19,-.14,0][index]);
      mesh.position.y += [.08,-.07,-.04,.11,0][index];
      mesh.quaternion.copy(camera.quaternion);
      mesh.translateZ(.065);
      mesh.visible=true;
    },
    update(dt) {
      for(const m of marks) {
        if (!m.mesh.visible) continue;
        const u=(m.age+=dt)/m.duration;
        if (u>=1) { m.mesh.visible=false; continue; }
        const spread=1-(1-u)**3;
        const scale=.44+.56*Math.min(1,u*6);
        const collapse=Math.min(1, Math.max(0,(.58-u)*3.25));
        for(let k=0;k<m.points.length;k+=3) {
          const core=Math.abs(m.motion[k])+Math.abs(m.motion[k+1])<.2;
          const size=scale*(core ? collapse : 1-u*.78);
          for(let j=k;j<k+3;j++) m.pos.array[j]=m.points[j]*size+m.motion[j]*(core ? 0 : spread);
        }
        m.pos.needsUpdate=true;
        m.mesh.scale.setScalar(m.radius);
        m.mesh.material.opacity=Math.min(1,(1-u)*1.85);
      }
    },
    clear() { for(const m of marks) m.mesh.visible=false; },
    get active() { return marks.filter(m=>m.mesh.visible).length; }
  };
}

