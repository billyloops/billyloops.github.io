import {spaceArt,palettes} from './wave-art.js';
import {btn,knob,stage} from './wave.js';
const subjects=['Rocket','Planet','Jellyfish'], styles=['Aurora','Sunset','Glacier'];
export const steps=32;
export function mix(step,guide,curve){
  const t=step/steps;
  const u=curve==='linear'?t:curve==='late'?t*t:(1-Math.cos(t*Math.PI))*.5;
  return {signal:Math.sqrt(u),noise:Math.sqrt(1-u),contrast:guide<=7?.5+guide/14:1+(guide-7)*.18};
}
export function mount(root,api){
  const {el,q,range,say,reward,pressed,...shell}=stage(root,api,{
    id:'sculptor',number:'08',topic:'Diffusion simulation',headline:'Pull a picture out of static.',badge:'Light shaper',next:'Pixel Sabotage',
    board:`<canvas width="960" height="620" tabindex="0" aria-label="Artwork preview. Tap, drag or use arrow keys to move the concept magnet."></canvas>
    <div class="wa-hud"><strong data-phase></strong><span data-noise></span></div>`,
    tools:btn('xray','X-Ray')+btn('noise','New seed')+btn('download','Save artwork ↓'),
    goal:'Choose a subject and a color palette. Reveal the image in <b>32 steps</b> without washing out the highlights.',
    controls:`<div class="wa-row">${btn('play','▶  Denoise','primary')}${btn('step','Step +1')}</div>
    ${knob('time','Denoising step',0,steps,0)}
    <div class="wa-row">${btn('mark','Mark step')}${btn('swap','Compare')}</div>
    <div class="wa-row compact">${subjects.map((v,i)=>btn('s'+i,v)).join('')}</div>
    <div class="wa-row compact">${styles.map((v,i)=>btn('p'+i,'<i style="background:linear-gradient(120deg,'+palettes[i].slice(0,3).join(',')+')"></i>'+v)).join('')}</div>
    ${knob('guide','Guidance',1,15,7,.5)}
    <div class="wa-sub" data-expert hidden>
    <div class="wa-between"><label for="wa-curve">Noise schedule</label><select id="wa-curve"><option value="smooth">Cosine</option><option value="linear">Linear</option><option value="late">Slow start</option></select></div>
    <div class="wa-between"><small data-seed></small>${btn('home','Center magnet')}</div></div>`
  });
  const canvas=q('canvas'),c=canvas.getContext('2d'),source=document.createElement('canvas');
  const w=480,h=310;
  source.width=w;source.height=h;
  const a=source.getContext('2d',{willReadFrequently:true}),image=a.createImageData(w,h);
  const noise=new Uint8ClampedArray(w*h*4);
  let target,kind=0,style=0,x=480,y=295,guide=7,step=0,seed=714,curve='smooth',scan=false,running=false,raf,drag=false;
  function generate(){
    let r=seed;
    for(let i=0;i<noise.length;i+=4){
      r=(Math.imul(r,1664525)+1013904223)>>>0;
      const v=(r>>>24)*.76;
      noise[i]=v*.76+((r>>8)&63);noise[i+1]=v*.88+((r>>16)&63);noise[i+2]=v+40;noise[i+3]=255;
    }
    q('[data-seed]').textContent='Seed '+seed;
  }
  function targetArt(){
    a.setTransform(.5,0,0,.5,0,0);
    spaceArt(a,kind,style,x,y,seed/81);
    target=a.getImageData(0,0,w,h).data;
  }
  function render(ctx,overlay){
    const {signal,noise:n,contrast}=mix(step,guide,curve);
    const data=image.data;
    // Draw the final frame at the destination resolution, including 2x PNGs.
    if(step===steps){
      spaceArt(ctx,kind,style,x,y,seed/81);
      if(contrast!==1){
        const full=ctx.getImageData(0,0,ctx.canvas.width,ctx.canvas.height);
        for(let i=0;i<full.data.length;i+=4){
          for(let k=i;k<i+3;k++)full.data[k]=(full.data[k]-85)*contrast+85;
        }
        ctx.putImageData(full,0,0);
      }
    }
    else{
      for(let i=0;i<data.length;i+=4){
        for(let j=i;j<i+3;j++){
          const value=(target[j]-85)*contrast+85;
          data[j]=115+(value-115)*signal+(noise[j]-115)*n;
        }
        data[i+3]=255;
      }
      a.putImageData(image,0,0);
      ctx.imageSmoothingEnabled=step>18;ctx.drawImage(source,0,0,960,620);
    }
    if(!overlay)return;
    ctx.save();
    if(scan||drag||step===0){
      ctx.strokeStyle='#f5fcff';ctx.lineWidth=3;ctx.setLineDash([8,7]);
      ctx.beginPath();ctx.arc(x,y,53,0,Math.PI*2);ctx.stroke();ctx.setLineDash([]);
      ctx.fillStyle='#05091ddd';ctx.beginPath();ctx.roundRect(x-98,y-24,196,48,22);ctx.fill();
      ctx.fillStyle='#fff';ctx.font='600 22px Inter,sans-serif';ctx.textAlign='center';
      ctx.fillText('✦  '+subjects[kind],x,y+7);
    }
    if(scan){
      ctx.fillStyle='#060a1de8';ctx.beginPath();ctx.roundRect(24,467,912,128,20);ctx.fill();
      ctx.font='600 22px Inter,sans-serif';ctx.textAlign='left';
      for(const [key,color,name] of [['signal','#6effe0','Picture'],['noise','#e4b3ff','Noise']]){
        ctx.beginPath();ctx.strokeStyle=ctx.fillStyle=color;ctx.lineWidth=4;
        for(let i=0;i<=steps;i++){
          const v=mix(i,guide,curve)[key];ctx.lineTo(58+596*i/steps,571-76*v);
        }
        ctx.stroke();ctx.fillText(name+'  '+mix(step,guide,curve)[key].toFixed(2),691,key==='signal'?525:560);
      }
      ctx.fillStyle='#fff';ctx.fillRect(57+596*step/steps,485,3,93);
    }
    ctx.restore();
  }
  let marked=null;
  el('mark').onclick=()=>{stop();marked=step;paint()};
  el('swap').onclick=()=>{stop();[step,marked]=[marked,step];paint()};
  function paint(){
    el('swap').disabled=marked===null||marked===step;
    el('swap').textContent=marked===null?'Compare':'Go to step '+marked;
    render(c,true);setTime(step);
    const {noise:n}=mix(step,guide,curve);
    q('[data-phase]').textContent=subjects[kind]+' / '+styles[style];
    q('[data-noise]').textContent='Noise × '+n.toFixed(2);
    el('save').disabled=step!==steps;
    el('download').disabled=step===0;
    el('step').disabled=step===steps;
    el('play').textContent=running?'Ⅱ  Pause':step===steps?'↻  Replay':step?'▶  Continue':'▶  Denoise';
    if(!step)api.clearPick?.();
    if(step===steps){
      if(guide>=4&&guide<=8){reward();say('Light shaper earned. Drag your subject to reframe it, or raise guidance to 15 and watch the highlights clip.')}
      else say(guide>8?'The brightest colors are clipping. Lower guidance toward 7 to recover detail.':'The contrast is low. Raise guidance toward 7 to bring out the colors.');
    }else if(!step)say('Tap the static to place your magnet, then press Denoise. This is a simulation using original drawings.');
    else say('Scrub backward to add noise or forward to remove it. Try a different magnet at the same step.');
  }
  function stop(){running=false;cancelAnimationFrame(raf)}
  function play(){
    if(running){stop();paint();return}
    if(step===steps){step=0;api.clearPick?.();}
    running=true;
    const start=performance.now(),from=step;
    function tick(now){
      if(!running)return;
      const next=api.motion()?Math.min(steps,from+Math.floor((now-start)/122)):steps;
      if(next!==step||now===start){
        step=next;
        if(step===steps)stop();
        else if(step&&step%8===0)api.effect('spark',step/2-4);
        paint();
      }
      if(running)raf=requestAnimationFrame(tick);
    }
    tick(start);
  }
  const setTime=range('time',v=>{stop();step=v;paint()},v=>v+' / '+steps);
  range('guide',v=>{guide=v;paint()},v=>v.toFixed(1));
  function update(){
    for(let i=0;i<3;i++){pressed('s'+i,i===kind);pressed('p'+i,i===style)}
    targetArt();paint();
  }
  for(let i=0;i<3;i++){
    el('s'+i).onclick=()=>{kind=i;update()};
    el('p'+i).onclick=()=>{style=i;update()};
  }
  el('play').onclick=play;
  el('step').onclick=()=>{stop();step=Math.min(steps,step+1);paint()};
  el('home').onclick=()=>{x=480;y=295;update()};
  el('noise').onclick=()=>{stop();marked=null;seed=(seed*761+17)%99991;step=0;generate();update()};
  q('#wa-curve').onchange=e=>{curve=e.target.value;paint()};
  function move(u,v){
    x=Math.min(706,Math.max(254,u));y=Math.min(359,Math.max(229,v));targetArt();paint();
  }
  function point(e){
    const b=canvas.getBoundingClientRect();move((e.clientX-b.left)*960/b.width,(e.clientY-b.top)*620/b.height);
  }
  canvas.style.touchAction='none';
  canvas.onpointerdown=e=>{if(e.isPrimary){drag=true;canvas.setPointerCapture(e.pointerId);point(e)}};
  canvas.onpointermove=e=>{if(drag&&e.isPrimary)point(e)};
  canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=()=>{if(drag){drag=false;paint()}};
  canvas.onkeydown=e=>{
    if(e.key.startsWith('Arrow')){e.preventDefault();move(x+({ArrowRight:16,ArrowLeft:-16}[e.key]||0),y+({ArrowUp:-16,ArrowDown:16}[e.key]||0))}
  };
  el('download').onclick=()=>{
    const out=document.createElement('canvas');out.width=1920;out.height=1240;
    const ctx=out.getContext('2d');ctx.scale(2,2);render(ctx,false);
    const link=document.createElement('a');link.download='Billy-Loops-'+subjects[kind]+'-'+seed+'.png';link.href=out.toDataURL();link.click();
  };
  el('save').onclick=()=>api.save(subjects[kind]+' in '+styles[style]+' · 32 steps · guidance '+guide+' · '+curve+' schedule · seed '+seed);
  el('xray').onclick=()=>{scan=!scan;pressed('xray',scan);paint()};
  function view(v){
    scan=v==='discover';pressed('xray',scan);q('[data-expert]').hidden=v!=='engineer';
    shell.view(v,v==='discover'?'The two curves show the picture and noise multipliers. In real diffusion, a trained model predicts how to remove noise. Here a drawing stands in for that prediction, so you can scrub the exact same noise forward and backward.':'Compare schedules at step 12. The slider exaggerates contrast to illustrate strong guidance. Real classifier-free guidance scales the difference between conditioned and unconditioned predictions. This simulation uses no trained diffusion model.');
    paint();
  }
  generate();update();view('play');
  return {view,pause(){stop();paint()},destroy(){stop();delete root.dataset.waveView}};
}
