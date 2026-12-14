'use strict'
class Score {
  constructor() {
    this.muted=false
    this.step=0
  }
  unlock() {
    if (this.muted) return
    try {
      if(!this.ctx) {
        this.ctx=new (window.AudioContext||window.webkitAudioContext)()
        this.out=this.ctx.createGain()
        this.out.gain.value=.45
        this.out.connect(this.ctx.destination)
      }
      if(this.ctx.state!=='running') this.ctx.resume().catch(()=>{})
    } catch { this.muted=true }
  }
  toggle() {
    this.muted=!this.muted
    if(this.out) this.out.gain.value=this.muted?0:.45
    this.unlock()
    this.effect('core')
  }
  note(hz,len,vol,kind='sine',delay=0,end=hz) {
    const a=this.ctx
    if (this.muted || a?.state!=='running') return
    const t=a.currentTime+delay, v=a.createGain(), o=a.createOscillator()
    o.type=kind
    o.frequency.setValueAtTime(hz,t)
    o.frequency.exponentialRampToValueAtTime(end,t+len)
    v.gain.setValueAtTime(.0001,t)
    v.gain.exponentialRampToValueAtTime(vol,t+.009)
    v.gain.exponentialRampToValueAtTime(.0001,t+len)
    o.connect(v);v.connect(this.out)
    o.start(t);o.stop(t+len+.01)
  }
  effect(k,x,y,extra) {
    if(k==='jump') this.note(extra===2?435:305,.19,.26,'triangle',0,extra===2?1300:880)
    if(k==='dash'||k==='hook') this.note(155,k==='dash'?.23:.62,.17,'sawtooth',0,1050)
    if(k==='land') this.note(104,.11,.14,'sine',0,44)
    if(k==='bolt') this.note(820,.13,.115,'sawtooth',0,95)
    if(k==='hurt'||k==='strike'||k==='hit') this.note(k==='hurt'?340:154,.38,.24,'triangle',0,30)
    if(k==='shield') this.note(300,.12,.17,'square',0,165)
    if(k==='warn') for(let i=0;i<3;i++) this.note(556,.16,.12,'square',i*.22,520)
    const chime=({core:[780,988,1175],switch:[392,588,784,1175],phase:[117,147,196],
      clear:[392,494,587,784,988,1175,1568],lost:[330,277,247,165]})[k]
    chime?.forEach((f,i)=>this.note(f,.47,.23,'triangle',.092*i))
  }
  music(level) {
    const time=this.ctx?.currentTime
    if (!time || this.muted || time<this.next) return
    const tick=this.step++%64, base=[98,73.42,82.41,65.41][tick>>4]
    const pitch=[12,19,24,26,28,26,24,19,12,16,19,24,31,26,19,16][tick%16]
    this.next=time+60/([115,129,120,146][level]*4)
    if(tick%2===0 || level===3) this.note(base*2**(pitch/12),.29,.061,'triangle')
    if(tick%4===0) {
      this.note(base,.37,.17,'triangle')
      this.note(140,.16,.34,'sine',0,36)
    } else if(tick%4===2) this.note(3100,.055,.022,'square',0,450)
  }
}
