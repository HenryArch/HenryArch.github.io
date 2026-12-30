// The same deterministic rules run in JavaScriptCore on iOS and in the browser.
// A tile is species + 10 * power. Power 1/2 = horizontal/vertical, 3 = rainbow.
// 9 is a pearl. All coordinates use a top-left origin, row-major.
const Tide = (() => {
  const N=7, count=N*N, ids=Array.from({length:count},(_,i)=>i);
  const rows=Array.from({length:N},(_,y)=>ids.slice(y*N,y*N+N));
  const cols=rows.map((_,x)=>rows.map(row=>row[x]));
  const reverse=lanes=>lanes.map(line=>line.slice().reverse());
  const lanes=[reverse(cols),rows,cols,reverse(rows)]; // exit first
  const stages=typeof Campaign==='undefined'?require('./Levels.json'):Campaign;
  const palette=s=>stages[s.level].palette;
  const random=(s,n)=>{
    s.seed=(Math.imul(1664525,s.seed)+1013904223)>>>0;
    return Math.floor(s.seed/4294967296*n);
  };
  const pick=s=>palette(s)[random(s,palette(s).length)];
  const power=v=>Math.floor(v/10);
  const color=v=>v===9||v>=30?-1:v%10;
  const valid=i=>Number.isInteger(i)&&i>=0&&i<count;
  const adjacent=(a,b)=>valid(a)&&valid(b)&&(Math.abs(a-b)===N||
    (Math.floor(a/N)===Math.floor(b/N)&&Math.abs(a-b)===1));
  function runs(board){
    const found=[];
    for(const [kind,lines] of [[1,rows],[2,cols]]){
      for(const line of lines){
        for(let i=0,j;i<N;i=j){
          const c=color(board[line[i]]);
          j=i+1;
          while(j<N&&color(board[line[j]])===c)j++;
          if(c>=0&&j-i>=3)found.push({kind,c,cells:line.slice(i,j)});
        }
      }
    }
    return found;
  }
  function swap(board,a,b){
    const out=board.slice();
    [out[a],out[b]]=[out[b],out[a]];
    return out;
  }
  function legal(board,a,b){
    if(!adjacent(a,b)||board[a]===9||board[b]===9)return false;
    if((power(board[a])&&power(board[b]))||board[a]>=30||board[b]>=30)return true;
    if(board[a]===board[b])return false;
    // Only runs touching one of the exchanged cells can be new.
    function completes(i,j){
      const c=color(board[j]);
      for(const step of [1,N]){
        let size=1;
        for(const delta of [-step,step]){
          for(let k=i+delta;k>=0&&k<count&&k!==j&&color(board[k])===c;k+=delta){
            if(step===1&&Math.floor(k/N)!==Math.floor(i/N))break;
            if(++size>=3)return true;
          }
        }
      }
      return false;
    }
    return completes(a,b)||completes(b,a);
  }
  function choices(board){
    const options=[];
    for(const a of ids)for(const b of [a+1,a+N])if(legal(board,a,b))options.push([a,b]);
    return options;
  }
  function hint(board){
    const score=([a,b])=>{
      const v=swap(board,a,b);
      return (v[a]>=30||v[b]>=30||power(v[a])&&power(v[b])?100:0)+
        runs(v).reduce((sum,r)=>sum+r.cells.length**2+10*r.cells.filter(i=>power(v[i])).length,0)
        -Math.abs(b%N-3)*0.1-Math.abs(Math.floor(b/N)-3)*0.1;
    };
    let best=[],high=-Infinity;
    for(const option of choices(board)){
      const value=score(option);
      if(value>high){high=value;best=option}
    }
    return best;
  }
  function fill(s){
    // Generate a stable playable board. When changing colors, keep pearls and power types.
    for(let k=0;k<128;k++){
      const board=[];
      for(const i of ids){
        const old=s.board[i]||0;
        if(old===9||old>=30){board.push(old);continue}
        let c=pick(s);
        const set=palette(s);
        while((i%N>=2&&color(board[i-1])===c&&color(board[i-2])===c)||
            (i>=14&&color(board[i-N])===c&&color(board[i-14])===c)){
          c=set[(set.indexOf(c)+1)%set.length];
        }
        board.push(c+power(old)*10);
      }
      const pair=hint(board);
      if(pair.length){s.board=board;s.hint=pair;return}
    }
    throw Error("No playable deal");
  }
  function create(level,seed){
    const spec=stages[level];
    if(!Number.isInteger(level)||!spec||level!==spec.id)throw Error('Unknown island');
    const s={level,seed:(seed??spec.seed)>>>0,board:[],dir:spec.dir,
      bubbles:spec.bubbles.slice(), moves:0, left:spec.moves,
      target:spec.target,progress:0,score:0,chain:0,won:false,stuck:false,stars:0,
      free:[true,true,true],hint:[]};
    for(const i of spec.pearls)s.board[i]=9;
    fill(s);
    return s;
  }
  function turn(input,cmd,a=-1,b=-1,preview=false){
    if(input.won||(input.stuck&&cmd!=="extra"))return null;
    const s={...input,free:input.free.slice(),bubbles:input.bubbles.slice(),board:input.board.slice()};
    const spec=stages[s.level],events=[],fruit=[];
    let chain=0,board=s.board;
    function emit(kind,extra={}){
      events.push({kind,board:board.slice(),bubbles:s.bubbles.slice(),dir:s.dir,
        points:s.score,progress:s.progress,chain,removed:[],falls:[],rays:[],...extra});
    }
    function finish(){
      s.board=board;
      s.hint=hint(board);
      s.won=!!s.level&&s.progress>=s.target;
      s.stuck=!!s.level&&!s.won&&s.left===0;
      s.stars=s.won?(s.left>=4?3:s.left>=2?2:1):0;
      if(!s.hint.length&&!s.won){fill(s);board=s.board;emit('shuffle')}
      return {round:s,events,fruit};
    }
    if(cmd==='rotate'){s.dir=(s.dir+1)%4;emit('tide');return finish()}
    if(cmd==='extra'){
      if(!s.level||!s.stuck)return null;
      s.left+=3;emit('extra');return finish();
    }
    if(cmd==='shuffle'){fill(s);board=s.board;emit('shuffle');return finish()}
    const hammer=cmd==='hammer';
    if(hammer){
      if(!valid(a)||board[a]===9)return null;
    } else {
      if(cmd!=='swap'||!legal(board,a,b))return null;
      board=swap(board,a,b);s.moves++;if(s.level)s.left--;
      emit('swap',{falls:[[a,b,0],[b,a,0]]});
    }
    function flow(){
      // A source index of -1 denotes fresh fruit. Distances also encode off-board origins.
      const falls=[];
      for(const line of lanes[s.dir]){
        const src=line.filter(i=>board[i]!=null);
        for(let k=0;k<N;k++){
          const to=line[k];
          if(k<src.length){
            const from=src[k];board[to]=board[from];
            if(from!==to)falls.push([from,to,line.indexOf(from)-k]);
          }else{
            board[to]=pick(s);
            falls.push([-1,to,N-src.length]);
          }
        }
      }
      emit('flow',{falls});
    }
    function burst(groups,first){
      chain++;
      const targets=new Set(), saved=new Map(),rays=[];
      const select=i=>{if(valid(i)&&board[i]!==9)targets.add(i)};
      const special=first&&!hammer&&(board[a]>=30||board[b]>=30||power(board[a])&&power(board[b]));
      if(first&&hammer)select(a);
      if(special){select(a);select(b)}
      for(const {cells} of groups)cells.forEach(select);
      if(!special){
        for(const g of groups.slice().sort((x,y)=>y.cells.length-x.cells.length)){
          if(g.cells.length<4)continue;
          const pivot=[...(first?[b,a]:[]),g.cells[Math.floor(g.cells.length/2)],...g.cells]
            .find(i=>g.cells.includes(i)&&!power(board[i])&&!saved.has(i));
          if(pivot!==undefined)saved.set(pivot,g.c+(g.cells.length>=5?30:10*g.kind));
        }
      }
      for(const i of saved.keys())targets.delete(i);
      if(special){
        if(board[a]>=30&&board[b]>=30){ids.forEach(select)}
        else if(board[a]>=30||board[b]>=30){
          const other=board[a]>=30?board[b]:board[a];
          for(const j of ids)if(color(board[j])===color(other)){
            if(power(other))board[j]=color(other)+(j%2?10:20);
            select(j);
          }
        }else{
          rays.push([b,1],[b,2]);
          rows[Math.floor(b/N)].forEach(select);cols[b%N].forEach(select);
        }
      }
      // Sets grow during iteration so each secondary power fires exactly once.
      for(const i of targets){
        if(saved.has(i))continue;
        const k=power(board[i]);
        if(k===1||k===2){
          rays.push([i,k]);(k===1?rows[Math.floor(i/N)]:cols[i%N]).forEach(select);
        }else if(k===3){
          rays.push([i,3]);
          if(!(special&&(i===a||i===b))){
            const c=board[i]%10;ids.filter(j=>color(board[j])===c).forEach(select);
          }
        }
      }
      for(const [i,v] of saved){targets.delete(i);board[i]=v}
      const removed=[...targets];
      for(const i of removed){
        const f=board[i]%10;
        if(spec.goal==='pick'&&f===spec.fruit)s.progress++;
        if(spec.goal==='burst'&&power(board[i])>0)s.progress++;
        fruit.push(f);board[i]=null;
      }
      if(spec.goal==='chain'&&chain===2)s.progress++;
      if(spec.goal==='fruit'||spec.goal==='free')s.progress+=removed.length;
      if(s.bubbles.length){
        const before=s.bubbles.length;
        s.bubbles=s.bubbles.filter(i=>!targets.has(i));
        s.progress+=before-s.bubbles.length;
      }
      s.score+=removed.length*10*chain+saved.size*40;
      s.chain=Math.max(s.chain,chain);
      emit("pop",{removed,rays});
      if(preview)return; // Only visible information. Never draw a new fruit for the coach.
      flow();
      if(spec.pearls.length){
        // From chapter one’s second pearl puzzle the current nudges pearls one
        // extra square per swap, even when that lane had no empty space.
        if(spec.drift&&s.moves>=(spec.driftFrom||1)&&first&&!hammer){
          const falls=[];
          for(const line of lanes[s.dir])for(let k=1;k<N;k++){
            const a=line[k],b=line[k-1];
            if(board[a]!==9||board[b]===9)continue;
            [board[a],board[b]]=[board[b],board[a]];
            falls.push([a,b,1],[b,a,1]);k++;
          }
          if(falls.length)emit('drift',{falls});
        }
        for(;;){
          const exits=lanes[s.dir].map(l=>l[0]).filter(i=>board[i]===9);
          if(!exits.length)break;
          exits.forEach(i=>board[i]=null);s.progress+=exits.length;s.score+=exits.length*200;
          emit("pearl",{removed:exits});flow();
        }
      }
    }
    burst(runs(board),true);
    if(preview)return events[events.length-1];
    for(let i=0;i<32;i++){
      const groups=runs(board);
      if(!groups.length)break;
      burst(groups,false);
    }
    if(runs(board).length){s.board=board;fill(s);board=s.board;emit('shuffle')}
    if(!hammer){s.dir=(s.dir+1)%4;emit('tide')}
    return finish();
  }
  // Only use visible fruit. Empty refill slots cannot participate in a match.
  function comboTip(s,goal,fallback){
    let best=fallback,high=0;
    for(const [a,b] of choices(s.board)){
      const hit=turn(s,'swap',a,b,true);
      const activated=hit.progress-s.progress;
      for(let k=0;k<4;k++){
        const landed=Array(count).fill(9);
        for(const line of lanes[(s.dir+k)%4]){
          let dest=0;
          for(const i of line)if(hit.board[i]!==null)landed[line[dest++]]=hit.board[i];
        }
        const waves=runs(landed);
        const hits=waves.reduce((sum,r)=>sum+r.cells.filter(i=>power(landed[i])).length,0);
        const made=waves.filter(r=>r.cells.length>=4).length;
        const value=goal==='chain'?waves.length:activated*10+hits*6+made*3;
        if(!value)continue;
        const rank=value-k*0.1+(a===s.hint[0]&&b===s.hint[1]?0.05:0);
        if(rank>high){high=rank;best={pair:[a,b],turns:k}}
      }
    }
    return best;
  }
  // Estimate the first clear and pearl travel separately. The same swap can be
  // useful on one tide and pointless on another. Do not predict random cascades.
  function coach(s){
    if(s.won||s.stuck)return {pair:[],turns:0};
    const spec=stages[s.level],fallback={pair:s.hint,turns:0};
    if(spec.goal==='chain'||spec.goal==='burst')return comboTip(s,spec.goal,fallback);
    if(!['bubble','pick','pearl','mix'].includes(spec.goal))return fallback;
    if(s.level<=3&&!s.moves)return fallback;
    const pearls=s.board.includes(9);
    let best=fallback,high=-Infinity;
    for(const [a,b] of choices(s.board)){
      const hit=turn(s,'swap',a,b,true);
      let score=(hit.progress-s.progress)*60+Math.min(16,hit.removed.length);
      const created=hit.board.filter((v,i)=>v>=10&&v!==s.board[i]).length;
      score+=created*7;
      if(a===s.hint[0]&&b===s.hint[1])score+=0.1;
      for(let k=0;k<(pearls?4:1);k++){
        let value=score-k*0.45;
        if(pearls)for(const line of lanes[(s.dir+k)%4]){
          let gaps=0;
          for(const [n,i] of line.entries()){
            if(hit.board[i]===null){gaps++;continue}
            if(hit.board[i]!==9)continue;
            const drift=spec.drift&&s.moves+1>=(spec.driftFrom||1)?1:0;
            const remaining=Math.max(0,n-gaps-drift);
            if(!remaining)value+=95;
            else value+=gaps*10+(6-remaining)*1.5;
          }
        }
        if(value>high){best={pair:[a,b],turns:k};high=value}
      }
    }
    return best;
  }
  return {create,turn,choices,runs,hint,legal,stages,coach};
})();
function tideRequest(text){
  const p=JSON.parse(text);
  if(p.cmd==='coach')return JSON.stringify(Tide.coach(p.state));
  return JSON.stringify(p.cmd==='create'?Tide.create(p.level,p.seed):Tide.turn(p.state,p.cmd,p.a,p.b));
}
if(typeof module!=='undefined')module.exports=Tide;
