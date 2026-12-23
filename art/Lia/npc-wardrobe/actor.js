import * as T from 'three';
import {clone} from 'three/addons/utils/SkeletonUtils.js';
import {cast,dress} from './costume.js';
export function troupe(gltf){
 const clips={idle:gltf.animations.find(c=>c.name==='Lia_Idle'),walk:gltf.animations.find(c=>c.name==='Lia_Walk')};
 return cast.map(person=>{
  const root=clone(gltf.scene),mixer=new T.AnimationMixer(root);
  dress(root,person.id);
  const actions={idle:mixer.clipAction(clips.idle),walk:mixer.clipAction(clips.walk)};
  const actor={...person,root,mixer,actions,paused:false,
   play(mode){
    mixer.stopAllAction();
    // Only Blink and StrideEase have keyframes. The pouch and keys use GLB defaults.
    for(const key of ['Expression','Twill','Saddle','gold']){
     root.getObjectByName(key).morphTargetInfluences[0]=+(mode==='walk'&&(key==='Saddle'||key==='gold'));
    }
    this.mode=mode;this.paused=false;this.action=actions[mode].reset().play();mixer.update(0);
   },
   step(dt){if(!this.paused)mixer.update(dt)}
  };
  actor.play('idle');return actor;
 });
}
