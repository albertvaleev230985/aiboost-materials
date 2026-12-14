'use strict'
class Stage {
  constructor(canvas, art) {
    this.canvas=canvas
    this.c=canvas.getContext('2d',{alpha:false})
    this.art=art
    this.quiet=matchMedia('(prefers-reduced-motion: reduce)').matches
    this.fx=[]
    this.shake=0
    this.view()
  }
  view() {
    const {canvas}=this
    const scale=Math.min(2,devicePixelRatio||1,Math.sqrt(2350000/(innerWidth*innerHeight)))
    canvas.width=Math.round(innerWidth*scale)
    canvas.height=Math.round(innerHeight*scale)
    const aspect=canvas.width/canvas.height
    this.W=Groza.clamp(aspect*650,620,1900)
    this.H=this.W/aspect
    this.scale=canvas.width/this.W
    this.floor=this.H*(aspect<1 ? .675 : aspect>1.92 ? .78 : .735)
  }
  effect(k,x,y,end) {
    const arc=['bolt','strike'].includes(k)
    const tint=({hurt:'#ff6951',core:'#ffc53d',hit:'#ffad29',switch:'#a2ffbd',jump:'#fff6e8',land:'#fff6e8',phase:'#ff9943'})[k]||'#7deaff'
    if (arc) this.fx.push({x,y,end,k,ttl:.17,lifetime:.17})
    if (['hurt','hit','strike','phase','dash'].includes(k) && !this.quiet) this.shake=k==='phase'?12:5
    if (!['jump','land','core','switch','hit','dash','hurt','phase','strike'].includes(k)) return
    const count=['jump','land'].includes(k)?7:k==='phase'?44:17
    for(let i=0;i<count;i++) {
      const life=.18+Math.random()*.38
      this.fx.push({k:'dust',x,y,vx:(Math.random()-.5)*425,vy:-Math.random()*245,
                    ttl:life,lifetime:life,tint,r:2+Math.random()*5})
    }
  }
  tick(dt,p) {
    this.shake=Math.max(0,this.shake-dt*42)
    if ((p.dash || p.hook) && !this.quiet) {
      this.trail=(this.trail||0)-dt
      if (this.trail<=0) {
        this.fx.push({k:'trail',x:p.x,y:p.y,dir:p.face,frame:p.dash?12:13,ttl:.18,lifetime:.18})
        this.trail=.032
      }
    }
    for (const f of this.fx) {
      f.ttl-=dt
      if (f.k==='dust') { f.x+=f.vx*dt; f.y+=f.vy*dt; f.vy+=740*dt }
    }
    this.fx=this.fx.filter(f=>f.ttl>0)
  }
  backdrop(img,xFraction=.5,focus=.5) {
    const r=Math.max(this.W/img.width,this.H/img.height)*1.02
    this.c.drawImage(img,(this.W-img.width*r)*xFraction,(this.H-img.height*r)*focus,img.width*r,img.height*r)
  }
  victory() {
    const c=this.c
    c.setTransform(this.scale,0,0,this.scale,0,0)
    c.fillStyle='#ffeccd'; c.fillRect(0,0,this.W,this.H)
    if (this.W<=this.H) {
      const bottom=document.querySelector('.modal').getBoundingClientRect().top*this.W/innerWidth
      const img=this.art.finale
      const r=Math.max(this.W/img.width,(bottom+25)/img.height)
      c.drawImage(img,(this.W-img.width*r)*.84,Math.min(0,bottom+25-img.height*r)*.35,img.width*r,img.height*r)
    } else this.backdrop(this.art.finale,.82,.39)
  }
  line(x,y,a,b,color,width) {
    const c=this.c
    c.beginPath();c.moveTo(x,y);c.lineTo(a,b);c.strokeStyle=color;c.lineWidth=width;c.stroke()
  }
  arc(x,y,a,b,orange=false) {
    const c=this.c, n=Math.max(5,Math.round(Math.hypot(a-x,b-y)/15))
    c.beginPath();c.moveTo(x,y)
    for(let i=1;i<n;i++) c.lineTo(x+(a-x)*i/n+(Math.random()-.5)*24,y+(b-y)*i/n+(Math.random()-.5)*25)
    c.lineTo(a,b)
    c.lineCap=c.lineJoin='round'
    c.lineWidth=12;c.strokeStyle=orange?'#fa501c80':'#284bf78a';c.stroke()
    c.lineWidth=7;c.strokeStyle=orange?'#ff8b21':'#3ca4ff';c.stroke()
    c.lineWidth=3.6;c.strokeStyle='#fff';c.stroke()
  }
  disc(x,y,r,fill,border='#17181c',width=3) {
    const c=this.c
    c.beginPath(); c.arc(x,y,r,0,Math.PI*2); c.fillStyle=fill;c.fill()
    if (border) { c.lineWidth=width;c.strokeStyle=border;c.stroke() }
  }
  token(x,y,r,fill) {
    const c=this.c
    this.disc(x,y,r,fill)
    c.save();c.translate(x,y);c.scale(r/20,r/20)
    c.fillStyle='#17181c';c.beginPath()
    c.moveTo(3,-15);c.lineTo(-11,3);c.lineTo(-1,3);c.lineTo(-3,15);c.lineTo(11,-4);c.lineTo(1,-4);c.closePath();c.fill()
    c.restore()
  }
  hero(x,y,dir,frame,size=115) {
    const c=this.c
    c.save();c.translate(x,y);c.scale(dir,1)
    const feet=[.93,.93,.93,.93,.93,.93,.93,.93,.934,.90,.92,.91,.80,.93,.91,.95]
    c.drawImage(this.art.hero,frame%4*200,Math.floor(frame/4)*200,200,200,-size*.5,-size*feet[frame],size,size)
    c.restore()
  }
  platform(r,level) {
    const c=this.c
    if (!r.live) {
      c.setLineDash([12,10]);this.line(r.x,r.y,r.x+r.w,r.y,'#fff6e8aa',5);c.setLineDash([])
      c.fillStyle='#ffd9573b';c.fillRect(r.x,r.y-265,8,265)
      return
    }
    if (!r.bridge && level!==1) {
      c.fillStyle='#132237';c.fillRect(r.x+7,r.y+44,r.w-14,this.H)
      c.fillStyle='#23394c';c.fillRect(r.x+12,r.y+59,r.w-24,24)
      for(let x=r.x+32;x<r.x+r.w-42;x+=46) {
        c.fillStyle='#29465c';c.fillRect(x,r.y+92,25,200)
        for(let i=0;i<5;i++){
          c.fillStyle=(i+Math.floor(x/46))%5===0?'#ab7233':'#0e1c2a'
          c.fillRect(x+4,r.y+98+i*38,17,25)
        }
      }
    }
    const n=Math.ceil(r.w/320)
    for(let i=0;i<n;i++) c.drawImage(this.art.roof,r.x+i*r.w/n-1,r.y-8,r.w/n+2,74)
    if (r.bridge) this.line(r.x,r.y+4,r.x+r.w,r.y+4,'#69ffcf',7)
  }
  boss(w) {
    const c=this.c,b=w.boss,x=b.x,y=b.y
    if (b.mark) {
      const m=b.mark, width=m.wide?140:94
      c.fillStyle='#ff534054'; c.fillRect(m.x-width/2,-this.H,width,this.H+420)
      this.line(m.x,420,m.x,420-120*(1-m.t/.86),'#ff7848',8)
      this.disc(m.x,333,20,'#ff6944')
      c.fillStyle='#17181c';c.font='900 30px Onest';c.textAlign='center';c.fillText('!',m.x,343)
    }
    c.drawImage(this.art.storm,x-129,y-105,219,208)
    const shield=b.freeze>0 || b.phase===2&&w.p.ground || b.phase===3&&!w.charge
    if (shield) this.disc(x,y,42+Math.sin(w.t*6)*4,'#2074b485','#a1eeff',5)
    else this.disc(x,y,29+Math.sin(w.t*9)*4,'#ffed8440','#fff3ba',3)
    for(const s of w.shots) {
      this.disc(s.x,s.y,19,'#ff581e','#622809',4)
      this.disc(s.x,s.y,11,'#ffdd55','#fff1bb')
    }
  }
  draw(w) {
    const c=this.c, p=w.p, T=w.t
    const cam=w.boss?(620-this.W)/2:Groza.clamp(p.x-this.W*.29,-42,w.end+165-this.W)
    const y0=this.floor-420
    c.setTransform(this.scale,0,0,this.scale,0,0)
    const img=this.art['city'+w.level]
    const zoom=w.boss?1:1.16
    c.save();c.scale(zoom,zoom)
    this.backdrop(img,w.boss ? .5 : p.x/w.end,.48)
    c.restore()
    if (w.level===3) {
      for(let j=0;j<68;j++) {
        const xx=(j*337+T*152)%this.W,yy=(j*73+540*T)%this.H
        this.line(xx,yy,xx+5,yy+19,'#d7f0ff66',1.65)
      }
    } else {
      // Foreground silhouettes move faster than the horizon.
      const offset=cam*.54
      for(let i=Math.floor(offset/160)-1;i<(offset+this.W)/160+1;i++) {
        const x=i*160-offset,y=this.floor+Math.sin(i*78)*67+25
        c.fillStyle='#132d47c7'; c.fillRect(x,y,115,this.H)
        c.fillRect(x+44,y-24,45,24)
        c.fillRect(x+59,y-64,5,50)
        c.fillStyle='#e3cb8666'
        for(let k=0;k<4;k++) c.fillRect(x+15+k*24,y+18,11,19)
      }
    }
    c.save()
    c.translate(-cam+this.shake*(Math.random()-.5),y0+this.shake*(Math.random()-.5))
    const seen=(x,wid=100)=>x+wid>=cam && x-100<=cam+this.W
    for(const r of w.roofs) if(seen(r.x,r.w)) this.platform(r,w.level)
    for(const r of w.rails) if(seen(r.x-155,r.to-r.x+245)) {
      const end=r.to-135
      this.line(r.x-90,r.y,end,r.y,'#102133',15)
      this.line(r.x-90,r.y,end,r.y,'#86ddff',6)
      this.disc(end,r.y,13,'#fff')
      for(let i=r.x+64;i<end-8;i+=40){
        this.line(i,r.y-8,i+8,r.y,'#fff',4); this.line(i,r.y+8,i+8,r.y,'#fff',4)
      }
      this.token(r.x,r.y,32,'#b9dcff')
    }
    for(const n of w.nodes) if (seen(n.x)) {
      c.drawImage(this.art.relay,n.x-35,n.y-39,70,88)
      if (!n.roof.live) this.token(n.x,n.y,21,'#ffc53d')
      else this.disc(n.x,n.y,15,'#c6f26b','#fff')
    }
    for(const g of w.grates) if (seen(g.x)) {
      this.line(g.x-39,g.y-3,g.x+39,g.y-3,'#451916',15)
      for(let i=-30;i<=30;i+=15) {
        this.line(g.x+i,g.y-3,g.x+i+4,g.y-25,'#fe4d32',8)
        this.line(g.x+i,g.y-4,g.x+i+4,g.y-21,'#ffe690',3)
      }
    }
    for(const d of w.drones) if (!d.dead && seen(d.x)) c.drawImage(this.art.drone,d.x-40,d.y-36,80,71)
    for(const q of w.cores) if(!q.got && seen(q.x)) {
      const y=q.y+Math.sin(T*3+q.x)*6
      this.disc(q.x,y,28+Math.sin(T*6)*3,'#fff3a05f','#fff6c1',2)
      this.token(q.x,y,20,'#ffcd38')
    }
    if(w.boss) this.boss(w)
    else if (seen(w.end)) {
      const y=w.roofs.at(-1).y
      c.drawImage(this.art.relay,w.end-53,y-125,100,126)
      this.line(w.end-4,y-140,w.end-4,y-189,'#fff',8)
      this.line(w.end-21,y-157,w.end-4,y-140,'#fff',8)
      this.line(w.end+13,y-157,w.end-4,y-140,'#fff',8)
    }
    const target=w.target()
    if(target && !w.boss && !p.hook) {
      const t=target.at
      this.disc(t.x,t.y,44+Math.sin(T*5)*3,'#ffffff0d','#fff',3)
    }
    for(const f of this.fx) {
      c.globalAlpha=Math.min(1,f.ttl/f.lifetime*1.6)
      if(f.k==='trail') {
        c.globalAlpha*=.35
        this.hero(f.x,f.y,f.dir,f.frame)
      }
      if(f.k==='dust') {c.fillStyle=f.tint;c.fillRect(f.x,f.y,f.r,f.r)}
      if(f.k==='bolt') {
        this.arc(p.x+p.face*42,p.y-63,f.end.x,f.end.y)
        if (p.cast && !p.dash) {
          this.arc(p.x-p.face*19,p.y-49,f.end.x,f.end.y)
          this.disc(f.end.x,f.end.y,6,'#fff','#89ceff')
        }
      }
      if(f.k==='strike') this.arc(f.x,f.y,f.x,10-this.H,true)
    }
    c.globalAlpha=1
    if (p.hook) {
      const h=p.hook,r=h.rail
      const anchor=r.x+Math.max(0,h.t-.3)*(r.to-r.x-135)/.7
      this.arc(p.x+29,p.y-98,anchor,r.y)
      this.disc(anchor,r.y,9,'white')
    }
    if(p.ground) {
      c.fillStyle='#0c152899';c.beginPath();c.ellipse(p.x,p.y+1,36,6,0,0,Math.PI*2);c.fill()
    }
    if (p.dash) this.arc(p.x,p.y-43,p.x-155*p.face,p.y-35)
    if (w.inv && Math.floor(T*10)%2) c.globalAlpha=.52
    const frame=w.status==='clear'?15:p.hook?13:p.dash?12:p.cast && (w.boss || Math.abs(p.vx)<20 || p.cast>.13)?14:!p.ground?(p.vy<0?10:11):
      p.land?9:Math.abs(p.vx)>20?Math.floor(p.run/21)%8:8
    this.hero(p.x,p.y,p.face,frame)
    c.restore()
  }
}
