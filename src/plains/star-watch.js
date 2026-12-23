import * as T from 'three';
import {constellation,labelDirection} from './constellation.js';

const {smoothstep:step,lerp,clamp}=T.MathUtils;
export function starWatch(scene,camera,canvas,night,lights,courier){
  const chart=constellation(scene,night),dialog=document.querySelector('#star-watch');
  const form=dialog.querySelector('form'),input=form.querySelector('input');
  const tag=dialog.querySelector('.inscribed'),help=form.querySelector('#star-help'),normal=help.textContent;
  const focus=new T.Vector3(),dayZoom=camera.zoom;
  const settings=[[lights.sun,.89,0x85aeff],[lights.bounce,.27,0xeeae83],[lights.ambient,.51,0x9abafa]]
    .map(([light,power,colour])=>({light,power,to:new T.Color(colour),from:light.color.clone(),day:light.intensity}));
  let phase='off',age=0,ink=-1,fade=0,composing=false;
  const count=new Intl.Segmenter('zh',{granularity:'grapheme'});
  function illuminate(k){
    night.value=k;chart.group.visible=k>0;
    // In portrait, fit both wing tips and the spire inside the narrow axis.
    const zoom=dayZoom*lerp(1,Math.min(1,camera.aspect/.65),k);
    if(camera.zoom!==zoom){camera.zoom=zoom;camera.updateProjectionMatrix()}
    for(const {light,power,from,to,day} of settings){
      light.color.lerpColors(from,to,k);
      light.intensity=lerp(day,power,k);
    }
  }
  function leave(){
    if(phase==='off'||phase==='return')return;
    phase='return';form.hidden=tag.hidden=true;dialog.close();
    composing=false;
  }
  function reset(){
    if(dialog.open)dialog.close();
    phase='off';composing=false;fade=age=0;ink=-1;illuminate(0);
    form.hidden=tag.hidden=true;input.value='';courier.inscribe('');
  }
  function begin(){
    if(phase!=='off')return;
    phase='rising';age=0;ink=-1;fade=0;help.textContent=normal;
    input.removeAttribute('aria-invalid');
    dialog.showModal();courier.chime('dusk');
  }
  function mark(){
    phase='chart';ink=0;form.hidden=true;
    tag.querySelector('span').textContent=courier.starName;
    dialog.querySelector('.leave').focus({preventScroll:true});
    courier.chime('inscribe');
  }
  input.addEventListener('compositionstart',()=>composing=true);
  input.addEventListener('compositionend',()=>composing=false);
  input.addEventListener('input',()=>{help.textContent=normal;input.removeAttribute('aria-invalid')});
  form.addEventListener('submit',e=>{
    e.preventDefault();
    if(phase!=='writing'||composing)return;
    const name=input.value.normalize('NFC').replace(/[\p{Cc}\p{Cf}]/gu,'').replace(/\s+/gu,' ').trim();
    const n=[...count.segment(name)].length;
    if(!/[\p{L}\p{N}]/u.test(name)||n>12){
      help.textContent=n>12?'星名最多十二个字':'请写下含有文字或数字的星名';
      input.setAttribute('aria-invalid','true');input.focus();return;
    }
    courier.inscribe(name);input.value='';mark();
  });
  dialog.addEventListener('cancel',e=>{e.preventDefault();if(!composing)leave()});
  dialog.querySelector('.leave').addEventListener('click',leave);
  function key(e){
    if(e.isComposing||composing||e.keyCode===229||e.repeat)return;
    if(e.code==='Escape'||(phase==='chart'&&e.code==='KeyF')){
      e.preventDefault();leave();
    }
  }
  function update(dt){
    if(phase==='off')return;
    age+=dt;
    if(ink>=0)ink+=dt;
    fade=clamp(fade+(phase==='return'?-dt/.97:dt/2.62),0,1);
    if(phase==='return'&&!fade){phase='off';illuminate(0);return}
    const k=step(fade,0,1);
    illuminate(k);
    // Blend only the displayed view. The Walker retains the original heading
    // and pitch even when the player approached with free look.
    const portrait=1-step(camera.aspect,.54,1.29);
    const target=-1.018+.068*portrait;
    const delta=target-camera.rotation.y;
    camera.rotation.y+=k*Math.atan2(Math.sin(delta),Math.cos(delta));
    camera.rotation.x=lerp(camera.rotation.x,.328+.023*portrait,k);
    chart.update(camera,age,ink,Math.max(.68,canvas.height*camera.zoom/810));
    if(phase==='rising'&&age>=3.22){
      if(courier.starName)mark();
      else {
        phase='writing';form.hidden=false;
        input.focus({preventScroll:true});
      }
    }
    if(phase==='chart'&&ink>1.32){
      tag.hidden=false;
      camera.updateMatrixWorld();
      focus.copy(labelDirection).add(camera.position).project(camera);
      tag.style.setProperty('--star-x',(1+focus.x)*50+'vw');
      tag.style.top=(1-focus.y)*50+'%';
    }
  }
  return {begin,key,reset,update,get active(){return phase!=='off'},get phase(){return phase},
    get name(){return courier.starName},get light(){return night.value}};
}
