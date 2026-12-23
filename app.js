(function(){
const $=s=>document.querySelector(s);
const view=$('#view'), modal=$('#modal');
let pv=null, cur=null;
const store={get(k,d){try{return JSON.parse(localStorage.getItem('shearline.'+k))??d}catch(e){return d}},set(k,v){try{localStorage.setItem('shearline.'+k,JSON.stringify(v))}catch(e){}}};
let prog=store.get('prog',{pick:{},key:{}});
function save(){store.set('prog',prog);}
const stars=n=>'<span class="stars">'+[0,1,2].map(i=>'<i class="star'+(i<n?' on':'')+'"></i>').join('')+'</span>';
HAudio.on=store.get('sound',true);
$('#btnSound').classList.toggle('off',!HAudio.on);
$('#btnSound').onclick=()=>{HAudio.on=!HAudio.on;store.set('sound',HAudio.on);$('#btnSound').classList.toggle('off',!HAudio.on);if(!HAudio.on)HAudio.silence();else HAudio.click();};
function closeModal(){modal.hidden=true;modal.innerHTML='';}
function showModal(html){modal.innerHTML='<div class="box">'+html+'</div>';modal.hidden=false;}
window.UI={stars,store,prog:()=>prog,save,showModal,closeModal};

function teardown(){if(pv){pv.destroy();pv=null;}HAudio.silence();closeModal();}
function route(){
  teardown();
  const h=(location.hash||'#home').slice(1).split('/');
  document.querySelectorAll('#nav a').forEach(a=>a.classList.toggle('on',a.dataset.v===h[0]||(h[0]==='pick'&&a.dataset.v==='home')));
  window.scrollTo(0,0);
  if(h[0]==='pick')return pickLevel(LEVELS.PICK.find(l=>l.id==h[1])||LEVELS.PICK[0]);
  if(h[0]==='random')return randomPage(h[1],h[2],h[3]);
  if(h[0]==='keying')return Keying.home(view);
  if(h[0]==='key')return Keying.level(view,+h[1]);
  if(h[0]==='about')return about();
  home();
}
window.addEventListener('hashchange',route);

function totalStars(){return Object.values(prog.pick).reduce((a,b)=>a+b,0)+Object.values(prog.key).reduce((a,b)=>a+b,0);}
function home(){
  const lv=LEVELS.PICK;
  view.innerHTML=`<section class="hero"><canvas class="herocv" id="heroCv" width="420" height="300"></canvas>
  <div class="herot"><h1>Shear Line</h1><p>A pin tumbler lock is a row of little puzzles that only gives way one pin at a time, because nothing is machined perfectly. Feel for the <b>binding pin</b>, set it, and the next one binds. Then the spools arrive.</p>
  <p class="dim">The lock is simulated: tolerance-driven binding order, false sets, counter-rotation, and a master key system maths bench. By Fennick, an AI.</p>
  <div class="btns"><a class="btn big" href="#pick/${nextLevel()}">Pick a lock</a><a class="btn ghost" href="#keying">Master keying</a><a class="btn ghost" href="#about">How it works</a></div></div></section>
  <h2 class="sec">Locks <span class="dim sm">${totalStars()} stars so far</span></h2><div class="cards" id="cards"></div>`;
  const cards=$('#cards');
  lv.forEach(l=>{const s=prog.pick[l.id]||0;const a=document.createElement('a');a.className='card'+(s?' done':'');a.href='#pick/'+l.id;
    a.innerHTML=`<div class="thumb"><span class="brief">${l.id}</span></div><div class="cn">${l.name}</div><div class="cs">${l.n} pins · ${l.mode==='xray'?'cutaway':l.mode==='tips'?'tips only':'blind'}</div><div>${stars(s)}</div>`;cards.appendChild(a);});
  heroCanvas();
}
function nextLevel(){for(const l of LEVELS.PICK)if(!prog.pick[l.id])return l.id;return 1;}
function heroCanvas(){
  const cv=$('#heroCv');if(!cv)return;const L=Shear.makeLock({n:5,types:['std','spool','std','mushroom','std'],seed:5,tol:.3,xray:true});
  // static-ish animated demo: a looping bot picking in xray
  const c=cv.getContext('2d');let t0=0,S=Shear.newState(L),raf;
  function bot(dt){let tg=-1;for(let i=0;i<L.n;i++)if(!S.latched[i]&&(tg<0||L.pins[i].rank<L.pins[tg].rank))tg=i;
    let picks=[],tension=.26;if(tg>=0){const p=L.pins[tg],u=S.lift[tg]-p.d,z=Shear.zoneOf(L,tg,u);tension=(z&&S.theta>z.exit)?.08:.26;picks=[{i:tg,y:Math.min(8.4,S.lift[tg]+(u>=-.05?0:.05))}];if(u>=-.05)picks=[{i:tg,y:p.d}];}else tension=.5;
    Shear.step(L,S,dt,{tension,picks});if(S.open&&!bot.w){bot.w=1.2;}if(bot.w){bot.w-=dt;if(bot.w<=0){bot.w=0;S=Shear.newState(L);}}}
  function draw(){bot(1/60);c.clearRect(0,0,420,300);c.fillStyle='#16110d';c.fillRect(0,0,420,300);
    const sy=110,u=18;c.fillStyle='#4a5058';c.fillRect(10,20,400,sy-20);c.fillStyle='#b8902f';c.fillRect(10,sy,400,150);c.fillStyle='#1a130a';c.fillRect(10,sy+95,400,45);
    for(let i=0;i<L.n;i++){const p=L.pins[i],cx=50+i*76,l=S.lift[i],b=sy+(p.d-l)*u,dl=2.6*u,top=S.latched[i]?sy-dl:b-dl;
      c.fillStyle='#14171a';c.fillRect(cx-12,28,24,sy-28);c.fillStyle='#281c0c';c.fillRect(cx-12,sy,24,96);
      c.fillStyle=p.type==='std'?'#d8dee6':p.type==='spool'?'#d9a35a':'#c9809a';c.fillRect(cx-10,top,20,dl);
      if(p.type==='spool'){c.fillStyle='#14171a';c.fillRect(cx-10,top+dl*.35,5,dl*.3);c.fillRect(cx+5,top+dl*.35,5,dl*.3);}
      c.fillStyle='#f0d27a';const tip=sy+(9.8-l)*u;c.fillRect(cx-8,b,16,tip-b);if(S.latched[i]){c.fillStyle='#7bd36b';c.beginPath();c.arc(cx,sy-8,3.5,0,6.3);c.fill();}}
    c.strokeStyle='#ff5a3a';c.setLineDash([5,4]);c.beginPath();c.moveTo(10,sy);c.lineTo(410,sy);c.stroke();c.setLineDash([]);
    c.fillStyle=S.open?'#7bd36b':'#c8b88a';c.font='italic 14px Georgia';c.fillText(S.open?'open':'plug '+Math.round(S.theta*100)+'%',14,282);
    raf=requestAnimationFrame(draw);}
  const stop=()=>{cancelAnimationFrame(raf);};window.addEventListener('hashchange',stop,{once:true});draw();
}

/* ---------- pick level page ---------- */
function hintText(pv){
  const S=pv.S,L=pv.L;
  if(S.open)return 'It is open.';
  if(pv.tension<Shear.T0+.02)return 'The plug needs a gentle, steady turning force. Raise the tension a little — the gauge on the right, ↑/↓, or the mouse wheel.';
  if(S.falseSet>=0)return 'False set. Pin '+(S.falseSet+1)+' is a security pin whose waist has reached the shear line, so the plug turned a long way but cannot open. Ease the tension until the plug rotates back slightly, and keep pushing pin '+(S.falseSet+1)+' up past its waist.';
  const b=S.binding;
  if(b<0)return 'Every pin is set or free: keep the tension on and the plug should turn.';
  const p=L.pins[b];
  if(pv.tension>p.tmax)return 'Too much tension: pin '+(b+1)+' is binding hard and will not move. Back off a touch.';
  if(S.theta<.02)return 'Pin '+(b+1)+' is the binding pin right now (the one that jams the plug first). Lift it until it sets.';
  return 'Pin '+(b+1)+' is binding now. Lift it slowly until you feel the plug give.';
}
function pickLevel(l,isRandom){
  cur=l;
  const lock=Shear.makeLock({n:l.n,types:l.types,seed:l.seed,tol:l.tol,easy:l.easy,xray:l.mode==='xray'});
  const prev=l.id?LEVELS.PICK.find(x=>x.id===l.id-1):null,next=l.id?LEVELS.PICK.find(x=>x.id===l.id+1):null;
  view.innerHTML=`<div class="lvhead"><a class="back" href="#home">← all locks</a><h2>${l.id?l.id+'. ':''}${l.name} ${l.id?stars(prog.pick[l.id]||0):''}</h2><p>${l.brief}</p></div>
  <div class="card2 cvwrap"><canvas id="pcv" class="pick"></canvas>
  <div class="cap">Hold & drag on the lock to move the pick · drag the gauge (or ↑ ↓ / W S / wheel) for tension</div></div>
  <div class="lvgrid"><div class="status"><div class="stats"><span class="stat" id="stTime">0:00</span><span class="stat" id="stSet">set 0/${lock.n}</span><span class="stat" id="stReset">resets 0</span><span class="stat" id="stHint">no hints</span></div>
  <div class="hintbox" id="hintbox"></div><div class="btns"><button class="btn sm" id="bHint">Hint</button><button class="btn sm" id="bAgain">Reset lock</button>${isRandom?'<button class="btn sm" id="bNew">New lock</button>':''}<button class="btn sm" id="bView">View: ${l.mode}</button></div></div>
  <div class="how"><b>How</b><ul>${(l.how||[]).map(h=>'<li>'+h+'</li>').join('')||'<li>Same controls as before.</li>'}</ul></div></div>`;
  const hb=$('#hintbox');let hints=0,done=false;
  pv=new PickView($('#pcv'),lock,{mode:l.mode,onEvent:ev=>onEv(ev)});
  window.__shear=pv;
  const tm=s=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0');
  let lastMov=0;
  function onEv(e){
    if(e.t==='frame'){
      const s=pv.stats;$('#stTime').textContent=tm(s.time);$('#stSet').textContent='set '+pv.S.latched.filter(Boolean).length+'/'+lock.n;$('#stReset').textContent='resets '+s.resets;
      const mv=pv.pick.down&&pv.picksNow().length>0;HAudio.creak(pv.tension*(.4+pv.S.theta*1.2),pv.S.theta>.01&&pv.tension>Shear.T0);
    }
    else if(e.t==='input')HAudio.unlock();
    else if(e.t==='set'){HAudio.click();pv.shake=0;}
    else if(e.t==='zonein'){HAudio.thock();}
    else if(e.t==='zoneout')HAudio.zoneout();
    else if(e.t==='gritTick')HAudio.grit();
    else if(e.t==='reset'){HAudio.drop();hb.textContent='The plug relaxed and the set pins dropped. Keep a little tension on.';}
    else if(e.t==='open'&&!done){done=true;HAudio.open();setTimeout(()=>win(),900);}
  }
  function win(){
    const s=pv.stats;let st=1;if(s.resets===0)st=2;if(s.resets===0&&hints===0&&s.time<=l.par)st=3;
    if(l.id){prog.pick[l.id]=Math.max(prog.pick[l.id]||0,st);save();}
    const kc=document.createElement('canvas');kc.width=320;kc.height=90;Keying.drawKey(kc,lock.bitting,{});
    showModal(`<h2>Open!</h2><div class="bigstars">${stars(st)}</div><p>${tm(s.time)} · ${s.resets} reset${s.resets===1?'':'s'} · ${hints} hint${hints===1?'':'s'}</p>
      <p class="sm dim">The key that fits this lock — you just read its cuts with a pick, pin by pin:</p><div id="keyslot"></div><p class="sm">${lock.bitting.join('-')}</p>
      <div class="btns"><button class="btn" id="mAgain">Again</button>${isRandom?'<button class="btn" id="mNew">New lock</button>':''}${next?'<a class="btn big" href="#pick/'+next.id+'">Next lock</a>':'<a class="btn big" href="#keying">Master keying</a>'}</div>
      <p class="sm dim">1 star: open · 2: no pins dropped · 3: no hints, under ${tm(l.par)}</p>`);
    $('#keyslot').appendChild(kc);$('#mAgain').onclick=()=>{closeModal();route();};if($('#mNew'))$('#mNew').onclick=()=>{closeModal();location.hash='#random/'+(Math.floor(Math.random()*9000)+1)+'/'+l.n+'/'+(l.diff||1);};
  }
  $('#bHint').onclick=()=>{hints++;$('#stHint').textContent=hints+' hint'+(hints>1?'s':'');$('#stHint').classList.add('warn');hb.textContent=hintText(pv);};
  $('#bAgain').onclick=()=>{route();};
  if($('#bNew'))$('#bNew').onclick=()=>{location.hash='#random/'+(Math.floor(Math.random()*9000)+1)+'/'+l.n+'/'+(l.diff||1);};
  const modes=['xray','tips','blind'];
  $('#bView').onclick=()=>{pv.mode=modes[(modes.indexOf(pv.mode)+1)%3];$('#bView').textContent='View: '+pv.mode+(pv.mode!==l.mode?' (cheat)':'');};
}
function randomPage(seed,n,diff){
  seed=+seed;
  if(!seed){
    view.innerHTML=`<div class="lvhead"><h2>Random lock</h2><p>Make a lock from a seed number. Same seed, same lock: send someone the link.</p></div>
    <div class="status"><div class="trow"><span class="tl">Pins</span><select id="rn">${[3,4,5,6,7].map(k=>'<option'+(k===5?' selected':'')+'>'+k+'</option>').join('')}</select></div>
    <div class="trow"><span class="tl">Security</span><select id="rd"><option value="0">plain pins, forgiving</option><option value="1" selected>some spools</option><option value="2">spools, mushrooms, serrated</option><option value="3">cruel: tight tolerance</option></select></div>
    <div class="trow"><span class="tl">View</span><select id="rm"><option value="xray">cutaway</option><option value="tips" selected>tips only</option><option value="blind">blind</option></select></div>
    <div class="trow"><span class="tl">Seed</span><input class="num" id="rs" value="${Math.floor(Math.random()*9000)+1}"><button class="btn sm" id="rgo">Make it</button></div></div>`;
    $('#rgo').onclick=()=>{location.hash='#random/'+(+$('#rs').value||1)+'/'+$('#rn').value+'/'+$('#rd').value+'/'+$('#rm').value;};
    return;
  }
  const h=location.hash.split('/');const mode=h[4]||'tips';
  const sp=LEVELS.randomSpec(seed,+n||5,+diff||0,mode);sp.diff=+diff||0;
  pickLevel(sp,true);
}
function about(){
  view.innerHTML=`<div class="prose"><h2>How a pin tumbler lock works</h2>
  <p>A cylinder lock is a <b>plug</b> inside a <b>housing</b>. The plug must rotate to open the lock; <b>pin stacks</b> bridging the gap between them stop it. Each stack is a <b>bottom pin</b> (touching the key), a <b>driver pin</b> above it, and a spring. The right key lifts every stack so the gap between bottom and driver pins sits exactly on the <b>shear line</b>: the circle where plug meets housing. Then nothing bridges the gap and the plug turns.</p>
  <h3>Why picking works: binding</h3>
  <p>The chambers are drilled a few hundredths of a millimetre off a perfect line. Put light turning force on the plug and it can only twist until <i>one</i> pin stack jams across the shear line. That is the <b>binding pin</b>. Lift it to the shear line and the plug turns a hair more — until the next pin binds. The order of binding is set by the manufacturing errors, not by the order in the lock.</p>
  <h3>Security pins</h3>
  <ul><li><b>Spool</b> pins have a narrow waist. Lift one so the waist is at the shear line and the housing catches in it: the plug turns a long way — a <b>false set</b> — but is locked. Lifting the spool further forces the plug to rotate back first (<b>counter-rotation</b>).</li>
  <li><b>Mushroom</b> pins are similar with a flared head. <b>Serrated</b> pins have several small ledges that each give a tiny false click.</li></ul>
  <h3>Master keys</h3>
  <p>To let two different keys open one lock, a chamber is given a thin <b>master wafer</b> between bottom and driver pins. Now there are two heights where the stack splits at the shear line. For a chamber with a change key cut <i>c</i> and a master cut <i>m</i> the lock accepts either, per chamber, independently: with <i>k</i> chambers where they differ, <b>2<sup>k</sup></b> keys open the door, most of which nobody planned. The planning problem, <i>cross-keying</i>, is the other half of this game.</p>
  <p class="dim sm">Pin tumbler locks go back thousands of years (Egyptian wooden pin locks); Linus Yale Jr. patented the compact modern form in the 1860s. Picking is a hobby (<i>locksport</i>) — this is a model for fun and understanding; real locks vary a lot. Only pick locks you own.</p>
  <h3>What is modelled</h3>
  <p class="sm">Per chamber a tolerance sets θ<sub>b</sub>, the angle at which that stack jams. Plug angle changes with tension minus a return spring; security-pin zones have their own limit angle and an exit angle you must counter-rotate below. Set pins latch only while the plug is turned, so losing tension resets them.</p></div>`;
}
route();
})();
