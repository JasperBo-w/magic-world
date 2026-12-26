// All envelopes live in the standalone plains scene. Audio is unlocked by E or F.
// Cut off scheduled bells too when a trip is reset or the tab is put away.
export function letterSound(){
  let ctx,bus,noise;
  function stop(){
    if(!bus)return;
    const b=bus,t=ctx.currentTime;
    b.gain.cancelScheduledValues(t);b.gain.setTargetAtTime(0,t,.018);
    setTimeout(()=>b.disconnect(),160);bus=null;
  }
  // The direct stargazing link skips the earlier E interaction. Prepare only
  // its context while loading. No sources or output bus until the first key.
  function prepare(){
    if(ctx||!window.AudioContext)return;
    try{
      ctx=new AudioContext();
      if(ctx.state==='running')ctx.suspend().catch(()=>{});
    }catch{ /* Retry on the user's gesture if the browser requires it. */ }
  }
  function unlock(){
    if(!window.AudioContext)return;
    try{
      ctx??=new AudioContext();
      if(!bus||ctx.state==='suspended')ctx.resume().catch(()=>{});
      if(!bus){
        bus=ctx.createGain();bus.gain.value=.32;bus.connect(ctx.destination);
      }
      if(!noise){
        noise=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate);
        const data=noise.getChannelData(0);let n=85493;
        for(let j=0;j<data.length;j++)data[j]=(n=Math.imul(n,16807)>>>0)/2147483648-1;
      }
    }catch{stop()}
  }
  function play(cue){
    if(!bus||ctx.state==='closed'||document.hidden)return;
    const now=ctx.currentTime+.008;
    function pulse(src,delay,duration,volume,attack,output=src){
      const g=ctx.createGain(),t=now+delay;
      g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(volume,t+attack);
      g.gain.exponentialRampToValueAtTime(.00002,t+duration);
      output.connect(g);g.connect(bus);src.start(t);src.stop(t+duration+.02);
      src.onended=()=>{src.disconnect();output.disconnect();g.disconnect()};
    }
    function tone(hz,delay,tail,amplitude,end=hz,rise=.008){
      const o=ctx.createOscillator();
      o.frequency.setValueAtTime(hz,now+delay);
      if(end!==hz)o.frequency.exponentialRampToValueAtTime(end,now+delay+tail*.59);
      pulse(o,delay,tail,amplitude,rise);
    }
    function rustle(t,hz,duration,amp){
      const n=ctx.createBufferSource(),f=ctx.createBiquadFilter();
      n.buffer=noise;f.type='bandpass';f.frequency.value=hz;f.Q.value=.84;n.connect(f);
      pulse(n,t,duration,amp,duration*.19,f);
    }
    if(cue.startsWith('sky-')){
      // Inharmonic bronze partials, rope tension and wind in canvas. The
      // invitation owns this bus so hiding the tab or R also stops the ship.
      function bell(base,level,delay,tail){
        for(const [ratio,gain,life] of [[.5,.32,.92],[1,1,1],[1.006,.41,.88],[2.053,.31,.69],
          [2.736,.16,.62],[4.11,.114,.41],[5.48,.07,.26],[8.89,.03,.18]]){
          tone(base*ratio,delay,tail*life,level*gain,base*ratio,.014);
        }
        rustle(delay,1840,.13,level*.56);
      }
      if(cue==='sky-call'){
        rustle(0,1590,.31,.14);tone(431,.03,1.56,.14,1462,.19);
        tone(861,.03,1.32,.048,2924,.22);rustle(.24,1110,1.7,.111);
      }else if(cue==='sky-bell'){
        bell(286,.22,0,4.1);bell(286,.136,.92,3.79);
        rustle(.22,260,5.28,.33);rustle(2.31,535,2.49,.16);rustle(3.64,790,1.26,.139);
      }else if(cue==='sky-release'){
        rustle(0,483,2.65,.31);tone(636,.072,1.72,.109,318,.32);
        rustle(1.57,1726,1.31,.203);tone(1467,1.74,1.08,.049,745,.41);
      }else if(cue==='sky-gift')bell(854,.139,0,2.65);
      else if(cue==='sky-arrival'){
        rustle(.09,796,2.13,.173);bell(192,.188,2.19,5.01);bell(385,.078,2.23,3.79);
      }
    }else if(cue==='send'||cue==='recall'||cue==='greet'){
      for(const [delay,a,b] of [[0,1720,2630],[.115,2310,1580],[.255,1640,2160]]){
        tone(a,delay,.19,.083,b,.028);tone(a*2,delay,.12,.014,b*2);
      }
      if(cue==='send')for(let i=0;i<6;i++)rustle(.22+i*.276,880-i*47,.26,.32-i*.034);
    }else if(cue==='dusk'||cue==='inscribe'){
      const rising=cue==='dusk';
      const notes=rising?[164.81,246.94,329.63,493.88,659.26]:[493.88,659.26,830.61,987.77,1318.51];
      for(const [i,hz] of notes.entries()){
        const delay=rising?i*.52:[0,.18,.42,.78,1.17][i];
        tone(hz,delay,rising?4.3:3.1,.12,hz,rising?.31:.025);
        tone(hz*2.003,delay,2.9,.045,hz*2,.05);
        if(!rising)tone(hz*.5,delay,3.95,.089);
      }
      if(rising)rustle(.21,644,2.65,.081);
    }else if(cue==='feather'){
      tone(1318,0,.9,.049);tone(1977,.11,1.09,.038);rustle(0,2850,.41,.064);
    }else if(cue==='open'){
      rustle(0,1330,.42,.28);rustle(.155,2780,.48,.22);
      tone(661,.13,1.5,.119);tone(988,.219,1.83,.097);tone(1482,.32,1.73,.068);
    }else if(cue==='fold')rustle(0,1560,.36,.18);
    else if(cue==='answer'){
      tone(660,.07,1.56,.055,1320,.41);
      tone(988,.37,1.37,.042,1976,.33);
      for(const [delay,hz] of [[1.69,164.81],[2.54,246.94],[3.56,329.63]]){
        for(const [partial,amp,tail] of [[.5,.089,4.3],[1,.24,5.6],[1.002,.105,5],[2.003,.083,3.1],[2.708,.057,2.3],[4.16,.044,1.45],[6.79,.021,.86]]){
          tone(hz*partial,delay,tail,amp,hz*partial,.024);
        }
        rustle(delay,711,.34,.072);
      }
    }
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
  return {prepare,unlock,play,stop};
}
