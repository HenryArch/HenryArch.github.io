// The same deterministic rules run in JavaScriptCore on iOS and in the browser.
// A tile is species + 10 * power. Power 1/2 = horizontal/vertical, 3 = rainbow.
// 9 is a pearl. All coordinates use a top-left origin, row-major.
const Tide = (() => {
  const N=7, count=N*N, ids=Array.from({length:count},(_,i)=>i);
  const rows=Array.from({length:N},(_,y)=>ids.slice(y*N,y*N+N));
  const cols=rows.map((_,x)=>rows.map(row=>row[x]));
  const reverse=lanes=>lanes.map(line=>line.slice().reverse());
  const lanes=[reverse(cols),rows,cols,reverse(rows)]; // exit first
  const palettes=[[0,1,2,3,4,7],[0,1,2,3,4],[0,2,3,5,7],[1,2,4,6,8]];
  const seeds=[0,68,12,17];
  const random=(s,n)=>{
    s.seed=(Math.imul(1664525,s.seed)+1013904223)>>>0;
    return Math.floor(s.seed/4294967296*n);
  };
  const pick=s=>palettes[s.level][random(s,palettes[s.level].length)];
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
    return board[a]!==board[b]&&runs(swap(board,a,b)).some(r=>r.cells.includes(a)||r.cells.includes(b));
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
    const options=choices(board);
    return options.sort((a,b)=>score(b)-score(a))[0]||[];
  }
  function fill(s){
    // Generate a stable playable board. When changing colors, keep pearls and power types.
    for(let k=0;k<128;k++){
      const board=[];
      for(const i of ids){
        const old=s.board[i]||0;
        if(old===9||old>=30){board.push(old);continue}
        let c=pick(s);
        const set=palettes[s.level];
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
    if(!Number.isInteger(level)||level<0||level>3)throw Error("Unknown island");
    const s={level,seed:(seed??seeds[level])>>>0,board:[],dir:[0,0,1,0][level],
      bubbles:level===2?[8,12,17,24,31,36,40]:[], moves:0, left:[0,10,18,18][level],
      target:[0,28,7,3][level],progress:0,score:0,chain:0,won:false,stuck:false,stars:0,
      free:[true,true,true],hint:[]};
    if(level===3)for(const i of [10,22,33])s.board[i]=9;
    fill(s);
    return s;
  }
  function turn(input,cmd,a=-1,b=-1){
    if(input.won||(input.stuck&&cmd!=="extra"))return null;
    const s={...input,free:input.free.slice(),bubbles:input.bubbles.slice(),board:input.board.slice()};
    const events=[],fruit=[];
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
      for(const i of removed){fruit.push(board[i]%10);board[i]=null}
      if(s.level===2){
        s.bubbles=s.bubbles.filter(i=>!targets.has(i));
        s.progress=s.target-s.bubbles.length;
      }else if(s.level!==3)s.progress+=removed.length;
      s.score+=removed.length*10*chain+saved.size*40;
      s.chain=Math.max(s.chain,chain);
      emit("pop",{removed,rays});flow();
      if(s.level===3){
        for(;;){
          const exits=lanes[s.dir].map(l=>l[0]).filter(i=>board[i]===9);
          if(!exits.length)break;
          exits.forEach(i=>board[i]=null);s.progress+=exits.length;s.score+=exits.length*200;
          emit("pearl",{removed:exits});flow();
        }
      }
    }
    burst(runs(board),true);
    for(let i=0;i<32;i++){
      const groups=runs(board);
      if(!groups.length)break;
      burst(groups,false);
    }
    if(runs(board).length){s.board=board;fill(s);board=s.board;emit('shuffle')}
    if(!hammer){s.dir=(s.dir+1)%4;emit('tide')}
    return finish();
  }
  return {create,turn,choices,runs,hint,legal};
})();
function tideRequest(text){
  const p=JSON.parse(text);
  return JSON.stringify(p.cmd==='create'?Tide.create(p.level,p.seed):Tide.turn(p.state,p.cmd,p.a,p.b));
}
if(typeof module!=='undefined')module.exports=Tide;
