const el=id=>document.getElementById(id);
let zh=true, sound=true, busy=false, selected=null, hammer=false, hint=true, pointer=null;
let state,stepAngle=0;
const built=new Set();
const t=(cn,en)=>zh?cn:en;
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
const sleep=ms=>new Promise(r=>setTimeout(r,reduce?Math.min(ms,65):ms));
const board=el("board"),fx=el("fx"),finish=el("finish");
const cells=Array.from({length:49},(_,i)=>{
  const cell=document.createElement('button');
  cell.className='cell';cell.dataset.i=i;
  board.appendChild(cell);return cell;
});
const sounds={};
for(const name of ['tap','pop','tide','glint']){
  sounds[name]=new Audio(name+'.wav');
  sounds[name].preload='auto';
}
function cue(name,rate=1,volume=.6){
  if(!sound)return;
  const player=sounds[name];
  player.currentTime=0;player.playbackRate=rate;player.preservesPitch=false;player.volume=volume;
  player.play().catch(()=>{});
}
const faces=[[45,83,78,'ff850a'],[44,80,73,'f61935'],[44,78,78,'9120a6'],[43,77,80,'c1eb1f'],[47,81,77,'ffbd11'],[46,84,76,'ff8294'],[44,83,72,'ff1f35'],[43,82,74,'4454bf'],[44,81,70,'ff3544']];
function icon(v,i){
  const piece=document.createElement('span');
  piece.className='fruit';
  if(v===9){piece.classList.add('pearl');piece.textContent='✦';return piece}
  const f=v%10,[x1,x2,y,skin]=faces[f];
  piece.style.setProperty('--delay',(-i%9)*.21+'s');
  piece.style.setProperty('--blink',-(i*2.74%5.2)+'s');
  piece.innerHTML='<img draggable="false" alt="" src="'+f+'.webp">'+[x1,x2].map(x=>
    '<i class="eye" style="left:'+(x/1.28-6)+'%;top:'+(y/1.28-7)+'%;background:#'+skin+'"></i>').join('');
  if(v>=30)piece.classList.add('rainbow');
  else if(v>=10)piece.insertAdjacentHTML('beforeend','<b class="power">'+(v>=20?'↕':'↔')+'</b>');
  return piece;
}
function render(s){
  const names=zh?['橘子','草莓','葡萄','青梨','菠萝','桃子','苹果','蓝莓','西瓜','珍珠']:['Orange','Berry','Grape','Pear','Pineapple','Peach','Apple','Blueberry','Melon','Pearl'];
  cells.forEach((c,i)=>{
    const v=s.board[i];
    c.className='cell'+(s.bubbles.includes(i)?' bubble':'');
    if(c.dataset.value!==String(v)){
      c.replaceChildren();
      if(v!==null)c.appendChild(icon(v,i));
      c.dataset.value=v;
    }
    c.style.zIndex='';
    c.querySelector('.fruit')?.getAnimations().forEach(a=>a.cancel());
    c.setAttribute('aria-label',(i%7+1)+','+(Math.floor(i/7)+1)+' '+(v===null?'':names[v%10]));
  });
  el('points').textContent=(s.points??s.score)+t(' 分',' pts');
  const goal=state.target;
  el('goal').textContent=[t('收集','Fruit'),t('收集水果','Fruit'),t('戳破泡泡','Bubbles'),t('送走珍珠','Pearls')][state.level]+'  '+(goal?Math.min(s.progress,goal)+' / '+goal:s.progress);
  el('track').hidden=!goal;
  el('track').firstElementChild.style.width=(goal?Math.min(100,s.progress*100/goal):0)+'%';
  if(stepAngle%4!==s.dir)stepAngle+=(s.dir+4-stepAngle%4)%4;
  el('direction').style.transform='rotate('+90*stepAngle+'deg)';
}
function controls(){
  for(const button of document.querySelectorAll('header button,nav button,.actions button'))button.disabled=busy;
  el('lang').textContent=t('EN','中文');
  el('reset').textContent='↻ '+t('重玩','Retry');
  el('sound').textContent=sound?t('音效 开','Sound on'):t('音效 关','Sound off');
  el('brand').textContent=t('果团小岛','Pip Cove');
  el('tag').textContent=t('PIP COVE','TIDAL HARVEST');
  el('journey').textContent=t('小岛建设','Your island')+'  '+built.size+' / 3';
  el('nav').innerHTML=[1,2,3,0].map(i=>'<button data-level="'+i+'" class="'+(state.level===i?'active':'')+'" '+(busy?'disabled':'')+'>'+(i||'∞')+'</button>').join('');
  const names=zh?['自由潮汐','橘子湾','泡泡礁','珍珠港湾']:['Free play','Citrus Bay','Bubble Reef','Pearl Inlet'];
  el('level').textContent=(state.level?t('第 '+state.level+' 关 · ','Level '+state.level+' · '):'')+names[state.level];
  el('step').textContent=state.level?t('剩 '+state.left+' 步',state.left+' left'):t('无限步','∞');
  el('turn').firstElementChild.textContent=t('转潮','Turn');
  el('hint').textContent=t('提示','Hint');
  el('hammer').textContent=hammer?t('取消','Cancel'):t('小锤','Hammer');
  el('hammer').classList.toggle('active',hammer);
  el('shuffle').textContent=t('洗牌','Mix');
  el('hammer').disabled=busy||!state.free[2];el('shuffle').disabled=busy||!state.free[0];
  el('tip').textContent=hammer?t('点一颗水果敲碎它','Tap a fruit to smash it'):state.level===1&&!state.moves&&hint&&state.free[0]&&state.free[2]&&state.dir===0?
    t('按箭头向右滑动橘子，试试第一次连消','Swipe the orange to the right for your first cascade'):
    state.level===2?t('消掉泡泡里的水果。五连造彩虹果，交换清除同色。','Pop bubbles. Swap a rainbow to clear a whole color.'):
    state.level===3?t('转潮选择出口，消除珍珠前方的水果，送它到岸。','Turn the tide, then clear a path for pearls to reach the edge.'):
    t('每步后水流会转向。四连造冲击果，五连造彩虹果。','The tide turns each move. Four make a wave, five a rainbow.');
  el('gallery').textContent=t('预览 iPhone 版 ↓','iPhone preview ↓');
  el('support').textContent=t('玩法','How to play');el('privacy').textContent=t('隐私','Privacy');
  el('title').textContent=t('果团小岛 · iPhone 版开发中','Pip Cove for iPhone · In development');
  el('intro').textContent=t('从橘子湾出发，建造码头、经营果摊、点亮灯塔。','Build a pier, open the fruit stand and light the beacon.');
  el('back').textContent=t('回到试玩 ↑','Return to game ↑');
}
function mark(){
  board.querySelector('.guide')?.remove();
  cells.forEach((c,i)=>{
    c.classList.toggle('chosen',i===selected);
    c.classList.toggle('mark',hint&&state.hint.includes(i));
  });
  if(!hint||!state.hint.length)return;
  const [a,b]=state.hint, dx=b%7-a%7,dy=Math.floor(b/7)-Math.floor(a/7);
  const tag=document.createElement('b');tag.className='guide';tag.textContent=dx?'➜':'↓';
  tag.style.left=dx?'100%':'50%';tag.style.top=dy?'100%':'50%';tag.style.transform='translate(-50%,-50%)';
  tag.style.setProperty('--dx',dx*4+'px');tag.style.setProperty('--dy',dy*4+'px');cells[a].append(tag);
}
function start(n){
  if(busy)return;
  state=Tide.create(n,n?undefined:Math.floor(Math.random()*4294967296));
  selected=null;hint=!!n;hammer=false;stepAngle=state.dir;
  finish.hidden=true;fx.replaceChildren();render(state);controls();mark();
}
function end(){
  finish.hidden=false;
  el('stars').textContent=state.won?'★'.repeat(state.stars)+'☆'.repeat(3-state.stars):'✦';
  el('message').textContent=state.won?[null,t('码头建成啦','Pier built!'),t('果摊开张啦','Shop open!'),t('灯塔点亮啦','Beacon lit!')][state.level]:t('步数用完啦','Out of moves');
  el('gift').innerHTML=(state.won?'<img alt="" width="190" style="max-width:100%;display:block;margin:0 auto 8px" src="atoll'+state.level+'.webp">':'')+state.score+t(' 分 · 最高 '+state.chain+' 连消',' pts · Chain ×'+state.chain);
  el('next').textContent=state.won?(state.level===3?t('自由潮汐','Free play'):t('下一关','Next level')):t('加 3 步','+3 turns');
  el('next').hidden=!state.won&&!state.free[1];
  el('again').textContent=t('重玩','Retry');
}
function animate(node,frames,ms){
  return node.animate(frames,{duration:reduce?20:ms,fill:'forwards',easing:'ease-out'});
}
function splash(i,style,frames,ms,txt){
  if(reduce)return;
  const n=document.createElement('span');n.style.cssText=style;
  if(i>=0){n.style.left=(i%7+.5)*100/7+'%';n.style.top=(Math.floor(i/7)+.5)*100/7+'%'}
  if(txt){n.textContent=txt;n.className='float'}
  fx.append(n);animate(n,frames,ms).onfinish=()=>n.remove();
}
async function slide(e,reverse=false){
  const d=board.clientWidth/7,swap=e.kind==='swap';
  const v=[[0,1],[-1,0],[0,-1],[1,0]][e.dir];
  let duration=0;
  for(const [a,b,k] of e.falls){
    const time=swap?210:185+72*Math.sqrt(k);
    duration=Math.max(time,duration);
    let fruit,dx,dy;
    if(a<0){
      fruit=icon(e.board[b],b);
      cells[b].appendChild(fruit);cells[b].dataset.value='spawning';
      dx=v[0]*k;dy=v[1]*k;
    }else{
      fruit=cells[a].querySelector('.fruit');dx=b%7-a%7;dy=Math.floor(b/7)-Math.floor(a/7);
    }
    const pos='translate('+dx*d+'px,'+dy*d+'px)',origin=a<0?'translate('+-dx*d+'px,'+-dy*d+'px)':'none';
    const target=a<0?'translate(0px,0px)':pos;
    animate(fruit,reverse?[{transform:origin},{transform:target},{transform:origin}]:
      [{transform:origin,easing:'ease-in'},{transform:target+' scale(1.09,.9)',offset:.79},{transform:target}],time);
  }
  await sleep(duration);
}
async function play(e){
  if(e.kind==='flow'||e.kind==='swap'){
    if(e.kind==='swap')cue('tap');
    await slide(e);
  }else if(e.kind==='pop'||e.kind==='pearl'){
    cue(e.rays.length||e.kind==='pearl'?'glint':'pop',Math.min(1.65,.94+.13*e.chain));
    for(const i of e.removed){
      const fruit=cells[i].querySelector('.fruit');
      animate(fruit,[{scale:1},{scale:1.29,offset:.38},{scale:.04,opacity:0}],245);
      for(let j=0;j<9;j++){
        const a=j*.698+i,r=32+Math.random()*49;
        splash(i,'border-radius:60%;width:7px;height:9px;background:'+['#ffdb34','#ff7f81','#ffffff','#9fff50'][j%4],
          [{transform:'scale(0)'},{transform:'scale(1.2)',offset:.21},{transform:'translate('+Math.cos(a)*r+'px,'+Math.sin(a)*r+'px) scale(.3)',opacity:0}],440);
      }
    }
    for(const [i,k] of e.rays){
      const ring=k===3;
      splash(i,ring?'width:55px;height:55px;border:6px solid white;border-radius:50%;box-shadow:0 0 16px gold':
        'height:10px;width:210%;background:white;box-shadow:0 0 22px gold;rotate:'+(k===1?0:90)+'deg;transform-origin:0 0',
        [{transform:'translate(-50%,-50%)'},{transform:'translate(-50%,-50%) scale('+(ring?13:1.4)+')',opacity:0}],375);
    }
    const delta=e.points-parseInt(el('points').textContent);
    splash(-1,'',[{transform:'translateY(18px) scale(.6)'},{transform:'translateY(0) scale(1.1)',offset:.35},{transform:'translateY(-65px)',opacity:0}],680,
      (e.kind==='pearl'?t('到岸！','Ashore!'):e.chain>1?t(e.chain+' 连消','Chain ×'+e.chain):'')+' +'+delta);
    await sleep(280);
  }else if(e.kind==='tide'){
    cue('tide',1.28,.26);
    const [x,y]=[[0,1],[-1,0],[0,-1],[1,0]][e.dir];
    splash(-1,'inset:0;background:linear-gradient('+(x?'90deg':'0deg')+',transparent 40%,#aefffda6,transparent 60%)',
      [{transform:'translate('+-60*x+'%,'+-60*y+'%)'},{transform:'translate('+60*x+'%,'+60*y+'%)'}],340);
    render(e);await sleep(340);return;
  }else if(e.kind==='shuffle'){
    cue('tide');board.querySelectorAll('.fruit').forEach(n=>animate(n,[{scale:1},{scale:.1,rotate:'140deg'}],220));await sleep(225);
  }
  render(e);
}
async function act(cmd,a=-1,b=-1){
  if(busy||(!finish.hidden&&cmd!=='extra'))return;
  const out=Tide.turn(state,cmd,a,b);
  busy=true;hint=false;hammer=false;selected=null;mark();controls();
  if(!out){
    cue('tap',.64);
    if(cmd==='swap')await slide({kind:'swap',falls:[[a,b,0],[b,a,0]],dir:state.dir},true);
    busy=false;controls();el('tip').textContent=t('这一步无法消除，不扣步数','No match. No turn used.');return;
  }
  finish.hidden=true;
  const slot={shuffle:0,hammer:2,extra:1}[cmd];
  if(slot!==undefined)out.round.free[slot]=false;
  state=out.round;
  for(const beat of out.events)await play(beat);
  busy=false;
  if(state.won){built.add(state.level);cue('glint')}
  controls();render(state);
  if(state.won||state.stuck)end();
}
function choose(i){
  if(busy||!finish.hidden)return;
  if(hammer){act('hammer',i);return}
  if(selected!==null&&Math.abs(i%7-selected%7)+Math.abs(Math.floor(i/7)-Math.floor(selected/7))===1){
    act('swap',selected,i);return;
  }
  cue('tap',1.35);hint=false;selected=i===selected?null:i;mark();controls();
}
board.onpointerdown=e=>{
  const cell=e.target.closest('.cell');
  if(!cell||busy||pointer||!finish.hidden)return;
  board.setPointerCapture(e.pointerId);
  pointer={id:e.pointerId,i:+cell.dataset.i,x:e.clientX,y:e.clientY};
};
board.onpointercancel=()=>{pointer=null};
board.onpointerup=e=>{
  if(!pointer||pointer.id!==e.pointerId)return;
  const {i,x,y}=pointer;pointer=null;
  const dx=e.clientX-x,dy=e.clientY-y;
  if(hammer||Math.max(Math.abs(dx),Math.abs(dy))<board.clientWidth/28){choose(i);return}
  const horizontal=Math.abs(dx)>Math.abs(dy);
  const nextX=i%7+(horizontal?Math.sign(dx):0),nextY=Math.floor(i/7)+(horizontal?0:Math.sign(dy));
  if(nextX>=0&&nextX<7&&nextY>=0&&nextY<7)act('swap',i,nextY*7+nextX);
};
board.onclick=e=>{if(!e.detail&&e.target.matches('.cell'))choose(+e.target.dataset.i)};
el('turn').onclick=()=>act('rotate');
el('shuffle').onclick=()=>act('shuffle');
el('hint').onclick=()=>{hammer=false;selected=null;hint=!hint;controls();mark();cue('tap')};
el('hammer').onclick=()=>{hint=false;selected=null;hammer=!hammer;mark();controls()};
el('next').onclick=()=>state.won?start(state.level%3===0?0:state.level+1):act('extra');
el('again').onclick=el('reset').onclick=()=>start(state.level);
el('lang').onclick=()=>{zh=!zh;document.documentElement.lang=zh?'zh-Hans':'en';controls();render(state);mark();if(!finish.hidden)end()};
el('sound').onclick=()=>{sound=!sound;cue('tap');controls()};
el('nav').onclick=e=>{if(e.target.dataset.level!==undefined)start(+e.target.dataset.level)};
start(1);
