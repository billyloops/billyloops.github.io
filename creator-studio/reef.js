export const colors=['Yellow','Mint','Rose'];
export const flows=['Calm','Gentle','Strong']
export const starter={goal:5,color:0,flow:1,jelly:true}
export function encodeReef(r){return ['reef',r.goal,r.color,r.flow,+r.jelly].join('-')}
export function decodeReef(s){
 if(!/^reef-(?:[1-9]|1[0-5])-[012]-[012]-[01]$/.test(s))return null
 const [,goal,color,flow,j]=s.split('-').map(Number)
 return {goal,color,flow,jelly:!!j}
}
export function brief(r){return 'Dive in a '+colors[r.color].toLowerCase()+' sub. Collect '+r.goal+(r.goal===1?' pearl':' pearls')+' in '+flows[r.flow].toLowerCase()+' water '+(r.jelly?'with':'without')+' jellyfish. Return to the buoy.'}
export function interpret(text,base){
 const words='zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen'.split(' ')
 const t=text.toLowerCase().replace(/\b[a-z]+\b/g,w=>words.includes(w)?words.indexOf(w):w)
 const d={...base}
 let found=false
 const n=t.match(/(-?\d+(?:\.\d+)?)\s*(?:pink |white )?pearls?\b/)||t.match(/(?:collect|find|grab)\s+(-?\d+)/)
 if(n){if(!Number.isInteger(+n[1])||+n[1]<1||+n[1]>15)return {error:'Choose 1 to 15 pearls.'};d.goal=+n[1];found=true}
 for(const m of t.matchAll(/\b(yellow|gold|mint|green|rose|pink|calm|still|no current|gentle|slow|strong|fast|jellies|jellyfish)\b/g)){
 let w=m[0];found=true
 if(/jell/.test(w))d.jelly=!/(no|without|remove|disable|zero|0) (any |the )?jell|jell(yfish|ies) off/.test(t)
 else if(/yellow|gold|mint|green|rose|pink/.test(w))d.color=/yellow|gold/.test(w)?0:/mint|green/.test(w)?1:2
 else d.flow=/strong|fast/.test(w)?2:/slow|gentle/.test(w)?1:0
 }
 return found?{rules:d}:{error:'Try “Collect 3 pearls in calm water.”'}
}
export function drawSub(c,x,y,size,color,t,dir=1){
 const [main,rim]=[['#ffce32','#e77c1a'],['#58ffe1','#00a492'],['#ff83b7','#d03684']][color]
 c.save();c.translate(Math.round(x),Math.round(y));c.scale(dir*size/44,size/44)
 const ink='#101333',p=(a,b,w,h,col)=>{c.fillStyle=col;c.fillRect(a,b,w,h)}
 p(-11,-18,5,10,ink);p(-10,-19,10,5,ink);p(-9,-17,7,2,main)
 p(-21,-6,10,12,ink);p(-23,-8,4,16,ink);p(-22,-6,2,Math.round(8+4*Math.cos(t*20)),rim)
 for(let [a,b,w,h,col] of [[-12,-13,24,26,ink],[-16,-10,32,20,ink],[-19,-6,38,12,ink],[-15,-7,30,15,rim],[-11,-11,22,22,rim],[-17,-4,34,9,main],[-14,-8,26,13,main],[-10,-11,20,16,main],[-9,-10,12,2,'#fff7a4'],[-13,-7,4,2,'#fff7a4'],[-13,-1,4,3,'#784622'],[-11,8,19,2,'#af4724'],[-5,-4,23,9,ink],[-2,-7,17,15,ink],[0,-5,13,10,'#0a4ea3'],[-2,-3,17,6,'#136ddd'],[2,-4,10,3,'#82ffff'],[3,-3,3,4,'white'],[9,1,3,2,'#55eaff']])p(a,b,w,h,col)
 for(let i=0;i<4;i++){let u=(t*.85+i/4)%1;c.strokeStyle='#c0fbffd0';c.lineWidth=1;c.beginPath();c.arc(-24-u*25,-10*u+2*Math.sin(i+t*3),1+u*1.4,0,7);c.stroke()}
 c.restore()
}
export function pearl(c,x,y,t){
 c.save();c.translate(x,y+2*Math.sin(t*3));c.shadowColor='#ff91f2';c.shadowBlur=10
 for(let [a,b,r,col] of [[0,0,11,'#4c227b'],[0,0,9,'#fa92df'],[-1,-2,7,'#fff1f6'],[-3,-4,3,'white'],[4,4,2,'#ffcaff']]){
 c.fillStyle=col;c.beginPath();c.arc(a,b,r,0,7);c.fill();c.shadowBlur=0}
 c.fillStyle='#fffedf';c.fillRect(7,-14,2,8);c.fillRect(4,-11,8,2);c.restore()
}
export function jelly(c,x,y,t){
 c.save();c.translate(x,y);c.lineWidth=3
 for(let i=-2;i<=2;i++){c.beginPath();c.strokeStyle=i%2?'#ff8ad0':'#cb74ff';c.moveTo(i*6,0);c.bezierCurveTo(i*6+7*Math.sin(t*4),6,i*6-6,10,i*6+3*Math.sin(i+t*3),19-Math.abs(i)*2);c.stroke()}
 c.fillStyle='#551875';c.beginPath();c.arc(0,1,17,Math.PI,2*Math.PI);c.fill()
 c.fillStyle='#fb51ad';c.beginPath();c.arc(0,0,15,Math.PI,2*Math.PI);c.fill()
 c.fillStyle='#ffe5ef';c.fillRect(-7,-11,6,3);c.fillRect(-10,-8,3,3)
 c.fillStyle='#371350';c.fillRect(-5,-6,3,5);c.fillRect(5,-6,3,5);c.restore()
}
export function buoy(c,t){
 c.save();c.translate(200,83+2*Math.sin(t*4));c.strokeStyle='#ffef85';c.lineWidth=3;c.beginPath();c.arc(0,0,29+2*Math.sin(t*3),0,7);c.stroke()
 c.fillStyle='#ff562e';c.fillRect(-10,-14,20,24);c.fillStyle='#fff';c.fillRect(-10,-7,20,9);c.fillStyle='#ffdc63';c.fillRect(-3,-21,6,7)
 c.strokeStyle='#f2ffff';c.beginPath();c.moveTo(-20,10);c.lineTo(20,10);c.stroke();c.restore()
}
