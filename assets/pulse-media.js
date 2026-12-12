// Remote stills and video are strictly click-to-load.
const local = {
  'https://news.ycombinator.com/item?id=50866957': {
    credit:'NanoCodec · Sample footage',page:'https://cribbinsb.github.io/nanocodec/',
    slides:[{url:'assets/pulse-nanocodec.mp4',video:true,caption:'One of the inputs used to test the codec. Whiteboard, Xiph.org derf collection, public domain.'}]
  },
  'https://arxiv.org/abs/2509.24372': {
    credit:'Evolution Strategies at Scale · arXiv',page:'https://arxiv.org/html/2509.24372v1',
    slides:['llama','qwen'].map((name,i)=>({
      url:'https://arxiv.org/html/2509.24372v1/'+name+'_countdown_hist.png',
      caption:'Figure '+(7+i)+' from the paper. Countdown results for '+(i?'Qwen':'Llama')+'.'
    }))
  },
  'https://news.ycombinator.com/item?id=50866433': {
    credit:'Draftflow · Non-Euclidian Space',page:'https://www.noneuclidianspace.com/posts/introducing-draftflow/',
    slides:[{url:'https://www.noneuclidianspace.com/assets/introducing-draftflow/running-draftflow.gif',animation:true,caption:'Draftflow running in the browser.'}]
  },
  'https://news.ycombinator.com/item?id=50867179': {
    credit:'Zerogravity · Prasanna Loganathar and contributors',
    page:'https://news.ycombinator.com/item?id=50867179',
    slides:[
      {url:'assets/pulse-zg-web.png',caption:'Zerogravity’s web model catalog'},
      {url:'assets/pulse-zg-cli.png',caption:'The same catalog in the terminal'}
    ]
  },
  'https://news.ycombinator.com/item?id=50865902': {
    credit:'Agent Hardware · Gokhan Kurt',page:'https://news.ycombinator.com/item?id=50865902',
    slides:[{url:'assets/pulse-devices.webp',animation:true,caption:'An agent connects a virtual keyboard and types on it.'}]
  }
};
const mediaTypes=/\.(?:mp4|webm|webp|png|jpeg|jpg|gif|avif)$/i;
export function trustedMedia(entry){
  if (!entry || !Array.isArray(entry.slides)) return;
  try {
    const page=new URL(entry.page);
    if (!/^(?:[a-z0-9-]+\.)*(?:openai\.com|anthropic\.com|arxiv\.org|huggingface\.co|deepmind\.google|blog\.google|techcrunch\.com|theverge\.com|arstechnica\.com|technologyreview\.com|github\.com|simonwillison\.net|mistral\.ai|nvidia\.com)$/.test(page.hostname)) return;
    if (page.protocol!=='https:'||page.port||page.username||page.password) return;
    const slides=entry.slides.slice(0,4).flatMap(s=>{
      const url=new URL(s.url);
      if(url.protocol!=='https:' || url.port || url.username || url.password || !mediaTypes.test(url.pathname))return [];
      if(!/^(?:[a-z0-9-]+\.)*(?:openai\.com|oaistatic\.com|anthropic\.com|arxiv\.org|huggingface\.co|huggingfaceusercontent\.org|deepmind\.google|google\.com|googleusercontent\.com|gstatic\.com|techcrunch\.com|theverge\.com|vox-cdn\.com|arstechnica\.com|technologyreview\.com|raw\.githubusercontent\.com|github\.com|githubusercontent\.com|simonwillison\.net|mistral\.ai|nvidia\.com)$/.test(url.hostname))return [];
      return [{url:url.href,video:/\.(mp4|webm)$/i.test(url.pathname),animation:/\.gif$/i.test(url.pathname), caption:typeof s.caption==='string'?s.caption.slice(0,130):''}];
    });
    if(slides.length)return {credit:page.hostname,page:page.href,slides};
  } catch { /* A missing preview must never hide a story. */ }
}
export function mediaViewer(button,stop){
  const dialog=document.createElement('dialog');
  dialog.id='pulseViewer';
  dialog.setAttribute('aria-labelledby','pulseMediaTitle');
  dialog.innerHTML=`<header><strong id="pulseMediaTitle"></strong><button type="button" aria-label="Close media">✕</button></header>
    <div class="pulse-screen"></div>
    <footer><div><p></p><a rel="noopener noreferrer" target="_blank"></a></div>
      <button type="button" aria-label="Previous image">←</button><button type="button" aria-label="Next image">→</button>
    </footer>`;
  document.body.append(dialog);
  const [close,prev,next]=dialog.querySelectorAll('button'),screen=dialog.querySelector('.pulse-screen');
  let current,open,selected=0;
  const clear=()=>{
    const video=screen.querySelector('video');
    if(video){video.pause();video.removeAttribute('src');video.load()}
    screen.replaceChildren();
  };
  function render(delta){
    clear();
    const n=open.slides.length;
    selected=(selected+delta+n)%n;
    const slide=open.slides[selected];
    const media=document.createElement(slide.video?'video':'img');
    media.referrerPolicy='no-referrer';
    if(slide.video){media.controls=true;media.playsInline=true;media.preload='metadata'}
    else media.alt=slide.caption||'Image from the original article';
    media.onerror=()=>{
      if(screen.contains(media))screen.textContent='The preview is unavailable. Open the original below.';
    };
    const loading=document.createElement('span');
    loading.textContent='Loading media…';
    screen.append(loading);
    media.onload=media.onloadedmetadata=()=>loading.remove();
    media.src=slide.url;
    screen.append(media);
    dialog.querySelector('strong').textContent=open.credit;
    dialog.querySelector('p').textContent=(n>1?(selected+1)+' / '+n+' · ':'')+slide.caption;
    const link=dialog.querySelector('a');
    link.href=open.page;link.textContent=open.page.startsWith('https://news.ycombinator.com/')?'Read discussion ↗':'Open original ↗';
    next.hidden=prev.hidden=n<2;
  }
  function launch(entry){
    if(!entry)return;
    stop();open=entry;selected=0;
    render(0);dialog.showModal();
  }
  button.onclick=()=>launch(current);
  prev.onclick=()=>render(-1);next.onclick=()=>render(1);
  close.onclick=()=>dialog.close();
  dialog.onclose=()=>{clear();open=undefined};
  dialog.onkeydown=e=>{
    if(e.target.tagName==='VIDEO')return;
    if(e.key==='ArrowLeft')render(-1);
    if(e.key==='ArrowRight')render(1);
  };
  dialog.onclick=e=>{if(e.target===dialog)dialog.close()};
  return {archiveButton(story){
    const entry=local[story.source_url]||trustedMedia(story.media);
    if(!entry)return;
    const link=document.createElement('button');
    link.type='button';
    link.textContent=entry.slides[0].video?'Watch video':'View media';
    link.setAttribute('aria-haspopup','dialog');
    link.onclick=()=>launch(entry);
    return link;
  },show(story){
    const own=local[story.source_url];
    current=own||trustedMedia(story.media);
    button.hidden=!current;
    button.replaceChildren();
    if(!current)return;
    const first=current.slides[0];
    if(own&&first.url.startsWith('assets/')&&!first.animation&&!first.video){
      const img=new Image();img.alt='';img.loading='lazy';img.src=first.url;button.append(img);
    }
    button.append(first.video?'▶  Watch video':first.animation?'▶  View demo':current.slides.length>1?current.slides.length+' images ↗':'View image ↗');
    button.title='View media from '+current.credit;
  }};
}
