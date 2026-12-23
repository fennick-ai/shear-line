(function(root){
function drawKey(cv,bitting,o){const c=cv.getContext('2d'),W=cv.width,H=cv.height;c.clearRect(0,0,W,H);
  const n=bitting.length,x0=70,pitch=Math.min(34,(W-x0-30)/n),bh=H*.58,top=H*.18;
  const g=c.createLinearGradient(0,top,0,top+bh);g.addColorStop(0,'#f1dc8f');g.addColorStop(1,'#b88f30');
  c.fillStyle=g;c.strokeStyle='#5a4416';c.lineWidth=2;c.beginPath();
  c.moveTo(x0-10,top);c.lineTo(x0+pitch*n+14,top);c.lineTo(x0+pitch*n+14,top+bh*.45);
  const cut=d=>top+bh-(d-1)/8*bh*.62-bh*.1;
  // blade bottom with cuts (depth 9 = deepest)
  const ys=bitting.map(d=>top+bh*.35+(d-1)/8*bh*.55);
  for(let i=n-1;i>=0;i--){const xc=x0+pitch*(i+.5);c.lineTo(xc+pitch*.18+ (i==n-1?8:0),ys[i]-0);c.lineTo(xc-pitch*.18,ys[i]);}
  c.lineTo(x0-10,top+bh*.9);c.closePath();c.fill();c.stroke();
  c.beginPath();c.arc(32,H*.5,26,0,6.3);c.fill();c.stroke();c.fillStyle='#2a2118';c.beginPath();c.arc(30,H*.5,8,0,6.3);c.fill();
  c.fillStyle='#2a2118';c.font='11px Georgia';c.textAlign='center';bitting.forEach((d,i)=>c.fillText(d,x0+pitch*(i+.5),top-4));
}

const $=(sel,el)=>(el||document).querySelector(sel);
const SEG_COL=['#e0c070','#7fb6d9','#d98fb0','#9bcf8a','#d9a35a'];
function drawStacks(cv,acc,key,names,lockIdx){
  const n=acc.length,cw=30,pad=8,W=n*cw+pad*2,H=190;cv.width=W;cv.height=H;const c=cv.getContext('2d');
  c.clearRect(0,0,W,H);c.fillStyle='#1c1611';c.fillRect(0,0,W,H);
  const Y0=150,base=34,dy=7.5,SYc=Y0-base;      // tip of pin for cut depth c is Y0+dy*(c-1)-? ; shear line fixed
  const tipOf=d=>Y0+dy*(d-1)-dy*0;               // deeper cut -> lower
  const shear=Y0-base;
  // housing & plug bands
  c.fillStyle='#3a4048';c.fillRect(0,0,W,shear);c.fillStyle='#8a6a2a';c.fillRect(0,shear,W,H-shear);
  let allOk=true;
  for(let i=0;i<n;i++){
    const cx=pad+i*cw+cw/2,ds=[...acc[i]].sort((a,b)=>a-b);
    const lo=ds[0];const Lb=base+dy*(lo-1);       // bottom pin length
    const tip=tipOf(key[i]);
    // segments bottom->top
    const segs=[{len:Lb,col:'#f0d27a'}];
    for(let k=1;k<ds.length;k++)segs.push({len:dy*(ds[k]-ds[k-1]),col:SEG_COL[k]});
    let y=tip;const w=18;
    c.fillStyle='#14110d';c.fillRect(cx-11,6,22,H-6-6);
    let tot=0;segs.forEach(s=>tot+=s.len);
    // driver: grey above stack, length 56
    let ytop=tip;const bounds=[];
    for(const sg of segs){c.fillStyle=sg.col;c.fillRect(cx-w/2,y-sg.len,w,sg.len);c.strokeStyle='#0008';c.strokeRect(cx-w/2+.5,y-sg.len+.5,w-1,sg.len-1);y-=sg.len;bounds.push(y);}
    c.fillStyle='#c9d0d8';const dt=Math.max(8,y-56);c.fillRect(cx-w/2,dt,w,y-dt);c.strokeStyle='#0008';c.strokeRect(cx-w/2+.5,dt+.5,w-1,y-dt-1);
    // is some split exactly on the shear line? (a split = boundary between segments or top of the last)
    const ok=bounds.some(b=>Math.abs(b-shear)<.6);
    if(!ok)allOk=false;
    c.fillStyle=ok?'#7bd36b':'#e5603f';c.beginPath();c.arc(cx,shear-9,3.5,0,6.3);c.fill();
    c.fillStyle='#e8d29a';c.font='10px Georgia';c.textAlign='center';c.fillText(key[i],cx,H-3);
    // pin tip marker
    c.fillStyle='#2a2118';c.beginPath();c.moveTo(cx-5,tip);c.lineTo(cx,tip+5);c.lineTo(cx+5,tip);c.fill();
  }
  c.setLineDash([4,3]);c.strokeStyle='#ff5a3a';c.beginPath();c.moveTo(0,shear);c.lineTo(W,shear);c.stroke();c.setLineDash([]);
  return allOk;
}

function home(v){
  const P=UI.prog();
  v.innerHTML=`<div class="lvhead"><h2>Master keying</h2><p>Real buildings need keys that open one door, a few doors, or all of them. Do it with pin stacks: add a thin <b>master wafer</b> and a chamber accepts <i>either</i> of two cut depths. The catch is that every chamber chooses independently, so a lock where the change key and the master differ in <i>k</i> places accepts 2<sup>k</sup> keys. Most of them nobody ever cut.</p></div>
  <div class="cards" id="kcards"></div>
  <div class="prose"><h3>The rules of the job</h3><ul><li>Each master key must open exactly the doors it is for and none other. No door's own key may open another door. (<i>Interchange</i>: the classic bug.)</li><li>Neighbouring cuts may differ by at most 7 depth steps (the <i>MACS</i> rule: a deeper difference would make a key that snaps).</li><li>Score: fewer <b>ghost keys</b> is better. A ghost key is a bitting that opens a lock but isn't one of the keys you intended. You will find them, and you can click any lock to list them.</li></ul></div>`;
  const cards=$('#kcards',v);
  (window.KEYLEVELS||[]).forEach(l=>{const s=P.key[l.id]||0;const a=document.createElement('a');a.className='card'+(s?' done':'');a.href='#key/'+l.id;
    a.innerHTML=`<div class="thumb"><span class="brief">${l.id}</span></div><div class="cn">${l.name}</div><div class="cs">${l.sys.locks.length} lock${l.sys.locks.length>1?'s':''} · ${l.sys.masters.length} master${l.sys.masters.length>1?'s':''} · ${l.sys.n} pins</div><div>${UI.stars(s)}</div>`;cards.appendChild(a);});
}

function level(v,id){
  const lv=(window.KEYLEVELS||[]).find(l=>l.id===id)||window.KEYLEVELS[0];
  const sys=lv.sys,n=sys.n,nL=sys.locks.length;
  const saved=UI.store.get('keyst'+lv.id,null);
  let mk=saved&&saved.length===sys.masters.length?saved:sys.masters.map((m,j)=>{ // start from a plausible shifted copy of lock 0's key
    const k=sys.locks[m.opens[0]].key.map((d,i)=>Math.max(1,Math.min(9,d+((i+j)%2?1:-1))));for(let i=1;i<k.length;i++)k[i]=Math.max(k[i-1]-7,Math.min(k[i-1]+7,k[i]));return k;});
  let sel=nL; // selected key to insert in all locks
  const next=(window.KEYLEVELS||[]).find(l=>l.id===lv.id+1);
  v.innerHTML=`<div class="lvhead"><a class="back" href="#keying">← keying jobs</a><h2>${lv.id}. ${lv.name} ${UI.stars(UI.prog().key[lv.id]||0)}</h2><p>${lv.brief}</p></div>
  <div class="card2"><h3>Doors <span class="dim sm">— each pin stack drawn with the selected key inserted; click a key name to try it in every lock</span></h3><div class="locks" id="locks"></div></div>
  <div class="lvgrid"><div><div class="card2"><h3>Keys</h3><div id="keys"></div></div>
  <div class="card2"><h3>Who can open what</h3><div id="matrix"></div></div></div>
  <div><div class="status" id="verdict"></div>
  <div class="how"><b>How the stack works</b><ul><li>Each chamber is a <b style="color:#b98a1a">bottom pin</b> then coloured <b>master wafers</b> then a grey driver pin. A key lifts the stack until <i>some</i> boundary sits on the dashed shear line (green dot).</li><li>More wafers, more depths accepted. A chamber with two depths accepts either.</li><li>Use − / + on a master key to change a cut. Deeper cut = bigger number.</li></ul></div></div></div>`;
  const locksEl=$('#locks',v),keysEl=$('#keys',v),matEl=$('#matrix',v),verEl=$('#verdict',v);
  function names(){return sys.locks.map(l=>l.name+' key').concat(sys.masters.map(m=>m.name));}
  function render(){
    UI.store.set('keyst'+lv.id,mk);
    const E=Shear.evalSystem(sys,mk);const keys=E.keys,nm=names();
    // locks
    locksEl.innerHTML='';
    sys.locks.forEach((l,L)=>{const d=document.createElement('div');d.className='lk';
      const cv=document.createElement('canvas');cv.className='stk';
      const ok=drawStacks(cv,E.acc[L],keys[sel],nm,L);
      d.innerHTML=`<div class="lkn">${l.name}</div>`;d.appendChild(cv);
      const info=document.createElement('div');info.className='lki';
      const g=E.per[L].count-E.per[L].intended;
      info.innerHTML=`<span class="${ok?'okc':'nok'}">${ok?'opens':'locked'}</span> · ${E.per[L].count} keys fit${g?', <b>'+g+' ghost'+(g>1?'s':'')+'</b>':''}`;
      d.appendChild(info);d.onclick=()=>ghostList(L,E);locksEl.appendChild(d);});
    // keys
    keysEl.innerHTML='';
    keys.forEach((k,ki)=>{
      const isM=ki>=nL,row=document.createElement('div');row.className='krow'+(ki===sel?' sel':'');
      const lab=document.createElement('div');lab.className='klab';lab.innerHTML=`<b>${nm[ki]}</b><br><span class="sm dim">${isM?'opens '+(sys.masters[ki-nL].opens.length===nL?'every door':sys.masters[ki-nL].opens.map(i=>sys.locks[i].name).join(', ')):'fixed'}</span>`;
      lab.onclick=()=>{sel=ki;render();};row.appendChild(lab);
      const kc=document.createElement('canvas');kc.width=Math.max(260,n*34+110);kc.height=76;drawKey(kc,k);kc.onclick=()=>{sel=ki;render();};row.appendChild(kc);
      if(isM){const ed=document.createElement('div');ed.className='ked';
        k.forEach((d,i)=>{const c=document.createElement('div');c.className='ce';
          c.innerHTML=`<button data-j="${ki-nL}" data-i="${i}" data-d="-1" aria-label="shallower">−</button><span>${d}</span><button data-j="${ki-nL}" data-i="${i}" data-d="1" aria-label="deeper">+</button>`;ed.appendChild(c);});
        row.appendChild(ed);}
      keysEl.appendChild(row);});
    keysEl.querySelectorAll('.ce button').forEach(b=>b.onclick=ev=>{ev.stopPropagation();const j=+b.dataset.j,i=+b.dataset.i,d=+b.dataset.d;
      mk[j][i]=Math.max(1,Math.min(9,mk[j][i]+d));HAudio.tick();render();});
    // matrix
    let h='<table class="mx"><tr><th></th>'+sys.locks.map(l=>'<th>'+l.name+'</th>').join('')+'</tr>';
    keys.forEach((k,ki)=>{h+='<tr><th class="'+(ki===sel?'sel':'')+'">'+nm[ki]+'</th>';
      sys.locks.forEach((l,L)=>{const o=E.matrix[ki][L],want=ki<nL?ki===L:sys.masters[ki-nL].opens.includes(L);
        h+='<td class="'+(o&&want?'g':o?'b':'')+'">'+(o&&want?'●':o?'X':'·')+'</td>';});h+='</tr>';});
    matEl.innerHTML=h+'</table><div class="sm dim">● intended &nbsp; X opens a door it should not &nbsp; · no</div>';
    // verdict
    const par=lv.par,gh=E.ghosts;
    const st=E.valid?(gh<=par+Math.max(2,Math.round(par*.1))?3:gh<=Math.round(par*1.6)+3?2:1):0;
    let hh=`<div class="stats"><span class="stat ${E.valid?'good':'warn'}">${E.valid?'system valid':E.problems.length+' problem'+(E.problems.length>1?'s':'')}</span><span class="stat">ghost keys ${gh}</span><span class="stat">par ${par}</span></div>`;
    hh+=`<div class="meter"><div class="bar" style="width:${Math.min(100,100*par/Math.max(par,gh,1))}%"></div><span>${E.valid?UI.stars(st).replace(/<[^>]+>/g,'')&&'':''}${gh<=par?'at or under par':gh+' vs par '+par}</span></div>`;
    if(!E.valid)hh+='<div class="rules">'+E.problems.slice(0,6).map(p=>'<div class="rule">'+p.msg+'</div>').join('')+(E.problems.length>6?'<div class="sm dim">…and '+(E.problems.length-6)+' more</div>':'')+'</div>';
    else hh+=`<div class="rule ok">Every key opens exactly the doors it should. ${UI.stars(st)}</div><div class="btns"><button class="btn big" id="kdone">Commission the system</button></div>`;
    hh+=`<div class="btns"><button class="btn sm" id="kreset">Reset keys</button><button class="btn sm" id="khint">Hint</button></div><div class="hintbox" id="khbox"></div>`;
    verEl.innerHTML=hh;
    if($('#kdone',v))$('#kdone',v).onclick=()=>done(st,gh);
    $('#kreset',v).onclick=()=>{UI.store.set('keyst'+lv.id,null);level(v,lv.id);};
    $('#khint',v).onclick=()=>{$('#khbox',v).textContent=hint(E);};
  }
  function hint(E){
    if(E.problems.length){const p=E.problems[0];
      if(p.t==='extra'){return 'The idea: key and lock agree wherever the lock accepts the key\'s cut in every chamber. '+p.msg+'. Change one cut of the master where that other key had a different depth, so the two stacks no longer overlap.';}
      if(p.t==='macs')return 'Keep neighbouring cuts within 7 of each other.';
      if(p.t==='dup')return 'Two keys are cut identically: change one cut.';
      return p.msg;}
    return 'Fewer ghost keys: make each master differ from the change keys in as few places as possible. A lock whose master differs in 1 position accepts exactly 2 keys.';
  }
  function ghostList(L,E){
    const intended=new Set();E.keys.forEach((k,ki)=>{if(ki<nL?ki===L:sys.masters[ki-nL].opens.includes(L))intended.add(k.join(''))});
    const all=Shear.acceptedKeys(E.acc);const gh=all.filter(k=>!intended.has(k.join('')));
    const shown=gh.slice(0,48);
    UI.showModal(`<h2>${sys.locks[L].name}</h2><p>${all.length} keys fit this lock, ${intended.size} intended.</p><p class="sm dim">Ghost keys (${gh.length}):</p><div class="ghl">${shown.map(k=>'<code>'+k.join('')+'</code>').join(' ')||'none — a clean lock'}${gh.length>shown.length?' … +'+(gh.length-shown.length):''}</div><div class="btns"><button class="btn" id="gx">Close</button></div>`);
    $('#gx').onclick=UI.closeModal;
  }
  function done(st,gh){
    const P=UI.prog();P.key[lv.id]=Math.max(P.key[lv.id]||0,st);UI.save();HAudio.good();
    UI.showModal(`<h2>Commissioned</h2><div class="bigstars">${UI.stars(st)}</div><p>${gh} ghost keys (par ${lv.par}).</p><div class="btns"><button class="btn" id="gx">Keep tinkering</button>${next?'<a class="btn big" href="#key/'+next.id+'">Next job</a>':'<a class="btn big" href="#home">Back to the locks</a>'}</div>
    <p class="sm dim">1 star: valid · 2: within 1.6× par · 3: near par</p>`);
    $('#gx').onclick=UI.closeModal;
  }
  render();
}
root.Keying={drawKey,home,level};
})(window);
