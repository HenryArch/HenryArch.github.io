const el=id=>document.getElementById(id)
let zh=true, cells, pieces, chosen, lines, free, points, result, dragging
const t=(a,b)=>zh?a:b
const shapes=[[0],[0,1],[0,8,9],[0,1,2],[0,8,16],[0,1,8,9],[0,1,2,9],[0,8,16,17]]
const colors=['#ffb335','#ff6672','#bb83ff','#a9de35','#ffd62d','#ff9bac','#ff6569','#8d99ff','#7ce89a']
const paths=Array.from({length:16},(_,i)=>Array.from({length:8},(_,j)=>i<8?i*8+j:j*8+i-8))
function start(classic){
 free=classic; points=lines=0; result=false
 cells=classic?Array(64).fill(null):['........','..33....','.113..22','000..111','222..333','44..55..','....5...','........'].join('').split('').map(x=>x==='.'?null:Number(x))
 if(free) deal()
 else pieces=[{shape:shapes[5],fruit:0},{shape:shapes[3],fruit:1},{shape:shapes[2],fruit:2}]
 chosen=0;draw()
}
function deal(){
 pieces=Array.from({length:3},()=>({shape:shapes[Math.floor(Math.random()*shapes.length)],fruit:Math.floor(Math.random()*9)}))
}
function valid(i,p){
 return p&&i>=0&&p.shape.every(k=>i%8+k%8<8&&cells[i+k]===null)
}
function place(i) {
 let p=pieces[chosen]
 if(result||!valid(i,p)){if(!result)el('status').textContent=t('这里放不下，试试别的位置','Try a different spot');return}
 p.shape.forEach(k=>cells[i+k]=p.fruit)
 const full=paths.filter(path=>path.every(k=>cells[k]!==null))
 full.flat().forEach(k=>cells[k]=null)
 points+=p.shape.length*5+100*full.length**2
 lines+=full.length;pieces[chosen]=null
 if(pieces.every(x=>!x))deal()
 chosen=pieces.findIndex(p=>p&&cells.some((_,i)=>valid(i,p)))
 result=!free&&lines>=2?'won':chosen<0?'lost':false
 draw()
}
function img(i){return '<img alt="" draggable="false" src="'+i+'.webp" style="background:'+colors[i]+'">'}
function draw(){
 el('lang').textContent=t('English','中文')
 el('title').textContent=t('果团小岛','Pip Cove')
 el('mode').textContent=free?t('自由试玩','Free play'):t('第 1 关 · 在线试玩','Level 1 · Play online')
 el('hint').textContent=result==='won'?t('丰收啦！继续挑战自己的最高分。','Great harvest! Keep going in free play.'):free||points?t('摆满任何一行或一列，就能消除水果。','Fill a row or column to clear the fruit.'):t('选中橘子，点虚线区域左上格，一次消掉两行。','Select the oranges, then tap the top left of the dotted square.')
 el('support').textContent=t('帮助','Support');el('privacy').textContent=t('隐私','Privacy')
 el('coming').textContent=t('预览 iPhone 版 ↓','iPhone preview ↓')
 el('screens').textContent=t('果团小岛 · iPhone 版开发中','Pip Cove for iPhone · In development')
 el('details').textContent=t('闯过 36 关，捞起藏在棋盘里的珍珠。收集 9 种水果，用星星解锁新的棋盘配色。','Play 36 levels, pick up pearls, and collect nine fruits. Earn stars to unlock new board colors.')
 el('back').textContent=t('回到试玩 ↑','Back to the puzzle ↑')
 el('reset').textContent=t('重玩','Restart')
 el('board').innerHTML=cells.map((n,i)=>'<button data-i="'+i+'" aria-label="'+(i%8+1)+','+(Math.floor(i/8)+1)+'" class="'+(!free&&!points&&[27,28,35,36].includes(i)?'mark':'')+'">'+(n===null?'':img(n))+'</button>').join('')
 el('tray').innerHTML=pieces.map((p,i)=>'<button data-p="'+i+'" aria-label="'+t('果块','Piece')+(i+1)+'" class="'+(i===chosen?'active':'')+'" '+(p&&!result?'':'disabled')+'>'+(p?p.shape.map(k=>'<span style="grid-area:'+(1+Math.floor(k/8))+'/'+(1+k%8)+'">'+img(p.fruit)+'</span>').join(''):'')+'</button>').join('')
 el('status').textContent=(result==='lost'?t('没有空位了 · ','Out of space · '):'')+points+t(' 分 · 消除 ',' points · ')+lines+t(' 行列',' lines')
 el('more').hidden=!result;el('more').textContent=result==='won'?t('继续自由试玩','Free play'):t('再来一次','Try again')
}
el('board').onclick=e=>{const b=e.target.closest('button');if(b)place(+b.dataset.i)}
el('tray').onclick=e=>{const b=e.target.closest('button');if(b){chosen=+b.dataset.p;draw()}}
el('tray').onpointerdown=e=>{
 const b=e.target.closest('button')
 if(!b||b.disabled)return
 chosen=+b.dataset.p; dragging=true;b.setPointerCapture(e.pointerId)
 for(const x of el('tray').children)x.classList.toggle('active',x===b)
}
function hover(e){
 document.querySelectorAll('.over').forEach(x=>x.classList.remove('over'))
 const i=Number(document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-i]')?.dataset.i)
 if(Number.isInteger(i)&&valid(i,pieces[chosen])){
  pieces[chosen].shape.forEach(k=>el('board').children[i+k].classList.add('over')); return i
 }
}
el('tray').onpointermove=e=>{if(dragging)hover(e)}
el('tray').onpointerup=e=>{if(dragging){dragging=false;const i=hover(e);if(i!==undefined)place(i)}}
el('tray').onpointercancel=()=>{dragging=false;draw()}
el('reset').onclick=()=>start(free)
el('more').onclick=()=>start(free||result==='won')
el('lang').onclick=()=>{zh=!zh;document.documentElement.lang=zh?'zh-Hans':'en';draw()}
start(false)
