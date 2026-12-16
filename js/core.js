'use strict';
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const el=(t,c,h)=>{const e=document.createElement(t);if(c)e.className=c;if(h!=null)e.innerHTML=h;return e};
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const store={
  get(k,d){try{const v=localStorage.getItem('vibeos:'+k);return v==null?d:JSON.parse(v)}catch{return d}},
  set(k,v){try{localStorage.setItem('vibeos:'+k,JSON.stringify(v))}catch{OS.toast('Storage is full. Delete some files.')}}
};
const WALLS=[
  ['Nebula','linear-gradient(135deg,#1a1033,#3b1d6e 40%,#c2185b 80%,#ff7043)'],
  ['Ocean','linear-gradient(160deg,#02111f,#0b4f6c 50%,#20bf9f)'],
  ['Dusk','linear-gradient(150deg,#232526,#414345 40%,#ff6a3d 100%)'],
  ['Mint','linear-gradient(135deg,#c6f1e7,#8fd3c1 50%,#f7e3a1)'],
  ['Graphite','radial-gradient(circle at 30% 20%,#3a3f4b,#14161b 70%)'],
  ['Candy','linear-gradient(135deg,#ff9a9e,#fad0c4 40%,#a18cd1)']
];
const ACCENTS=['#0a84ff','#bf5af2','#ff375f','#ff9f0a','#30d158','#64d2ff'];

const OS={
  apps:{},wins:[],z:10,ev:{},front:null,_m:null,
  cfg:Object.assign({theme:'dark',accent:'#0a84ff',wall:0,user:'Guest'},store.get('cfg',{})),
  reg(a){this.apps[a.id]=a},
  on(e,f){(this.ev[e]??=[]).push(f);return()=>{this.ev[e]=this.ev[e].filter(x=>x!==f)}},
  emit(e,...a){(this.ev[e]||[]).forEach(f=>f(...a))},
  set(k,v){this.cfg[k]=v;store.set('cfg',this.cfg);this.apply();this.emit('cfg')},
  apply(){
    document.documentElement.dataset.theme=this.cfg.theme;
    document.documentElement.style.setProperty('--accent',this.cfg.accent);
    document.body.style.background=WALLS[this.cfg.wall][1];
    $('#su').textContent=this.cfg.user;
  },
  icon(a,cls=''){return `<div class="ico ${cls}" style="background:linear-gradient(145deg,${a.c.split(',').join(',')})">${a.icon}</div>`},

  open(id,o={}){
    const app=this.apps[id];if(!app)return;
    const ex=this.wins.find(w=>w.app===app);
    if(app.single&&ex){if(ex.min)this.minimize(ex,false);this.focus(ex);app.onOpen&&app.onOpen(ex,o);return ex}
    const n=this.wins.length%7,W=Math.min(app.w||560,innerWidth-12),H=Math.min(app.h||400,innerHeight-120);
    const e=el('div','win');
    e.style.cssText=`width:${W}px;height:${H}px;left:${Math.max(6,(innerWidth-W)/2+(n-3)*26)}px;top:${Math.max(34,Math.min(innerHeight-H-90,50+n*26))}px`;
    e.innerHTML='<div class="tb"><div class="lights"><i class="l x">✕</i><i class="l m">–</i><i class="l z">+</i></div><div class="ttl"></div><div class="sp"></div></div><div class="body"></div><div class="rs"></div>';
    const w={app,el:e,min:false,off:[],onclose:null,setTitle:t=>{$('.ttl',e).textContent=t}};
    w.setTitle(app.title);
    $('.x',e).onclick=()=>this.close(w);
    $('.m',e).onclick=()=>this.minimize(w,true);
    $('.z',e).onclick=()=>this.maximize(w);
    e.addEventListener('pointerdown',()=>{if(this.front!==w)this.focus(w)},true);
    const tb=$('.tb',e);
    tb.addEventListener('dblclick',ev=>{if(!ev.target.closest('.lights'))this.maximize(w)});
    tb.addEventListener('pointerdown',ev=>{
      if(ev.target.closest('.lights')||e.classList.contains('max'))return;
      const sx=ev.clientX-e.offsetLeft,sy=ev.clientY-e.offsetTop;
      tb.setPointerCapture(ev.pointerId);document.body.classList.add('drag');
      const mv=m=>{e.style.left=Math.min(innerWidth-80,Math.max(80-e.offsetWidth,m.clientX-sx))+'px';e.style.top=Math.min(innerHeight-90,Math.max(28,m.clientY-sy))+'px'};
      const up=()=>{tb.removeEventListener('pointermove',mv);tb.removeEventListener('pointerup',up);document.body.classList.remove('drag')};
      tb.addEventListener('pointermove',mv);tb.addEventListener('pointerup',up);
    });
    const rs=$('.rs',e);
    rs.addEventListener('pointerdown',ev=>{
      if(e.classList.contains('max'))return;
      const x0=ev.clientX,y0=ev.clientY,w0=e.offsetWidth,h0=e.offsetHeight;
      rs.setPointerCapture(ev.pointerId);document.body.classList.add('drag');
      const mv=m=>{e.style.width=Math.max(280,w0+m.clientX-x0)+'px';e.style.height=Math.max(200,h0+m.clientY-y0)+'px'};
      const up=()=>{rs.removeEventListener('pointermove',mv);rs.removeEventListener('pointerup',up);document.body.classList.remove('drag')};
      rs.addEventListener('pointermove',mv);rs.addEventListener('pointerup',up);
    });
    $('#desk').append(e);this.wins.push(w);
    app.render($('.body',e),w,o);
    this.focus(w);this.hideStart();
    return w;
  },
  top(){return this.wins.filter(w=>!w.min).sort((a,b)=>a.el.style.zIndex-b.el.style.zIndex).pop()||null},
  refocus(){const t=this.top();this.wins.forEach(x=>x.el.classList.toggle('active',x===t));this.front=t;$('#appname').textContent=t?t.app.title:'Desktop';this.renderTb()},
  focus(w){w.el.style.zIndex=++this.z;this.refocus()},
  minimize(w,on){w.min=on;w.el.classList.toggle('min',on);if(!on)w.el.style.zIndex=++this.z;this.refocus()},
  maximize(w){w.el.classList.toggle('max')},
  close(w){w.off.forEach(f=>f());w.onclose&&w.onclose();w.el.remove();this.wins=this.wins.filter(x=>x!==w);this.refocus()},

  renderTb(){
    const box=$('#tbi');box.innerHTML='';
    const s=el('button','tbb startbtn','✦');s.title='Start';s.onclick=ev=>{ev.stopPropagation();this.toggleStart()};box.append(s);
    Object.values(this.apps).filter(a=>!a.hide).forEach(a=>{
      const ws=this.wins.filter(w=>w.app===a);
      const b=el('button','tbb'+(ws.length?' run':'')+(ws.includes(this.front)?' act':''),this.icon(a));
      b.title=a.title;
      b.onclick=()=>{
        if(!ws.length)return this.open(a.id);
        const w=ws[ws.length-1];
        if(w.min){this.minimize(w,false);this.focus(w)}
        else if(this.front===w)this.minimize(w,true);
        else this.focus(w);
      };
      box.append(b);
    });
    // running apps that are hidden from the dock (e.g. viewer)
    this.wins.filter(w=>w.app.hide).forEach(w=>{
      const b=el('button','tbb run'+(w===this.front?' act':''),this.icon(w.app));b.title=w.app.title;
      b.onclick=()=>{if(w.min)this.minimize(w,false);this.focus(w)};box.append(b);
    });
  },

  toggleStart(){const s=$('#start');const show=s.classList.contains('hide');this.closeMenu();s.classList.toggle('hide',!show);if(show){$('#ss').value='';this.drawStart('');$('#ss').focus()}},
  hideStart(){$('#start').classList.add('hide')},
  drawStart(q){
    const g=$('#sg');g.innerHTML='';
    Object.values(this.apps).filter(a=>!a.hide&&a.title.toLowerCase().includes(q.toLowerCase())).forEach(a=>{
      const d=el('div','sa',this.icon(a)+`<span>${esc(a.title)}</span>`);d.onclick=()=>this.open(a.id);g.append(d);
    });
    if(!g.children.length)g.innerHTML='<p class="empty">No apps match that search.</p>';
  },

  menu(x,y,items){
    this.closeMenu();const m=el('div','menu');
    items.forEach(i=>{
      if(i==='-'){m.append(el('div','msep'));return}
      const d=el('div','mi'+(i.off?' off':''),esc(i.l));
      d.onclick=()=>{this.closeMenu();i.f&&i.f()};m.append(d);
    });
    document.body.append(m);const r=m.getBoundingClientRect();
    m.style.left=Math.max(4,Math.min(x,innerWidth-r.width-6))+'px';
    m.style.top=Math.max(4,Math.min(y,innerHeight-r.height-6))+'px';
    this._m=m;
  },
  closeMenu(){if(this._m){this._m.remove();this._m=null}},

  toast(msg,act){
    const t=el('div','toast',`<span>${esc(msg)}</span>`);
    if(act){const b=el('button','',esc(act.l));b.onclick=()=>{act.f();t.remove()};t.append(b)}
    $('#toasts').append(t);setTimeout(()=>t.remove(),5000);
  },

  clock(){
    const d=new Date();
    $('#clock').textContent=d.toLocaleString([],{weekday:'short',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
    $('#tclock').innerHTML=d.toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})+'<br>'+d.toLocaleDateString([],{day:'numeric',month:'short',year:'numeric'});
  },

  power(kind){
    if(kind==='restart'){$('#boot').classList.remove('gone');$('#boot .bbar i').style.animation='none';void $('#boot').offsetWidth;$('#boot .bbar i').style.animation='';setTimeout(()=>location.reload(),1400)}
    else{$('#off').classList.remove('hide');this.hideStart()}
  },

  init(){
    this.apply();this.renderTb();this.clock();setInterval(()=>this.clock(),10000);
    // desktop icons
    const ic=el('div','dicons');
    [['files','Files',{}],['browser','Browser',{}],['files','Downloads',{folder:'Downloads'}],['notes','Notes',{}]].forEach(([id,label,o])=>{
      const a=this.apps[id];const d=el('div','dic',this.icon(a)+`<span>${label}</span>`);d.tabIndex=0;
      d.ondblclick=()=>this.open(id,o);d.onkeydown=e=>{if(e.key==='Enter')this.open(id,o)};
      if(matchMedia('(pointer:coarse)').matches)d.onclick=()=>this.open(id,o);
      ic.append(d);
    });
    $('#desk').append(ic);
    // menubar
    const bar=(id,items)=>$(id).addEventListener('click',ev=>{ev.stopPropagation();const r=ev.currentTarget.getBoundingClientRect();this.hideStart();this.menu(r.left,28,items())});
    bar('#m-logo',()=>[{l:'About VibeOS',f:()=>this.open('settings',{tab:'About'})},{l:'Settings…',f:()=>this.open('settings')},'-',{l:'Restart',f:()=>this.power('restart')},{l:'Shut down',f:()=>this.power('off')}]);
    bar('#appname',()=>{const f=this.front;return f?[{l:'Minimize',f:()=>this.minimize(f,true)},{l:'Maximize / restore',f:()=>this.maximize(f)},{l:'Close '+f.app.title,f:()=>this.close(f)}]:[{l:'Open Files',f:()=>this.open('files')},{l:'Open Settings',f:()=>this.open('settings')}]});
    bar('#m-win',()=>{const l=this.wins.map(w=>({l:w.app.title+(w.min?' (minimized)':''),f:()=>{if(w.min)this.minimize(w,false);this.focus(w)}}));return[...(l.length?l:[{l:'No open windows',off:1}]),'-',{l:'Minimize all',f:()=>this.wins.forEach(w=>{w.min=true;w.el.classList.add('min')})||this.refocus(),off:!this.wins.length},{l:'Close all',f:()=>[...this.wins].forEach(w=>this.close(w)),off:!this.wins.length}]});
    bar('#m-help',()=>[{l:'Press ✦ to open the Start menu',off:1},{l:'Double-click a title bar to maximize',off:1},{l:'Right-click the desktop for shortcuts',off:1}]);
    $('#m-theme').onclick=()=>this.set('theme',this.cfg.theme==='dark'?'light':'dark');
    // start menu
    $('#ss').oninput=e=>this.drawStart(e.target.value);
    $('#ss').onkeydown=e=>{if(e.key==='Enter'){const f=$('#sg .sa');f&&f.click()}};
    $('#pw').onclick=ev=>{const r=ev.currentTarget.getBoundingClientRect();this.menu(r.left-120,r.top-110,[{l:'Restart',f:()=>this.power('restart')},{l:'Shut down',f:()=>this.power('off')}])};
    $('#off').onclick=()=>$('#off').classList.add('hide');
    // global
    document.addEventListener('pointerdown',e=>{
      if(!e.target.closest('.menu'))this.closeMenu();
      if(!e.target.closest('#start')&&!e.target.closest('.startbtn'))this.hideStart();
    });
    document.addEventListener('keydown',e=>{if(e.key==='Escape'){this.closeMenu();this.hideStart()}});
    $('#desk').addEventListener('contextmenu',e=>{
      if(e.target.closest('.win'))return;e.preventDefault();
      this.menu(e.clientX,e.clientY,[
        {l:'Next wallpaper',f:()=>this.set('wall',(this.cfg.wall+1)%WALLS.length)},
        {l:'Toggle dark / light',f:()=>this.set('theme',this.cfg.theme==='dark'?'light':'dark')},'-',
        {l:'New note',f:()=>this.open('notes')},{l:'Open Files',f:()=>this.open('files')},{l:'Settings…',f:()=>this.open('settings')}]);
    });
    setTimeout(()=>$('#boot').classList.add('gone'),1400);
  }
};
