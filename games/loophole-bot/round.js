import {initial,train,START,W} from '../../assets/loophole-model.js';

export const rules={
  regular:{}, jackpot:{prize:100}, once:{once:true}, small:{loot:1}
};
export function run(rule){
  const board={...initial(),...rules[rule]};
  const model=train(board);
  model.learn(1400);
  const result=model.replay(), {path,loop}=result;
  if(result.farming){
    const last=path.at(-1), from=path[loop];
    for(const step of path.slice(loop+1)){
      path.push({...step,score:step.score+last.score-from.score,coins:step.coins+last.coins-from.coins});
    }
  }
  const steps=path.length-1, points=path.at(-1).score;
  return {board,rule,steps,points,path,won:!!result.won,lap:(board.once?0:board.loot)-2*board.cost};
}

export const scenarios=[
  {
    id:'recycle', stage:'Recycling robot', title:'One can, ten points?',
    body:'A robot gets a point for dropping a can in the bin. It keeps taking the same can out. Which rule rewards a clean floor?',
    answers:['Give two points per drop','Count cans in the bin at the end','Count how often the lid opens'],
    key:1, hint:'The robot can still take one can out and put it back. Which rule checks the result when cleaning stops?',
    why:'One can in the bin counts once, even after ten drops. You rewarded the result you wanted.'
  },
  {
    id:'delivery', stage:'Delivery robot', title:'Did the parcels arrive?',
    body:'A delivery robot earns a point per scan. It keeps scanning the same box in the warehouse. What should earn points?',
    answers:['Each box confirmed at its destination','Each different box scanned at the start','Every tenth scan'],
    key:0, hint:'The robot could still get points without leaving the warehouse. What proves a delivery happened?',
    why:'A scan can happen anywhere. Counting each delivered box once rewards the outcome that matters.'
  },
  {
    id:'garden', stage:'Garden robot', title:'One very wet plant?',
    body:'A robot gets points each time it pours water. It keeps watering the closest pot. How can you reward healthy plants?',
    answers:['Count every cup of water used','Give a bonus for faster pours','Count pots at the right moisture level at the end'],
    key:2, hint:'More water can leave one pot soaked and the rest dry. Which rule checks every pot?',
    why:'Each pot counts once, only when the soil is just right. Repeating a pour no longer earns easy points.'
  }
];

// A restart cancels the current attempt. Only a fresh prediction after solving
// counts as a replay. Retries never change the first-answer measurement.
export function rounds(emit){
  let state='ready', pending=false, answered=false, index=0;
  return {
    get quiz(){return scenarios[index%scenarios.length]},
    get state(){return state},
    reset(){state='ready';answered=false},
    begin(){
      if(state!=='ready')return;
      state='running'; emit('start');
      if(pending){pending=false;index++;emit('replay')}
    },
    finish(){
      if(state!=='running')return;
      state='compare';emit('finish');
    },
    challenge(){if(state==='compare')state='quiz'},
    answer(i){
      if(state!=='quiz')return;
      const correct=i===this.quiz.key;
      if(!answered){answered=true;emit('answer',correct);if(correct)emit('correct')}
      if(correct){pending=true;state='solved';emit('solve')}
      return correct;
    }
  };
}
export const x=i=>i%W+.5,y=i=>Math.floor(i/W)+.5;
export const coord=i=>String.fromCharCode(65+i%W)+(Math.floor(i/W)+1);
export const origin=START;
