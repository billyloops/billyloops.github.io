import {drawBot, drawBox} from './courier.js';

// The skyline is a separate layer so the foreground stays on a crisp pixel grid.
const ink='#100e2b', navy='#221d49', dusk='#4a3666', peach='#ffa668', mint='#60ffc6';
const glyphs={
 P:[30,17,17,30,16,16,16], I:[31,4,4,4,4,4,31], Z:[31,1,2,4,8,16,31],
 A:[14,17,17,31,17,17,17], G:[15,16,16,23,17,17,15], O:[14,17,17,17,17,17,14],
 L:[16,16,16,16,16,16,31]
};

export function setupCity(canvas) {
 const front=canvas.getContext('2d');
 let c=front;
 // Pre-render the three bulb patterns. Avoid hundreds of glow passes per frame.
 const layers=[];
 let cachedCount=0;
 c.imageSmoothingEnabled=false;
 function p(color,x,y,w=1,h=1) {
   c.fillStyle=color;
   c.fillRect(Math.round(x),Math.round(y),w,h);
 }
 function word(text,x,y,scale,color) {
   for(const ch of text) {
     glyphs[ch].forEach((line,row)=>{
       for(let col=0;col<5;col++)
         if(line&(16>>col)) p(color,x+scale*col,y+row*scale,scale,scale);
     });
     x+=6*scale;
   }
 }
 function sparkle(x,y,r,col) {
   p(col,x-r,y,2*r+1);p(col,x,y-r,1,2*r+1);
   if(r>=3)p(col,x-1,y-1,3,3);
   p('#fffcea',x,y);
 }
 function casing(x,y,w,h) {
   p(ink,x-2,y-2,w+4,h+4);p('#8570a0',x,y,w,h);
   p('#554679',x+1,y+1,w-2,h-2); p(navy,x+3,y+4,w-5,h-6);
   p('#db9eae',x,y,w,1);
 }
 function pipes(x,y,w) {
   for(let i=0;i<2;i++) {
     const left=x+i*6;
     p(ink,left-1,y+5,6,60);p(dusk,left,y+4,4,65);
     p('#9e6e9d',left,y+5,1,70);p('#523d7c',left+1,y+7,1,65);
     for(let j=0;j<3;j++){p(ink,left-1,y+14+j*17,6,3);p('#70548b',left-1,y+14+j*17,5);}
   }
 }
 function marquee(x,y,w,start,t) {
   const str=start?'PIZZA':'GOAL',scale=w>=75?2:1;
   const tw=(str.length*6-1)*scale, bw=tw+16, h=7*scale+12;
   const bx=x+Math.floor((w-bw)/2), by=y+15;
   const bright=start?'#ff7852':'#30ebb8', dim=start?'#be2853':'#12828b';
   p(ink,bx-2,by-2,bw+4,h+5);
   p(dim,bx,by,bw,h);p(bright,bx,by,bw,2);
   p(start?'#541939':'#124159',bx+2,by+2,bw-4,h-4);
   p(ink,bx+3,by+3,bw-6,h-6);
   for(let j=0;j<2;j++) for(let i=0;i<3;i++) {
     p((i+Math.floor(t*2))%3?'#fff3ac':bright,bx+3+j*(bw-8),by+4+i*(h/2-5),2,2);
   }
   c.shadowColor=bright;c.shadowBlur=4;
   word(str,bx+8,by+7,scale,dim);
   word(str,bx+8,by+5,scale,start?'#ffdf77':mint);
   c.shadowBlur=0;
   const shade=by+h+6;
   p(ink,bx-4,shade-2,bw+8,13);
   for(let i=0;i<bw+4;i+=7){
     const color=i%2?'#ffe6bd':start?'#ff4556':'#13b0a2';
     p(color,bx-2+i,shade,7,7);p(color,bx-1+i,shade+7,5,2);
     p(i%2?'#ad7ba1':start?'#991e55':'#0a6373',bx-2+i,shade+5,7,2);
   }
 }
 function building(roof,i,n,t) {
   const {x,y,w}=roof, start=i===0, end=i===n-1;
   const trim=start?'#ff7562':end?mint:'#bc95ff';
   c.save();c.beginPath();c.rect(x,y,w,234-y);c.clip();
   p(ink,x,y,w,100);p(navy,x+3,y,w-6,100);
   for(let row=0;row<14;row++)for(let b=0;b<12;b++){
     p((b*7+row*11)%4?'#302656':'#3b2d61',x+3+b*11-(row%2)*5,y+row*6,10,5);
   }
   p('#171339',x+(end?0:w-9),y,9,100);
   p('#745075',x+(end?1:w-2),y,1,100);
   for(let j=0;j<6;j++) {
     const wx=x+9+j*16,wy=y+(start||end?36:49);
     if(wx+10>x+w-5)break;
     p(ink,wx-2,wy-2,14,36);
     for(let r=0;r<4;r++) {
       const col=(i*26+j*17+r)%5<2?'#f49469':'#605199';
       p(col,wx,wy+r*9,4,7);p(col,wx+5,wy+r*9,4,7);
       p('#ffffff40',wx,wy+r*9,9,1);
     }
   }
   if(start||end) {
     if(w>90)pipes(x+1,y);
     marquee(x,y,w,start,t);
   } else {
     pipes(x+w-16,y);
     const bw=Math.min(w-27,54),left=x+Math.floor((w-bw-9)/2);
     casing(left,y+17,bw,23);
     for(let k=0;k<6;k++)p('#584878',left+5,y+22+k*2,bw-10,1);
     p('#c3a0b7',left+5,y+20,bw-10,1);
     p(mint,left+5,y+36,3);p('#ff6888',left+10,y+36,2);
     if(w>90){
       for(let k=0;k<3;k++){p('#110b36',x+5,y+17+k*7,9,5);p('#936794',x+6,y+18+k*7,6);}
     }
   }
   // Sunlit coping and neon strip along the edge.
   p(ink,x,y,w,11);p('#794a83',x+1,y+1,w-2,6);
   p('#ffbb86',x+1,y+1,w-2,2);
   p('#ad6193',x+1,y+3,w-2,2);
   for(let k=10;k<w;k+=14){p('#85416e',x+k,y+1,1,5);p('#ffcd94',x+k+1,y+1,1,3);}
   p('#2e1e52',x+2,y+6,w-4,3);
   p(trim,x+3,y+7,w-6,1);
   p('#fff2b0',x+(end?1:w-5),y+1,4,3);
   c.restore();
 }
 function flag({x,y,w},t){
   const fx=x+w-8, top=y-55;
   p(ink,fx-2,top,4,55);p('#c9bdfe',fx-1,top,2,54);
   p(ink,fx-3,top-4,6,6);p('#ffdb75',fx-2,top-3,4,4);p('#fff6da',fx-2,top-3,2,2);
   for(let j=0;j<25;j++){
     const fy=top+3+Math.round(Math.sin(t*4-j/5)*j/14);
     p(ink,fx-3-j,fy,1,19);
     if(j<24)for(let row=0;row<4;row++)
       p((row+Math.floor(j/4))%2?'#173653':mint,fx-3-j,fy+1+row*4,1,4);
   }
   p(ink,fx-5,y-4,9,4);p(mint,fx-3,y-3,5,2);
   const pad=x+5;
   p(ink,pad,y-3,w-19,4);p(mint,pad+1,y-2,w-21,3);
   p('#e1ffdc',pad+3,y-2,w-24);
 }
 function energyGate(a,b,height,t,impact){
   const x=Math.round((a.cx+b.cx)/2),y=Math.round((a.y+b.y)/2)-height;
   const hot=impact?'#fffad9':'#ff4363';
   p(ink,x-5,y+3,11,235-y);
   p('#581348',x-3,y+3,7,235-y);
   p('#fb194a',x-1,y+2,3,235-y);
   for(let j=0;j<14;j++){
     const py=y+5+j*11-Math.floor(t*18)%11;
     if(py<y+4)continue;
     p('#ff8e5d',x-3,py,7,3);p('#fff4ab',x-1,py,3,2);
   }
   p(ink,x-7,y,15,8);p(hot,x-6,y+1,13,5);p('#ffd391',x-5,y+1,11,1);
   for(let j=-1;j<=1;j++)p(ink,x-1+j*4,y+3,2,2);
   if(impact)for(let j=0;j<9;j++)sparkle(x+Math.cos(j*2)*15,y+Math.sin(j*2)*12,2,'#ff944d');
 }
 function trajectory(a,b,physics,t,active){
   const {height,blocked}=physics;
   for(let i=2;i<=10;i++){
     const f=i/12,x=a.cx+(b.cx-a.cx)*f;
     const y=a.y+(b.y-a.y)*f-4*height*f*(1-f);
     const col=blocked?'#ff5b6f':active?'#fff593':'#fffce4';
     if(i===6){
       for(let j=-4;j<=4;j++){
         const dx=x-Math.abs(j)+1;
         p(ink,dx-1,y+j-1,6,3);
       }
       for(let j=-4;j<=4;j++)p(col,x-Math.abs(j)+1,y+j,4);
     }else{
       const size=(i===Math.floor(t*9)%12&&active)?3:2;
       p('#270d36b0',x-2,y-2,size+2,size+2);p(col,x-1,y-1,size,size);
     }
   }
 }
 function route(roof,next,t,active){
   const x1=roof.cx+15,x2=next.cx-11;
   for(let i=1;i<9;i++) {
     const f=i/9, x=x1+(x2-x1)*f;
     const y=roof.y+(next.y-roof.y)*f-19-4*f*(1-f)*35;
     const r=(i===Math.floor(t*6)%10&&active)?2:1;
     p('#562353ac',x-r,y-r,2*r+1,2*r+2);
     p(active?'#fffab1':'#ffefc5',x-r,y-r,2*r+1,2*r+1);
   }
   // Golden arrow at the apex.
   const dx=(x1+x2)/2,dy=(roof.y+next.y)/2-54;
   for(let k=-5;k<=5;k++)p('#6f2450',dx-Math.abs(k)-1,dy+k,6,2);
   for(let k=-4;k<=4;k++)p('#ffb311',dx-Math.abs(k),dy+k,4);
   for(let k=-4;k<=4;k++)p('#ffffc0',dx-Math.abs(k),dy+k,2);
 }
 function liftLights(r,base,open){
   const light=open?mint:'#ffd25c',x=r.x+3,y=base.y;
   for(const edge of [r.x-4,r.x+r.w+1]){
     p(ink,edge-1,y-24,4,54);p('#837bc3',edge,y-23,2,52);
     for(let j=0;j<7;j++)p('#3f385f',edge,y-21+7*j,2,3);
     p(ink,edge-3,y-3,9,8);p(light,edge-2,y-2,7,5);p('#fff',edge-1,y-1,4);
   }
   p(ink,x-2,r.y-3,r.w-2,12);p(light,x,r.y-2,r.w-6,3);
   for(let j=0;j<r.w-10;j+=8)for(let k=0;k<4;k++)p(light,x+1+j+k,r.y+5-k,4,1);
   const cx=r.cx+3;
   p(ink,cx-9,r.y+15,19,19);p('#373057',cx-8,r.y+16,17,17);
   for(let i=0;i<5;i++){
     p(light,cx-i,r.y+17+i,2,2);p(light,cx+i,r.y+17+i,2,2);
     p(light,cx-i,r.y+30-i,2,2);p(light,cx+i,r.y+30-i,2,2);
   }
 }
 function drone(a,b,fx,air,t,flight){
   const impact=flight?.fail==='drone'&&Math.abs(flight.f-.5)<.18;
   const level=(a.y+b.y)/2-fx.height;
   const clearance=Math.min(1,Math.max(0,1.6-Math.abs(air.delta)*.55/air.radius));
   // Leave space below the score pods. Peel away when a jump has clearance.
   const retreat=air.safe&&flight?.ok?Math.sin(Math.PI*flight.f):0;
   const x=Math.round((a.cx+b.cx)/2+air.delta*11+retreat*37);
   const y=Math.round(Math.max(60,level-13-47*clearance)+2*Math.sin(t*6)-retreat*71);
   const light=air.safe?mint:'#ff4269';
   if(!air.safe){
     for(let i=0;i<13;i++)p('#ff476043',x-3-i,y+8+i*2,7+2*i,2);
     p('#ff9185',x-12,y+33,25,1);
   }
   for(const sign of [-1,1]){
     const center=x+sign*16;
     const blade=Math.floor(5+5*Math.abs(Math.cos(t*28)));
     p(ink,center-3,y-9,7,10);p('#a496f4',center-2,y-8,5,8);
     p(ink,center-blade-1,y-12,blade*2+3,4);
     p('#cef8ff',center-blade,y-11,2*blade+1,2);
     p(ink,center-4,y-5,10,7);p('#7365c6',center-3,y-4,8,4);
     p(light,center-2,y-4,5,2);
     p(ink,x+sign*8-1,y+3,4,8);p('#d8cdfd',x+sign*8,y+4,2,5);
   }
   p(ink,x-12,y-8,25,16);p('#ff755f',x-10,y-7,21,13);
   p('#ffcb83',x-8,y-7,16,2);p('#3e2146',x-9,y-4,19,9);
   p(ink,x-7,y-3,14,7);p(light,x-5,y-2,10,5);
   p('#fff',x-3,y-2,4,2);p('#c33c57',x-6,y+5,13,2);
   if(impact)for(let j=0;j<8;j++)sparkle(x+Math.cos(j*2)*18,y+Math.sin(j*2)*12,2,peach);
 }
 function breeze(t,air){
   const dir=air.gust<0?-1:1;
   for(let j=0;j<14;j++){
     const x=(j*73+dir*t*(78+(j%4)*19))%468;
     const y=42+j*21%98+4*Math.sin(j+t*3);
     const w=10+Math.round(Math.abs(air.gust)*18)+j%3*4;
     const px=(x+468)%468-34;
     p('#15397366',px,y+1,w,2);p('#b4faffc9',px,y,w,1);
     if(j%3===0){
       const end=dir===1?px+w:px;
       for(let i=0;i<5;i++)p('#e8ffff',end-dir*i,y-2+i,2,2);
       for(let i=0;i<5;i++)p('#e8ffff',end-dir*i,y-2-i,2,2);
     }
   }
 }
 return function paint(s,t) {
   const {roofs:base,roof,flight,complete,cargo,turbo,delivered,air}=s;
   const roofs=base.slice();
   if(air?.lift){
     const next=base[roof+1];
     roofs[roof+1]={...next,y:next.y+Math.round(air.offset*(flight?.ok?1-flight.f:1))};
   }
   c.clearRect(0,0,400,234);
   for(let j=0;j<13;j++){
     const phase=t*2+j*4;
     if(Math.sin(phase)>0.32)sparkle((j*139+42)%400,7+j*17%46,Math.sin(phase)>.92?2:1,'#fffabd');
   }
   if(air?.wind)breeze(t,air);
   const last=roofs.length-1;
   if(cachedCount!==roofs[0].w){cachedCount=roofs[0].w;layers.length=0;}
   const lights=Math.floor(t*2)%3;
   if(!layers[lights]){
     const layer=document.createElement('canvas');
     layer.width=400;layer.height=234;
     c=layer.getContext('2d');
     base.forEach((r,i)=>building(r,i,base.length,t));
     layers[lights]=layer;
     c=front;
   }
   if(air?.lift){
     const moving=roofs[roof+1];
     const shift=moving.y-base[roof+1].y;
     const x=moving.x,w=moving.w;
     c.drawImage(layers[lights],0,0,x,234,0,0,x,234);
     c.drawImage(layers[lights],x,0,w,234,x,shift,w,234);
     if(x+w<400)c.drawImage(layers[lights],x+w,0,400-x-w,234,x+w,0,400-x-w,234);
     if(shift<0)p(navy,x,234+shift,w,-shift);
     liftLights(moving,base[roof+1],air.safe);
   }else c.drawImage(layers[lights],0,0);
   flag(roofs[last],t);
   const fx=s.physics;
   for(let i=0;i<last;i++){
     if(fx?.gate)energyGate(roofs[i],roofs[i+1],fx.gate,t,i===roof&&flight?.hit&&Math.abs(flight.f-.5)<.13);
     if(i<roof||(flight&&i===roof))continue;
     if(fx)trajectory(roofs[i],roofs[i+1],fx,t,roof===i);
     else route(roofs[i],roofs[i+1],t,roof===i);
   }
   const from=roofs[roof];
   if(air?.drone)drone(from,roofs[roof+1],fx,air,t,flight);
   let x=from.cx,y=from.y,pose=complete?(delivered?'win':'sad'):'idle';
   if(flight){
     const f=flight.f, to=roofs[roof+1];
     const rebound=flight.fail==='drone';
     const progress=flight.hit||rebound?Math.min(f,1-f):flight.ok?f:Math.sin(Math.PI*f)*.31;
     x+=(to.cx-from.cx)*progress;
     if(air?.wind)x+=4*f*(1-f)*air.gust*(flight.ok?9:17);
     y+=(to.y-from.y)*progress-4*f*(1-f)*(flight.ok||flight.hit||rebound?(fx?.height??53):17);
     pose=f>.54?'fall':'jump';
     if(!cargo){
       const k=(f-.26)/.74;
       const bx=from.x+from.w+(to.x-from.x-from.w)*.5;
       const by=from.y-53+4*k+155*k*k;
       c.save();c.translate(Math.floor(bx),Math.floor(by));
       c.rotate(k*4);drawBox(c,0,0);c.restore();
     }
   }
   if(!flight)p('#341543a6',x-15,y-1,32,3);
   if(complete&&delivered) {
     drawBox(c,x+20,y-9);
     for(let i=0;i<5;i++)sparkle(x-23+i*12,y-53-6*Math.sin(t*4+i*2),2,'#fff379');
   }
   if(fx?.shield&&!complete){
     c.save();c.fillStyle='#61ffeb30';c.strokeStyle='#71ffd5';c.lineWidth=2;
     c.beginPath();c.arc(x+3,y-21,26,0,Math.PI*2);c.fill();c.stroke();c.restore();
   }
   drawBot(c,x,y-(roof===last?2:0),{pose,cargo:cargo&&!complete,time:t,turbo,color:s.design?.color,jet:fx?.boost});
   if(s.burst>0&&delivered){
     for(let i=0;i<47;i++) {
       const u=(1-s.burst);
       const px=(i*137)%400+Math.cos(i*4.7)*u*33;
       const py=-10-i*13%100+u*(300+i%7*17);
       p([mint,peach,'#fff56e','#ff5581','#d8bbff'][i%5],px,py,2+i%2,4-i%3);
     }
   }
 };
}
