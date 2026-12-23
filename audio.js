(function(root){
let ac=null,on=true,master=null,creak=null;
function ctx(){if(!on)return null;if(!ac){try{ac=new (root.AudioContext||root.webkitAudioContext)();master=ac.createGain();master.gain.value=.55;master.connect(ac.destination);}catch(e){on=false;return null;}}
  if(ac.state==='suspended')ac.resume();return ac;}
function noiseBuf(c,dur,decay){const b=c.createBuffer(1,Math.max(1,c.sampleRate*dur|0),c.sampleRate),d=b.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*(decay?Math.pow(1-i/d.length,decay):1);return b;}
function hit(freq,q,dur,vol,t0,decay){const c=ctx();if(!c)return;const t=c.currentTime+(t0||0);
  const s=c.createBufferSource();s.buffer=noiseBuf(c,dur,decay||2);const f=c.createBiquadFilter();f.type='bandpass';f.frequency.value=freq;f.Q.value=q;
  const g=c.createGain();g.gain.value=vol;s.connect(f);f.connect(g);g.connect(master);s.start(t);}
function tone(freq,dur,vol,t0,type,slide){const c=ctx();if(!c)return;const t=c.currentTime+(t0||0);const o=c.createOscillator(),g=c.createGain();
  o.type=type||'triangle';o.frequency.setValueAtTime(freq,t);if(slide)o.frequency.exponentialRampToValueAtTime(slide,t+dur);
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+.004);g.gain.exponentialRampToValueAtTime(.0001,t+dur);o.connect(g);g.connect(master);o.start(t);o.stop(t+dur+.05);}
// continuous creak: looped noise through a bandpass, volume follows plug stress
function startCreak(){const c=ctx();if(!c||creak)return;
  const s=c.createBufferSource();s.buffer=noiseBuf(c,2,0);s.loop=true;
  const f=c.createBiquadFilter();f.type='bandpass';f.frequency.value=600;f.Q.value=8;
  const lfo=c.createOscillator(),lg=c.createGain();lfo.frequency.value=19;lg.gain.value=.5;
  const g=c.createGain();g.gain.value=0;const m=c.createGain();m.gain.value=.5;
  lfo.connect(lg);lg.connect(m.gain);s.connect(f);f.connect(m);m.connect(g);g.connect(master);s.start();lfo.start();
  creak={g,f,lfo,s};}
const A={
  set on(v){on=v;if(!v&&creak){creak.g.gain.value=0;}},get on(){return on;},
  unlock(){ctx();},
  creak(tension,moving){ if(!on)return;startCreak();if(!creak)return;const c=ac;
    const tgt=Math.min(.18,Math.max(0,(tension-.12)*.35))*(moving?1:.35);
    creak.g.gain.setTargetAtTime(tgt,c.currentTime,.05);creak.f.frequency.setTargetAtTime(380+tension*900,c.currentTime,.05);creak.lfo.frequency.setTargetAtTime(9+tension*30,c.currentTime,.1);},
  silence(){if(creak&&ac)creak.g.gain.setTargetAtTime(0,ac.currentTime,.05);},
  click(){hit(2800,4,.035,1.1);hit(900,3,.06,.8,.004);tone(1250,.04,.05,0,'square');},     // pin sets
  thock(){hit(420,3,.07,1);tone(190,.09,.12,0,'triangle',120);},                           // security pin catches
  zoneout(){hit(1800,5,.03,.5);},
  grit(){hit(3200+Math.random()*900,6,.02,.45);},
  drop(){for(let k=0;k<4;k++)hit(1200+Math.random()*900,3,.04,.7,k*.035+Math.random()*.02);},
  open(){hit(180,1,.25,1.2);hit(2400,4,.05,.9,.02);[392,523,659,784].forEach((f,k)=>tone(f,.7,.1,.18+k*.09));},
  good(){[523,659,784,1047].forEach((f,k)=>tone(f,.5,.12,k*.09));},
  star(k){tone(660*Math.pow(1.26,k),.4,.14);},
  tick(){tone(900,.04,.05,0,'square');},
  bad(){tone(150,.18,.12,0,'sawtooth');},
  jam(){hit(300,2,.1,.8);},
};
root.HAudio=A;
})(this);
