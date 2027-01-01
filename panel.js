'use strict';
const $=id=>document.getElementById(id);
const all=s=>Array.from(document.querySelectorAll(s));
const bridge=window.webkit?.messageHandlers?.jellyView;
const send=data=>bridge?.postMessage(JSON.stringify(data));
const mode=matchMedia('(prefers-color-scheme: dark)');
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const pressed=(e,v)=>e.setAttribute('aria-pressed',String(!!v));
const clean=s=>String(s||'').normalize('NFKD').toLowerCase().replace(/[\u0300-\u036f\s_\-./·]+/g,'');
const sizeFor=v=>Math.max(8,Math.min(4096,Math.round(Number(v))));
const state={tab:'all',category:'',fav:[],recent:[],size:24,ink:'',speed:1,motion:true,picked:''};
const aliases={
 Like:'心 爱心 红心 heart love',Bell:'铃铛 消息 提醒 闹铃',Mail:'信封 邮箱 电子邮件 email',
 Star:'星星 收藏 五角星',Bookmark:'收藏',Mic:'话筒 录音',Agent:'AI 智能 机器人 助手',
 Camera:'拍照 照相机',Folder:'目录',Sparkles:'魔法 星光 AI',Image:'照片 相片 photo',
 Home:'房子 主页',User:'个人 头像 人物',Settings:'齿轮 选项 偏好',Search:'查找 放大镜',
 Send:'纸飞机',Play:'视频',Trash:'垃圾桶 移除 delete',Cart:'购物车 购物',Gift:'礼盒',
 Cloud:'云朵',Reply:'回复 消息 评论',Music:'音符 歌曲',Location:'地图 位置',Check:'对勾 成功',
 Calendar:'日期 日历',Timer:'秒表 倒计时',Globe:'地球 世界 网站',Wifi:'网络 信号',Bolt:'闪电 电力'
};
const rows=Object.entries(JellyCatalog).map(([key,[label,category]])=>({
 key,label,category,terms:[label,clean(key),...(aliases[key]||'').split(' ').map(clean)],latin:[]
}));
const byKey=new Map(rows.map(r=>[r.key,r]));
const buttons=new Map();
let results=[],selected,active,gesture,noticeTimer,pending,started=false,folded=false;
function storePrefs(){
  const {fav,recent,size,ink,speed,motion}=state,prefs={fav,recent,size,ink,speed,motion};
  if(bridge)send({op:'prefs',prefs});
  else try{localStorage.setItem('gby.jelly.prefs',JSON.stringify(prefs))}catch{}
}
function message(text,warn=false){
  clearTimeout(noticeTimer);
  $('msg').hidden=!text;$('msg').textContent=text;$('msg').classList.toggle('warn',warn);
  noticeTimer=setTimeout(()=>$('msg').hidden=true,warn?4200:1650);
}
function artwork(row){return Jelly.paintSvg(Jelly.icons[row.key].art,row.key,state.ink)}
// Always export the untouched resting pose, even mid-animation.
function payload(op){
  const width=state.size;
  const raw=artwork(selected);
  const svg='<svg width="'+width+'" height="'+width+'" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><g transform="translate(12 12)">'+raw.slice(raw.indexOf('>')+1,-6)+'</g></svg>';
  return {op,svg,width,height:width,key:selected.key,name:selected.label+' · '+selected.key};
}
function stop(host){
  if(!active||host&&host!==active.host)return;
  const last=active;active=null;
  last.api.destroy();
  last.host.removeAttribute('aria-pressed');
  last.host.innerHTML=artwork(last.row);
}
function play(host,row,explicit=false){
  if(!row||folded||gesture?.moved||(!explicit&&!state.motion))return;
  if(reduced.matches){
    if(explicit)message('系统已开启「减少动态效果」');
    return;
  }
  stop();
  const icon=Jelly.icons[row.key];
  host.innerHTML=icon.art;
  const svg=host.firstElementChild;
  svg.setAttribute('width',32);svg.setAttribute('height',32);
  svg.setAttribute('viewBox',Jelly.opticalBox(row.key,32));
  if(state.ink){
    svg.setAttribute('data-start-color',state.ink);
    svg.setAttribute('data-end-color',state.ink);
  }
  // Only the current preview owns a frame loop. Never let a toggle animation
  // write its pressed state to the selection button.
  const api=icon.animate(host,state.speed,'manual',host);
  active={host,row,api};
  api.play();
}
function motionLabel(){
  const on=state.motion&&!reduced.matches;
  $('motion').textContent=reduced.matches?'系统已减少动态效果':(on?'✓ ':'')+'悬停播放';
  $('motion').disabled=$('speed').disabled=reduced.matches;
  pressed($('motion'),on);
}
reduced.addEventListener('change',()=>{stop();motionLabel()});
$('motion').onclick=()=>{stop();state.motion=!state.motion;motionLabel();menu(false);storePrefs()};
$('speed').onchange=()=>{state.speed=Number($('speed').value);storePrefs();replay()};
function replay(){if(selected)play($('thumb').firstElementChild,selected,true)}
$('play').onclick=replay;
$('thumb').onpointerenter=()=>{if(selected)play($('thumb').firstElementChild,selected)};
$('thumb').onpointerleave=()=>stop($('thumb').firstElementChild);
$('workspace').onscroll=()=>{if(active&&$('grid').contains(active.host))stop()};
function artHost(row){
  const host=document.createElement('div');
  host.className='art';host.setAttribute('aria-hidden','true');host.innerHTML=artwork(row);
  return host;
}
function pin(b,row){
  const star=b.querySelector('.pin');
  const fav=state.fav.includes(row.key);
  if(fav&&!star)b.insertAdjacentHTML('beforeend','<svg class="ic pin" aria-hidden="true"><use href="#favIcon"/></svg>');
  if(!fav&&star)star.remove();
}
function tile(row){
  const b=document.createElement('button'),label=document.createElement('span'),host=artHost(row);
  b.className='tile';b.dataset.key=row.key;b.tabIndex=-1;
  b.title=row.label+' · '+row.key+'  双击或拖到画布插入';
  label.textContent=row.label;b.append(host,label);pin(b,row);
  b.onpointerenter=()=>play(host,row);
  b.onpointerleave=()=>stop(host);
  buttons.set(row.key,b);
  return b;
}
function setActions(){
  for(const b of all('#actions button'))b.disabled=!selected||!!pending;
  $('star').disabled=$('play').disabled=!selected;
}
function updateStar(){
  const fav=selected&&state.fav.includes(selected.key);
  pressed($('star'),fav);
  $('star').title=fav?'取消收藏':'收藏图标';
  $('star').setAttribute('aria-label',$('star').title);
  if(selected)pin(buttons.get(selected.key),selected);
}
function select(row){
  if(active&&$('thumb').contains(active.host))stop();
  if(selected&&buttons.has(selected.key))pressed(buttons.get(selected.key),false);
  selected=row;state.picked=row?.key||'';
  if(row)pressed(buttons.get(row.key),true);
  $('thumb').replaceChildren(...(row?[artHost(row)]:[]));
  $('title').textContent=row?.label||'未选择图标';
  $('sub').textContent=row?.key||'';
  updateStar();setActions();
}
function render(keep=false){
  stop();cancelDrag();
  const scroll=keep?$('workspace').scrollTop:0;
  const query=$('search').value.trim().split(/\s+/).map(clean).filter(Boolean);
  const list=state.tab==='all'?rows:state[state.tab].map(k=>byKey.get(k));
  results=list.filter(row=>(!state.category||row.category===state.category)&&
    query.every(q=>row.terms.some(t=>t.includes(q))||row.latin.some(t=>t.startsWith(q))));
  if(query.length===1){
    const rank=r=>r.terms.slice(0,2).includes(query[0])?0:r.terms.includes(query[0])?1:2;
    results.sort((a,b)=>rank(a)-rank(b));
  }
  for(const b of all('[data-tab]'))pressed(b,b.dataset.tab===state.tab);
  $('catText').textContent=state.category||'全部分类';$('count').textContent=results.length;
  buttons.clear();
  $('grid').replaceChildren(...results.map(tile));
  $('workspace').scrollTop=scroll;
  $('empty').hidden=!!results.length;
  if(!results.length){
    const limited=query.length||state.category;
    $('emptyTitle').textContent=limited?'没找到图标':state.tab==='fav'?'尚未收藏图标':'还没有使用记录';
    $('emptyNote').textContent=limited?'试试其他关键词或分类。':state.tab==='fav'?'选中图标，点下方的星标收藏。':'插入或复制后，图标会显示在这里。';
    $('emptyAction').textContent='查看全部图标';
  }
  select(results.find(r=>r.key===state.picked)||results[0]);
}
window.jellyPinyin=values=>{
  if(!Array.isArray(values)||values.length!==rows.length)return;
  rows.forEach((r,i)=>{r.latin=[clean(values[i]),clean(values[i].split(/\s+/).map(x=>x[0]).join(''))]});
  if($('search').value)render(true);
};
function remember(key){
  if(!byKey.has(key))return;
  state.recent=[key,...state.recent.filter(x=>x!==key)].slice(0,50);
  storePrefs();
  if(state.tab==='recent')render(true);
}
function act(op){
  if(!selected||pending)return;
  if(!bridge){message('请在 Sketch 中打开插件');return}
  pending=selected.key;setActions();send(payload(op));
}
function updateSize(){
  $('size').value=state.size;
  for(const b of all('[data-size]'))pressed(b,Number(b.dataset.size)===state.size);
}
function updateColor(){
  const swatches=all('[data-ink]');
  for(const b of swatches)pressed(b,b.dataset.ink===state.ink);
  pressed($('original'),!state.ink);
  $('picker').classList.toggle('active',!!state.ink&&!swatches.some(b=>b.dataset.ink===state.ink));
  $('picker').style.setProperty('--choice',state.ink||'var(--bg)');
  if(state.ink)$('ink').value=state.ink;
}
function setInk(ink){
  state.ink=ink;updateColor();render(true);storePrefs();
}
for(const [color,name] of [['#4285ff','蓝色'],['#8761f5','紫色'],['#fa537b','粉色'],['#ff973d','橙色'],['#27b889','绿色'],['#273042','深灰']]){
  const b=document.createElement('button');
  b.style.setProperty('--color',color);b.dataset.ink=color;b.title=name;b.setAttribute('aria-label',name);
  b.onclick=()=>setInk(color);
  $('picker').before(b);
}
$('original').onclick=()=>setInk('');
$('ink').onchange=()=>setInk($('ink').value);
for(const cat of new Set(rows.map(r=>r.category)))$('cats').add(new Option(cat,cat));
$('notice').textContent=Object.entries(Jelly.notices).map(([key,s])=>key+'\n\n'+s).join('\n\n');
for(const b of all('[data-about]'))b.onclick=()=>{stop();menu(false);$('about').showModal()};
$('done').onclick=()=>$('about').close();

window.jellyReply=(ok,text)=>{
  const key=pending;pending=null;setActions();
  if(ok)remember(key);
  message(text,!ok);
};
window.jellyDropped=(key,text)=>{remember(key);message(text)};
function cancelDrag(){
  if(gesture?.moved)send({op:'dragCancel'});
  gesture=null;document.body.classList.remove('dragging');
}
function point(e){return {x:e.clientX,y:e.clientY}}
function begin(e){
  if(e.button!==0||folded||pending)return;
  const b=e.target.closest('.tile');
  if(!b&&(!selected||!$('thumb').contains(e.target)))return;
  const row=b?byKey.get(b.dataset.key):selected;
  if(!row)return;
  cancelDrag();
  if(row!==selected)select(row);
  gesture={id:e.pointerId,...point(e),row,moved:false};
  (b||$('thumb')).setPointerCapture(e.pointerId);
}
$('grid').onpointerdown=$('thumb').onpointerdown=begin;
$('grid').onclick=e=>{
  const b=e.target.closest('.tile');
  if(!b)return;
  if(e.detail===0)select(byKey.get(b.dataset.key));
  if(e.detail===2&&b.dataset.key===selected?.key)act('insert');
};
document.addEventListener('pointermove',e=>{
  if(!gesture||gesture.id!==e.pointerId||!bridge)return;
  if(gesture.moved){send({op:'dragMove',...point(e)});return}
  if(Math.hypot(e.clientX-gesture.x,e.clientY-gesture.y)<5||gesture.row!==selected)return;
  stop();gesture.moved=true;document.body.classList.add('dragging');
  send({...payload('dragBegin'),...point(e)});
});
document.addEventListener('pointerup',e=>{
  if(gesture&&e.pointerId===gesture.id){
    if(gesture.moved)send({op:'dragEnd',...point(e)});
    document.body.classList.remove('dragging');gesture=null;
  }
});
window.addEventListener('blur',cancelDrag);
document.addEventListener('pointercancel',cancelDrag);
document.addEventListener('dragstart',e=>e.preventDefault());
function setSize(v){
  if(Number.isFinite(+v)&&+v>0)state.size=sizeFor(v);
  updateSize();storePrefs();
}
$('size').onchange=()=>setSize($('size').value);
$('size').onkeydown=e=>{if(e.key==='Enter')$('size').blur()};
for(const b of all('[data-size]'))b.onclick=()=>setSize(b.dataset.size);
for(const b of all('#actions button'))b.onclick=()=>act(b.id);
$('star').onclick=()=>{
  if(!selected)return;
  const key=selected.key;
  state.fav=state.fav.includes(key)?state.fav.filter(k=>k!==key):[key,...state.fav];
  storePrefs();
  if(state.tab==='fav')render(true);else updateStar();
};
for(const b of all('[data-tab]'))b.onclick=()=>{
  state.tab=b.dataset.tab;state.category='';$('cats').value='';lastSearch=$('search').value='';state.picked='';render();
};
$('cats').onchange=()=>{state.category=$('cats').value;state.picked='';render()};
// WebKit may mark the final Chinese IME input as composing. Filter the
// actual field value on input and reconcile after conversion or clearing.
let lastSearch='';
function filterSearch(){
  const value=$('search').value;
  if(value===lastSearch)return;
  lastSearch=value;
  state.picked='';
  message('');
  render();
}
for(const event of ['input','search','change','keyup','compositionend']){
  $('search').addEventListener(event,filterSearch);
}
$('emptyAction').onclick=()=>$('tabs').firstElementChild.click();
function menu(open){
  $('menu').hidden=!open;$('more').setAttribute('aria-expanded',String(open));
}
$('more').onclick=()=>menu($('menu').hidden);
document.addEventListener('pointerdown',e=>{if(!e.target.closest('#menu,#more'))menu(false)});
for(const b of all('[data-link]'))b.onclick=()=>{menu(false);send({op:'source',terms:b.dataset.link==='terms'})};
function fold(v,host=false){
  if(v===folded)return;
  folded=v;menu(false);cancelDrag();stop();$('about').close();
  $('dock').hidden=v;$('restore').hidden=!v;document.body.classList.toggle('folded',v);
  if(!host)send({op:'shrink',value:v});
}
window.toggleJelly=()=>fold(!folded);
window.syncJellyFold=v=>fold(v,true);
window.gbyLayoutSync=()=>send({op:'syncDock'});
$('fold').onclick=()=>fold(true);$('restore').onclick=()=>fold(false);
$('quit').onclick=()=>{stop();cancelDrag();send({op:'close'})};
window.addEventListener('blur',()=>{stop();menu(false)});
document.addEventListener('keydown',e=>{
  if(e.isComposing||e.keyCode===229||folded||$('about').open)return;
  if(e.key==='Escape'){menu(false);cancelDrag();stop();return}
  if(e.target===$('search')&&e.key==='Enter'){
    e.preventDefault();filterSearch();return;
  }
  if(!results.length)return;
  const gridFocus=e.target===$('workspace')||e.target.closest('.tile');
  if(e.key==='Enter'&&gridFocus){e.preventDefault();if(!e.repeat)act('insert');return}
  if(!gridFocus&&!(e.target===$('search')&&e.key==='ArrowDown'))return;
  const cols=getComputedStyle($('grid')).gridTemplateColumns.split(' ').length;
  const offset={ArrowLeft:-1,ArrowRight:1,ArrowDown:cols,ArrowUp:-cols}[e.key];
  if(offset){
    e.preventDefault();
    $('workspace').focus({preventScroll:true});
    const i=gridFocus?Math.min(results.length-1,Math.max(0,results.indexOf(selected)+offset)):0;
    select(results[i]);buttons.get(state.picked).scrollIntoView({block:'nearest'});
  }
});
mode.addEventListener('change',()=>send({op:'appearance',night:mode.matches}));
window.initJelly=prefs=>{
  if(started)return;
  started=true;
  if(prefs){
    for(const k of ['fav','recent'])if(Array.isArray(prefs[k]))state[k]=[...new Set(prefs[k].filter(x=>byKey.has(x)))];
    if(Number.isFinite(prefs.size))state.size=sizeFor(prefs.size);
    if([0.5,1,1.5,2].includes(prefs.speed))state.speed=prefs.speed;
    if(prefs.motion===false)state.motion=false;
    if(/^#[0-9a-f]{6}$/i.test(prefs.ink))state.ink=prefs.ink;
  }
  $('speed').value=state.speed;motionLabel();updateSize();updateColor();render();
  send({op:'pinyin',titles:rows.map(r=>r.label)});
};
if(bridge)send({op:'ready',night:mode.matches});
else{
  let prefs;
  try{prefs=JSON.parse(localStorage.getItem('gby.jelly.prefs'))}catch{}
  window.initJelly(prefs);
}
