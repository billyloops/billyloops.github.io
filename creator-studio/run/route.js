export const initial={height:4,count:1,weather:0,wind:12,moving:true,paint:0,assist:true}
export const clamp=(n,a,b)=>Math.min(b,Math.max(a,n))
export function unpack(code){
 if(typeof code!=='string'||!/^r3-\d{9}$/.test(code))return null
 const [h,c,w,v,m,p,a]=[+code.slice(3,5),+code[5],+code[6],+code.slice(7,9),+code[9],+code[10],+code[11]]
 if(h<12||h>50||c>2||w>2||v>32||m>1||p>3||a>1)return null
 return {height:h/10,count:c,weather:w,wind:v-16,moving:!!m,paint:p,assist:!!a}
}
export function pack(d){
 return 'r3-'+[Math.round(d.height*10),d.count,d.weather,String(d.wind+16).padStart(2,'0'),+d.moving,d.paint,+d.assist].join('')
}
export const roofs=[{l:-6,r:0,h:0},{l:3.25,r:7,h:.42},{l:10.65,r:14.3,h:.12},{l:17.85,r:22,h:.6}]
// A lift and a drone share the gust cycle on Summit. Their phase offsets
// give the player a predictable opening on each leg, even on Lite.
export const phase=(d,i,t)=>t*(d.district===4?1.34:1.44)+i*1.72+.11
export function height(d,i,t){
 const y=roofs[i].h
 if(!i)return y
 if(d.district===4)return y+.62*Math.cos(phase(d,i-1,t-.96)+.68)
 if(d.district===1)return y+.61*Math.sin(1.32*t+i*1.6)
 return y+(d.moving&&i>=2?.39*Math.sin(2*t+i*1.2):0)
}
export function wind(d,i,t=0){
 const direction=i===1?-1:1
 return direction*d.wind*(d.district>=3?.5+.5*Math.cos(phase(d,i,t)):1)
}
export const startX=i=>roofs[i].r-1.02
export const aimX=i=>roofs[i+1].l+1.16
export const gravity=14.8,velocity=7.32
export function plan(d,i,x,t){
 const base=height(d,i,t),a=wind(d,i,t)*.128
 let end=1
 for(let j=0;j<5;j++)end=(velocity+Math.sqrt(velocity**2+2*gravity*(base-height(d,i+1,t+end))))/gravity
 const speed=d.assist?clamp((aimX(i)-x)/end-a*end*(d.district>=3?.34:.5),2.8,8.4):5.5
 return {base,a,end,speed}
}
export function forecast(d,i,x,t,u){
 const {base,a,end,speed}=plan(d,i,x,t),s=u*end
 return [x+s*(speed+a*s/2),base+s*(velocity-gravity*s/2)]
}
export function drone(d,i,j,t){
 const center=(roofs[i].r+roofs[i+1].l)/2
 if(d.district===4)return [center+.64*Math.sin(1.7*t+i),d.height-1.14*Math.cos(phase(d,i,t-.46)-.56)]
 if(d.district===2)return [center+.58*Math.sin(1.65*t+i),d.height+.96*Math.cos(1.5*t+1.14*i)]
 return [center+(d.count===2?(j?1:-1)*.87:0)+.37*Math.sin(1.65*t+i),d.height+.16*Math.cos(2*t+j)+.16*i]
}
