// Keep the lit seams on the same winding paths used by the height field.
export const spokes=13;
const step=2*Math.PI/spokes;
export function seamAngle(i,d,seed){
  return step*i+seed*.61+Math.sin(i*5.74)*.094+
    (.55*Math.sin(d*1.13+i*4)+.84*Math.sin(.49*d+i*2.8))/Math.max(6,d);
}
export function slamSeam(x,z,d,seed){
  const a=Math.atan2(z,x);
  const i=((Math.round((a-seed*.61)/step)%spokes)+spokes)%spokes;
  return Math.abs(Math.sin(a-seamAngle(i,d,seed)))*d;
}
