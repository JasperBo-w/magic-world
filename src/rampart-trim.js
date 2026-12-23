import * as THREE from 'three';

// All colours, trim and lamps ride on the individual breakable blocks.
export function rampartCarving(kind,{add,box,lamp,star}){
  const gold='#edb04f', blue='#203b66', teal='#177581', limestone='#f3ddbb', bronze='#92502a';
  const diamond=(x,y,z,s,c)=>box(c,x,y,z,s,s,.045,Math.PI/4);
  const cap=(y,a,b,h,c)=>add(new THREE.CylinderGeometry(a,b,h,8).rotateY(Math.PI/8),c,0,y,0);
  if(kind==='wallTread'){
    box(limestone,0,.241,-.15,2.095,.052,.044);
    for(const e of [-1,1])box(bronze,e*.72,.257,0,.038,.016,.315);
  }else if(kind==='wallFlag'){
    for(const e of [-1,1]){
      box(blue,0,.251,e*.887,1.665,.012,.116);
      box(gold,0,.258,e*.885,1.667,.009,.022);
      box(limestone,0,-.126,e*1.308,1.69,.146,.11);
    }
    for(const s of [.34,.24,.116]){
      add(new THREE.BoxGeometry(s,.012,s).rotateY(Math.PI/4),s===.24?teal:gold,0,.275-s*.043,0);
    }
  }else if(kind==='wallFrieze'){
    for(const e of [-1,1]){
      box(blue,0,.17,e*1.173,1.698,.537,.09);
      for(const h of [-.079,.403])box(gold,0,h,e*1.222,1.706,.049,.053);
      for(const x of [-.59,.59]){
        box(limestone,x,.119,e*1.24,.24,.72,.25);
        box(limestone,x,.329,e*1.332,.33,.331,.242);
      }
      diamond(0,.15,e*1.24,.257,teal);
      diamond(0,.15,e*1.273,.136,gold);
    }
  }else if(kind==='wallEnsign'){
    for(const e of [-1,1]){
      box(blue,0,-.122,e*1.186,1.12,3.24,.052);
      for(const side of [-1,1]){
        box(gold,side*.495,-.12,e*1.222,.032,3.18,.022);
        box(teal,side*.413,-.12,e*1.22,.08,3.18,.018);
      }
      box(gold,0,1.45,e*1.25,1.39,.083,.114);
      star(0,.21,e*1.24,.52);
      for(const y of [-.81,-1.17,1.09])diamond(0,y,e*1.23,.144,gold);
      for(let j=-3;j<=3;j++)box(gold,j*.15,-1.79,e*1.2,.047,.32-.052*Math.abs(j),.049);
    }
  }else if(kind==='wallLamp'||kind==='wallCap'){
    box(limestone,0,.31,0,1.04,.13,.465);
    box(blue,0,.407,0,.96,.067,.411);
    for(const e of [-1,1])diamond(0,0,e*.179,.197,teal);
    if(kind==='wallLamp')lamp(0,.721,0,.209);
  }else if(kind==='watchSlit'){
    for(const e of [-1,1]){
      box(blue,0,0,e*1.763,.63,2.24,.09);
      add(new THREE.BoxGeometry(.152,1.76,.06),'#ffca78',0,0,e*1.827,1.42);
      for(const side of [-1,1]){
        box(limestone,side*.39,0,e*1.781,.14,2.31,.25);
        box(limestone,side*.193,1.33,e*1.8,.146,.623,.246,side*.68);
      }
      box(limestone,0,-1.18,e*1.821,1.135,.206,.346);
      diamond(0,1.107,e*1.838,.18,gold);
    }
  }else if(kind==='watchRail'){
    box(limestone,0,.37,0,4.06,.095,.43);
    for(const e of [-1,1]){
      box(blue,0,0,e*.18,3.98,.521,.078);
      for(let j=-3;j<=3;j++)diamond(j*.462,0,e*.236,j%2?.233:.294,j%2?teal:gold);
    }
  }else if(kind==='watchPillar'){
    for(const y of [-1.212,1.196]){
      box(teal,0,y,0,.375,.277,.375);
      box(gold,0,y*.897,0,.41,.062,.41);
    }
    for(const e of [-1,1])box(gold,0,0,e*.141,.046,2.099,.019);
  }else if(kind==='watchEave'){
    box(blue,0,0,0,4.56,.345,4.31);
    box(gold,0,-.145,0,4.62,.064,4.35);
    for(const e of [-1,1]){
      for(const x of [-1.23,1.23]){
        box(bronze,x,-.456,e*1.72,.036,.6,.036);
        lamp(x,-.919,e*1.72,.221);
      }
      for(const side of [-1,1]){
        box(teal,side*1.42,-.498,e*1.69,.155,1.059,.178,-side*.793);
        add(new THREE.BoxGeometry(.155,1.059,.178).rotateX(-e*.793),teal,side*1.73,-.498,e*1.35);
      }
    }
  }else if(kind.startsWith('watchRoof')){
    const j=Number(kind.at(-1)),r=[3.09,2.017,1.26,.637,.1],a=r[j],b=r[j+1];
    cap(0,b,a,1.122,j%2?'#18546d':'#16425e');
    cap(-.516,a-.05,a+.063,.104,gold);
    cap(-.365,a-(a-b)*.226,a-(a-b)*.101,.14,teal);
    for(let k=0;k<8;k++){
      const angle=(k+.5)*Math.PI/4;
      const g=new THREE.CylinderGeometry(.036,.043,Math.hypot(1.12,a-b),5)
        .rotateZ(Math.atan2(a-b,1.12)).translate((a+b)/2,0,0).rotateY(angle);
      add(g,gold,0,0,0);
    }
  }else if(kind==='watchCrest'){
    cap(.16,.04,.157,1.788,gold);
    for(const angle of [0,Math.PI/2]){
      add(new THREE.TorusGeometry(.605,.054,6,32).rotateY(angle),gold,0,.316,0);
    }
    add(new THREE.OctahedronGeometry(.321).scale(1,1.72,1),'#59fbff',0,.316,0,1.46);
    star(0,1.32,0,.449);
  }
}
