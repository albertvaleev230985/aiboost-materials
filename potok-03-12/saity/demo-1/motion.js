const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)]
const scenes=all('section'), reduce=matchMedia('(prefers-reduced-motion: reduce)').matches
let active=0, pos=0, target=0, frame=0
function go(i){
  if($('dialog[open]')) $('dialog[open]').close()
  window.scrollTo({top:((i+4)%4)*$('.track div').offsetHeight,behavior:reduce?'instant':'smooth'})
}
all('[data-go]').forEach(b=>b.onclick=()=>go(+b.dataset.go))
$('.next').onclick=()=>go(active+1)
$('.prev').onclick=()=>go(active-1)
$('.nav').onclick=()=>$('#navigation').showModal()
all('dialog').forEach(d=>{
 d.querySelector('.close').onclick=()=>d.close()
 d.onclick=e=>{if(e.target===d)d.close()}
})
document.addEventListener('keydown',e=>{
 if($('dialog[open]'))return
 let dir=({ArrowDown:1,ArrowRight:1,ArrowLeft:-1,ArrowUp:-1,PageDown:1,PageUp:-1})[e.key]
 if(dir){e.preventDefault();if(!e.repeat)go(active+dir)}
})
const descriptions=[
 'Двойной эспрессо на арабике. Плотный, с нотами фундука и тёмного шоколада. В составе только кофе и вода.',
 'Эспрессо, молоко и упругая шапка пены. Кофе хорошо чувствуется даже в последнем глотке.',
 'Арабика с молоком и тонким слоем пены. Вкус мягче, чем у капучино, с лёгкой сладостью молока.',
 'Взбиваем эспрессо со сливками и ванильным сахаром до бархатной пены. Густой кофе со вкусом подтаявшего пломбира.'
]
all('.cards button').forEach((btn,i)=>btn.onclick=()=>{
 $('.cup').replaceChildren(btn.firstElementChild.cloneNode())
 $('#name').textContent=btn.innerText
 $('article p').textContent=descriptions[i]
 $('#drink').showModal()
})
$('article button').onclick=()=>$('#drink').close()
function clock(){
 const t=new Intl.DateTimeFormat('ru',{timeZone:'Asia/Yekaterinburg',hour:'2-digit',minute:'2-digit'}).format(new Date())
 $('time').textContent=t
}
clock();setInterval(clock,10000)
function paint(){
 frame=0
 pos+=reduce?target-pos:(target-pos)*.24
 if(Math.abs(target-pos)<.001)pos=target
 const index=Math.round(pos)
 if(active!==index){
   active=index
   document.body.classList.toggle('light',active===2)
   $('.count').textContent='0'+(index+1)
   $('footer').style.setProperty('--progress',25*(index+1)+'%')
 }
 scenes.forEach((s,i)=>{
  const d=i-pos, a=Math.abs(d)
  s.inert=i!==index
  s.style.visibility=a<1?'visible':'hidden'
  if(a>=1)return
  s.style.transform='translate3d(0,'+(d*100)+'%,0)'
  const photo=s.querySelector('.photo')
  if(photo){
   photo.style.transform='translateY('+(-d*28)+'%) scale('+(1+a*.48)+')'
   s.querySelectorAll('h1 span,h2,.copy,.note').forEach((el,k)=>{
     el.style.opacity=Math.max(0,1-a*3.1)
     el.style.transform='translate3d('+((k%2?1:-1)*a*18)+'vw,'+(d*14)+'vh,0)'+(el.classList.contains('note')?' rotate(-8deg)':'')
   })
  }else s.querySelectorAll('.cards button').forEach((el,k)=>el.style.transform='translateY('+(a*(12+10*k))+'vh)')
 })
 if(pos!==target)frame=requestAnimationFrame(paint)
}
function update(){
 target=Math.max(0,Math.min(3,scrollY/$('.track div').getBoundingClientRect().height))
 if(!frame)frame=requestAnimationFrame(paint)
}
addEventListener('scroll',update);addEventListener('resize',update);update()
// The sprite follows the contour of a bean on the counter in the original photograph.
const mill=$('.hero img'), beans=$('#beans'), ctx=beans.getContext('2d')
beans.width=1672;beans.height=941
const sprite=document.createElement('canvas'), pen=sprite.getContext('2d')
sprite.width=38;sprite.height=25
const pieces=Array.from({length:50},(_,k)=>({
  phase:(k+.5)/50, x:Math.sin(k*7.31)*Math.cos(k*11.37),
  size:.44+.62*(k*.618%1),spin:3*Math.sin(k*83), angle:k*2.39
}))
function bean(x,y,angle,size,turn){
 ctx.save()
 ctx.translate(x,y);ctx.rotate(angle);ctx.scale(size,size*(.58+.42*Math.abs(Math.cos(turn))))
 ctx.drawImage(sprite,-19,-12)
 ctx.restore()
}
const milk=$('.cream img'), foam=$('#foam'), f=foam.getContext('2d')
foam.width=660;foam.height=660
Object.assign(foam.style,{left:'55.3%',top:'12%',width:'39.48%',height:'70.14%'})
function swirl(t){
 f.clearRect(0,0,660,660)
 for(let r=315;r>4;r-=12){
  f.save();f.translate(330,330)
  f.beginPath();f.arc(0,0,r,0,Math.PI*2);f.clip()
  f.rotate((.13*Math.sin(t*1.6-r*.009)+.42*(pos-2))*(1-r/315)**2)
  f.drawImage(milk,1254-r,443-r,r*2,r*2,-r,-r,r*2,r*2)
  f.restore()
 }
}
let last=0
function animate(ms){
 const t=ms*.001
 if(pos<1){
  ctx.clearRect(0,0,1672,941)
  if(pos>.001)explode(pos,t)
  for(const p of pieces){
   const u=(p.phase+t*.71)%1
   const y=380*u*u+130*u-165
   if(y<-20)continue
   const x=828+p.x*(160-72*u)+18*Math.sin(p.angle+u*4)
   const size=p.size*(1-Math.max(0,(y-318)/33))
   bean(x,y,p.angle+p.spin*u,size,u*p.spin)
  }
  // The cut between the grinder and the shot carries a spray of grounds upward.
  if(pos>.025){
   const z=Math.min(1,pos*1.6)
   ctx.globalAlpha=Math.sin(z*Math.PI)
   for(let j=0;j<320;j++){
    const a=2.39996*j, radius=410*z*Math.abs(Math.sin(j*137.56))
    ctx.fillStyle=j%3?'#3e1908':'#8c441a'
    ctx.fillRect(826+Math.cos(a)*radius,550+Math.sin(a)*radius+z*z*420,2+j%6,2+j%5)
   }
   ctx.globalAlpha=1
  }
 }
 if(pos>1&&pos<3&&milk.naturalWidth&&ms-last>48){swirl(t);last=ms}
 if(!reduce)requestAnimationFrame(animate)
}
mill.decode().then(()=>{
 pen.beginPath();pen.moveTo(2,7);pen.bezierCurveTo(3,-2,32,1,36,9)
 pen.bezierCurveTo(41,25,11,30,3,14);pen.closePath();pen.clip()
 pen.drawImage(mill,668,827,38,25,0,0,38,25)
 requestAnimationFrame(animate)
})

// Separate the hopper and the grounds catcher along their brass joint.
function explode(d,t){
 const lift=Math.min(1,d*2.35), gap=lift*350
 ctx.save()
 ctx.beginPath();ctx.rect(690,545,270,gap+25);ctx.clip()
 ctx.drawImage(mill,960,545,140,370,690,545,270,370)
 ctx.restore()
 ctx.save()
 ctx.translate(0,gap)
 ctx.beginPath();ctx.moveTo(718,545);ctx.quadraticCurveTo(824,566,932,545)
 ctx.lineTo(950,940);ctx.lineTo(700,940);ctx.closePath();ctx.clip()
 ctx.drawImage(mill,0,0);ctx.restore()
 function disc(y,w,h,ridges){
  const g=ctx.createLinearGradient(826-w,0,826+w,0)
  ;['#522205','#bb732c','#ffdf99','#8d4808','#4b2005','#c38742','#532506'].forEach((col,i)=>g.addColorStop(i/6,col))
  ctx.fillStyle=g;ctx.fillRect(826-w,y,w*2,h)
  function oval(at,width,col){
   ctx.fillStyle=col;ctx.beginPath();ctx.ellipse(826,at,width,width*.09,0,0,Math.PI*2);ctx.fill()
  }
  oval(y+h,w,g)
  if(ridges)for(let k=0;k<52;k++){
   const a=(k*Math.PI/52+t*2)%Math.PI
   ctx.fillStyle='#280f03aa'
   ctx.fillRect(826+w*Math.cos(a),y+w*.09*Math.sin(a),3*Math.sin(a),h)
  }
  oval(y,w,'#e3a859');oval(y,w*.88,'#351609')
 }
 disc(545+gap,106,5,false)
 if(gap>25){
  disc(535+gap*.49,89,Math.min(28,gap*.16),true)
  disc(534+gap*.25,73,Math.min(18,gap*.13),false)
 }
 ctx.save();ctx.beginPath();ctx.rect(680,515,280,30);ctx.clip();ctx.drawImage(mill,0,0);ctx.restore()
}
