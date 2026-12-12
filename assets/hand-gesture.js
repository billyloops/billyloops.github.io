// Time in seconds since activation. Pure timing also permits paused scrubbing.
const duration=3.68;
let phase=-1;
const ease=(a,b,x)=>{
  const f=Math.min(1,Math.max(0,(x-a)/(b-a)));
  return f*f*f*(10+f*(6*f-15));
};
const windowAt=(a,b,c,d,s)=>ease(a,b,s)*(1-ease(c,d,s));
const blend=(a,b,u)=>a+(b-a)*u;
function gesture(s){
  const bell=(m,w)=>Math.exp(-(((s-m)/w)**2));
  return {
    float:windowAt(.38,1.03,2.35,3.20,s),
    arm:windowAt(.12,.84,2.68,3.62,s),
    open:windowAt(.08,.46,.46,.89,s),
    reach:windowAt(.18,.86,.89,1.53,s),
    scoop:windowAt(0,.225,.225,.47,s),
    grip:windowAt(.67,1.39,2.05,2.64,s),
    squeeze:bell(1.39,.145),
    impact:bell(1.105,.138),
    pop:bell(2.50,.23),
    flash:bell(1.03,.12)+.78*bell(2.49,.13),
    rebound:windowAt(2.78,3.16,3.16,3.65,s),
    age:s
  };
}
let move=gesture(-1);
function atTime(s){phase=s;move=gesture(s)}
const gripUniform=new Float32Array(4);
const beads=new Float32Array(9);
function startCatch(){
  if(phase>=0)return false;
  atTime(0);
  return true;
}
function advanceCatch(dt){
  if(phase>=0)atTime(phase+dt>=duration?-1:phase+dt);
}
function cancelCatch(){atTime(-1)}
export {move, phase, gesture, blend, windowAt, ease, beads, gripUniform, startCatch, advanceCatch, cancelCatch};
