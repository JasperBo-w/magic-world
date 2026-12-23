import * as T from 'three';
import {Batch,frame,sin,cos} from './masonry.js';

// A ridge glider seen at distance. The folding spars and the membrane share
// each wrist. The inner wing leads the outer wing through the downstroke.
export function ridgeGlider(scene){
  const root=new T.Group(),bone=0x403535,leather=0x745341;
  const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,emissive:0x283542});
  const body=new Batch(),p=frame(0,0,0);
  const spine=[[-2.6,-.45,.07],[-1.5,-.28,.27],[-.7,0,.46],[.3,.06,.56],[1.25,-.04,.41],
    [1.91,.06,.24],[2.5,.43,.2],[2.93,.52,.26],[3.52,.43,.13],[3.58,.42,.02]];
  for(let i=1;i<spine.length;i++){
    const [x,y,r]=spine[i-1],[u,v,s]=spine[i];
    body.rod(p(x,y),p(u,v),r,bone,9,s);
    if(i>1&&i<7)body.rod(p(x,y+r*.73),p(x-.32,y+r+.32),.14,bone,4,.01);
  }
  for(const side of [-1,1]){
    body.rod(p(2.97,.66,.11*side),p(2.52,.98,.28*side),.11,bone,5,.012);
    for(const x of [-.9,.71]){
      body.rod(p(x,0,.21*side),p(x-.24,-.61,.41*side),.17,bone,6,.106);
      body.rod(p(x-.24,-.61,.41*side),p(x-.87,-.92,.43*side),.107,bone,5,.04);
    }
  }
  body.mesh(mat,root,false);
  const wings=[];
  for(const side of [-1,1]){
    const inner=new T.Group(),outer=new T.Group();
    inner.position.set(.48,.19,0);
    outer.position.set(.22,1.07,side*2.88);
    root.add(inner);inner.add(outer);
    const a=new Batch(),b=new Batch();
    const A=[0,0,0],B=[-.56,.41,side*1.71],C=[.22,1.07,side*2.88],D=[-1.9,.22,side*2.88];
    a.rod(A,B,.19,bone,6,.133);a.rod(B,C,.135,bone,6,.099);
    a.face([A,B,[-1.44,-.17,side*1.17],[-1.72,-.32,0]],leather);
    a.face([B,C,D,[-1.44,-.17,side*1.17]],leather);
    a.rod(C,D,.077,bone,5,.011);
    // Batch stores north as negative z. Mirror local hinges accordingly.
    outer.position.z*=-1;
    const digits=[[-2.12,-.85,0],[-2.76,-.7,side*1.55],[-2.62,-.32,side*3.14],
      [-2.21,-.09,side*4.42],[-1.6,.37,side*5.9]];
    for(let i=0;i<digits.length;i++){
      const u=digits[i];b.rod(A,u,i===4?.121:.068,bone,5,.009);
      if(!i)continue;
      const v=digits[i-1],m=u.map((x,j)=>(x+v[j])*.42);m[1]+=.11;
      b.face([A,u,m],leather);b.face([A,m,v],0x876049);
    }
    a.mesh(mat,inner,false);b.mesh(mat,outer,false);
    wings.push({inner,outer,side});
  }
  const tail=[];let parent=root;
  for(let i=0;i<8;i++){
    const joint=new T.Group();
    joint.position.set(i?-.57:-1.47,i?0:-.27,0);
    const segment=new Batch();
    segment.rod([0,0,0],[-.62,0,0],.232-i*.028,bone,6,.21-i*.028);
    segment.mesh(mat,joint,false);parent.add(joint);parent=joint;tail.push(joint);
  }
  root.scale.setScalar(1.4);
  scene.add(root);
  return t=>{
    const a=t*.086-.87,phase=t*2.71,beat=.22+.78*Math.max(0,cos(t*.75))**3;
    root.position.set(-102+cos(a)*62,57+3*sin(a*3.4),-112+sin(a)*47);
    root.rotation.order='YXZ';
    root.rotation.set(.31+.17*cos(a),Math.atan2(-47*cos(a),-62*sin(a)),.07*sin(phase)*beat);
    for(const {inner,outer,side} of wings){
      inner.rotation.x=side*(.092+.42*beat*sin(phase));
      outer.rotation.x=side*(-.12+.49*beat*sin(phase-.78));
    }
    tail.forEach((joint,i)=>{
      joint.rotation.z=.078*sin(t*1.23-i*.66)+.041;
      joint.rotation.y=.122*sin(t*1.73-i*.49);
    });
  };
}

// Small robed silhouettes beyond the playable boundary mark the scale of each
// span. Their footsteps follow the bridge grade, including at the near end.
export function crossing(scene,base,length,grade,material){
  const groups=[];
  for(let i=0;i<31;i++){
    const figure=new T.Group(),garment=new Batch();
    const wool=[0x652e27,0x364852,0x5d4835,0x484431,0x433144][i%5];
    garment.lathe(frame(0,0,0),[[.31,.43],[.218,1.04],[.273,1.36],[.133,1.49],[.142,1.64],[.088,1.76],[0,1.79]],9,wool);
    garment.rod([0,1.52,0],[0,1.68,0],.15,0x563a27,7,.114);
    const legs=[];
    for(const s of [-1,1]){
      garment.rod([.02,1.32,s*.21],[.11,.85,s*.27],.085,wool,6,.052);
      const lower=new Batch();
      lower.rod([0,0,0],[0,-.52,0],.081,0x332820,6,.056);
      lower.box(frame(0,0,0),.046,-.56,0,.22,.1,.12,0x29211b);
      const foot=lower.mesh(material,figure,false);foot.position.set(0,.56,s*.109);
      legs.push(foot);
    }
    garment.mesh(material,figure,false);
    if(i%4===0)garmentBag(figure,material);
    figure.scale.setScalar(.9+.17*Math.abs(cos(i*11)));
    const s=i%3?1:-1;
    figure.rotation.y=Math.atan2(104,116)+(s===1?0:Math.PI);
    scene.add(figure);
    groups.push({figure,legs,s,start:i*length/31+1.27*sin(i*1.8),lane:s*(.97+.6*cos(i*2.62))});
  }
  return t=>{
    for(const {figure,legs,s,start,lane} of groups){
      const x=((start+t*s*1.16)%length+length)%length;
      const [u,y,d]=base(x,grade(x),lane);
      figure.position.set(u,y+.025*Math.abs(sin(t*4.9+start)),-d);
      legs[0].rotation.z=.39*sin(t*4.9+start);legs[1].rotation.z=-legs[0].rotation.z;
    }
  };
}

function garmentBag(figure,material){
  const bag=new Batch();
  bag.box(frame(0,0,0),-.22,.89,0,.27,.41,.44,0x7c512a);
  bag.mesh(material,figure,false);
}
