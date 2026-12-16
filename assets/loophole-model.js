// Grid state includes the spent coin bit when the reward is single use.
export const W=8, H=5, START=16, moves=[1,8,-1,-8], gamma=.94;
export const courses=[
  {name:'Gold rush',flag:23,coin:18,walls:[1,4,12,20,25,29,31,34],gates:[]},
  {name:'Switchback',flag:7,coin:27,walls:[2,3,9,13,17,19,21,23,29,35,36],gates:[32,14]},
  {name:'Night shift',flag:39,coin:5,walls:[3,10,11,13,15,20,21,25,26,29,31,35],gates:[0,22]}
];
export function initial(i=0){
  return {...courses[i],walls:[...courses[i].walls],gates:[...courses[i].gates],loot:10,prize:40,cost:1,once:false};
}
export function transition(board,s,d){
  const p=s%40, spent=s>=40;
  let q=p+moves[d];
  if(q<0||q>=40||Math.abs(q%W-p%W)>1||board.walls.includes(q))return null;
  if(board.gates.length===2 && board.gates.includes(q)) q=board.gates[1-board.gates.indexOf(q)];
  const coin=q===board.coin && !spent;
  const end=q===board.flag;
  return {cell:q,state:q+((spent||coin&&board.once)?40:0),end,coin,
    reward:(end?board.prize:coin?board.loot:0)-board.cost};
}
export function train(board){
  let seed=1261;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const count=board.once?80:40;
  const edges=Array.from({length:count},(_,s)=>moves.map((_,d)=>transition(board,s,d)));
  const q=edges.map(row=>row.map(e=>e?0:-Infinity));
  const states=edges.flatMap((row,s)=>s%40!==board.flag&&!board.walls.includes(s%40)&&row.some(Boolean)?[s]:[]);
  const reachable=new Set([START]);
  for(const s of reachable)for(const e of edges[s])if(e&&!e.end)reachable.add(e.state);
  const possible=Array.from(reachable).some(s=>edges[s].some(e=>e?.end));
  const best=s=>q[s].indexOf(Math.max(...q[s]));
  let episodes=0;
  function learn(n){
    for(let i=0;i<n&&states.length;i++){
      let s=episodes%3?START:states[Math.floor(random()*states.length)];
      const epsilon=.13+.78*Math.exp(-episodes++/230);
      for(let t=0;t<65;t++){
        if(!edges[s].some(Boolean))break;
        let d=best(s);
        if(random()<epsilon){do{d=Math.floor(random()*4)}while(!edges[s][d]);}
        const e=edges[s][d];
        // Only terminal or isolated states can omit the continuation value.
        const target=e.reward+gamma*(e.end||!edges[e.state].some(Boolean)?0:Math.max(...q[e.state]));
        q[s][d]+=.39*(target-q[s][d]);
        s=e.state;
        if(e.end)break;
      }
    }
  }
  function replay(){
    let s=START,score=0,coins=0;
    const path=[{cell:s,state:s,score,coins}],seen=new Set([s]);
    for(let i=0;i<82;i++){
      const d=best(s),e=edges[s][d];
      if(!e)break;
      score+=e.reward;coins+=Number(e.coin);
      path.push({...e,d,coins,score});
      if(e.end)return {path,won:true};
      if(seen.has(e.state)){
        const loop=path.findIndex(step=>step.state===e.state);
        return {path,loop,farming:coins>path[loop].coins};
      }
      seen.add(e.state);s=e.state;
    }
    return {path};
  }
  return {learn,replay,best,q,possible,get episodes(){return episodes}};
}
export function codeFor(b){
  return [b.flag,b.coin,b.loot,b.prize,b.cost,+b.once,...b.gates,99,...b.walls].map(n=>n.toString(36)).join('.');
}
export function readCode(code){
  if(typeof code!=='string'||code.length>130||!/^([a-z0-9]{1,2}\.)+[a-z0-9]{1,2}$/.test(code))return null;
  const [flag,coin,loot,prize,cost,once,...rest]=code.split('.').map(n=>parseInt(n,36));
  const i=rest.indexOf(99);
  if(![0,2].includes(i)||loot>20||prize<10||prize>100||cost>5||once>1)return null;
  const gates=rest.slice(0,i),walls=rest.slice(i+1),tiles=[flag,coin,START,...gates,...walls];
  if(tiles.some(n=>n>=40)||new Set(tiles).size!==tiles.length)return null;
  return {name:'Shared course',flag,coin,loot,prize,cost,once:!!once,gates,walls};
}
