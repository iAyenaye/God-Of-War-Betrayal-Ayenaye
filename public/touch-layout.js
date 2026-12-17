window.createBetrayalLayout = (pad,{button,el,clear,canvas}) => {
  const key='gow-betrayal-touch-layout-v1';
  let saved={},draft=null,selected='',drag=null,frames=new Map(),anchor=null;
  try { const value=JSON.parse(localStorage.getItem(key)); if(value && typeof value==='object' && !Array.isArray(value))saved=value; } catch {}
  const clamp=(v,a,b)=>Math.min(Math.max(v,a),b), editing=()=>draft!==null;
  const editor=el('section','gow-layout-editor');editor.hidden=true;editor.setAttribute('aria-label','Touch layout editor');
  const header=el('div','gow-layout-heading');header.append(el('strong','','Touch layout'),button('Cancel',()=>finish(false)),button('Lock & Play',()=>finish(true),'gow-layout-lock'));
  const form=el('div','gow-layout-fields'),pick=el('select'), size=el('input'), sizeText=el('output');
  pick.setAttribute('aria-label','Select touch control'); size.type='range';size.min=55;size.max=190;size.setAttribute('aria-label','Selected control size');
  const visibility=button('Hide',toggle);
  const row=el('label','gow-layout-size');row.append(el('span','','Size'),size,sizeText);
  form.append(pick,row,visibility);
  editor.append(header,el('p','','Drag any control to move it. Select a control to resize or hide it. Dimmed controls are hidden during play.'),form);
  pad.parentElement.append(editor);
  const outline=el('div','gow-layout-outline'), grip=el('span','gow-layout-grip'); outline.hidden=true;outline.setAttribute('aria-hidden','true');outline.append(grip);
  const entries=()=>[...pad.querySelectorAll('[data-layout-id]')];
  const get=id=>(draft??saved)[id]||{};
  const dimensions=b=>{const r=b.getBoundingClientRect();return {x:r.left-anchor.left,y:r.top-anchor.top,w:r.width,h:r.height};};
  function apply(){
    const nodes=entries();anchor=pad.getBoundingClientRect(); frames=new Map();
    for(const b of nodes){b.style.transform='';b.classList.remove('gow-layout-off','gow-layout-current');b.removeAttribute('data-layout-hidden');}
    const bases=nodes.map(dimensions);
    nodes.forEach((b,j)=>{
      const id=b.dataset.layoutId,p=get(id), d=bases[j];if(!d.w||!d.h)return;
      const limit=Math.min(1.9,anchor.width/d.w,anchor.height/d.h);
      const scale=Math.min(limit,clamp(Number(p.scale)||1,.55,1.9));
      const w=d.w*scale,h=d.h*scale;
      const place=(value,pos,dim,total)=>clamp(Number.isFinite(value)? value*(total-dim):pos,0,Math.max(0,total-dim));
      const x=place(p.x,d.x,w,anchor.width),y=place(p.y,d.y,h,anchor.height);
      if(scale!==1 || Math.abs(x-d.x)>.01 || Math.abs(y-d.y)>.01)b.style.transform=`translate(${x-d.x}px,${y-d.y}px) scale(${scale})`;
      b.toggleAttribute('data-layout-hidden',!!p.hidden&&!editing());
      b.classList.toggle('gow-layout-off',!!p.hidden&&editing());
      b.classList.toggle('gow-layout-current',editing()&&id===selected);
      frames.set(id,{x,y,w,h,scale,baseW:d.w,baseH:d.h});
    });
    if(editing())refresh();
  }
  function refresh(){
    const p=get(selected), f=frames.get(selected);
    size.value=Math.round((p.scale||1)*100);sizeText.value=`${size.value}%`;
    visibility.textContent=p.hidden?'Show':'Hide'; visibility.setAttribute('aria-pressed',String(!!p.hidden));
    for(const o of pick.options)o.textContent=o.dataset.label+(get(o.value).hidden?' (hidden)':'');
    outline.hidden=!f;
    if(f){if(outline.parentElement!==pad)pad.append(outline);Object.assign(outline.style,{left:f.x+'px',top:f.y+'px',width:f.w+'px',height:f.h+'px'});grip.classList.toggle('is-left',f.x+f.w>anchor.width-18);grip.classList.toggle('is-top',f.y+f.h>anchor.height-18);}
  }
  function patch(change){if(!selected)return;draft[selected]={...get(selected),...change};apply();}
  function toggle(){patch({hidden:!get(selected).hidden});}
  function placeAt(scale,x,y,f){
    const actual=Math.min(scale,anchor.width/f.baseW,anchor.height/f.baseH);
    const wx=anchor.width-f.baseW*actual,hy=anchor.height-f.baseH*actual;
    patch({scale,x:wx>0?clamp(x/wx,0,1):0,y:hy>0?clamp(y/hy,0,1):0});
  }
  pick.onchange=()=>{selected=pick.value;apply();};
  size.oninput=()=>{const f=frames.get(selected);if(f)placeAt(+size.value/100,f.x,f.y,f);};
  function persist(){try{localStorage.setItem(key,JSON.stringify(saved));}catch{}}
  function start(){
    if(editing())return;
    const nodes=entries();if(!nodes.length)return;
    clear();draft=JSON.parse(JSON.stringify(saved));
    pick.replaceChildren();
    for(const b of nodes){const id=b.dataset.layoutId,prefix={modern:'Spartan',arrows:'Nokia arrows',classic:'Nokia numbers'}[id.split(':')[0]];
      const label=b.hasAttribute('data-stick')?'Virtual stick':b.textContent;
      const o=el('option','',`${prefix} · ${label}`);o.value=id;o.dataset.label=o.textContent;pick.append(o);}
    selected=pick.value;pad.classList.add('gow-layout-editing');editor.hidden=false;
    window.dispatchEvent(new Event('gow:layout-editor'));apply();pick.focus({preventScroll:true});
  }
  function finish(save){
    if(!editing())return;
    endDrag();if(save){saved=draft;persist();}
    draft=null;outline.hidden=true;editor.hidden=true;pad.classList.remove('gow-layout-editing');clear();apply();canvas.focus({preventScroll:true});
  }
  function endDrag(){const d=drag;drag=null;if(d&&pad.hasPointerCapture(d.id))pad.releasePointerCapture(d.id);}
  pad.addEventListener('pointerdown',e=>{
    if(!editing()||e.button!==0||drag)return;
    const resizing=e.target===grip,b=e.target.closest('[data-layout-id]');if(!b&&!resizing)return;
    e.preventDefault();e.stopImmediatePropagation();
    if(b){selected=b.dataset.layoutId;pick.value=selected;apply();}
    const f=frames.get(selected);if(!f)return;
    drag={id:e.pointerId,px:e.clientX,py:e.clientY,f,resizing,sx:grip.classList.contains('is-left')?-1:1,sy:grip.classList.contains('is-top')?-1:1};pad.setPointerCapture(e.pointerId);
  },true);
  pad.addEventListener('pointermove',e=>{
    if(drag?.id!==e.pointerId)return;e.preventDefault();
    const {f,px,py,resizing,sx,sy}=drag,dx=e.clientX-px,dy=e.clientY-py;
    if(!resizing){placeAt(get(selected).scale||1,f.x+dx,f.y+dy,f);return;}
    const scale=clamp(f.scale+(sx*dx*f.baseW+sy*dy*f.baseH)/(f.baseW**2+f.baseH**2),.55,Math.min(1.9,anchor.width/f.baseW,anchor.height/f.baseH));
    placeAt(scale,f.x+(sx<0?f.w-f.baseW*scale:0),f.y+(sy<0?f.h-f.baseH*scale:0),f);
  });
  for(const type of ['pointerup','pointercancel','lostpointercapture'])pad.addEventListener(type,e=>{if(drag?.id===e.pointerId)endDrag();});
  document.addEventListener('keydown',e=>{if(editing()&&e.key==='Escape'){e.preventDefault();finish(false);}},true);
  window.addEventListener('blur',endDrag);window.addEventListener('resize',apply);document.addEventListener('fullscreenchange',apply);
  if(window.ResizeObserver)new ResizeObserver(apply).observe(pad);
  return {start,apply,editing};
};
