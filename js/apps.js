'use strict';
/* ---------- virtual file system ---------- */
OS.fs=store.get('fs',null)||[{id:'w1',name:'Welcome.txt',folder:'Documents',mime:'text/plain',data:'Welcome to VibeOS!\n\nEverything here runs in your browser. Files live in your browser storage.\nOpen the Store to "download" things, then use Save in Files to keep a real copy.',date:Date.now()}];
OS.saveFs=()=>{store.set('fs',OS.fs);OS.emit('fs')};
OS.addFile=f=>{OS.fs.push({id:'f'+Date.now()+Math.random().toString(36).slice(2,6),date:Date.now(),...f});OS.saveFs()};
OS.saveToDevice=f=>{
  const a=document.createElement('a');a.download=f.name;
  a.href=f.url?f.data:URL.createObjectURL(new Blob([f.data],{type:f.mime}));
  document.body.append(a);a.click();a.remove();
};
const fsize=f=>{const n=f.url?Math.round(f.data.length*.75):new Blob([f.data]).size;return n>1048576?(n/1048576).toFixed(1)+' MB':n>1024?Math.round(n/1024)+' KB':n+' B'};
const ficon=f=>f.mime.startsWith('image')?'🖼️':f.mime.startsWith('audio')?'🎵':'📄';

/* ---------- Calculator ---------- */
OS.reg({id:'calculator',title:'Calculator',icon:'🧮',c:'#ff9f0a,#ff375f',w:300,h:440,single:1,
render(b){
  b.innerHTML='<div class="calc" tabindex="0"><div class="cx"><small></small><div class="cv">0</div></div><div class="ck"></div></div>';
  const keys=['AC','±','%','÷','7','8','9','×','4','5','6','−','1','2','3','+','0','.','='];
  let cur='0',toks=[],fresh=true;
  const cv=$('.cv',b),sm=$('small',b),box=$('.ck',b),root=$('.calc',b);
  const show=()=>{cv.textContent=cur;cv.style.fontSize=cur.length>9?'30px':'46px';sm.textContent=toks.join(' ')};
  const press=k=>{
    if(cur==='Error'&&k!=='AC')return;
    if(/\d/.test(k)){cur=fresh||cur==='0'?k:cur+k;fresh=false}
    else if(k==='.'){if(fresh){cur='0.';fresh=false}else if(!cur.includes('.'))cur+='.'}
    else if('÷×−+'.includes(k)){
      if(fresh&&toks.length){toks[toks.length-1]=k}else{toks.push(cur,k)}
      fresh=true;
    }
    else if(k==='='){
      if(!toks.length)return;
      const ex=[...toks,cur].join('').replace(/÷/g,'/').replace(/×/g,'*').replace(/−/g,'-');
      let r;try{r=/^[\d+\-*/.() ]+$/.test(ex)?Function('"use strict";return ('+ex+')')():NaN}catch{r=NaN}
      cur=Number.isFinite(r)?String(+r.toPrecision(12)):'Error';toks=[];fresh=true;
    }
    else if(k==='AC'){cur='0';toks=[];fresh=true}
    else if(k==='±'){if(cur!=='0')cur=cur.startsWith('-')?cur.slice(1):'-'+cur}
    else if(k==='%'){cur=String(+(parseFloat(cur)/100).toPrecision(12))}
    show();
  };
  keys.forEach(k=>{
    const x=el('button',(k==='0'?'z ':'')+('÷×−+='.includes(k)?'op':'AC±%'.includes(k)&&k.length<=2&&!/\d/.test(k)?'fn':''),k);
    x.onclick=()=>press(k);box.append(x);
  });
  root.onkeydown=e=>{
    const m={'/':'÷','*':'×','-':'−','+':'+','Enter':'=','=':'=','Escape':'AC','Backspace':'AC','.':'.','%':'%'};
    const k=/^\d$/.test(e.key)?e.key:m[e.key];if(k){e.preventDefault();press(k)}
  };
  root.focus();show();
}});

/* ---------- Notes ---------- */
OS.reg({id:'notes',title:'Notes',icon:'📝',c:'#ffd60a,#ff9f0a',w:600,h:420,single:1,
render(b){
  let notes=store.get('notes',[{id:1,t:'Hello',x:'Write something here. It saves automatically.'}]),cur=notes[0].id;
  b.innerHTML='<div class="nt"><aside><button class="nw">＋ New note</button><div class="nl"></div></aside><main><input class="nti" placeholder="Title"><textarea placeholder="Start typing…"></textarea><div class="nf"><button data-a="dl">Download .txt</button><button data-a="del">Delete note</button></div></main></div>';
  const list=$('.nl',b),ti=$('.nti',b),ta=$('textarea',b);
  const save=()=>store.set('notes',notes);
  const get=()=>notes.find(n=>n.id===cur);
  const draw=(load=true)=>{
    list.innerHTML=notes.map(n=>`<div class="ni${n.id===cur?' on':''}" data-id="${n.id}">${esc(n.t||'Untitled')}</div>`).join('');
    if(load){const n=get();ti.value=n?n.t:'';ta.value=n?n.x:''}
  };
  list.onclick=e=>{const i=e.target.closest('.ni');if(i){cur=+i.dataset.id;draw()}};
  $('.nw',b).onclick=()=>{const n={id:Date.now(),t:'',x:''};notes.unshift(n);cur=n.id;save();draw();ti.focus()};
  ti.oninput=()=>{get().t=ti.value;save();draw(false)};
  ta.oninput=()=>{get().x=ta.value;save()};
  $('[data-a=dl]',b).onclick=()=>{const n=get();OS.saveToDevice({name:(n.t||'note')+'.txt',mime:'text/plain',data:n.x})};
  $('[data-a=del]',b).onclick=()=>{notes=notes.filter(n=>n.id!==cur);if(!notes.length)notes=[{id:Date.now(),t:'',x:''}];cur=notes[0].id;save();draw()};
  draw();
}});

/* ---------- Viewer (hidden from dock) ---------- */
OS.reg({id:'viewer',title:'Viewer',icon:'👁️',c:'#8e8e93,#636366',w:520,h:400,hide:1,
render(b,w,o){
  const f=o.file;w.setTitle(f.name);
  if(f.mime.startsWith('image'))b.innerHTML=`<div class="vw"><img alt="${esc(f.name)}" src="${f.url?f.data:'data:'+f.mime+';charset=utf-8,'+encodeURIComponent(f.data)}"></div>`;
  else if(f.mime.startsWith('audio'))b.innerHTML=`<div class="vw"><div style="font-size:60px">🎵</div><div>${esc(f.name)}</div><audio controls src="${f.data}"></audio></div>`;
  else b.innerHTML=`<div class="vw"><pre>${esc(f.data)}</pre></div>`;
}});

/* ---------- Files ---------- */
OS.reg({id:'files',title:'Files',icon:'📁',c:'#64d2ff,#0a84ff',w:680,h:420,single:1,
render(b,w,o={}){
  let fold=o.folder||'Downloads';
  const ic={Downloads:'⬇️',Documents:'📄',Pictures:'🖼️'};
  b.innerHTML='<div class="fl"><aside></aside><main></main></div>';
  const side=$('aside',b),main=$('main',b);
  const draw=()=>{
    side.innerHTML=Object.keys(ic).map(f=>`<div class="sbi${f===fold?' on':''}" data-f="${f}">${ic[f]} ${f}</div>`).join('');
    const l=OS.fs.filter(x=>x.folder===fold);
    main.innerHTML=`<h3>${fold}</h3>`+(l.length?l.map(f=>`<div class="fr" data-id="${f.id}"><span class="fi">${ficon(f)}</span><span class="fn">${esc(f.name)}</span><span class="fs">${fsize(f)}</span><button data-a="open">Open</button><button data-a="save" title="Save a real copy to your device">Save</button><button data-a="del" title="Delete">✕</button></div>`).join(''):'<p class="empty">Nothing here yet. Get files from the Store or save a drawing from Paint.</p>');
  };
  side.onclick=e=>{const i=e.target.closest('.sbi');if(i){fold=i.dataset.f;draw()}};
  main.onclick=e=>{
    const bt=e.target.closest('button'),row=e.target.closest('.fr');if(!bt||!row)return;
    const f=OS.fs.find(x=>x.id===row.dataset.id);
    if(bt.dataset.a==='open')OS.open('viewer',{file:f});
    if(bt.dataset.a==='save')OS.saveToDevice(f);
    if(bt.dataset.a==='del'){OS.fs=OS.fs.filter(x=>x!==f);OS.saveFs()}
  };
  w.off.push(OS.on('fs',draw));w.go=f=>{fold=f;draw()};draw();
},
onOpen(w,o){if(o.folder)w.go(o.folder)}});

/* ---------- Store (simulated downloads) ---------- */
const svgArt=(a,b,c)=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset=".5" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></linearGradient></defs><rect width="1600" height="900" fill="url(#g)"/><circle cx="1200" cy="260" r="170" fill="#fff" opacity=".14"/><circle cx="380" cy="640" r="260" fill="#fff" opacity=".08"/></svg>`;
function makeWav(){
  const sr=11025,notes=[261.6,329.6,392,523.3,392,329.6,293.7,349.2],n=Math.floor(sr*.4),N=n*notes.length,buf=new ArrayBuffer(44+N*2),v=new DataView(buf);
  const ws=(o,s)=>[...s].forEach((c,i)=>v.setUint8(o+i,c.charCodeAt(0)));
  ws(0,'RIFF');v.setUint32(4,36+N*2,true);ws(8,'WAVEfmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,sr,true);v.setUint32(28,sr*2,true);v.setUint16(32,2,true);v.setUint16(34,16,true);ws(36,'data');v.setUint32(40,N*2,true);
  notes.forEach((f,k)=>{for(let i=0;i<n;i++){v.setInt16(44+(k*n+i)*2,Math.sin(2*Math.PI*f*i/sr)*Math.min(1,i/200)*Math.exp(-3*i/n)*12000,true)}});
  let s='';new Uint8Array(buf).forEach(x=>s+=String.fromCharCode(x));return 'data:audio/wav;base64,'+btoa(s);
}
const CATALOG=[
  {name:'Aurora Wallpaper.svg',desc:'Teal and violet gradient, 1600×900',icon:'🌌',folder:'Pictures',mime:'image/svg+xml',gen:()=>svgArt('#0f2027','#2c7a7b','#b794f4')},
  {name:'Sunset Wallpaper.svg',desc:'Warm orange to pink gradient',icon:'🌇',folder:'Pictures',mime:'image/svg+xml',gen:()=>svgArt('#2b1055','#d53369','#ffb347')},
  {name:'Chill Loop.wav',desc:'A tiny 3-second synth melody',icon:'🎧',folder:'Downloads',mime:'audio/wav',url:1,gen:makeWav},
  {name:'Vibes Playlist.txt',desc:'Plain-text tracklist for good moods',icon:'🎶',folder:'Documents',mime:'text/plain',gen:()=>'VibeOS Playlist\n\n1. Midnight Drive\n2. Soft Static\n3. Window Seat\n4. Neon Rain\n5. Slow Sunday\n'},
  {name:'Cheat Sheet.md',desc:'Keyboard and desktop tips',icon:'📘',folder:'Documents',mime:'text/markdown',gen:()=>'# VibeOS tips\n\n- Double-click a title bar to maximize\n- Right-click the desktop for shortcuts\n- Esc closes menus and Start\n- Drag the bottom-right corner to resize windows\n'}
];
OS.reg({id:'store',title:'Store',icon:'⬇️',c:'#bf5af2,#5e5ce6',w:560,h:420,single:1,
render(b){
  b.innerHTML='<div class="st"><h3>Downloads</h3><p class="empty" style="margin-bottom:8px">Simple files only: images, audio and text. Nothing runs here.</p></div>';
  const box=$('.st',b);
  CATALOG.forEach(it=>{
    const r=el('div','sr',`<div class="fi" style="font-size:30px">${it.icon}</div><div class="info"><b>${esc(it.name)}</b><small>${esc(it.desc)}</small></div><button class="pri">Download</button>`);
    const btn=$('button',r);
    btn.onclick=()=>{
      const pg=el('div','pg','<i></i>');btn.replaceWith(pg);
      let p=0;const t=setInterval(()=>{
        p=Math.min(100,p+Math.random()*13+3);$('i',pg).style.width=p+'%';
        if(p>=100){
          clearInterval(t);
          OS.addFile({name:it.name,folder:it.folder,mime:it.mime,url:!!it.url,data:it.gen()});
          const nb=el('button','','Download again');nb.onclick=btn.onclick;pg.replaceWith(nb);
          OS.toast(it.name+' downloaded',{l:'Show',f:()=>OS.open('files',{folder:it.folder})});
        }
      },200);
    };
    box.append(r);
  });
}});

/* ---------- Browser ---------- */
OS.reg({id:'browser',title:'Browser',icon:'🌐',c:'#34c759,#0a84ff',w:760,h:500,
render(b,w){
  b.innerHTML='<div class="br"><div class="bt"><button data-a="home" title="Home">⌂</button><button data-a="reload" title="Reload">⟳</button><form><input placeholder="Search Google or type a URL"></form><button data-a="ext" title="Open in a real tab">↗</button></div><div class="bv"></div></div>';
  const v=$('.bv',b),inp=$('.bt input',b);let cur='';
  const real=u=>window.open(u,'_blank','noopener');
  const go=q=>{
    q=q.trim();if(!q)return;
    const isUrl=/^https?:\/\//i.test(q)||/^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(q);
    if(!isUrl)return real('https://www.google.com/search?q='+encodeURIComponent(q));
    const u=/^https?:/i.test(q)?q:'https://'+q;
    let host='';try{host=new URL(u).hostname}catch{return OS.toast('That address is not valid.')}
    if(/(^|\.)google\./.test(host))return real(u);
    cur=u;inp.value=u;w.setTitle(host);
    v.innerHTML=`<div class="bn">Blank page? That site blocks embedding. <a>Open in a real tab</a></div><iframe sandbox="allow-scripts allow-same-origin allow-forms allow-popups" src="${esc(u)}" title="page"></iframe>`;
    $('.bn a',v).onclick=()=>real(u);
  };
  const home=()=>{
    cur='';inp.value='';w.setTitle('Browser');
    const L=[['G','#4285f4'],['o','#ea4335'],['o','#fbbc05'],['g','#4285f4'],['l','#34a853'],['e','#ea4335']].map(([c,k])=>`<span style="color:${k}">${c}</span>`).join('');
    v.innerHTML=`<div class="gh"><div class="glogo">${L}</div><form class="gs"><span>🔍</span><input placeholder="Search Google" aria-label="Search Google"></form><div class="gb"><button data-s>Google Search</button><button data-l>I'm Feeling Lucky</button></div><div class="ql"><a data-u="https://en.wikipedia.org/wiki/Main_Page"><div class="ico" style="background:#eee">📖</div>Wikipedia</a><a data-u="https://www.openstreetmap.org"><div class="ico" style="background:#d9f0d0">🗺️</div>Maps</a><a data-u="https://example.com"><div class="ico" style="background:#e6e6ff">🧪</div>Example</a><a data-u="https://mail.google.com"><div class="ico" style="background:#fde0dc">✉️</div>Gmail</a></div></div>`;
    const gi=$('.gs input',v),f=$('.gs',v);
    f.onsubmit=e=>{e.preventDefault();go(gi.value)};
    $('[data-s]',v).onclick=()=>go(gi.value);
    $('[data-l]',v).onclick=()=>{if(gi.value.trim())real('https://www.google.com/search?btnI=1&q='+encodeURIComponent(gi.value))};
    $$('.ql a',v).forEach(a=>a.onclick=()=>go(a.dataset.u));
    gi.focus();
  };
  $('.bt form',b).onsubmit=e=>{e.preventDefault();go(inp.value)};
  $('[data-a=home]',b).onclick=home;
  $('[data-a=reload]',b).onclick=()=>cur?go(cur):home();
  $('[data-a=ext]',b).onclick=()=>real(cur||'https://www.google.com');
  home();
}});

/* ---------- Terminal ---------- */
OS.reg({id:'terminal',title:'Terminal',icon:'⌨️',c:'#3a3a3c,#111',w:560,h:360,
render(b,w){
  b.innerHTML='<div class="term"><div class="out"></div><div class="ln"><span class="ps"></span><input spellcheck="false" autocapitalize="off" autocomplete="off" aria-label="Command"></div></div>';
  const out=$('.out',b),inp=$('input',b),root=$('.term',b),ps=$('.ps',b);
  const hist=[];let hi=0;
  const prompt=()=>ps.textContent=OS.cfg.user.toLowerCase().replace(/\s+/g,'')+'@vibeos ~ %';
  const say=t=>{const p=el('pre');p.textContent=t;out.append(p)};
  const cmds={
    help:()=>'Commands: help, whoami, date, ls, echo <text>, open <app>, apps, theme <dark|light>, neofetch, clear',
    whoami:()=>OS.cfg.user,
    date:()=>new Date().toString(),
    ls:()=>OS.fs.map(f=>f.folder+'/'+f.name).join('\n')||'(empty)',
    echo:a=>a.join(' '),
    apps:()=>Object.values(OS.apps).filter(a=>!a.hide).map(a=>a.id).join('  '),
    open:a=>OS.apps[a[0]]&&!OS.apps[a[0]].hide?(OS.open(a[0]),'Opening '+a[0]+'…'):'Unknown app. Type "apps" to list them.',
    theme:a=>['dark','light'].includes(a[0])?(OS.set('theme',a[0]),'Theme set to '+a[0]):'Usage: theme dark|light',
    neofetch:()=>`   ✦        ${OS.cfg.user}@vibeos\n  ✦✦✦       OS: VibeOS 1.0\n   ✦        Host: ${navigator.platform||'Browser'}\n            Windows open: ${OS.wins.length}\n            Files: ${OS.fs.length}\n            Theme: ${OS.cfg.theme}`,
    clear:()=>{out.innerHTML='';return null}
  };
  inp.onkeydown=e=>{
    if(e.key==='Enter'){
      const line=inp.value.trim();say(ps.textContent+' '+line);inp.value='';
      if(line){hist.push(line);hi=hist.length;const[c,...a]=line.split(/\s+/);const r=cmds[c]?cmds[c](a):`command not found: ${c}`;if(r!=null)say(r)}
      root.scrollTop=root.scrollHeight;
    }else if(e.key==='ArrowUp'){e.preventDefault();hi=Math.max(0,hi-1);inp.value=hist[hi]||''}
    else if(e.key==='ArrowDown'){e.preventDefault();hi=Math.min(hist.length,hi+1);inp.value=hist[hi]||''}
  };
  root.onclick=()=>inp.focus();prompt();say('VibeOS Terminal. Type "help" to see what works.');inp.focus();
}});

/* ---------- Paint ---------- */
OS.reg({id:'paint',title:'Paint',icon:'🎨',c:'#ff375f,#ff9f0a',w:640,h:480,
render(b){
  b.innerHTML='<div class="pn"><div class="pt"><input type="color" value="#0a84ff" aria-label="Color"><input type="range" min="1" max="40" value="6" aria-label="Brush size"><button data-a="eraser">Eraser</button><button data-a="clear">Clear</button><button data-a="save" class="pri">Save to Pictures</button></div><div class="pc"><canvas width="900" height="600"></canvas></div></div>';
  const cv=$('canvas',b),ctx=cv.getContext('2d'),col=$('[type=color]',b),sz=$('[type=range]',b);
  let er=false,draw=false,lx=0,ly=0,n=1;
  ctx.fillStyle='#fff';ctx.fillRect(0,0,cv.width,cv.height);ctx.lineCap=ctx.lineJoin='round';
  const pos=e=>{const r=cv.getBoundingClientRect();return[(e.clientX-r.left)*cv.width/r.width,(e.clientY-r.top)*cv.height/r.height]};
  cv.onpointerdown=e=>{draw=true;[lx,ly]=pos(e);cv.setPointerCapture(e.pointerId);ctx.beginPath();ctx.arc(lx,ly,sz.value/2,0,7);ctx.fillStyle=er?'#fff':col.value;ctx.fill()};
  cv.onpointermove=e=>{if(!draw)return;const[x,y]=pos(e);ctx.strokeStyle=er?'#fff':col.value;ctx.lineWidth=sz.value;ctx.beginPath();ctx.moveTo(lx,ly);ctx.lineTo(x,y);ctx.stroke();lx=x;ly=y};
  cv.onpointerup=cv.onpointercancel=()=>draw=false;
  $('[data-a=eraser]',b).onclick=e=>{er=!er;e.currentTarget.style.outline=er?'2px solid var(--accent)':''};
  $('[data-a=clear]',b).onclick=()=>{ctx.fillStyle='#fff';ctx.fillRect(0,0,cv.width,cv.height)};
  $('[data-a=save]',b).onclick=()=>{OS.addFile({name:'Drawing '+(n++)+'.png',folder:'Pictures',mime:'image/png',url:true,data:cv.toDataURL('image/png')});OS.toast('Saved to Pictures',{l:'Show',f:()=>OS.open('files',{folder:'Pictures'})})};
}});

/* ---------- Settings ---------- */
OS.reg({id:'settings',title:'Settings',icon:'⚙️',c:'#8e8e93,#48484a',w:620,h:440,single:1,
render(b,w,o={}){
  const tabs=['Appearance','Wallpaper','Account','Storage','About'];let tab=o.tab||'Appearance';
  b.innerHTML='<div class="set"><aside></aside><main></main></div>';
  const side=$('aside',b),main=$('main',b);
  const draw=()=>{
    side.innerHTML=tabs.map(t=>`<div class="sbi${t===tab?' on':''}" data-t="${t}">${t}</div>`).join('');
    if(tab==='Appearance')main.innerHTML=`<h3>Appearance</h3><div class="row"><span>Dark mode</span><button data-a="theme">${OS.cfg.theme==='dark'?'Switch to light':'Switch to dark'}</button></div><div class="row"><span>Accent color</span><div class="sw">${ACCENTS.map(c=>`<i data-c="${c}" style="background:${c}" class="${c===OS.cfg.accent?'on':''}"></i>`).join('')}</div></div>`;
    if(tab==='Wallpaper')main.innerHTML=`<h3>Wallpaper</h3><div class="wg">${WALLS.map((x,i)=>`<div data-w="${i}" class="${i===OS.cfg.wall?'on':''}" style="background:${x[1]}">${x[0]}</div>`).join('')}</div>`;
    if(tab==='Account')main.innerHTML=`<h3>Account</h3><div class="row"><span>Display name</span><input value="${esc(OS.cfg.user)}" maxlength="24" aria-label="Display name"></div>`;
    if(tab==='Storage')main.innerHTML=`<h3>Storage</h3><div class="row"><span>${OS.fs.length} files saved in this browser</span><button data-a="wipe">Reset VibeOS</button></div><p class="empty">Reset erases files, notes and settings stored by VibeOS in this browser.</p>`;
    if(tab==='About')main.innerHTML='<h3>About VibeOS</h3><div class="row"><span>Version</span><span>1.0</span></div><div class="row"><span>Built with</span><span>HTML, CSS, JavaScript</span></div><p class="empty">A desktop-feel website: macOS menu bar and window controls, Windows taskbar and Start menu. Apps are simulated and nothing executes.</p>';
  };
  side.onclick=e=>{const i=e.target.closest('.sbi');if(i){tab=i.dataset.t;draw()}};
  main.onclick=e=>{
    const t=e.target;
    if(t.dataset.a==='theme')OS.set('theme',OS.cfg.theme==='dark'?'light':'dark');
    if(t.dataset.c)OS.set('accent',t.dataset.c);
    if(t.dataset.w)OS.set('wall',+t.dataset.w);
    if(t.dataset.a==='wipe'){if(t.dataset.sure){Object.keys(localStorage).filter(k=>k.startsWith('vibeos:')).forEach(k=>localStorage.removeItem(k));location.reload()}else{t.dataset.sure=1;t.textContent='Click again to confirm'}}
  };
  main.oninput=e=>{if(e.target.tagName==='INPUT'&&tab==='Account')OS.set('user',e.target.value||'Guest')};
  w.off.push(OS.on('cfg',()=>{if(tab!=='Account')draw()}));
  w.tab=t=>{tab=t;draw()};draw();
},
onOpen(w,o){if(o.tab)w.tab(o.tab)}});
