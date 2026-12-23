if(location.search==='?test'){
 window.testing=true;
 const flatPhases=[[[0,1.33],[2.14,2.39],[3.24,3.49],[5.44,7.5]],
 [[0,1.89],[2.69,2.94],[4.89,5.14],[6.05,7.5]]];
 const anchors=[null,null],grip=[],tips=__TIPS__;
 window.step=n=>{
  let flatDrift=0,gripError=0,reachError=0,lowering=0,minHeight=1,maxHeight=-1,closest=1;
  const book=node('Atlas'),shoe=node('Saddle'),skin=node('Skin_|_hands');
  for(let i=0;i<n;i++){
   advance(1/60);
   lowering=Math.max(lowering,drop);
   closest=Math.min(closest,point(legs[0].shoe).distanceTo(point(legs[1].shoe)));
   let floor=1;
   for(const [j,leg] of legs.entries()){
    const pts=shoe.userData[leg.side].map(id=>shoe.getVertexPosition(id,new V()).applyQuaternion(yaw(bearing)).add(here));
    floor=Math.min(floor,...pts.map(p=>p.y));
    reachError=Math.max(reachError,point(leg.shoe).distanceTo(leg.goal));
    if(flatPhases[j].some(([a,b])=>time>=a&&time<=b)){
     if(!anchors[j])anchors[j]=pts;
     flatDrift=Math.max(flatDrift,...pts.map((p,k)=>p.distanceTo(anchors[j][k])));
    }else anchors[j]=null;
   }
   minHeight=Math.min(minHeight,floor);maxHeight=Math.max(maxHeight,floor);
   const inv=book.matrixWorld.clone().invert().multiply(skin.matrixWorld);
   if(!grip.length){
    const points=Array.from({length:skin.geometry.attributes.position.count},(_,i)=>skin.getVertexPosition(i,new V()).applyMatrix4(inv));
    for(const coords of tips){
     const p=new V(...coords);
     let best=0;
     for(let j=1;j<points.length;j++)if(points[j].distanceToSquared(p)<points[best].distanceToSquared(p))best=j;
     if(points[best].distanceTo(p)>.0001)throw Error('Contact sample mismatch');
     grip.push([best,p]);
    }
   }
   for(const [index,p] of grip)gripError=Math.max(gripError,skin.getVertexPosition(index,new V()).applyMatrix4(inv).distanceTo(p));
  }
  paint();return {n,contacts:grip.length,mode,time,travel,bearing,x:here.x,z:here.z,flatDrift,gripError,reachError,lowering,minHeight,maxHeight,closest};
 };
}


