import {TRIAL_KEY} from '../../assets/engagement.js?v=arcade1';

const LIVE='https://billyloops.com';
const DAY=86400000;

// Both versions have exactly the same opening. Assign only at the first
// prediction, after the privacy decision and before either fix is revealed.
export function visitorTrial(env, stats, random=Math.random) {
  const query=new URLSearchParams(env.location.search);
  const preview=query.has('mode') || env.location.origin!==LIVE;
  let arm=query.get('mode')==='guided'?'guided':'choice';
  let phase='idle', width, stamp, until=0;
  function prior(){
    const today=Math.floor(Date.now()/DAY);
    const value=env.localStorage.getItem(TRIAL_KEY);
    if(value===null)return null;
    const match=/^(choice|guided)\.(\d{1,8})$/.exec(value);
    if(match&&+match[2]<=today&&+match[2]>today-30)return match[1];
    env.localStorage.removeItem(TRIAL_KEY);
    return null;
  }
  function allowed(){
    if(preview)return false;
    const {setting,temporary,collector}=stats.snapshot();
    return !!collector&&!temporary&&(setting==='local'||setting==='share');
  }
  function eligible(){
    try{return phase==='idle'&&allowed()&&!prior()}
    catch{return false}
  }
  function send(outcome){
    try {
      if(Date.now()<until && stamp && env.localStorage.getItem(TRIAL_KEY)===stamp &&
          stats.contributeTrial(width,arm,outcome))return;
    } catch { /* The activity still works without storage. */ }
    phase='closed';
  }
  function claim(){
    if(phase!=='idle')return;
    phase='closed';
    if(!allowed())return;
    try{
      const existing=prior();
      if(existing){arm=existing;return}
      const participating=stats.snapshot().setting==='share';
      arm=participating&&random()<.5?'guided':'choice';
      // Keep the same lesson on refresh. Local-only starts stay local forever.
      stamp=arm+'.'+Math.floor(Date.now()/DAY);
      env.localStorage.setItem(TRIAL_KEY,stamp);
      if(!participating)return;
      width=env.innerWidth<=760?'compact':'wide';
      until=Date.now()+30*60*1000;
      phase='started';send('start');
    }catch{phase='closed'}
  }
  function start(){
    if(phase==='solved'){send('replay');phase='closed';return}
    if(phase!=='idle'){phase='closed';return}
    if(!allowed()){phase='closed';return}
    // Serialize first claims across tabs where Web Locks are available.
    if(env.navigator.locks?.request){
      try{return env.navigator.locks.request(TRIAL_KEY,claim).catch(()=>{phase='closed'})}
      catch{phase='closed';return}
    }
    claim();
  }
  function note(action,correct){
    if(action==='finish'&&phase==='started'){phase='flag';send('flag')}
    else if(action==='answer'&&phase==='flag'){phase='answered';send(correct?'correct':'miss')}
    else if(action==='solve'&&phase==='answered'){phase='solved';send('solve')}
  }
  function close(){if(phase!=='idle')phase='closed'}
  stats.onChange(changed=>{
    if(changed||stats.snapshot().setting!=='share')close();
    else if(stamp){
      try{if(env.localStorage.getItem(TRIAL_KEY)!==stamp)close()}catch{close()}
    }
  });
  env.addEventListener?.('pagehide',close);
  return {start,note,eligible,preview,get arm(){return arm}};
}
