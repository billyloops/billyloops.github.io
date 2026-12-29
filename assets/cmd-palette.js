import { createSearch } from './discovery.js?v=dailyfirst1';
import { LAB_PATHS, MISSION_PATHS } from './routes.js';
import { copyText } from './clipboard.js';
import { copyViewLink, downloadLabSnapshot, recordLabClip } from './lab-share.js?v=paired1';

export { copyText };

const files = [
  ['daily_loop.json','/assets/daily_loop.json'], ['frontier_models.json','/assets/frontier_models.json'],
  ['rsi_telemetry.json','/assets/rsi_telemetry.json'],
  ['signal.json','/assets/signal.json'], ['signal_history.json','/assets/signal_history.json'],
  ['pulse_24h.json','/assets/pulse_24h.json'], ['feed.json','/feed.json'],
  ['llms.txt','/llms.txt'], ['agent.json','/.well-known/agent.json']
];

export function paletteShortcut(e) {
  if (e.isComposing || e.altKey) return false;
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase()==='k') return true;
  const editing=e.target instanceof Element && (e.target.closest('input,textarea,select,[role=textbox]') || e.target.isContentEditable);
  return e.key==='/' && !e.metaKey && !e.ctrlKey && !editing;
}

// Mark the original text in one pass. File content is never parsed as HTML.
function highlight(text, json) {
  const fragment=document.createDocumentFragment();
  const pattern=json ? /(?<key>"(?:\\.|[^"\\])*")(?=\s*:)|"(?:\\.|[^"\\])*"|\b(?:true|false|null)\b|-?\b\d+(?:\.\d+)?(?:[eE][+-]?\d+)?\b/g :
    /^#{1,6}[^\n]*|\*\*[^*\n]+\*\*|https?:\/\/[^\s)]+|\x60[^\x60\n]+\x60/gm;
  let end=0;
  for (const m of text.matchAll(pattern)) {
    fragment.append(text.slice(end,m.index));
    const span=document.createElement('span'), token=m[0];
    if (json) {
      span.className = m.groups.key !== undefined ? 'syntax-key' : token[0] === '"' ? 'syntax-string' : 'syntax-value';
    } else span.className=token[0]==='#' ? 'syntax-key' : token[0]==='*' ? 'syntax-value' : 'syntax-string';
    span.textContent=token; fragment.append(span); end=m.index+token.length;
  }
  fragment.append(text.slice(end));
  return fragment;
}

export function initPalette({playEffect,openStats,visibility,openLab,openArchive,jumpToPulse,jumpArchive,jumpSection,toggleBriefing,downloadPulseCard,downloadSnapshot=downloadLabSnapshot,recordClip=recordLabClip,toggleSound,toggleSfx,toggleMotion,soundOn,sfxOn,motionOn,openX,email,launchMission,launchQuick,launchBounce,launchBook}) {
  const id=name=>document.getElementById(name);
  const dialog=id('cmdPalette'), pill=id('cmdPill'), input=id('cmdSearch'), list=id('cmdList');
  const browse=id('cmdBrowse'), inspector=id('cmdInspector'), code=id('cmdCode'), copy=id('cmdCopy');
  const status=id('cmdStatus'), help=id('cmdHelp'), back=id('cmdBack');
  let visible=[], selected=0, opener=null, request=null, raw=null;
  function labCommand(mode,label,options) {
    return {group:'Explore',label,mode,href:options ? undefined : LAB_PATHS[mode],run:()=>explore(()=>openLab(mode,opener,options))};
  }
  const sectionCommands = jumpSection
    ? [
        {group:'Explore',label:"Jump to Today's 60-Second Challenge",tone:'signal',mark:'⚡',href:'/#daily-challenge'},
        {group:'Explore',label:"Jump to Today's Loop Dock · Daily News & Jargon",tone:'signal',mark:'◈',href:'/#selector-dock'},
        {group:'Explore',label:'Jump to Frontier Models Daily · Big 6 AI Labs',tone:'llm',mark:'◉',href:'/#frontier-models'},
        {group:'Explore',label:'Jump to Singularity & RSI Telemetry · 5 Empirical Dials',tone:'signal',mark:'◎',href:'/#rsi-telemetry'},
        {group:'Explore',label:'AI News Lab · The $20 AI Challenge and The Deepfake Detective',tone:'signal',mark:'◉',href:'/ai-news-lab/'},
        {group:'Explore',label:'Play Wingman AI · 3D drone racing',tone:'swarm',mark:'★',href:'/games/wingman/'},
        {group:'Explore',label:'Play Alignment Protocol 3D · 3D physics reward hacking',tone:'evolve',mark:'★',href:'/games/alignment-protocol/'},
        {group:'Explore',label:'Play Latent Odyssey 3D · 3D embedding world-morpher',tone:'llm',mark:'★',href:'/games/latent-odyssey/'},
        {group:'Explore',label:'Play 3D Diffusion Forge · 3D step-by-step denoising & CFG',tone:'llm',mark:'★',href:'/games/diffusion-forge/'},
        {group:'Explore',label:'Play World Pulse 3D · AI world-model rollouts & object permanence',tone:'swarm',mark:'★',href:'/games/world-pulse/'},
        {group:'Explore',label:'Play MoE Switchboard 3D · Sparse Top-K routing & 8 experts',tone:'llm',mark:'★',href:'/games/moe-router/'},
        {group:'Explore',label:'Play Attention Galaxy 3D · Transformer Q·K·V softmax arcs & RoPE spiral',tone:'llm',mark:'★',href:'/games/attention-galaxy/'},
        {group:'Explore',label:'Play Robo-Kitchen 3D · Embodied VLA robotics & Sim-to-Real arm',tone:'arm',mark:'★',href:'/games/robo-kitchen/'},
        {group:'Explore',label:'Open Glass-Box AI Agent Lab · Prompt Surgery',tone:'llm',mark:'◈',href:'/agent-lab/'},
        {group:'Explore',label:'Open X-Ray My Prompt & 3D RAG Laser Lab',tone:'llm',mark:'◎',href:'/prompt-xray/'},
        {group:'Explore',label:'Watch 60s AI Cinema Reel · Export Social Clip',tone:'signal',mark:'▶',href:'/briefing/#cinemaReel'},
        {group:'Explore',label:'Open Blind Frontier Model Arena & News-to-Game Seeds',tone:'llm',mark:'🎭',href:'/arena/'},
        {group:'Explore',label:'Family Adventure Map · Billy, Kaia, Kip, Lumi and Vega',tone:'signal',mark:'🗺️',href:'/passport/#family-adventures'},
        {group:'Explore',label:'Open AI Explorer Passport & Daily 3-Min Workout',tone:'signal',mark:'🧭',href:'/passport/'},
        {group:'Explore',label:'Open Reasoning Tree & Test-Time Compute Arena',tone:'llm',mark:'🌳',href:'/reasoning-tree/'},
        {group:'Explore',label:'Open Multimodal Vision & Audio Patch Lab · ViT & Spectrograms',tone:'llm',mark:'👁️',href:'/vision-lab/'},
        {group:'Explore',label:'Enter AI Safety Red-Team Gauntlet · Prompt Injection & Defense',tone:'arm',mark:'🛡️',href:'/red-team/'},
        {group:'Explore',label:'Open GPU & Quantization Compute Lab · Tensor Cores & KV-Cache',tone:'signal',mark:'⚡',href:'/compute-lab/'},
        {group:'Explore',label:'Play AI Prompt Telephone · Party Semantic Drift Game',tone:'evolve',mark:'🎉',href:'/party-prompt/'},
        {group:'Explore',label:'Open Fine-Tuning & LoRA Rank Studio · W + B·A Adapters',tone:'llm',mark:'🧊',href:'/lora-studio/'},
        {group:'Explore',label:'Open Billy Loops AI Universe Showcase · All 27 Games & Labs',tone:'signal',mark:'🌌',href:'/showcase/'},
        {group:'Explore',label:'Open Voice & Deepfake Acoustic Forensics Lab · 3-Sec Cloning & Safe-Word Shield',tone:'arm',mark:'🎙️',href:'/voice-lab/'},
        {group:'Explore',label:'Open RLHF & Constitutional AI Alignment Studio · PPO, GRPO & KL Penalty',tone:'evolve',mark:'⚖️',href:'/rlhf-studio/'},
        {group:'Explore',label:'Open AI Economics & Token Energy Lab · Prompt Wh, GPU Breakeven & Jevons',tone:'signal',mark:'⚡',href:'/energy-lab/'},
        {group:'Explore',label:'Open Agentic MCP & Tool-Use Arcade · JSON-RPC & Least-Privilege Sandbox',tone:'swarm',mark:'🔌',href:'/mcp-arcade/'},
        {group:'Explore',label:'Open AI Protein & Drug Discovery Fold Lab · AlphaFold pLDDT & Docking',tone:'evolve',mark:'🧬',href:'/protein-lab/'},
        {group:'Explore',label:'Open Context Window & Memory Palace Lab · Needle-in-a-Haystack & Compaction',tone:'llm',mark:'🏛️',href:'/context-lab/'},
        {group:'Explore',label:'AI Challenge Trail · Can I trust this?',tone:'signal',mark:'✧',href:'/#trust-trail'},
        {group:'Explore',label:'Play Echo Tide: Abyssal Swarm 3D · Arctic swarm rescue',tone:'swarm',mark:'★',href:'/games/echo-tide/'},
        {group:'Explore',label:'Jump to Visual Playbooks · Use It & Stay Safe',tone:'slam',mark:'▤',href:'/#playbooks'},
      ]
    : [];
  const commands=[
    {group:'Missions',launch:"hand",label:'Play Fool the Hand · machine learning',tone:'swarm',mark:'▶',run:()=>explore(()=>launchMission('hand'))},
    {group:'Missions',launch:"racing",label:'Play Neural Racing · neural networks',tone:'evolve',mark:'▶',run:()=>explore(()=>launchMission('racing'))},
    {group:'Missions',launch:"sketch",label:'Play Sketch Sense · drawing and computer vision',tone:'slam',mark:'▶',run:()=>explore(()=>launchMission('sketch'))},
    {group:'Missions',launch:"walk",label:'Play Teach Billy to Walk · Evolution',tone:'evolve',mark:'↗',run:()=>explore(()=>launchMission('walk'))},
    {group:'Missions',launch:"playground",label:'Play AI Playground · Classification',tone:'slam',mark:'↗',run:()=>explore(()=>launchMission('playground'))},
    {group:'Missions',launch:"duel",label:'Play Human vs. AI · Prediction',tone:'arm',mark:'↗',run:()=>explore(()=>launchMission('duel'))},
    {group:'Missions',launch:'loophole',label:'Play Loophole Bot · Reward hacking',tone:'evolve',mark:'↗',run:()=>explore(()=>launchMission('loophole'))},
    {group:'Missions',launch:'sculptor',label:'Play Static Sculptor · Diffusion',tone:'llm',mark:'↗',run:()=>explore(()=>launchMission('sculptor'))},
    {group:'Missions',launch:'pixel',label:'Play Pixel Sabotage · Computer vision',tone:'arm',mark:'↗',run:()=>explore(()=>launchMission('pixel'))},
    {group:'Missions',launch:'mountain',label:'Play Blind Mountain · Optimization',tone:'swarm',mark:'↗',run:()=>explore(()=>launchMission('mountain'))},
    {group:'Missions',launch:'compass',label:'Play Vector Compass · Embeddings',tone:'evolve',mark:'↗',run:()=>explore(()=>launchMission('compass'))},
    {group:'Missions',launch:'forger',label:'Play Forger vs. Detective · Generative AI',tone:'arm',mark:'↗',run:()=>explore(()=>launchMission('forger'))},
    ...sectionCommands,
    {group:'Explore',label:'My play stats & privacy',mark:'↗',run:()=>explore(openStats)},
    labCommand('llm','Open How LLMs Think Lab'),
    labCommand('llm','Open LLM Lab · RGB Attention Prism',{head:3}),
    labCommand('llm','Open LLM Lab · Temp 0.2 vs 1.4 Fork',{fork:true}),
    {group:'Explore',label:'Play this week’s quick swarm challenge',tone:'swarm',mark:'✧',run:()=>explore(launchQuick)},
    {group:'Explore',label:'Try the hidden bounce test',tone:'signal',mark:'◉',run:()=>explore(launchBounce)},
    {group:'Explore',label:'Open my notebook',mark:'▤',run:()=>explore(launchBook)},
    labCommand('evolve','Open LiDAR Evolution Lab'),
    labCommand('swarm','Open Swarm Playground'),
    labCommand('slam','Open LiDAR SLAM Lab'),
    labCommand('arm','Open Robotic Arm Lab'),
    {group:'Explore',label:'Jump to 24h AI Pulse',tone:'signal',mark:'◉',run:()=>explore(jumpToPulse)},
    ...(toggleBriefing ? [{group:'Explore',label:'Play the current AI Pulse briefing',tone:'signal',mark:'▶',run:()=>explore(()=>{jumpToPulse();toggleBriefing();})}] : []),
    {group:'Explore',label:'Search Pulse Archive',tone:'signal',mark:'⌕',run:()=>explore(jumpArchive)},
    {group:'Explore',label:'Research picks · Signal archive',tone:'signal',mark:'↗',run:()=>explore(openArchive)},
    {group:'Share',label:'Copy Direct Link to Current View',mark:'↗',run:async()=>{
      const copied=await copyViewLink();
      if (dialog.open) message(copied?'Link copied':'Could not copy the link.');
    }},
    {group:'Share',label:'Download Lab image (PNG)',mark:'↓',run:()=>{
      close();
      void downloadSnapshot();
    }},
    {group:'Share',label:'Record 5s Lab clip',mark:'●',run:()=>{
      close();
      void recordClip(5000);
    }},
    ...(downloadPulseCard ? [{group:'Share',label:'Download 24h Pulse X Card',tone:'signal',mark:'↓',run:()=>{
      close();
      void downloadPulseCard();
    }}] : []),
    ...files.map(([name,path])=>({group:'Inspect Live Agent Files',label:'Inspect '+name,mark:'{}',run:()=>inspect(name,path)})),
    {group:'Controls & Connect',label:'Toggle Ambient Sound',mixer:true,mark:'♪',state:soundOn,run:async()=>{
      await toggleSound(); if (dialog.open) {render();message(soundOn()?'Ambient sound on.':'Ambient sound off.');}
    }},
    ...(toggleSfx && sfxOn ? [{group:'Controls & Connect',label:'Toggle UI Sound Effects',mixer:true,mark:'◈',state:sfxOn,run:async()=>{
      await toggleSfx(); if (dialog.open) {render();message(sfxOn()?'UI sound effects on.':'UI sound effects off.');}
    }}] : []),
    {group:'Controls & Connect',label:'Toggle Ambient Motion',mark:'◌',state:motionOn,run:()=>{
      toggleMotion();render();message(motionOn()?'Ambient motion on.':'Ambient motion paused.');
    }},
    {group:'Controls & Connect',label:'Open @billyloopsdev on X',mark:'↗',run:()=>{openX();close();}},
    {group:'Controls & Connect',label:'Copy billy@billyloops.com',mark:'@',run:async()=>{
      const ok=await copyText(email,dialog); if (dialog.open) message(ok?'Copied '+email+'.':'Copy unavailable. '+email);
    }}
  ];

  for (const command of commands) {
    if (command.launch) command.href=MISSION_PATHS[command.launch];
    // Game Night shares the palette but some of these sections only exist on the homepage.
    if (command.href?.startsWith('/#')) {
      const section=command.href.slice(2);
      if (id(section)) command.run=()=>explore(()=>jumpSection(section));
    }
  }
  const search=createSearch(commands);
  const suggestions=id('cmdSuggestions'), matches=id('cmdMatches');
  const symbols={Play:'▶',Game:'▶',Teach:'▤',Guide:'☷',Lesson:'▤',PDF:'↓',Slides:'▣',Adventures:'✧',Create:'✎',News:'◈'};

  function message(text) {
    status.textContent=text;
    help.hidden=!!text || !inspector.hidden;
  }
  function choose(index,scroll=false) {
    if (!visible.length) {input.removeAttribute('aria-activedescendant');return;}
    selected=(index+visible.length)%visible.length;
    for (const el of list.querySelectorAll('[role=option]')) el.setAttribute('aria-selected',String(+el.dataset.index===selected));
    const active=id('cmdOption'+selected);
    input.setAttribute('aria-activedescendant',active.id);
    if (scroll) active.scrollIntoView({block:'nearest'});
  }
  let scope='All';
  const filters=document.createElement('div');
  filters.className='df-scopes';
  filters.setAttribute('role','group');
  filters.setAttribute('aria-label','Search within');
  matches.before(filters);
  const types={
    All:()=>true,
    Games:item=>['Game','Activity','Adventure','Mission','Create','Play','Lab'].includes(item.kind) ||
      /^(?:\/games\/|\/[^/]+-lab\/)/.test(item.href||''),
    Lessons:item=>['Teach','Lesson','Guide'].includes(item.kind),
    Files:item=>['PDF','Slides'].includes(item.kind)
  };
  for(const name of Object.keys(types)){
    const button=document.createElement('button');
    button.type='button';
    button.textContent=name;
    button.addEventListener('click',()=>{scope=name;update();input.focus({preventScroll:true});});
    filters.append(button);
  }
  function render() {
    const searching=!!input.value.trim();
    const {items,correction}=search(input.value);
    if (!searching) scope='All';
    filters.hidden=!searching;
    for(const button of filters.children) button.setAttribute('aria-pressed',String(button.textContent===scope));
    visible=items.filter(types[scope]);
    suggestions.hidden=searching && visible.length>0;
    matches.classList.toggle('cmd-note',!!correction || !visible.length);
    matches.textContent=!searching ? '' : !visible.length ? (items.length?'Try All to include other types.':'No matches found.') :
      correction ? 'Showing results for “'+correction+'”' :
      visible.length+(visible.length===1?' result':' results');
    const fragment=document.createDocumentFragment();
    let group,previous;
    visible.forEach((c,i)=>{
      const heading=searching ? 'Results' : c.group;
      if (previous!==heading) {
        group=document.createElement('div');group.setAttribute('role','group');group.setAttribute('aria-label',heading);
        const title=document.createElement('div');title.className='cmd-group-label';title.textContent=heading;
        title.setAttribute('aria-hidden','true');
        group.append(title);fragment.append(group);previous=heading;
      }
      const link=c.href && !c.run;
      const row=document.createElement(link?'a':'div');row.id='cmdOption'+i;row.dataset.index=i;
      if (link) {row.href=c.href;row.tabIndex=-1;}
      if(c.launch)row.dataset.launch=c.launch;
      if(c.mixer)row.dataset.mixer=String(true);
      row.className='cmd-option';row.setAttribute('role','option');
      row.setAttribute('aria-label',c.kind ? c.label+', '+c.kind : c.label);
      const mark=document.createElement('span');mark.className='cmd-glyph';mark.setAttribute('aria-hidden','true');
      if (c.host && (!searching || c.kind==='Adventure' || c.kind==='Character' || c.kind==='Game' || c.kind==='Create')) {
        mark.className='face '+c.host;
      } else if (c.mode) {
        const icon=document.createElement('i');icon.className='tab-'+c.mode;mark.append(icon);
      } else mark.textContent=symbols[c.kind] || c.mark || '↗';
      if (c.mode || c.tone) row.dataset.tone=c.mode || c.tone;
      const label=document.createElement('span');label.textContent=c.label;row.append(mark,label);
      if (c.kind) {
        const kind=document.createElement('small');kind.className='cmd-kind';kind.textContent=c.kind;row.append(kind);
      }
      if (c.state) {
        const value=document.createElement('small');value.textContent=c.state()?'On':'Off';row.append(value);
      }
      group.append(row);
    });
    list.replaceChildren(fragment);id('cmdEmpty').hidden=visible.length>0;
    choose(Math.min(selected,visible.length-1));
  }
  function abort() { request?.abort();request=null;raw=null; }
  function showList() {
    abort();inspector.hidden=true;browse.hidden=false;copy.textContent='Copy';
    code.replaceChildren();message('');render();input.focus({preventScroll:true});
  }
  function fitKeyboard() {
    // Mobile browsers can leave the layout viewport full-height above an open keyboard.
    const viewport=window.visualViewport;
    if (viewport && viewport.scale===1) dialog.style.setProperty('--search-height',viewport.height+'px');
  }
  function open() {
    if (dialog.open) return;
    opener=document.activeElement instanceof HTMLElement && document.activeElement!==document.body ? document.activeElement : pill;
    input.value='';selected=0;
    fitKeyboard();
    window.visualViewport?.addEventListener('resize',fitKeyboard);
    dialog.showModal();pill.setAttribute('aria-expanded','true');visibility(true);showList();list.scrollTop=0;
  }
  function close(restore=true) {
    if (!dialog.open) return;
    window.visualViewport?.removeEventListener('resize',fitKeyboard);
    abort();dialog.close();pill.setAttribute('aria-expanded','false');visibility(false);
    if (restore && opener?.isConnected) opener.focus({preventScroll:true});
  }
  function explore(action) {close(false);action();}
  async function inspect(name,path) {
    abort();
    const current=new AbortController();request=current;
    browse.hidden=true;inspector.hidden=false;id('cmdPath').textContent=path;
    code.textContent='Loading…';copy.disabled=true;copy.textContent='Copy';message('');back.focus();
    try {
      const response=await fetch(path,{mode:'same-origin',redirect:'error',cache:'no-cache',signal:current.signal});
      if (!response.ok) throw Error('File unavailable');
      const text=await response.text();
      if (request!==current) return;
      raw=text;code.replaceChildren(highlight(text,name.endsWith('.json')));
      id('cmdPreview').scrollTop=0;copy.disabled=false;
    } catch {
      if (request===current) {code.textContent='This file could not be loaded. Go back and try again.';message('File unavailable.');}
    }
  }
  copy.addEventListener('click',async()=>{
    if (raw===null) return;
    const current=request, ok=await copyText(raw,dialog);
    if (request!==current) return;
    copy.textContent=ok?'Copied':'Copy';message(ok?'Copied to clipboard.':'Select the preview text to copy it.');
  });
  back.addEventListener('click',showList);
  pill.addEventListener('click',open);
  id('cmdClose').addEventListener('click',()=>close());
  dialog.addEventListener('cancel',e=>{e.preventDefault();close();});
  const outside=e=>{const r=dialog.getBoundingClientRect();return e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom;};
  let backdrop=false;
  dialog.addEventListener('pointerdown',e=>{backdrop=e.target===dialog&&outside(e);});
  dialog.addEventListener('click',e=>{
    e.stopPropagation();
    if (backdrop && e.target===dialog && outside(e)) close();
    backdrop=false;
  });
  function update() {selected=0;message('');render();list.scrollTop=0;}
  input.addEventListener('input',update);
  suggestions.addEventListener('click',e=>{
    const button=e.target.closest('button');
    if (!button) return;
    input.value=button.textContent;update();input.focus({preventScroll:true});input.select();
  });
  input.addEventListener('keydown',e=>{
    if (e.isComposing) return;
    if (e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();choose(selected+(e.key==='ArrowDown'?1:-1),true);}
    if(e.key==='Enter'&&visible.length){e.preventDefault();id('cmdOption'+selected).click();}
    if(e.key==='Escape'){e.preventDefault();close();}
  });
  list.addEventListener('pointermove',e=>{
    const row=e.target.closest('[role=option]');
    if(e.pointerType==='mouse'&&row&&+row.dataset.index!==selected)choose(+row.dataset.index);
  });
  list.addEventListener('click',e=>{
    const row=e.target.closest('[role=option]');
    if (!row) return;
    const action=visible[+row.dataset.index];
    if (action.run) action.run();
    else if (!e.metaKey && !e.ctrlKey && !e.shiftKey) close(false);
  });
  document.addEventListener('keydown',e=>{
    if (!paletteShortcut(e) || document.querySelector('dialog[open]:not(#cmdPalette):not(#ikLab)')) return;
    e.preventDefault();e.stopPropagation();
    if (!e.repeat) { playEffect?.(dialog.open?'close':'open'); if (dialog.open) close(); else open(); }
  },true);
  return {open, close};
}
