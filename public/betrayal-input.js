(() => {
  'use strict';
  const canvas = document.querySelector('#screen'), panel = document.querySelector('#gow-controls'), pad = document.querySelector('#gow-keypad');
  const port = window.GOWPort, key = 'gow-betrayal-input-v2';
  if (!port) return;
  const number = n => n === '*' ? 'NokiaStar' : n === '#' ? 'NokiaHash' : 'Digit'+n;
  const numbers = [...'123456789*0#'];
  const names = {ArrowUp:'Up / jump', ArrowDown:'Down / crouch', ArrowLeft:'Left',ArrowRight:'Right',Enter:'Action / confirm',KeyB:'Left soft key (B)',KeyN:'Right soft key (N)'};
  const hot = window.GowCombatHotkeys;
  const named = {};
  if (hot?.enabled !== false) for (const [id,text] of Object.entries({bladesOfChaos:'Blades of Chaos',bladeOfArtemis:'Blade of Artemis',medusasGaze:'Medusa’s Gaze',armyOfHades:'Army of Hades'})) {
    const slot = hot?.bindings?.[id]; if (numbers.includes(slot) && !named[slot]) named[slot] = text;
  }
  numbers.forEach(n => names[number(n)] = `Keypad ${n}${named[n] ? ' · '+named[n] : ''}`);
  const keyboard = {ArrowUp:['ArrowUp'],ArrowDown:['ArrowDown'],ArrowLeft:['ArrowLeft'],ArrowRight:['ArrowRight'],Enter:['Enter'],KeyB:['KeyB'],KeyN:['KeyN']};
  const alias = ['KeyQ','KeyW','KeyE','KeyA','KeyI','KeyD','KeyX','KeyS','KeyC','KeyK','KeyJ','KeyO'];
  numbers.forEach((n,i) => keyboard[number(n)] = [number(n),alias[i]]);
  const wasd = {...keyboard,ArrowUp:['ArrowUp','KeyW'],ArrowDown:['ArrowDown','KeyS'],ArrowLeft:['ArrowLeft','KeyA'],ArrowRight:['ArrowRight','KeyD'],Enter:['Space','Enter']};
  for(const n of numbers) wasd[number(n)] = keyboard[number(n)].filter(x=>!['KeyW','KeyS','KeyA','KeyD'].includes(x));
  const controller = {ArrowUp:['b12','a1-'],ArrowDown:['b13','a1+'],ArrowLeft:['b14','a0-'],ArrowRight:['b15','a0+'],Enter:['b0'],KeyB:['b4'],KeyN:['b9'],Digit5:['b2'],Digit0:['b1'],NokiaStar:['b3'],Digit1:['b6'],Digit3:['b7'],NokiaHash:['b5']};
  const padNames = ['A / Cross','B / Circle','X / Square','Y / Triangle','LB / L1','RB / R1','LT / L2','RT / R2','Select / View','Start / Options','L3','R3','D-pad ↑','D-pad ↓','D-pad ←','D-pad →','Home'];
  const padLabel = s => s?.startsWith('b') ? padNames[+s.slice(1)] || `Button ${+s.slice(1)+1}` : ({'a0-':'Left stick ←','a0+':'Left stick →','a1-':'Left stick ↑','a1+':'Left stick ↓','a2-':'Stick 2 ←','a2+':'Stick 2 →','a3-':'Stick 2 ↑','a3+':'Stick 2 ↓'})[s] || (s ? `Axis ${+s.slice(1,-1)+1} ${s.at(-1)}` : '—');
  const keyLabel = s => ({NokiaStar:'* / Num *',NokiaHash:'# / Shift+3',Space:'Space',ArrowUp:'↑',ArrowDown:'↓',ArrowLeft:'←',ArrowRight:'→',CapsLock:'Caps Lock',Backquote:'`',Minus:'−',Equal:'=',BracketLeft:'[',BracketRight:']',Semicolon:';',Quote:"'",Comma:',',Period:'.',Slash:'/'})[s] || (s ? s.replace(/^(Key|Digit)/,'').replace(/^Numpad/,'Num ') : '—');
  const MAPS = Object.keys(names), copy = obj => Object.fromEntries(MAPS.map(id => [id,[obj?.[id]?.[0]||null,obj?.[id]?.[1]||null]]));
  const matchKey = e => e.code === 'NumpadMultiply' || e.key === '*' ? 'NokiaStar' : e.key === '#' ? 'NokiaHash' : /^Numpad\d$/.test(e.code) ? 'Digit'+e.code.at(-1) : e.code;
  let old = {}, saved = {};
  try {old = JSON.parse(localStorage.getItem('gow-betrayal-settings-v1')) || {}; saved = JSON.parse(localStorage.getItem(key)) || {};} catch {}
  const coarse = matchMedia('(pointer:coarse)').matches || navigator.maxTouchPoints > 0 && !matchMedia('(any-pointer:fine)').matches;
  const defaults = {modern: coarse && old.keypad !== true, arrows:old.keypad===true, classic:old.keypad===true, left:false, power:true, haptics:false, touchSize:100, opacity:88, mirror:false, gamepad:true, deadzone:30};
  let prefs = {...defaults,...saved.prefs}, keymap = copy(saved.keys || keyboard), padmap = copy(saved.pad || controller);
  let layout;
  let opened = false, tab = 'touch', binding = null, padReady = false, padIndex = null, padIdentity = '', lastStatus = '', downPad = null;
  const sources = new Map(), contacts = new Map(), physically = new Map();
  function store(){try{localStorage.setItem(key,JSON.stringify({prefs,keys:keymap,pad:padmap}));}catch{}}
  const allInputs = () => new Set([...sources.values()].flat());
  function applySource(id, actions, repeat = false) {
    const before = allInputs();
    if (actions.length) sources.set(id,actions); else sources.delete(id);
    const after = allInputs();
    before.forEach(code => {if (!after.has(code)) port.keyUp(code);});
    after.forEach(code => {if (!before.has(code) || repeat && actions.includes(code)) port.keyDown(code);});
    pad.querySelectorAll('[data-actions]').forEach(b=>b.toggleAttribute('data-held',b.dataset.actions.split(' ').every(code=>after.has(code))));
  }
  function clear(){
    for (const code of allInputs()) port.keyUp(code);
    sources.clear(); physically.clear();
    const ids = [...contacts.keys()];
    for (const id of ids) finishTouch(id);
    padReady=false;
    pad.querySelectorAll('[data-held]').forEach(b=>b.removeAttribute('data-held'));
  }
  const el = (tag, cls, text) => {const e=document.createElement(tag); if(cls)e.className=cls;if(text)e.textContent=text;return e;};
  const button = (text, f, cls) => {const b=el('button',cls,text);b.type='button';b.onclick=f;return b;};
  const head = panel.querySelector('[data-control-tabs]'), stage = panel.querySelector('[data-control-stage]');
  const fire = () => window.dispatchEvent(new Event('gow:settings-activity'));
  const locked = () => !!binding;
  function setOpen(value){if(value!==opened){opened=value;clear();if(!opened)cancelBind(false);}if(opened&&tab==='gamepad')refreshPadStatus();}
  function setTab(value){cancelBind(false);tab=value;render();fire();panel.querySelector(`[data-control-tab="${tab}"]`)?.focus({preventScroll:true});}
  function labelRow(parent,title,field){const row=el('label','gow-control-row');row.append(el('span','',title),field);parent.append(row);}
  function toggle(title,prop,apply){const b=el('input','gow-check');b.type='checkbox';b.checked=!!prefs[prop];b.onchange=()=>{prefs[prop]=b.checked;store();apply?.();fire();};labelRow(stage,title,b);}
  function range(title,prop,min,max,apply){
    const wrap=el('span','gow-range'), b=el('input'), out=el('output','',`${prefs[prop]}%`);
    b.type='range';b.min=min;b.max=max;b.value=prefs[prop];wrap.append(b,out);
    b.oninput=()=>{prefs[prop]=+b.value;out.textContent=`${b.value}%`;store();apply?.();fire();};labelRow(stage,title,wrap);
  }
  function sub(text){stage.append(el('h3','gow-control-heading',text));}
  function note(text){stage.append(el('p','gow-note',text));}
  function cancelBind(notify=true){if(!binding)return;clearTimeout(binding.timer);binding=null;if(notify){updateMappings();fire();}}
  function arm(id,slot){
    cancelBind(false);clear();
    binding={id,slot,device:tab,neutral:false,timer:setTimeout(()=>cancelBind(),12000)};
    updateMappings();fire();
  }
  function commit(token){
    if(!binding)return;
    const {id,slot,device}=binding, map=device==='keyboard'?keymap:padmap;
    let moved = '';
    if(token)for(const name of MAPS)for(let i=0;i<2;i++)if(map[name][i]===token && (name!==id||i!==slot)){
      map[name][i]=null; if(name!==id)moved=names[name];
    }
    map[id][slot]=token;store();cancelBind(false);updateMappings();
    const hint=stage.querySelector('[data-bind-info]'); if(hint)hint.textContent=token ? `Assigned: ${names[id]}${moved ? ` (moved from ${moved})` : ''}.` : `Cleared: ${names[id]}.`;
    fire();
  }
  function updateMappings(){
    const map=tab==='keyboard'?keymap:padmap, fmt=tab==='keyboard'?keyLabel:padLabel;
    stage.querySelectorAll('[data-bind]').forEach(b=>{
      const [id,slot]=b.dataset.bind.split('/'), active=binding?.id===id && binding.slot===+slot;
      b.textContent=active?'Listening…':fmt(map[id][slot]);b.toggleAttribute('data-listening',active);
      b.setAttribute('aria-label',`${names[id]}, ${+slot?'alternate':'primary'}: ${b.textContent}`);
    });
    const hint=stage.querySelector('[data-bind-info]'), bar=stage.querySelector('[data-bind-bar]');
    if(hint)hint.textContent=binding ? (tab==='keyboard'?'Press a key. Esc cancels.':'Release all gamepad inputs first, then press a button or move a stick. Esc cancels.') : 'Select a slot to remap it. Assigning an input moves it from any previous action.';
    if(bar)bar.hidden=!binding;
  }
  function mapping(){
    const tools=el('div','gow-actions'), hint=el('p','gow-note'), bar=el('div','gow-actions'), list=el('div','gow-map');
    const classic=()=>{cancelBind(false);clear();keymap=copy(keyboard);store();updateMappings();fire();};
    if(tab==='keyboard'){
      tools.append(button('Classic preset',classic),button('WASD preset',()=>{cancelBind(false);clear();keymap=copy(wasd);store();updateMappings();fire();}));
      toggle('Swap left and right', 'mirror',clear);
    }
    hint.dataset.bindInfo='';hint.setAttribute('role','status');bar.dataset.bindBar='';
    bar.append(button('Clear slot',()=>commit(null)),button('Cancel',()=>cancelBind()));
    list.append(el('span','gow-map-label','Game input'),el('span','gow-map-label','Primary'),el('span','gow-map-label','Alternate'));
    for(const id of MAPS){
      list.append(el('span','',names[id]));
      for(let i=0;i<2;i++){const b=button('—',()=>arm(id,i));b.dataset.bind=`${id}/${i}`;list.append(b);}
    }
    const top=el('div','gow-bind-top'); top.append(hint,bar);stage.append(tools,top,list);updateMappings();
  }
  function refreshPadStatus(){const out=stage.querySelector('[data-pad-status]');if(out)out.textContent=lastStatus||'Connect a controller and press any button in this tab.';}
  function render(){
    head.replaceChildren();stage.replaceChildren(); panel.scrollTop=0;
    for (const [id,text] of [['touch','Touch'],['keyboard','Keyboard'],['gamepad','Controller']]) {
      const b=button(text,()=>setTab(id));b.dataset.controlTab=id;b.setAttribute('aria-pressed',String(tab===id));head.append(b);
    }
    if(tab==='touch'){
      note('Mix layouts as needed. Enabled pads stay on screen when the menu hides.');
      sub('On-screen layouts');
      toggle('Spartan · stick + actions','modern',buildTouch);
      toggle('Nokia · arrows + soft keys','arrows',buildTouch);
      toggle('Nokia · numbers + soft keys','classic',buildTouch);
      const customize=button('Edit touch layout',()=>layout.start(),'gow-edit-launch');
      customize.disabled=!(prefs.modern||prefs.arrows||prefs.classic);
      stage.append(customize);
      for (const b of stage.querySelectorAll('input[type=checkbox]')) b.addEventListener('change',()=>customize.disabled=!(prefs.modern||prefs.arrows||prefs.classic));
      sub('Fit & feel');
      toggle('Left-handed layout','left',buildTouch);
      toggle('Spartan power shortcuts','power',buildTouch);
      range('Button size','touchSize',75,125,styleTouch);
      range('Opacity','opacity',35,100,styleTouch);
      if(typeof navigator.vibrate==='function')toggle('Touch vibration','haptics');
    } else if(tab==='keyboard') {note('Classic keeps the original arrow keys, number keys and letter aliases. WASD adds a second movement layout.');mapping();}
    else {
      const out=el('p','gow-pad-status');out.dataset.padStatus='';out.setAttribute('role','status');stage.append(out);
      toggle('Controller input','gamepad',clear);range('Stick deadzone','deadzone',10,70,()=>{applySource('pad',[]);padReady=false;});mapping();refreshPadStatus();
    }
  }
  const soft = {'B':'KeyB','OK':'Enter','N':'KeyN'};
  const dirs = {'↑':['ArrowUp'],'↓':['ArrowDown'],'←':['ArrowLeft'],'→':['ArrowRight'],'↖':['ArrowUp','ArrowLeft'],'↗':['ArrowUp','ArrowRight'],'↙':['ArrowDown','ArrowLeft'],'↘':['ArrowDown','ArrowRight']};
  const layouts = {classic:[['B','OK','N'],['1','2','3'],['4','5','6'],['7','8','9'],['*','0','#']], arrows:[['B','','N'],['↖','↑','↗'],['←','OK','→'],['↙','↓','↘']]};
  function touchButton(label,actions,title){
    const b=el('button','gow-touch-key',label);b.type='button';b.dataset.actions=actions.join(' ');b.setAttribute('aria-label',title||actions.map(x=>names[x]).join(' + '));return b;
  }
  function buildTouch(){
    [...contacts.keys()].forEach(finishTouch);pad.replaceChildren();
    pad.hidden=!(prefs.classic||prefs.arrows||prefs.modern);pad.dataset.modern=String(!!prefs.modern);pad.dataset.left=String(!!prefs.left);
    if(prefs.modern){
      const main=el('div','gow-spartan'), stick=el('div','gow-stick'), face=el('div','gow-face');
      stick.dataset.stick='';stick.setAttribute('role','group');stick.setAttribute('aria-label','Virtual stick: drag to move or jump');stick.append(el('i','gow-stick-knob','✦'));
      face.append(touchButton('B',['KeyB']),touchButton('Action',['Enter']),touchButton('N',['KeyN']));
      if(prefs.power){const short={bladesOfChaos:'Chaos',bladeOfArtemis:'Artemis',medusasGaze:'Medusa',armyOfHades:'Hades'};
        for(const [id,value] of Object.entries(hot?.bindings||{}))if(hot.enabled!==false&&named[value]&&short[id])face.append(touchButton(short[id],[number(value)],named[value]));
      }
      stick.dataset.layoutId='modern:stick';
      [...face.children].forEach(b=>b.dataset.layoutId='modern:'+b.dataset.actions);
      main.append(stick,face);pad.append(main);
    }
    for (const [id,rows] of Object.entries(layouts)) if(prefs[id]){
      const group=el('div',`gow-touch-grid gow-${id}`);group.setAttribute('role','group');group.setAttribute('aria-label',id==='classic'?'Nokia number keypad':'Nokia directional keypad');
      for(const label of rows.flat())group.append(label?touchButton(label,dirs[label]||[soft[label]||number(label)]):el('span'));
      group.querySelectorAll('[data-actions]').forEach(b=>b.dataset.layoutId=id+':'+b.textContent);
      pad.append(group);
    }
    styleTouch();
  }
  function styleTouch(){pad.style.setProperty('--pad-scale',prefs.touchSize/100);pad.style.setProperty('--pad-opacity',prefs.opacity/100);layout?.apply();}
  function stickAt(e,c){
    const r=c.target.getBoundingClientRect(), x=(e.clientX-r.left-r.width/2)/(r.width/2), y=(e.clientY-r.top-r.height/2)/(r.height/2), len=Math.hypot(x,y), clamp=Math.max(1,len), a=[];
    c.target.style.setProperty('--stick-x',`${(x/clamp)*32}px`);c.target.style.setProperty('--stick-y',`${(y/clamp)*32}px`);
    if(len>.25){if(Math.abs(x)/len>.38)a.push(x<0?'ArrowLeft':'ArrowRight');if(Math.abs(y)/len>.38)a.push(y<0?'ArrowUp':'ArrowDown');}
    applySource(`touch:${e.pointerId}`,a);
  }
  function finishTouch(id){
    const c=contacts.get(id);if(!c)return;contacts.delete(id);applySource(`touch:${id}`,[]);
    c.target.style.removeProperty('--stick-x');c.target.style.removeProperty('--stick-y');if(c.target.hasPointerCapture(id))c.target.releasePointerCapture(id);
  }
  pad.addEventListener('pointerdown',e=>{
    const target=e.target.closest('[data-actions],[data-stick]'); if(!target||opened||layout.editing()||e.button!==0||contacts.has(e.pointerId))return;
    const stick=target.hasAttribute('data-stick');if(stick&&[...contacts.values()].some(x=>x.stick))return;
    e.preventDefault();canvas.focus({preventScroll:true});target.setPointerCapture(e.pointerId);
    const c={target,stick,x:e.clientX,y:e.clientY};contacts.set(e.pointerId,c);
    
    if(prefs.haptics&&e.pointerType==='touch')navigator.vibrate?.(10);
    if(stick)stickAt(e,c);else applySource(`touch:${e.pointerId}`,target.dataset.actions.split(' '));
  });
  pad.addEventListener('pointermove',e=>{const c=contacts.get(e.pointerId);if(c?.stick)stickAt(e,c);});
  for(const type of ['pointerup','pointercancel','lostpointercapture'])pad.addEventListener(type,e=>{const c=contacts.get(e.pointerId); if(type==='pointerup'&&c&&e.pointerType==='touch'&&Math.hypot(e.clientX-c.x,e.clientY-c.y)<12)window.dispatchEvent(new Event('gow:touch-tap'));finishTouch(e.pointerId);});
  pad.addEventListener('contextmenu',e=>e.preventDefault());
  pad.addEventListener('click',e=>{const b=e.target.closest('[data-actions]');if(!opened&&!layout.editing()&&b&&e.detail===0&&!e.pointerType){applySource('virtual',b.dataset.actions.split(' '));applySource('virtual',[]);}});
  const native = new Set([...Object.values(keyboard).flat(),'NumpadMultiply']);
  const safeKey = e => e.code && !['Escape','Tab','ShiftLeft','ShiftRight','ControlLeft','ControlRight','AltLeft','AltRight','MetaLeft','MetaRight','PrintScreen','Pause','ContextMenu'].includes(e.code) && !/^F\d+$/.test(e.code);
  const block = e=>{e.preventDefault();e.stopImmediatePropagation();};
  window.addEventListener('keydown',e=>{
    if(e.ctrlKey||e.metaKey||e.altKey||e.isComposing)return;
    if(binding&&e.key==='Escape'){block(e);cancelBind();return;}
    if(binding?.device==='keyboard'&&safeKey(e)&&!e.repeat){block(e);commit(matchKey(e));return;}
    if(e.target.closest?.('input,textarea,select,button,a,[contenteditable]'))return;
    if (opened || layout.editing()) { if (native.has(matchKey(e))) block(e); return; }
    const signal=matchKey(e), raw=physically.get(e.code)||MAPS.find(id=>keymap[id].includes(signal));
    if(!raw){if(native.has(signal))block(e);return;}
    block(e);
    if(e.repeat&&!physically.has(e.code))return;
    physically.set(e.code,raw);
    const action=prefs.mirror ? ({ArrowLeft:'ArrowRight',ArrowRight:'ArrowLeft'})[raw]||raw : raw;
    applySource('key:'+e.code,[action],e.repeat);
  },true);
  window.addEventListener('keyup',e=>{
    const was=physically.delete(e.code);
    if(was){block(e);applySource('key:'+e.code,[]);}
    else if(native.has(e.code)||/^Numpad\d$/.test(e.code)||native.has(matchKey(e)))e.stopImmediatePropagation();
  },true);
  function signals(p,dead){
    const list=[];
    p.buttons.forEach((b,i)=>{const strength=b.pressed?Math.max(.75,b.value||0):b.value||0;if(strength>=.5)list.push(['b'+i,strength]);});
    p.axes.forEach((a,i)=>{if(Math.abs(a)>=dead)list.push(['a'+i+(a<0?'-':'+'),Math.abs(a)]);});
    return list;
  }
  function poll(){
    let p=null;
    try{const pads=Array.from(navigator.getGamepads?.()||[]).filter(x=>x?.connected);p=pads.find(x=>x.index===padIndex)||pads[0];}catch{}
    if(p?.index!==padIndex||p?.id!==padIdentity){padIndex=p?.index;padIdentity=p?.id;padReady=false;downPad=null;applySource('pad',[]);if(binding?.device==='gamepad')binding.neutral=false;}
    const status=p?`Connected · ${p.id||'Gamepad '+(p.index+1)}${p.mapping==='standard'?'':' · non-standard; remapping recommended'}` : typeof navigator.getGamepads==='function'?'No controller detected. Connect one and press any button in this tab.':'Gamepad API unavailable in this browser.';
    if(lastStatus!==status){lastStatus=status;refreshPadStatus();}
    if(p&&binding?.device==='gamepad'&&opened&&!document.hidden&&document.hasFocus()){
      const live=signals(p,.55);
      if(!live.length)binding.neutral=true;
      else if(binding.neutral)commit(live.sort((a,b)=>b[1]-a[1])[0][0]);
    }
    const active=prefs.gamepad&&p&&!opened&&!layout.editing()&&!document.hidden&&document.hasFocus();
    if(active){
      const seen=new Set(signals(p,prefs.deadzone/100).map(([id])=>id));if(!seen.size)padReady=true;
      const codes=padReady?MAPS.filter(id=>padmap[id].some(s=>seen.has(s))):[];
      const signature=codes.join(',');if(signature!==downPad){downPad=signature;applySource('pad',codes);}
    }else if(downPad!==null||padReady){downPad=null;padReady=false;applySource('pad',[]);}
    requestAnimationFrame(poll);
  }
  for(const type of ['blur','pagehide','gowport:destroyed'])window.addEventListener(type,()=>{clear();downPad=null;});
  document.addEventListener('visibilitychange',()=>{if(document.hidden){clear();downPad=null;}});
  layout=window.createBetrayalLayout(pad,{button,el,clear,canvas});
  window.GOWInputUI=Object.freeze({setOpen,locked,editing:layout.editing});render();buildTouch();requestAnimationFrame(poll);
})();
