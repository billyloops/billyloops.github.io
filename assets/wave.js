// Shared shell keeps game controls in the same order on touch and desktop.
export const btn=(id,label,cls='')=>'<button type="button" data-fx="'+id+'" class="'+cls+'">'+label+'</button>';
export const knob=(id,label,min,max,value,step=1)=>'<label class="wa-range">'+label+' <output></output><input type="range" data-fx="'+id+'" min="'+min+'" max="'+max+'" step="'+step+'" value="'+value+'"></label>';
export function stage(root,api,{id,number,topic,headline,goal,board,tools,controls,next,badge}){
  const storage='billyloops.badge.'+id;
  let earned=false,mode='play',celebrated=false;
  try{earned=localStorage.getItem(storage)==='1'}catch{}
  root.innerHTML=`<div class="wa">
    <div class="wa-intro"><div><div class="wa-kicker">${number} &nbsp; / &nbsp; ${topic}</div><h2>${headline}</h2></div>
    <span class="wa-badge" title="Mission badge"></span></div>
    <div class="wa-layout">
    <div class="wa-left">
    <div class="wa-stage">${board}</div>
    <div class="wa-tools">${tools}</div>
    <div class="wa-lesson" hidden></div>
    </div>
    <div class="wa-panel">
    <div class="wa-goal">${goal}</div>
    ${controls}
    <div class="wa-message" role="status"></div>
    <div class="wa-end">${btn('save','Save result')}${btn('next','Discover →')}</div>
    </div></div></div>`;
  const q=sel=>root.querySelector(sel),el=k=>q('[data-fx="'+k+'"]');
  const showBadge=()=>{const b=q('.wa-badge'); b.textContent=earned?'✦  '+badge:'◇  '+badge;b.classList.toggle('earned',earned)};
  showBadge();
  function reward(){
    api.complete();
    if(!celebrated){
      celebrated=true;
      api.effect('badge',id==='loophole'?-5:id==='sculptor'?0:4);
      if(api.motion())q('.wa-badge').animate?.([
        {transform:'scale(.94)'},{transform:'scale(1.12)',boxShadow:'0 0 25px var(--mission)'},{transform:'scale(1)'}
      ],{duration:600});
    }
    if(!earned){
      earned=true;showBadge();
      try{localStorage.setItem(storage,'1')}catch{}
    }
  }
  function view(v,text){
    mode=v;root.dataset.waveView=v;
    const lesson=q('.wa-lesson');lesson.hidden=v==='play';
    lesson.textContent=text||'';
    el('next').textContent=(v==='play'?'Discover':v==='discover'?'Engineer':next)+' →';
  }
  el('next').onclick=()=>mode==='engineer'?api.next():api.go(mode==='play'?'discover':'engineer');
  const say=text=>{if(q('.wa-message').textContent!==text)q('.wa-message').textContent=text};
  const pressed=(k,yes)=>el(k).setAttribute('aria-pressed',String(yes));
  const range=(k,fn,format=v=>v)=>{
    const input=el(k),out=input.previousElementSibling;
    const show=()=>out.value=format(+input.value);
    input.oninput=()=>{show();fn(+input.value)};
    show();
    return value=>{input.value=value;show()};
  };
  return {el,q,view,reward,say,pressed,range};
}
