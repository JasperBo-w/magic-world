import * as T from 'three';

export function createWinter(scene,world,fire,camera,fx){
  const S=world.state, size=S.N*S.cell, centre=new T.Vector3(), strips=[];
  const {sin,cos,min,max}=Math;
  const obj=new T.Object3D();
  const ice=new T.CylinderGeometry(.04,.34,1,5).translate(0,.5,0).toNonIndexed();
  const colors=[];
  for(let i=0;i<ice.attributes.position.count;i++){
    const t=ice.attributes.position.getY(i), light=(Math.floor(i/3)%5)/5;
    colors.push(.025+light*.14+t*.81,.26+light*.37+t*.62,.58+light*.38+t*.6);
  }
  ice.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  const front=new T.InstancedMesh(ice,new T.MeshBasicMaterial({vertexColors:true}),480);
  front.name='GlacierFront';front.frustumCulled=false;
  const snowGeo=new T.BufferGeometry(), points=new Float32Array(900*3);
  snowGeo.setAttribute('position',new T.BufferAttribute(points,3));
  const snow=new T.Points(snowGeo,new T.PointsMaterial({color:0xe4faff,size:.056,transparent:true,depthWrite:false}));
  snow.name='WinterSnow';snow.frustumCulled=false;
  scene.add(front,snow);
  let age=-1,reach=0,radius=0,cursor=0,weather=0,clock=0;
  function stop(){
    age=-1;cursor=radius=strips.length=0;front.visible=false;
  }
  function clear(){stop();weather=0;snow.visible=false}
  clear();
  function begin(feet){
    if(age>=0)return;
    age=0;
    centre.set(feet.x,max(world.water,world.ground(feet.x,feet.z)),feet.z);
    const dx=centre.x-S.x0,dz=centre.z-S.z0;
    reach=Math.ceil(Math.hypot(max(dx,size-dx),max(dz,size-dz)))+1;
    for(let k=0;k<S.N*S.N;k++){
      const d=Math.floor(Math.hypot((k%S.N+.5)*S.cell-dx,(Math.floor(k/S.N)+.5)*S.cell-dz));
      (strips[d]??=[]).push(k);
    }
  }
  function update(dt,tip){
    clock+=dt;
    if(age>=0){
      const before=age;
      age+=dt;
      if(age<.75){
        for(let j=0;j<3;j++){
          const a=clock*12+j*2.094,r=.46*(1-age/.85);
          fx.spawn({kind:6,x:tip.x+r*cos(a),y:tip.y+.12*sin(2*a),z:tip.z+r*sin(a),vx:-r*cos(a)*4,vy:.2,vz:-r*sin(a)*4,life:.24,size:[.06,.015],colour:[.43,.86,1],alpha:.8});
        }
      }else{
        if(before<.75)weather=1;
        const t=min(1,(age-.75)/4.2);
        radius=reach*(.12*t+.88*t*t);
        while(cursor<Math.floor(radius)){
          const row=strips[cursor++];
          if(row)for(const k of row)fire.freezeCell(k);
        }
        S.touch();
        for(const tree of world.trees){
          if(!tree||tree.frost===1&&!tree.burning)continue;
          if(t<1&&Math.hypot(tree.x-centre.x,tree.z-centre.z)>radius)continue;
          tree.frost=1;tree.warm=tree.burning=0;world.treeChanged(tree);
        }
        front.count=0;
        for(let i=0;i<480;i++){
          const a=i*2.399963, d=1.5+Math.pow(i/479,1.55)*min(94,reach);
          const u=radius-d;
          if(u<0||u>28)continue;
          const h=min(1,u/2.2,(28-u)/11)*(.9+2.6*sin(i*19)**4)*min(1,d/9);
          const x=centre.x+cos(a)*d,z=centre.z+sin(a)*d;
          obj.position.set(x,max(world.water,world.ground(x,z))-.13,z);
          obj.rotation.set(.28+.44*sin(i*4)**2,Math.PI/2-a,.17*cos(i),'YXZ');
          obj.scale.set(.35+h*.52,h,.35+h*.52);
          obj.updateMatrix();front.setMatrixAt(front.count++,obj.matrix);
        }
        front.visible=front.count>0;front.instanceMatrix.needsUpdate=true;
        if(t===1)stop();
      }
    }
    snow.visible=weather>0;
    if(!snow.visible)return;
    snow.position.copy(camera.position);
    snow.material.opacity=weather*.89;
    for(let i=0;i<900;i++){
      points[i*3]=sin(i*12.31)*16+sin(clock+i);
      points[i*3+1]=8-((i*4.13+clock*(1.3+.5*sin(i)))%16);
      points[i*3+2]=cos(i*7.63)*16+cos(clock*.7+i);
    }
    snowGeo.attributes.position.needsUpdate=true;
    if(dt>0)for(let j=0;j<2;j++){
      const a=clock*57+j*3,r=3+Math.random()*14,x=camera.position.x+cos(a)*r,z=camera.position.z+sin(a)*r;
      fx.spawn({kind:2,x,y:max(world.water,world.ground(x,z))+.28,z,vx:.8,vy:.1,vz:.25,life:2.1,size:[1.5,4.6],colour:[.62,.87,1],alpha:.13});
    }
  }
  return {begin,update,clear,centre,get radius(){return radius},get age(){return age},
    cancel(){if(age>=0&&age<.75)stop()}};
}
