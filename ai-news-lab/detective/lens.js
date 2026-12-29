// The gold brackets track the inspected location. The loupe flips sides to keep the target visible.
export function lens(picture,movie,target,leader,zoom){
 let pointer=null,x=.51,y=.55,box
 const g=zoom.getContext('2d')
 const clamp=(n,lo,hi)=>Math.min(hi,Math.max(lo,n))
 function update(){
  if(zoom.hidden)return
  const {w,h}=box
  const size=128
  const scale=w/movie.width
  const mx=clamp(x*movie.width,size/2,movie.width-size/2)
  const my=clamp(movie.height/2+(y-.5)*h/scale,size/2,movie.height-size/2)
  g.drawImage(movie,mx-size/2,my-size/2,size,size,0,0,zoom.width,zoom.height)
 }
 function place(nx,ny){
  if(zoom.hidden)return
  x=clamp(nx,.11,.89);y=clamp(ny,.17,.82)
  const w=picture.clientWidth,h=picture.clientHeight
  if(!w||!h)return
  box={w,h}
  const lx=x>.55 ? .16 : .84,ly=.385
  const dx=(lx-x)*w,dy=(ly-y)*h
  target.style.left=x*100+'%'
  target.style.top=y*100+'%'
  zoom.style.left=lx*100+'%'
  zoom.style.top=ly*100+'%'
  leader.style.left=x*100+'%'
  leader.style.top=y*100+'%'
  leader.style.width=Math.max(0,Math.hypot(dx,dy)-.13*w)+'px'
  leader.style.transform='rotate('+Math.atan2(dy,dx)+'rad)'
  update()
 }
 function move(e){
  if(e.pointerId!==pointer)return
  const r=picture.getBoundingClientRect()
  place((e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height)
 }
 picture.addEventListener('pointerdown',e=>{
  if(zoom.hidden||!e.isPrimary||e.button!==0)return
  picture.setPointerCapture(e.pointerId)
  pointer=e.pointerId
  move(e)
 })
 picture.addEventListener('pointermove',move)
 picture.addEventListener('lostpointercapture',()=>{pointer=null})
 const reset=()=>place(.51,.55)
 picture.addEventListener('keydown',e=>{
  if(zoom.hidden)return
  const d={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key]
  if(d){e.preventDefault();place(x+d[0]*.04,y+d[1]*.05)}
  if(e.key==='Home'){e.preventDefault();reset()}
 })
 new ResizeObserver(()=>place(x,y)).observe(picture)
 return {update:()=>{if(box)update()},reset,show(on){
  for(const item of [target,leader,zoom])item.hidden=!on
  picture.classList.toggle('inspecting',on)
  picture.tabIndex=on?0:-1
  if(on){picture.setAttribute('aria-label','Magnifier. Drag across the image or use the arrow keys. Home returns to Nova’s mouth.');reset()}
  else picture.removeAttribute('aria-label')
 }}
}
