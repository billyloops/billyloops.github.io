// Linear inverted pendulum. During single support, x'' = g/h * (x - foot).
// The body has fixed effective height. Feet are massless and swap at contact.
export const interval=.36, steps=16, goal=4, origin={pace:.62,gain:.06};
const w=Math.sqrt(9.81/.85);
const steady=Math.tanh(w*interval/2)/w;
const clip=(x,a,b)=>Math.min(b,Math.max(a,x));
function motion({x,v,foot},t){
  const ch=Math.cosh(w*t), sh=Math.sinh(w*t), d=x-foot;
  return {x:foot+d*ch+v/w*sh,v:v*ch+w*d*sh};
}

export function trial({pace,gain},gust=false){
  let x=0, v=.55, foot=v*steady, back=-foot;
  const path=[];
  let fall='',time=0;
  for(let i=0;i<steps;i++){
    if(gust && i===6)v+=.12;
    const step={x,v,foot,back};
    path.push(step);
    const end=motion(step,interval);
    // Predict touchdown, then place the next foot farther forward if
    // moving too fast. The new support can't reach more than 38 cm ahead.
    const offset=pace*steady + gain*(end.v-pace);
    step.land=foot+clip(end.x+offset-foot,.035,.38);
    time=(i+1)*interval;
    x=end.x; v=end.v;
    if(x-foot>.41 || v>1.65)fall='Tipped forward';
    else if(v<.04 || step.land-x>.39)fall='Rocked back';
    if(fall)break;
    back=foot;foot=step.land;
  }
  const distance=Math.max(0,x);
  return {path,fall,time,distance,pace,gain,gust,won:!fall && distance>=goal,
    fitness:distance+.45*time+(fall?0:2)};
}

export function poseAt(run,t){
  const time=clip(t,0,run.time);
  const i=Math.min(Math.floor(time/interval),run.path.length-1);
  const s=run.path[i], u=clip(time/interval-i,0,1);
  const {x,v}=motion(s,u*interval);
  const support=[s.foot-x,0];
  const swing=[s.back+(s.land-s.back)*u*u*(3-2*u)-x, .135*Math.sin(Math.PI*u)];
  return {x,v,feet:i%2?[swing,support]:[support,swing],support:i%2,step:i+1,
    target:s.land-x,phase:u,tilt:run.fall?clip((time-run.time+.19)/.19,0,1)*(run.fall==='Rocked back'?-.77:.86):0};
}

// Fixed seed for reproducible comparisons. Elitism keeps the strongest
// controller so far. Training never scores the unseen gust test.
export function trainer(seed=4){
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const history=[trial(origin)];
  function train(){
    let best=history.at(-1);
    const parent=best;
    for(let i=0;i<12;i++){
      const pace=clip(parent.pace+(random()-.5)*.48,.2,1.3);
      const gain=clip(parent.gain+(random()-.5)*.3,0,.75);
      const child=trial({pace,gain});
      if(child.fitness>best.fitness)best=child;
    }
    history.push(best);
    return best;
  }
  return {history,train};
}
