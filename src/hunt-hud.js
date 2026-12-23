import './hunt.css';

export function huntHud(){
  document.body.classList.add('hunting');
  const el=document.createElement('section');
  el.id='hunt';
  el.innerHTML=`
    <div class="hunt-boss">
      <div class="hunt-place">学 院 外 道　 /　狩 猎 试 炼</div>
      <strong>烬角兽</strong>
      <div class="hunt-bar"><i></i></div>
      <span class="hunt-hp"></span>
      <div class="hunt-action"></div>
    </div>
    <div class="hunt-me">
      <div><b>生命</b><span></span></div><div class="hunt-bar"><i></i></div>
      <small>本场限定 · 火焰</small><span class="hunt-ready"></span>
    </div>
    <div class="hunt-tip">左键点放或蓄力　·　A / D + Shift 侧闪　·　V 视角　·　R 重试</div>
    <div class="hunt-damage"></div>
    <div class="hunt-finish" hidden><small>学 院 外 道</small><strong></strong><div></div><p>按 R 再战</p></div>`;
  document.body.append(el);
  const get=sel=>el.querySelector(sel);
  const bar=get('.hunt-boss i'),life=get('.hunt-me i'),name=get('.hunt-hp'),me=get('.hunt-me span');
  const action=get('.hunt-action'),end=get('.hunt-finish'),damage=get('.hunt-damage');
  const words={idle:'靠近或施放火焰，击败烬角兽',alert:'它发现你了',chase:'正在追击',wind:'扑击将至　向侧面闪避',pounce:'扑击',recover:'收招中　趁机反击',return:'已脱战　烬角兽正在返回'};
  let last;
  return s=>{
    const key=[s.phase,s.hp,s.life].join('/');
    if(key!==last){
      last=key;
      el.dataset.phase=s.phase;
      name.textContent=s.hp+' / '+s.maxHp;
      me.textContent=s.life+' / 100';
      action.textContent=words[s.phase]??'';
      bar.style.transform='scaleX('+s.hp/s.maxHp+')';
      life.style.transform='scaleX('+s.life/100+')';
      if(s.result){
        get('.hunt-finish strong').textContent=s.result==='won'?'烬角兽已击败':'你倒下了';
        get('.hunt-finish div').textContent='火焰命中 '+s.hits+' 次　·　受到扑击 '+s.received+' 次';
      }
      damage.textContent=s.lastDamage?'−'+s.lastDamage:'';
    }
    end.hidden=!s.result||s.age<.7;
    el.style.setProperty('--ready',1-s.cooldown);
    el.style.setProperty('--pain',s.pain);
    damage.style.opacity=Math.min(1,s.flash*2);
    damage.style.transform='translateY('+(s.flash*25-25)+'px)';
  };
}
