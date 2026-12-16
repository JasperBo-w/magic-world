import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

export function astrolabe(parent, center, scale = 1) {
  const frame = new T.Group();
  frame.name = 'Astrolabe';
  frame.position.copy(center);
  frame.scale.setScalar(scale);
  parent.add(frame);
  const gold = new T.MeshStandardMaterial({color:0xffc45d,metalness:.46,roughness:.32,emissive:0x65320d});
  const pieces = [new T.TorusGeometry(.089,.006,8,64).toNonIndexed()];
  for(let i=0;i<24;i++){
    const major=i%6===0, r=major?.034:i%3===0?.019:.006;
    pieces.push(new T.OctahedronGeometry().scale(major?.016:.004,r,.006)
      .translate(0,.089+r*.62,0).rotateZ(i*Math.PI/12));
  }
  frame.add(new T.Mesh(mergeGeometries(pieces),gold));
  const orbit=new T.Mesh(new T.TorusGeometry(.073,.003,6,48),gold);
  orbit.rotation.x=.54;
  frame.add(orbit);
  return orbit;
}
