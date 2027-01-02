const el=id=>document.getElementById(id);
let lang=document.documentElement.lang, sound=true, busy=false, selected=null, hammer=false, hint=true, pointer=null;
let state,stepAngle=0,advice=null;
const built=new Set();
const tr=(key,n='')=>(words[lang]?.[key]??key).replace('%d',String(n));
const count=Campaign.length-1;
const goals={free:'Picked',fruit:'Harvest',pick:'Collect',chain:'Cascades',burst:'Activate powers',bubble:'Bubbles',pearl:'Pearls',mix:'Bubbles + pearls'};
const tips={pick:'Only the marked fruit counts. Try a rainbow swap.',chain:'Trigger two or more waves in one move to count once.',burst:'Make powers with four or five. Activate them to count.',bubble:'Match fruit inside bubbles. Five make a rainbow.',pearl:'Pearls drift an extra cell per swap. Turn toward shore.',mix:'Pop all bubbles and land all pearls. Pearls drift each move.'};
const tileNames=['Orange','Berry','Grape','Pear','Pineapple','Peach','Apple','Blueberry','Melon','Pearl'];
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
const sleep=ms=>new Promise(r=>setTimeout(r,reduce?Math.min(ms,65):ms));
const board=el("board"),fx=el("fx"),finish=el("finish");
const cells=Array.from({length:49},(_,i)=>{
  const cell=document.createElement('button');
  cell.className='cell';cell.dataset.i=i;
  board.appendChild(cell);return cell;
});
const sounds={};
for(const name of ['tap','pop','tide','glint','power','pearl','cascade']){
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
  const names=tileNames.map(x=>tr(x));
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
  el('points').textContent=(s.points??s.score)+tr(' pts');
  const goal=state.target,spec=Campaign[state.level];
  const label=spec.goal==='pick'?tr(tileNames[spec.fruit]):tr(goals[spec.goal]);
  el('goal').textContent=label+'  '+(goal?Math.min(s.progress,goal)+' / '+goal:s.progress);
  if(spec.goal==='mix')el('goal').textContent=tr('Bubbles')+' '+s.bubbles.length+' · '+tr('Pearls')+' '+s.board.filter(v=>v===9).length;
  el('track').hidden=!goal;
  el('track').firstElementChild.style.width=(goal?Math.min(100,s.progress*100/goal):0)+'%';
  if(stepAngle%4!==s.dir)stepAngle+=(s.dir+4-stepAngle%4)%4;
  el('direction').style.transform='rotate('+90*stepAngle+'deg)';
}
function controls(){
  for(const button of document.querySelectorAll('header button,nav button,.actions button'))button.disabled=busy;
  el('lang').value=lang;
  const storeLabel={en:'Get on the App Store','zh-Hans':'在 App Store 下载',ja:'App Store で入手',es:'Ver en App Store'};
  document.querySelectorAll('.store').forEach(link=>link.textContent=storeLabel[lang] ?? storeLabel.en);
  el('lang').disabled=busy;
  el('reset').setAttribute('aria-label',tr('Retry'));
  el('reset').textContent='↻ '+tr('Retry');
  el('sound').textContent=tr(sound?'Sound on':'Sound off');
  el('brand').textContent=tr('Pip Cove');
  el('tag').textContent=lang==='zh-Hans'?'PIP COVE':'TIDAL HARVEST';
  el('journey').textContent=tr('Levels')+'  '+built.size+' / '+count;
  const nav=el('stage');
  if(nav.dataset.lang!==lang){
    nav.replaceChildren(...Campaign.slice(1).map(l=>new Option(l.id+' · '+tr(l.en),l.id)));
    nav.add(new Option('∞ · '+tr('Free play'),0));nav.dataset.lang=lang;
  }
  nav.disabled=busy;nav.value=state.level;
  const spec=Campaign[state.level];
  el('level').textContent=(state.level?tr('Level %d',state.level)+' · ':'')+tr(spec.en);
  el('step').textContent=state.level?tr('%d left',state.left):'∞';
  el('turn').firstElementChild.textContent=tr('Turn');
  el('hint').textContent=tr('Hint');
  el('hammer').textContent=tr(hammer?'Cancel':'Hammer');
  el('hammer').classList.toggle('active',hammer);
  el('shuffle').textContent=tr('Mix');
  el('hammer').disabled=busy||!state.free[2];el('shuffle').disabled=busy||!state.free[0];
  let tip=tips[spec.goal]||'Tide turns each move. Match 4 for a wave, 5 for a rainbow.';
  if(spec.goal==='mix'&&!state.bubbles.length)tip='Only pearls left. Turn the tide toward the edge.';
  else if(spec.goal==='mix'&&!state.board.includes(9))tip='Just the bubbles left!';
  if(spec.driftFrom)tip=state.moves+1>=spec.driftFrom?'Fast tide! Pearls drift one extra cell per move.':'Turn the tide. Clear a path to carry pearls off the board.';
  if(state.free[2]&&state.left>0){
    const n=state.bubbles.length;
    if((n===1||(n===2&&state.left<=4))&&state.bubbles.some(i=>state.board[i]!==9))
      tip="Your free hammer can pop a bubble. Tap the fruit inside.";
    if(spec.goal==='burst'&&state.progress+1===state.target&&state.board.some(v=>v>=10))
      tip="One to go! Hit a power fruit with your free hammer.";
  }
  if(state.level===1&&!state.moves&&hint)tip='Swipe along the arrow to match three fruits';
  if(hint&&advice)tip=advice.turns?'Turn tide ×%d, then swap the highlighted fruit.':'Tap a highlighted pair or swipe to swap.';
  el('tip').textContent=tr(hammer?'Tap a fruit to break it':tip,advice?.turns);
  el('gallery').textContent=tr('Preview ↓');
  el('support').textContent=tr('How to play');el('privacy').textContent=tr('Privacy');
  el('support').href='support.html#'+lang;el('privacy').href='privacy.html#'+lang;
  el('back').textContent=tr('Back to game ↑');
}
function mark(){
  board.querySelector('.guide')?.remove();
  cells.forEach((c,i)=>{
    c.classList.toggle('chosen',i===selected);
    c.classList.toggle('mark',hint&&(advice?.pair??state.hint).includes(i));
  });
  if(!hint||!state.hint.length)return;
  const [a,b]=advice?.pair??state.hint, dx=b%7-a%7,dy=Math.floor(b/7)-Math.floor(a/7);
  const tag=document.createElement('b');tag.className='guide';tag.textContent=dx?'➜':'↓';
  tag.style.left=dx?'100%':'50%';tag.style.top=dy?'100%':'50%';tag.style.transform='translate(-50%,-50%)';
  tag.style.setProperty('--dx',dx*4+'px');tag.style.setProperty('--dy',dy*4+'px');cells[a].append(tag);
}
function start(n){
  if(busy)return;
  state=Tide.create(n,n?undefined:Math.floor(Math.random()*4294967296));
  advice=null;selected=null;hint=n>0&&n<=3;hammer=false;stepAngle=state.dir;
  finish.hidden=true;fx.replaceChildren();render(state);controls();mark();
}
function end(){
  finish.hidden=false;
  el('stars').textContent=state.won?'★'.repeat(state.stars)+'☆'.repeat(3-state.stars):'✦';
  el('message').textContent=tr(state.won?([null,'Pier built','Fruit stand open','Beacon lit'][state.level]||(state.level===count?'All clear!':'Harvest!')):'Out of moves');
  el('gift').innerHTML=(state.won?'<img alt="" width="190" style="max-width:100%;display:block;margin:0 auto 8px" src="atoll'+Math.min(state.level,3)+'.webp">':'')+state.score+tr(' pts')+' · '+tr('Best chain ×%d',state.chain);
  el('next').textContent=tr(state.won?(state.level===count?'Free play':'Next level'):'+3 moves');
  el('next').hidden=!state.won&&!state.free[1];
  el('again').textContent=tr('Retry');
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
  if(e.kind==='flow'||e.kind==='swap'||e.kind==='drift'){
    if(e.kind==='swap')cue('tap');
    await slide(e);
  }else if(e.kind==='pop'||e.kind==='pearl'){
    cue(e.kind==='pearl'?'pearl':e.rays.length?'power':e.chain>1?'cascade':'pop',Math.min(1.48,1+.095*Math.max(0,e.chain-1)),.67);
    let last=0;
    const parts=Math.max(2,Math.min(10,Math.floor(100/e.removed.length)));
    for(const i of e.removed){
      const fruit=cells[i].querySelector('.fruit');
      const distances=e.rays.flatMap(([from,k])=>{
        const x=Math.abs(from%7-i%7),y=Math.abs(Math.floor(from/7)-Math.floor(i/7));
        return k===3||k===1&&!y||k===2&&!x?[x+y]:[];
      });
      const delay=distances.length?Math.min(170,27*Math.min(...distances)):0;
      last=Math.max(last,delay);
      const motion=animate(fruit,[{scale:1},{scale:1.26,offset:.38},{scale:.04,opacity:0}],215);
      if(!reduce)motion.effect.updateTiming({delay});
      const hue=fruit.querySelector('.eye')?.style.background||'#81eaff';
      if(!reduce)setTimeout(()=>{
        if(e.removed.length<16||delay===0)splash(i,'width:28px;height:28px;border-radius:50%;border:2px solid #fff',
            [{transform:'translate(-50%,-50%) scale(.6)'},{transform:'translate(-50%,-50%) scale(1.9)',opacity:0}],230);
        for(let j=0;j<parts;j++){
          const a=j*Math.PI*2/parts+i,r=23+Math.random()*33;
          splash(i,'border-radius:60%;width:7px;height:8px;background:'+(j%3?hue:'#fff'),
            [{transform:'scale(0)'},{transform:'scale(1.2)',offset:.21},{transform:'translate('+Math.cos(a)*r+'px,'+Math.sin(a)*r+'px) scale(.3)',opacity:0}],355);
        }
      },delay+48);
    }
    const delta=e.points-parseInt(el('points').textContent);
    splash(-1,'',[{transform:'translateY(18px) scale(.6)'},{transform:'translateY(0) scale(1.1)',offset:.35},{transform:'translateY(-65px)',opacity:0}],680,
      (e.kind==='pearl'?tr('Pearl ashore!'):e.chain>1?tr('Cascade ×%d',e.chain):'')+' +'+delta);
    await sleep(235+last);
  }else if(e.kind==='tide'){
    render(e);
    if(!reduce)el('direction').animate([{scale:1},{scale:1.25},{scale:1}],{duration:260});
    await sleep(160);return;
  }else if(e.kind==='shuffle'){
    cue('tide');board.querySelectorAll('.fruit').forEach(n=>animate(n,[{scale:1},{scale:.1,rotate:'140deg'}],220));await sleep(225);
  }
  render(e);
}
async function act(cmd,a=-1,b=-1){
  if(busy||(!finish.hidden&&cmd!=='extra'))return;
  const out=Tide.turn(state,cmd,a,b);
  const keep=cmd==='rotate'&&hint&&advice?.turns>0;
  if(keep)advice.turns--;else advice=null;
  busy=true;hint=false;hammer=false;selected=null;mark();controls();
  if(!out){
    cue('tap',.64);
    if(cmd==='swap')await slide({kind:'swap',falls:[[a,b,0],[b,a,0]],dir:state.dir},true);
    busy=false;controls();
    const pearl=state.board[a]===9||state.board[b]===9;
    el('tip').textContent=tr(pearl?'Let the tide carry the pearl':'No match. No turn used.');return;
  }
  finish.hidden=true;
  const slot={shuffle:0,hammer:2,extra:1}[cmd];
  if(slot!==undefined)out.round.free[slot]=false;
  state=out.round;
  for(const beat of out.events)await play(beat);
  busy=false;
  if(keep){hint=true;mark()}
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
el('turn').onclick=()=>{cue('tide',1.15,.22);act('rotate')};
el('shuffle').onclick=()=>act('shuffle');
el('hint').onclick=()=>{hammer=false;selected=null;hint=!hint;advice=hint?Tide.coach(state):null;controls();mark();cue('tap')};
el('hammer').onclick=()=>{hint=false;selected=null;hammer=!hammer;mark();controls()};
el('next').onclick=()=>state.won?start(state.level===count?0:state.level+1):act('extra');
el('again').onclick=el('reset').onclick=()=>start(state.level);
el('lang').onchange=e=>{lang=e.target.value;document.documentElement.lang=lang;controls();render(state);mark();if(!finish.hidden)end()};
el('sound').onclick=()=>{sound=!sound;cue('tap');controls()};
el('stage').onchange=e=>start(+e.target.value);
const fromLink=Number(new URLSearchParams(location.search).get('level')??1);
start(Campaign[fromLink]?fromLink:1);
