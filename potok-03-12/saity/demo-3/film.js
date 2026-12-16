const $=s=>document.querySelector(s), all=s=>[...document.querySelectorAll(s)]
const scenes=all('section'), dialog=$('dialog'), content=$('#content')
const products=[
 ['Бортевой мёд','250 г','2 900 ₽'],['Липовый мёд','500 г','900 ₽'],
 ['Гречишный мёд','500 г','850 ₽'],['Набор «Три мёда»','3 × 150 г','1 600 ₽']
]
const arrow='<svg viewBox="0 0 24 24"><use href="#arrow"/></svg>'
const jar=i=>'<div class="jar" style="--pos:'+i%2*100+'% '+Math.floor(i/2)*100+'%"></div>'
products.forEach(([name,size,price],i)=>{
 $('.cards').insertAdjacentHTML('beforeend','<article class="card">'+jar(i)+'<h3>'+name+'</h3><small>'+size+'</small><button class="pill" data-item="'+i+'" aria-label="Выбрать '+name+'">'+price+arrow+'</button></article>')
})
all('.shop b,.shop>.pill,.card').forEach((el,i)=>el.style.setProperty('--d',i*.075+'s'))
const order=text=>'<a class="pill tg" target="_blank" rel="noopener" href="https://t.me/bort_demo'+(text?'?text='+encodeURIComponent(text):'')+'">Заказать в Telegram</a>'
function show(html){content.innerHTML=html;if(!dialog.open)dialog.showModal()}
const delivery='Доставка по Уфе за 1 день, СДЭК по России.'
const stops=[0,1.45,2.45,3]
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
let journey
function go(i){
 dialog.close()
 journey={from:scrollY,to:stops[i]*H,start:performance.now()}
 if(reduced){scrollTo(0,journey.to);journey=null}
}
document.addEventListener('click',e=>{
 const b=e.target.closest('button')
 if(e.target===dialog&&!dialog.matches(':hover'))dialog.close()
 if(!b)return
 if(b.matches('[data-go]'))go(+b.dataset.go)
 if(b.matches('.progress'))go(stops.findIndex(v=>v>scrollY/H+.06))
 if(b.matches('.close'))dialog.close()
 if(b.matches('.menu'))show(['Борть','Сбор','Капля','Лавка'].map((s,i)=>'<button data-go="'+i+'">'+s+arrow+'</button>').join('')+'<button data-info>О пасеке'+arrow+'</button>')
 if(b.matches('[data-info]'))show('<h3>Пасека «Борть»</h3><p>Бурзянский район Башкирии</p><p>Весь мёд свой, без перекупщиков. Откачка этого сезона.</p><p>'+delivery+'</p>'+order())
 if(b.matches('[data-item]')){
 const i=+b.dataset.item,[name,size,price]=products[i]
 show(jar(i)+'<h3>'+name+'</h3><strong>'+size+' · '+price+'</strong><p>'+delivery+'</p>'+order('Здравствуйте! Хочу заказать: '+name+', '+size+' за '+price+'.'))
 }
})
for(const event of ['wheel','touchstart','keydown'])addEventListener(event,()=>journey=null,{passive:true})
dialog.addEventListener('toggle',()=>document.body.style.overflow=dialog.open?'hidden':'')
const canvas=$('canvas'),screen=canvas.getContext('2d',{alpha:false})
const layer=document.createElement('canvas'),buffer=layer.getContext('2d',{alpha:false})
let ctx=screen
const frames=scenes.map(()=>new Image())
let W,H,mobile,dirty=true,position=scrollY,last=0,live=false
function resize(){
 W=innerWidth;H=innerHeight;mobile=W<=820||W<H
 const d=Math.min(devicePixelRatio,1.5)
 canvas.width=layer.width=W*d;canvas.height=layer.height=H*d;screen.setTransform(d,0,0,d,0,0);buffer.setTransform(d,0,0,d,0,0);dirty=true
}
resize();addEventListener('resize',resize)
const clamp=x=>Math.min(1,Math.max(0,x))
function smooth(a,b,v){let x=clamp((v-a)/(b-a));return x*x*(3-2*x)}
const mix=(a,b,t)=>a+(b-a)*t
const sin=Math.sin
function veil(x,y,w,h,vertical,colors){
 const g=ctx.createLinearGradient(x,y,x+(vertical?0:w),y+(vertical?h:0))
 colors.forEach(([p,c])=>g.addColorStop(p,c));ctx.fillStyle=g;ctx.fillRect(x,y,w,h)
}
// Move narrow bands of the honey at different speeds, keeping the spoon and knife still.
function liquid(im,i,t){
 const [x,y,end,r]=i===1?[.605,.566,1,.041]:[.634,.49,.763,.019]
 for(let j=Math.floor(y*941);j<end*941-2;j+=3){
 const f=(j/941-y)/(end-y),amp=sin(Math.PI*f)
 const u=x*1672,base=r*1672
 const dx=amp*(2*sin(t*4-f*8)+sin(t*3-f*16))
 const dr=amp*base*.094*sin(t*5-11*f)
 ctx.drawImage(im,u-base,j,base*2,3,u-base+dx-dr,j,base*2+2*dr,3.3)
 }
 if(i===2){
 for(let k=0;k<3;k++){
 const p=(t*.48+k/3)%1
 ctx.strokeStyle='rgba(255,230,151,'+.55*(1-p)+')';ctx.lineWidth=2.7*(1-p)
 ctx.beginPath();ctx.ellipse(1060,730,18+p*272,4+p*45,0,0,Math.PI*2);ctx.stroke()
 }
 }
}
function picture(i,t,zoom,dy,alpha){
 const im=frames[i];if(!im.naturalWidth||alpha<=0)return
 let h=mobile?Math.max(H*(i===3?.5:.605),W*.65):H
 let w=mobile?h*1672/941:Math.max(W,i===0?W:H*1.52)
 const focus=mobile?[.49,.62,.635,.493][i]:.5
 let x=W/2-w*zoom*focus,y=H-h*(1+zoom)/2+dy
 w*=zoom;h*=zoom
 const composite=mobile&&alpha<1
 if(composite){
 ctx=buffer;ctx.fillStyle='#f8e9d8';ctx.fillRect(0,0,W,H)
 }
 if(mobile)y=Math.max(y,H-h)
 ctx.save();ctx.globalAlpha=composite?1:alpha
 if(i===0&&!mobile){
 // Keep the trunk between the title halves on wide screens.
 const l=w*.333,m=w-2*l
 ctx.drawImage(im,0,0,436,941,x,y,l+1,h)
 ctx.drawImage(im,436,0,748,941,x+l,y,m+1,h)
 ctx.drawImage(im,1184,0,488,941,x+l+m,y,l,h)
 veil(x,y,w,h,false,[[0,'#fff2e1ed'],[.29,'#fff2e163'],[.333,'#fff2e100'],[.67,'#fff2e100'],[.75,'#fff2e142'],[1,'#fff2e1aa']])
 }else{
 ctx.translate(x,y);ctx.scale(w/1672,h/941)
 ctx.drawImage(im,0,0,1672,941)
 if(!reduced&&(i===1||i===2)&&alpha===1)liquid(im,i,t)
 ctx.scale(1672/w,941/h);ctx.translate(-x,-y)
 }
 if(mobile)veil(0,y-1,W,h*.285,true,[[0,'#f8e9d8'],[.24,'#f8e9d8da'],[1,'#f8e9d800']])
 if(i===0&&!reduced){
 for(let k=0;k<52;k++){
 let px=(k*1237.6+sin(t*.72+k)*36)%W,py=H-((k*113.7+t*(10+k%15))%h)
 ctx.fillStyle='rgba(255,235,165,'+(.35+.32*sin(k+t*1.6))+')'
 ctx.beginPath();ctx.arc(px,py,k%3+1,0,Math.PI*2);ctx.fill()
 }
 // Flying bees sampled from the original forest photograph.
 ctx.globalCompositeOperation='darken'
 for(let k=0;k<3;k++){
 const a=t*.78+k*3,side=k===1?-1:1
 ctx.save();ctx.translate(W*(.5-side*(mobile?.35:.185))+sin(a)*W*.05,H*(mobile?.68+k*.105:.16+.32*k)+sin(a*2.7)*29+sin(a*6)*4)
 ctx.rotate(.3*sin(a*4));ctx.scale(side,1)
 const s=mobile?31:W*.027
 ctx.drawImage(im,391,279,61,51,-s/2,-s*.42,s,s*.84);ctx.restore()
 }
 }
 ctx.restore()
 if(composite){
 ctx=screen;ctx.globalAlpha=alpha;ctx.drawImage(layer,0,0,W,H);ctx.globalAlpha=1
 }
}
const echo=$('.echo'), progress=$('.progress')
function place(el,y,opacity,blur=0){
 el.style.transform='translate3d(0,'+y+'px,0)'
 el.style.opacity=opacity
 el.style.filter=blur&&!reduced?'blur('+blur+'px)':'none'
 el.inert=opacity<.48
}
function draw(time){
 requestAnimationFrame(draw)
 const dt=Math.min(64,time-last)
 if(journey){
 const f=clamp((time-journey.start)/1450)
 scrollTo(0,mix(journey.from,journey.to,smooth(0,1,f)))
 if(f===1)journey=null
 }
 if(!dirty&&Math.abs(scrollY-position)<.2&&(reduced||position>=3*H-1))return
 if(dt<30&&!dirty&&Math.abs(scrollY-position)<.2)return
 last=time;dirty=false
 position=reduced?scrollY:mix(position,scrollY,1-Math.exp(-dt/63))
 if(Math.abs(position-scrollY)<.3)position=scrollY
 const p=position/H,t=reduced?0:time/1000
 const open=smooth(0,.68,p),cut=smooth(.69,1.2,p),drop=smooth(1.78,2.21,p),shop=smooth(2.49,2.9,p)
 ctx.fillStyle='#f8e9d8';ctx.fillRect(0,0,W,H)
 if(cut<1)picture(0,t,1.01+.005*sin(t)+open*.14+cut*.54,-cut*.25*H,1)
 if(cut&&drop<1)picture(1,t,1.012+(1-cut)*.24+drop*.5+.008*sin(t),((1-cut)*.11-drop*.23)*H,cut)
 if(drop&&shop<1)picture(2,t,1.01+(1-drop)*.22+.007*sin(t),H*(1-drop)*.11,drop)
 if(shop)picture(3,t,1+(1-shop)*.05,0,shop)
 canvas.style.filter=!reduced&&shop>0&&shop<1?'blur('+sin(shop*Math.PI)*9+'px)':'none'
 const fade=smooth(.05,.4,p)
 place(scenes[0],-fade*.22*H,1-fade,fade*9)
 place(echo,H*(.46*(1-smooth(.16,.59,p))-cut*.5),smooth(.2,.48,p)*(1-smooth(.61,1.04,p)))
 place(scenes[1],(1.45-p)*H,smooth(.83,1.28,p)*(1-smooth(1.52,1.98,p)))
 place(scenes[2],(2.45-p)*H,smooth(1.94,2.35,p)*(1-shop),shop*8)
 place(scenes[3],0,shop)
 live=p>2.75||live&&p>2.63
 scenes[3].classList.toggle('live',live);scenes[3].inert=!live
 progress.hidden=p>2.52;progress.style.visibility=p>2.52?'hidden':''
 progress.style.setProperty('--fill',25+25*stops.filter(x=>x<p-.05).length+'%')
 progress.classList.toggle('light',p>1)
 $('header').classList.toggle('contrast',p>.72&&p<2.76)
}
frames.forEach((im,i)=>im.onload=()=>{dirty=true;if(i===0)frames.slice(1).forEach((f,j)=>f.src='assets/'+(j+1)+'.webp')})
frames[0].src='assets/0.webp'
requestAnimationFrame(draw)
if(!reduced)all('.hero .crumb,.hero h1,.hero p,.hero .actions').forEach((el,i)=>el.animate([{opacity:0,translate:'0 28px'},{opacity:1,translate:'0'}],{duration:850,delay:80+i*85,easing:'cubic-bezier(.22,.61,.36,1)',fill:'backwards'}))
