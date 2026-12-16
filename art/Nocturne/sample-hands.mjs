// Pipe the output to hands.py using Blender in background mode.
import {createHandRig} from '../../src/hand-rig.js';
import * as THREE from 'three';
const materials = Object.fromEntries(['skin','nail','skinDark'].map(key=>{
  const m=new THREE.MeshBasicMaterial();m.name=key;return [key,m];
}));
const result={};
for (const side of [-1,1]) {
  const rig=createHandRig({side,scale:1.38,materials});
  rig.setMirrored(true);
  rig.root.rotation.x=Math.PI;
  const roll=new THREE.Group();
  roll.add(rig.root);
  roll.rotation.y=side*1.18;
  const faces=[], shapes={}, slots=[];
  for(const name of ['idle','open','fist','staff','point','blue','red','purple','domainVoidCharge','sigilDraw']){
    rig.setPose(name);
    rig.update(2);
    roll.updateMatrixWorld(true);
    const verts=[];
    roll.traverse(obj=>{
      if (!obj.isMesh) return;
      const g=obj.geometry, offset=verts.length;
      const v=new THREE.Vector3();
      for(let i=0;i<g.attributes.position.count;i++){
        v.fromBufferAttribute(g.attributes.position,i).applyMatrix4(obj.matrixWorld);
        verts.push([v.x,-v.z,v.y].map(x=>+x.toFixed(6)));
      }
      if(name==='idle'){
        for(let i=0;i<g.index.count;i+=3){
          faces.push([0,2,1].map(j=>offset+g.index.getX(i+j)));
          slots.push(['skin','nail','skinDark'].indexOf(obj.material.name));
        }
      }
    });
    shapes[name]=verts;
  }
  result[side<0?'L':'R']={faces,shapes,slots};
}
console.log(JSON.stringify(result));
