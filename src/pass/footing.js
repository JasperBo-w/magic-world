import * as T from 'three';
import {level} from './trail.js';

const V=()=>new T.Vector3(),Q=()=>new T.Quaternion();
const {sin,cos,hypot,atan2}=Math;

// Retain the existing gait phase, hand animation and staff grip. Resolve
// the last few centimetres of each step against this trail's actual grade.
export function footing(root){
  const joint=name=>root.getObjectByName('Part'+name).parent;
  const body=joint('Torso'),head=joint('Head'),free=joint('UpperL'),staff=root.getObjectByName('AvatarStaff');
  const legs=['L','R'].map((s,i)=>({side:2*i-1,hip:joint('Thigh'+s),knee:joint('Shin'+s),boot:joint('Foot'+s),goal:V()}));
  const shift=V(),hipPoint=V(),target=V(),q=Q(),inverse=Q(),slope=Q(),axis=V(),up=V().set(0,1,0);
  const euler=new T.Euler();
  let pace=0,settle=0,lastSpeed=0;
  return (t,dt,speed)=>{
    pace=T.MathUtils.damp(pace,Math.min(speed,6.6),13,dt);
    const idle=1-T.MathUtils.smoothstep(pace,.08,2.6);
    const breath=sin(t*1.91)+.32*sin(t*3.38+.91);
    settle=T.MathUtils.damp(settle,Math.max(0,lastSpeed-pace)/dt,9,dt);
    lastSpeed=pace;
    const grade=(level(-root.position.z-.35)-level(-root.position.z+.35))/.7;
    const yaw=root.rotation.y;
    for(const {hip,knee,boot,goal,side} of legs){
      goal.copy(boot.position).applyQuaternion(knee.quaternion).add(knee.position)
        .applyQuaternion(hip.quaternion).add(hip.position).applyQuaternion(body.quaternion).add(body.position);
      const lift=Math.max(0,goal.y-.152);
      goal.x=T.MathUtils.lerp(goal.x,.181*side,idle);
      goal.z=T.MathUtils.lerp(goal.z,.093*side-.017,idle);
      const worldZ=root.position.z-sin(yaw)*goal.x+cos(yaw)*goal.z;
      goal.y=level(-worldZ)-root.position.y+.147+lift*(1-idle);
    }
    const support=T.MathUtils.clamp((legs[0].goal.y-legs[1].goal.y)*5,-1,1);
    shift.set(idle*(.046+.011*sin(t*.89))+.021*support*(1-idle),
      -.024-.011*idle+.004*breath*idle-Math.min(.036,settle*.0024),-.011*idle);
    // Lower the hips on a downhill step if the stance leg would overextend.
    for(const {hip,goal} of legs){
      hipPoint.copy(hip.position).applyQuaternion(body.quaternion).add(body.position).add(shift);
      const reach=Math.sqrt(Math.max(.14,.809**2-(goal.x-hipPoint.x)**2-(goal.z-hipPoint.z)**2));
      shift.y-=Math.max(0,hipPoint.y-goal.y-reach);
    }
    body.position.add(shift);staff.position.add(shift);
    free.rotation.z+=idle*(.066+.021*breath);
    free.rotation.x+=idle*(.048+.032*sin(t*1.5));
    head.rotation.x+=idle*(-.127+.014*breath)-.019*(1-idle);
    head.rotation.y+=idle*(.121*sin(t*.63)-.066)+.024*support;
    head.rotation.z+=idle*(.023*sin(t*.94)-.023);
    inverse.copy(body.quaternion).invert();
    axis.set(0,1,-grade).normalize().applyAxisAngle(up,-yaw);
    slope.setFromUnitVectors(up,axis);
    for(const {hip,knee,boot,goal,side} of legs){
      hipPoint.copy(hip.position).applyQuaternion(body.quaternion).add(body.position);
      target.subVectors(goal,hipPoint);
      const down=hypot(target.x,target.y),bend=Math.acos(Math.min(1,target.length()/.81));
      const pitch=atan2(-target.z,down)+bend,roll=atan2(target.x,-target.y);
      hip.quaternion.setFromEuler(euler.set(pitch,0,roll,'ZXY')).premultiply(inverse);
      knee.rotation.set(-2*bend,0,0);
      q.copy(body.quaternion).multiply(hip.quaternion).multiply(knee.quaternion).invert();
      boot.quaternion.copy(q).multiply(slope).multiply(q.setFromAxisAngle(up,-side*.098*idle));
    }
  };
}
