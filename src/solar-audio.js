// A rising pair of beating partials, a short vacuum, then a low drum and stone rain.
export function solarAudio(ctx,out){
  const noise=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate);
  const data=noise.getChannelData(0);
  for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
  let bus;
  return (key,at)=>{
    if(bus && key!=='solarLock'&&key!=='solarSeal'){
      bus.gain.cancelScheduledValues(at);
      bus.gain.setTargetAtTime(0,at,.014);
    }
    if(key==='solarCancel')return;
    if(!bus||key!=='solarLock'&&key!=='solarSeal'){
      bus=ctx.createGain();bus.connect(out);
    }
    function note(delay,f,end,len,amp,attack=.004,pan=0,wind=false){
      const a=at+delay, env=ctx.createGain(), stereo=ctx.createStereoPanner();
      const src=wind?ctx.createBufferSource():ctx.createOscillator();
      const tone=wind?ctx.createBiquadFilter():src;
      if(wind){
        src.buffer=noise;src.loop=true;src.connect(tone);
        tone.type='bandpass';tone.Q.value=.85;
      }
      tone.frequency.setValueAtTime(f,a);
      tone.frequency.exponentialRampToValueAtTime(end,a+len*(wind||attack>.1?.92:.32));
      env.gain.setValueAtTime(0,a);
      env.gain.linearRampToValueAtTime(amp,a+attack);
      env.gain.exponentialRampToValueAtTime(.0001,a+len);
      stereo.pan.value=pan;
      tone.connect(env).connect(stereo).connect(bus);
      src.start(a);src.stop(a+len+.02);
    }
    if(key==='solarWake'){
      for(const f of [907,1446,2230,3680])note(.065,f*.76,f,1.05,.027,.07,.4);
      note(.03,990,5800,.49,.14,.19,.48,true);
      note(0,160,41,.81,.27);
      for(const side of [-1,1]){
        note(0,65,129+side*2,2.3,.094,1.32,side*.6);
        note(0,190,2100,1.62,.21,1.34,side*.74,true);
      }
    }else if(key==='solarLock'){
      for(const f of [523,786,1581,2530])note(0,f,f*.994,1.7,.035);
    }else if(key==='solarSnap'){
      note(.07,5200,420,.18,.31,.046,-.32,true);
      note(0,2500,100,.105,.3,.002,0,true);
    }else if(key==='solarRoll'){
      note(0,185,39,1.5,.31);
      for(let i=0;i<12;i++){
        note(i*.086,930-i*54,110,.38,.34,.008,Math.sin(i)*.58,true);
        note(i*.086,119-i*4,37,.24,.14);
      }
    }else if(key==='solarSeal'){
      note(0,3200,780,.12,.17,.004,.3,true);
      note(.015,812,753,.46,.064);
      note(.015,162,86,.17,.19);
    }else if(key==='solarBreak'){
      note(0,2900,380,.26,.53,.001,0,true);
      note(.024,156,34,2.28,.38,.018);
      note(.09,87,49,1.65,.24);
      for(const side of [-1,1]){
        note(.05,440,58,2.96,.65,.08,side*.73,true);
        note(.22,92,47,2.4,.125,.19,side*.48);
      }
      for(let i=0;i<32;i++)note(.24+i*.049,280+(i*523)%2400,130,.12+i*.006,.085,.002,Math.sin(i*8),true);
    }
  };
}
