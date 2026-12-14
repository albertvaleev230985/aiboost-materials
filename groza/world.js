'use strict'
// Logical coordinates in pixels, time in seconds. Feet are the player origin.
const Groza = (() => {
  const DT = 1/120
  const clamp = (x,a,b) => Math.min(b,Math.max(a,x))
  const levels = [
    {name:'Крыши',
     roofs:[[0,470,420],[585,360,382],[1100,410,421],[1690,350,380],[2250,260,420],
       [2650,430,354],[3350,350,396],[3870,380,360],[4400,450,412]],
     drones:[[820,320],[1940,320],[2910,293],[3470,267],[4000,288]],
     grates:[[1290,421],[3640,396]],
     cores:[[1035,250],[2580,215],[3760,216]]},
    {name:'Магистраль',
     roofs:[[0,465,420],[1110,430,370],[1720,340,420],[2700,340,356],[3190,325,400],
       [3670,310,367],[4640,350,397],[5180,485,420]],
     rails:[[0,1],[2,3],[5,6]],
     drones:[[1360,300],[1890,347],[2880,295],[3370,325],[4900,300],[5370,350]],
     grates:[[3810,367]],cores:[[1630,205],[3115,212],[5080,238]]},
    {name:'Электростанция',
     roofs:[[0,395,418],[545,355,374],[900,540,374,1],[1440,390,374],[2010,370,415],
       [2380,550,415,2],[2930,345,415],[3450,355,346],[3940,340,402],[4280,555,402,3],
       [4835,420,402],[5450,470,348]],
     drones:[[700,310],[1650,307],[2780,340],[3150,350],[3660,280],[4520,328],[5100,330]],
     grates:[[1170,374],[2580,415],[4640,402],[5020,402]],
     cores:[[1925,221],[3370,207],[5340,195]]},
    {name:'Сердце бури',roofs:[[0,620,420]]}
  ]

  class World {
    constructor(level, emit=()=>{}) {
      const layout = levels[level]
      this.level=level
      this.name=layout.name
      this.emit=emit
      this.t=0
      this.hp=3
      this.collected=0
      this.status=''
      this.prev={}
      this.roofs=layout.roofs.map(([x,w,y,bridge])=>({x,w,y,bridge,live:!bridge}))
      this.end=this.roofs.at(-1).x+this.roofs.at(-1).w-95
      this.rails=(layout.rails||[]).map(([a,b])=>{
        const left=this.roofs[a], right=this.roofs[b]
        return {x:left.x+left.w+210, y:Math.min(left.y,right.y)-214,
                to:right.x+65, floor:right.y}
      })
      this.nodes=this.roofs.filter(r=>r.bridge).map(roof=>({x:roof.x-74,y:roof.y-48,roof}))
      this.drones=(layout.drones||[]).map(([x,y])=>({x,y,base:y}))
      this.grates=(layout.grates||[]).map(([x,y])=>({x,y}))
      this.cores=(layout.cores||[]).map(([x,y])=>({x,y}))
      this.check={x:106,y:this.roofs[0].y}
      this.boss=level===3 ? {hp:12,phase:1,x:435,y:198,wait:.9,freeze:0,count:0,mark:null} : null
      this.shots=[]
      this.inv=0
      this.reset()
    }
    reset() {
      this.p={...this.check,vx:0,vy:0,face:1,ground:true,jumps:0,airDash:false,
              dash:0,hook:null,run:0,land:0,cast:0}
      this.coyote=.1
      this.buffer=this.cool=this.reload=this.charge=0
    }
    canDash() {
      return !this.p.hook && this.cool<=0 && !this.p.airDash
    }
    hurt(fall=false) {
      if (this.status || (!fall && (this.inv>0 || this.p.dash || this.p.hook))) return
      this.emit('hurt',this.p.x,this.p.y-50)
      if (--this.hp<=0) {
        this.status='lost'
        return
      }
      this.inv=1.65
      if (fall) {
        this.reset()
        this.emit('respawn',this.p.x,this.p.y)
      }
    }
    target() {
      const p=this.p
      if (this.boss) return {kind:'boss',at:this.boss}
      const rail=this.rails.find(r=>r.x-p.x<=400 && r.x-p.x>=-100 && p.y<520)
      if (rail) return {kind:'rail',at:rail}
      const node=this.nodes.find(n=>!n.roof.live && Math.abs(n.x-p.x)<236 && Math.abs(n.y-p.y)<285)
      if (node) return {kind:'node',at:node}
      let nearest=null,dist=380
      for(const d of this.drones) {
        const a=Math.hypot(d.x-p.x,d.y-p.y+44)
        if (!d.dead && a<dist && (d.x-p.x)*p.face>-75) { nearest=d; dist=a }
      }
      return nearest ? {kind:'drone',at:nearest} : null
    }
    hitBoss() {
      const b=this.boss
      if (b.freeze>0) return
      if ((b.phase===2 && this.p.ground) || (b.phase===3 && !this.charge)) {
        this.emit('shield',b.x,b.y)
        return
      }
      b.hp--
      this.emit('hit',b.x,b.y)
      if (!b.hp) { this.status='clear'; return }
      if (b.hp%4===0) {
        b.phase++
        b.freeze=1.1
        b.wait=.67
        b.mark=null
        this.shots.length=0
        this.charge=0
        this.emit('phase',b.x,b.y)
      }
    }
    fire() {
      const p=this.p, aim=this.target()
      this.reload=aim?.kind==='boss' ? .82 : .26
      if (aim?.kind==='rail') {
        p.hook={x:p.x,y:p.y,t:0,rail:aim.at}
        p.dash=0
        p.face=1
        p.ground=false
        p.vx=p.vy=p.cast=0
        this.emit('hook',p.x,p.y-52,aim.at)
        return
      }
      const at=aim?.at || {x:p.x+p.face*195,y:p.y-54}
      if (!p.dash) p.face=at.x>=p.x?1:-1
      p.cast=.18
      this.emit('bolt',p.x+p.face*36,p.y-56,{x:at.x,y:at.y})
      switch(aim?.kind) {
        case 'boss': this.hitBoss(); break
        case 'node':
          at.roof.live=true
          this.emit('switch',at.x,at.y)
          break
        case 'drone':
          at.dead=true
          this.emit('hit',at.x,at.y)
          break
      }
    }
    updateBoss() {
      const b=this.boss
      b.x=320+165*Math.cos(this.t*(.59+b.phase*.11))
      b.y=191+Math.sin(this.t*2.35)*30
      if (b.freeze>0) { b.freeze-=DT; return }
      b.wait-=DT
      if (b.wait<=0) {
        b.mark={x:this.p.x,t:.86,wide:b.phase===3}
        this.emit('warn',b.mark.x,420)
        b.wait=2.85-b.phase*.36
        if (++b.count%2===0 || b.phase>1) {
          const left=this.p.x<310
          this.shots.push({x:left?640:-20,y:395,vx:(left?-1:1)*(172+b.phase*26)})
        }
      }
      if (b.mark) {
        const m=b.mark
        m.t-=DT
        if (m.t<=0) {
          this.emit('strike',m.x,420)
          if (Math.abs(this.p.x-m.x)<(m.wide?70:47)) this.hurt()
          b.mark=null
        }
      }
      for(const s of this.shots) {
        s.x+=DT*s.vx
        if (this.p.y>376 && Math.abs(s.x-this.p.x)<32) this.hurt()
      }
      this.shots=this.shots.filter(s=>s.x>-25 && s.x<645)
    }
    pull() {
      const p=this.p, h=p.hook, r=h.rail
      h.t=Math.min(1,h.t+DT/.91)
      const u=h.t, v=1-u
      // Arc to the far end of the rail, anchored in world coordinates.
      p.x=h.x*v*v+2*r.x*u*v+r.to*u*u
      p.y=h.y*v*v+2*(r.y-92)*u*v+r.floor*u*u
      if (u===1) {
        p.hook=null
        p.airDash=false
        p.ground=true
        p.land=.1
        p.jumps=0
        this.check={x:p.x,y:p.y}
        this.emit('land',p.x,p.y)
      }
    }
    move(axis,dash) {
      const p=this.p
      this.coyote=p.ground ? .105 : Math.max(0,this.coyote-DT)
      if (axis && !p.dash) p.face=axis
      if (this.buffer>0 && !p.dash && (this.coyote || p.jumps<2)) {
        p.jumps=this.coyote?1:2
        p.ground=false
        p.vy=p.jumps===1?-575:-545
        this.buffer=this.coyote=p.land=0
        this.emit('jump',p.x,p.y,p.jumps)
      }
      if (dash && this.canDash()) {
        p.dash=.166
        p.vy=0
        p.airDash=!p.ground
        this.cool=.84
        this.charge=1.42
        this.emit('dash',p.x,p.y-40)
      }
      if (p.dash) {
        p.vx=1030*p.face
      } else {
        const a=(p.ground?2850:2020)*DT
        p.vx=clamp(p.vx,-340,340)
        p.vx+=clamp(axis*310-p.vx,-a,a)
        p.vy+=1590*DT
      }
      // A live circuit is mandatory. A long jump must never strand a player
      // beyond an inactive bridge and move their checkpoint past its switch.
      const closed=this.nodes.find(n=>!n.roof.live)
      const limit=closed ? closed.roof.x-12 : this.boss ? 595 : this.end+45
      p.x=clamp(p.x+DT*p.vx,25,limit)
      p.run+=Math.abs(p.vx)*DT
      const oldY=p.y, wasGround=p.ground
      p.y+=p.vy*DT
      p.ground=false
      if (p.vy>=0) for(const r of this.roofs) {
        if (!r.live || p.x<r.x-10 || p.x>r.x+r.w+10 || oldY>r.y+.01 || p.y<r.y) continue
        p.y=r.y
        p.vy=p.jumps=0
        p.ground=true
        p.airDash=false
        if (!wasGround) {
          this.emit('land',p.x,p.y)
          p.land=.088
        }
        if (!r.bridge && !this.boss && r.x+60>this.check.x) {
          this.check={x:r.x+60,y:r.y}
          this.emit('save',p.x,p.y)
        }
        break
      }
      if (!p.ground && p.dash) p.airDash=true
      if (p.y>604) this.hurt(true)
    }
    step(input={}) {
      if (this.status) return
      this.t+=DT
      const p=this.p
      for(const k of ['cool','reload','charge','inv','buffer']) this[k]=Math.max(0,this[k]-DT)
      for(const k of ['dash','cast','land']) p[k]=Math.max(0,p[k]-DT)
      for(const d of this.drones) d.y=d.base+Math.sin(this.t*3+d.x)*26
      if (input.jump && !this.prev.jump) this.buffer=.12
      const dash=input.dash && !this.prev.dash
      this.prev={jump:input.jump,dash:input.dash}
      if (input.bolt && !this.reload && !p.hook) this.fire()
      if (this.status) return
      if (p.hook) { this.pull(); return }
      this.move(Number(!!input.right)-Number(!!input.left),dash)
      if (this.status || p!==this.p) return
      if (this.boss) { this.updateBoss(); return }
      for(const d of this.drones) {
        if (!d.dead && Math.hypot(p.x-d.x,p.y-42-d.y)<52) {
          if (p.dash) { d.dead=true; this.emit('hit',d.x,d.y) }
          else this.hurt()
        }
      }
      for(const g of this.grates) {
        if (p.y>g.y-25 && p.y<=g.y+4 && Math.abs(p.x-g.x)<41) this.hurt()
      }
      if (this.status) return
      for(const c of this.cores) {
        if (!c.got && Math.hypot(c.x-p.x,c.y-p.y+45)<62) {
          c.got=true
          this.collected++
          this.hp=Math.min(3,this.hp+1)
          this.emit('core',c.x,c.y)
        }
      }
      if (p.x>=this.end-15 && p.ground && this.nodes.every(n=>n.roof.live)) this.status='clear'
    }
  }
  return {World,DT,levels,clamp}
})()
if (typeof module!=='undefined') module.exports=Groza
