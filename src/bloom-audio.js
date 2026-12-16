// Original modal synthesis for 绯晶花葬. Only the final mix bus is shared.
export function crystalAudio(ctx, output) {
  const grit=ctx.createBuffer(1,Math.floor(ctx.sampleRate*.6),ctx.sampleRate);
  const samples=grit.getChannelData(0);
  let seed=731;
  for(let i=0;i<samples.length;i++){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    samples[i]=seed/2147483648-1;
  }
  function play(source,at,duration,level,pan,attack=.002,filter=null){
    const gain=ctx.createGain(), stereo=ctx.createStereoPanner();
    stereo.pan.value=pan;
    gain.gain.setValueAtTime(0,at);
    gain.gain.linearRampToValueAtTime(level,at+attack);
    gain.gain.exponentialRampToValueAtTime(.00001,at+duration);
    if(filter) source.connect(filter).connect(gain);
    else source.connect(gain);
    gain.connect(stereo).connect(output);
    source.start(at);
    source.stop(at+duration+.005);
  }
  function mode(at,hz,end,duration,level,pan,attack){
    const src=ctx.createOscillator();
    src.frequency.setValueAtTime(hz,at);
    src.frequency.exponentialRampToValueAtTime(end,at+duration*.49);
    play(src,at,duration,level,pan,attack);
  }
  function snap(at,hz,duration,level,pan,attack=.001){
    const src=ctx.createBufferSource(), filter=ctx.createBiquadFilter();
    src.buffer=grit;
    filter.type='bandpass';
    filter.frequency.value=hz;
    filter.Q.value=1.6;
    play(src,at,duration,level,pan,attack,filter);
  }
  function chip(at,f,pan,amp,tail){
    snap(at,3700,.034,amp*1.7,pan);
    // Inharmonic modes of one tiny fractured crystal.
    for(const [ratio,weight,decay] of [[1,1,1],[2.37,.43,.52],[3.91,.19,.27]]){
      mode(at,f*ratio*1.012,f*ratio,tail*decay,amp*weight,pan);
    }
  }
  return (event,o,at)=>{
    switch(event){
      case 'bloomSeed': {
        const i=o.stage, side=i%2 ? .48 : -.48;
        chip(at,[934,1412,1118,1830,1234][i],side,.082,.21);
        chip(at+.027,718+i*104,-side,.056,.15);
        if(i===4) mode(at,307,302,.47,.115,0,.009);
        break;
      }
      case 'bloomLaunch':
        snap(at,670,.23,.59,0);
        mode(at,221,52,.42,.32+o.charge*.11,0);
        chip(at+.017,1638,0,.11,.32);
        break;
      case 'bloomStep': {
        const pan=o.ring%2 ? .64 : -.64;
        snap(at,1260,.13,.43,pan);
        mode(at,320,102,.2,.21,pan);
        chip(at+.019,782+o.ring*168,-pan,.085,.31);
        break;
      }
      case 'bloomBud':
        snap(at,1180,.315,.33,0,.27);
        for(const side of [-1,1]) mode(at,214+side*14,218,.32,.106,side*.7,.23);
        break;
      case 'bloomOpen':
        snap(at,470,.48,.75,0);
        mode(at,139,39,1.26,.48,0,.006);
        mode(at+.035,73,51,.86,.24,0);
        for(let i=0;i<15;i++){
          const pan=Math.sin(i*2.4)*.86;
          const offset=.008+i*i*.0068;
          chip(at+offset,645+((i*719)%1670),pan,.108/(1+i*.14),.43+i*.052);
        }
        for(const side of [-1,1]) mode(at+.09,416+side*3,412+side*2,1.85,.084,side*.67,.12);
        break;
    }
  };
}
