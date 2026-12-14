'use strict'
;(() => {
  const {World,levels,DT}=Groza
  const $=id=>document.getElementById(id)
  const icon=id=>'<svg aria-hidden="true"><use href="#'+id+'"/></svg>'
  const colors=['#ffc53d','#b9dcff','#43d6a2','#ff6a55']
  const advice=[
    'Два прыжка подряд помогут добраться до ядер над пропастью.',
    'Удерживай молнию у синего кольца. До другой стороны можно долететь без прыжка.',
    'Заряжай генераторы у края. Как только появился мост, по нему можно бежать.',
    'Уходи из красной зоны и перепрыгивай огненные шары. Следи за подсказкой над ареной.'
  ]
  const storageKey='neovida.groza.v1'
  const read=()=>{try{return JSON.parse(localStorage.getItem(storageKey))||{}}catch{return {}}}
  const saved=read()
  let unlocked=Number.isInteger(saved.unlocked)?Groza.clamp(saved.unlocked,0,4):0
  const records=levels.map((_,i)=>Number(saved.scores?.[i])||0)
  const music=new Score()
  music.muted=!!saved.muted
  const store=()=>{try{localStorage.setItem(storageKey,JSON.stringify({unlocked,scores:records,muted:music.muted}))}catch{}}
  const art={}, loading={}
  function load(name) {
    if (loading[name]) return loading[name]
    return loading[name]=new Promise((resolve,reject)=>{
      const img=new Image()
      img.onload=()=>{art[name]=img;resolve()}
      img.onerror=()=>{delete loading[name];reject(new Error(name))}
      img.src='assets/'+name+'.webp'
    })
  }
  const pack=i=>['hero','roof','city'+i,...(i===3?['storm']:['relay','drone'])]
  const prepare=i=>Promise.all(pack(i).map(load))
  const stage=new Stage($('scene'),art)
  const controls=[...document.querySelectorAll('[data-key]')]
  const keys={KeyA:'left',ArrowLeft:'left',ArrowRight:'right',KeyD:'right',KeyW:'jump',ArrowUp:'jump',Space:'jump',KeyF:'bolt',KeyX:'bolt',ShiftLeft:'dash',ShiftRight:'dash',KeyZ:'dash'}
  let mode='menu',world,previous=0,balance=0,active=0,tip='',hearts='',timeAfter=0
  let notice='',until=0,attempt=0
  const held=new Map(),taps=new Set()
  // Jump and dash are edges. Preserve taps even if two presses arrive
  // between animation frames, with a released physics tick between them.
  const queued={jump:0,dash:0}
  const lastPulse={jump:false,dash:false}
  function pulse(key) {
    const next=queued[key]>0 && !lastPulse[key]
    if(next) queued[key]--
    lastPulse[key]=next
    return next
  }
  function glow() {
    const values=[...held.values()]
    for (const b of controls) b.classList.toggle('on',values.includes(b.dataset.key))
  }
  function press(id,key) {
    held.set(id,key)
    if (key==='jump'||key==='dash') queued[key]=Math.min(2,queued[key]+1)
    else taps.add(key)
    glow()
  }
  function release(id) { if(held.delete(id)) glow() }
  function resetInput() {
    held.clear();taps.clear();glow()
    queued.jump=queued.dash=0
    lastPulse.jump=lastPulse.dash=false
    balance=0;previous=0
  }
  function setMode(next) {
    resetInput()
    mode=next
    const showMenu=mode==='menu'|| (mode==='help' && !$('menu').hidden)
    $('menu').hidden=!showMenu
    $('menu').inert=mode!=='menu'
    $('game').hidden=showMenu
    $('game').inert=mode!=='play'
    $('hud').hidden=!['play','finish'].includes(mode)
    $('tools').hidden=!['menu','play'].includes(mode)
    $('stop').hidden=mode!=='play'
    $('max').hidden=mode!=='menu'||!document.documentElement.requestFullscreen||!document.fullscreenEnabled
    $('veil').hidden=['play','menu','finish'].includes(mode)
    $('veil').classList.toggle('win',mode==='win')
  }
  function modal(state,tag,title,html,options) {
    setMode(state)
    $('label').textContent=tag
    $('heading').textContent=title
    $('body').innerHTML=html
    const buttons=options.map(([label,action,symbol],i)=>{
      const el=document.createElement('button')
      el.innerHTML=(symbol?icon(symbol):'')+label
      if(!i) el.className='primary'
      el.onclick=action
      return el
    })
    $('choices').replaceChildren(...buttons)
    $('veil').scrollTop=0
    buttons[0]?.focus({preventScroll:true})
  }
  function menu() {
    ++attempt
    setMode('menu')
    $('start').querySelector('span').textContent=unlocked===0?'Играть':unlocked===4?'Сначала':'Продолжить'
    $('districts').replaceChildren(...levels.map((row,i)=>{
      const b=document.createElement('button')
      b.disabled=i>unlocked
      b.style.setProperty('--color',colors[i])
      b.innerHTML='<b>0'+(i+1)+'</b>'+row.name+icon(i>unlocked?'lock':i<unlocked?'check':'right')
      b.title=i>unlocked?'Сначала пройди предыдущий район':records[i]?'Лучшее время '+records[i].toFixed(1)+' с':row.name
      b.onclick=()=>begin(i)
      return b
    }))
  }
  function help(back) {
    const rows=[
      ['right','Держи стрелку для бега. На клавиатуре подойдут A и D.'],
      ['jump','Дважды нажми кнопку прыжка или пробел, чтобы прыгнуть выше.'],
      ['dash','Рывок или Shift. Пролетай сквозь дронов и красные ловушки.'],
      ['bolt','Держи F или кнопку с молнией. Она бьёт дронов, цепляется за рельсы и включает мосты.']
    ]
    modal('help','Команда Красных','Как играть',rows.map(([k,t])=>'<p class="helpLine">'+icon(k)+t+'</p>').join('')+
      '<p>Золотые ядра возвращают жизнь. Пауза на Esc.</p>',[['Понятно',back,'check']])
  }
  function message(text,duration=1) { notice=text;until=world.t+duration }
  function effect(k,x,y,end) {
    stage.effect(k,x,y,end)
    music.effect(k,x,y,end)
    if (k==='core') message('Ядро '+world.collected+' из 3')
    if (k==='switch') message('Мост включён • '+world.nodes.filter(n=>n.roof.live).length+' из 3')
    if (k==='respawn') message('Снова на крыше')
  }
  async function begin(i) {
    const id=++attempt
    music.unlock()
    active=i
    modal('loading','Район 0'+(i+1),levels[i].name,'<p>Заряжаем молнии…</p>',[['В меню',menu]])
    try { await prepare(i) }
    catch {
      if(id===attempt) modal('error','Нет связи','Район не загрузился','Проверь интернет и попробуй снова.',[['Повторить',()=>begin(i)],['В меню',menu]])
      return
    }
    if(id!==attempt) return
    world=new World(i,effect)
    tip=hearts=notice=''
    until=0
    stage.fx=[];stage.shake=0;stage.view()
    $('title').textContent='0'+(i+1)+'  '+world.name
    $('progress').style.setProperty('--accent',colors[i])
    setMode('play')
    if (document.hidden) pause()
    present()
    if(i===3) load('finale').catch(()=>{})
  }
  function pause() {
    modal('pause',levels[active].name,'Пауза',advice[active],[
      ['Продолжить',resume,'play'],['Заново',()=>begin(active),'again'],['В меню',menu],['Управление',()=>help(pause),'help']
    ])
  }
  function resume() { music.unlock();setMode('play') }
  function finish() {
    const win=world.status==='clear'
    if (win) {
      unlocked=Math.max(unlocked,active+1)
      records[active]=Math.min(records[active]||Infinity,world.t)
      store()
    }
    music.effect(world.status)
    setMode('finish')
    timeAfter=win ? .86 : .33
  }
  function result() {
    if (world.status==='lost') {
      modal('lost',world.name,'Ещё попытка?',advice[active],[['Заново',()=>begin(active),'again'],['В меню',menu]])
    } else if (active<3) {
      modal('clear','Район 0'+(active+1)+' пройден',['Крыши сияют','Поезда пошли','Турбины в деле'][active],
        '<p>Ядра '+world.collected+' из 3 · '+world.t.toFixed(1)+' с</p><p>'+advice[active+1]+'</p>',
        [[levels[active+1].name,()=>begin(active+1),'right'],['Заново',()=>begin(active),'again'],['В меню',menu]])
    } else {
      modal('win','Команда Красных','Город снова светится',
        'Свет вернулся в каждый дом!<br>Время боя '+world.t.toFixed(1)+' с.',
        [['Выбрать район',menu],['Ещё бой',()=>begin(3),'again']])
      if (art.finale) stage.victory()
      else load('finale').then(()=>{if(mode==='win') stage.victory()}).catch(()=>{})
    }
  }
  function instruction() {
    const w=world,p=w.p,b=w.boss
    const touch=matchMedia('(any-pointer:coarse)').matches
    if(b) {
      if(b.freeze>0) return 'Щит бури • Подожди'
      if(b.mark) return 'Уйди из красной зоны!'
      return ['','I   Держи молнию','II   Бей молнией в прыжке',w.charge?'III   Сейчас! Бей молнией':'III   Рывок, затем молния'][b.phase]
    }
    if(w.t<until) return notice
    if(p.hook) return 'Держись!'
    const aim=w.target()?.kind
    if(aim==='rail') return touch?'Зажми молнию для зацепа':'Удерживай F для зацепа'
    if(aim==='node') return touch?'Включи мост молнией':'Удерживай F, чтобы включить мост'
    if(aim==='drone') return touch?'Дрон! Зажми молнию':'Дрон! Удерживай F'
    if(w.grates.some(g=>g.x-p.x>-36&&g.x-p.x<256)) return touch?'Рывок сквозь ловушку':'Рывок сквозь ловушку • Shift'
    if(w.end-p.x<480) return 'Добеги до генератора'
    if(!w.level && p.x<290) return touch?'Беги вправо. Прыгай дважды':'Беги на D • Двойной прыжок на пробел'
    if(!w.level && p.x>2950 && p.x<3340) return touch?'Прыгни и сделай рывок':'В прыжке нажми Shift'
    if(!w.level) return 'Собери ядра над крышами'
    return w.level===1?'Ищи синие кольца':'Зажги три генератора'
  }
  function present() {
    stage.draw(world)
    const b=world.boss
    const summary=[world.hp,world.collected,b?.hp].join('/')
    if(hearts!==summary) {
      hearts=summary
      $('life').innerHTML=Array.from({length:3},(_,i)=>'<span class="'+(i>=world.hp?'spent':'')+'">'+icon('heart')+'</span>').join('')
      $('life').setAttribute('aria-label','Жизни '+world.hp)
      $('cores').innerHTML=b?'Буря '+b.hp+'/12':icon('bolt')+world.collected+'/3'
    }
    $('progress').firstChild.style.transform='scaleX('+(b?b.hp/12:Math.min(1,world.p.x/world.end))+')'
    const t=instruction()
    if(tip!==t) { tip=t;$('tip').textContent=t }
    controls[2].classList.toggle('cool',!world.canDash())
    controls[3].classList.toggle('ready',!!world.target() && !world.p.hook && !(b?.freeze>0))
  }
  function frame(ms) {
    if (mode==='play'||mode==='finish') {
      const dt=previous?Math.min(.075,Math.max(0,(ms-previous)/1000)):0
      previous=ms
      if(mode==='play') {
        balance+=dt
        const current={}
        for(const k of held.values()) current[k]=true
        for(const k of taps) current[k]=true
        const wantsBolt=current.bolt
        while(balance>=DT) {
          balance-=DT
          current.bolt=wantsBolt && !(world.boss?.freeze>0)
          current.jump=pulse('jump')
          current.dash=pulse('dash')
          world.step(current)
          taps.clear()
          stage.tick(DT,world.p)
          if(world.status) { finish(); break }
        }
        if(mode==='play') music.music(active)
        present()
      } else {
        stage.tick(dt,world.p)
        stage.draw(world)
        timeAfter-=dt
        if(timeAfter<=0) result()
      }
    }
    requestAnimationFrame(frame)
  }
  for(const b of controls) {
    b.onpointerdown=e=>{
      if(mode!=='play' || e.button!==0) return
      e.preventDefault()
      b.setPointerCapture(e.pointerId)
      press(e.pointerId,b.dataset.key)
    }
    for(const ev of ['pointerup','pointercancel','lostpointercapture']) b.addEventListener(ev,e=>release(e.pointerId))
  }
  $('controls').oncontextmenu=e=>e.preventDefault()
  addEventListener('keydown',e=>{
    if(e.altKey||e.ctrlKey||e.metaKey) return
    if(e.code==='Escape' && !e.repeat) {
      if(mode==='play') pause()
      else if(mode==='pause') resume()
      else if(mode==='help') $('choices').firstChild.click()
      else if(!['menu','finish'].includes(mode)) menu()
    } else if(mode==='play' && keys[e.code]) {
      e.preventDefault()
      if(!e.repeat) press(e.code,keys[e.code])
    } else if(mode==='menu' && (e.code==='Enter'||e.code==='Space') && e.target===document.body && !e.repeat) {
      e.preventDefault();$('start').click()
    }
  })
  addEventListener('keyup',e=>release(e.code))
  function away() { if(mode==='play') pause() }
  addEventListener('blur',away)
  document.addEventListener('visibilitychange',()=>{if(document.hidden) away()})
  addEventListener('resize',()=>{
    stage.view()
    if(mode==='win' && art.finale) stage.victory()
    else if(world && mode!=='menu' && mode!=='loading') stage.draw(world)
  })
  function soundIcon() {
    $('audio').innerHTML=icon(music.muted?'mute':'sound')
    $('audio').setAttribute('aria-label',music.muted?'Включить звук':'Выключить звук')
  }
  $('audio').onclick=()=>{music.toggle();store();soundIcon()}
  $('max').onclick=async()=>{
    try {
      if(document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    } catch { $('max').hidden=true }
  }
  $('stop').onclick=pause
  $('how').onclick=()=>help(menu)
  $('start').onclick=()=>begin(unlocked%4)
  menu()
  soundIcon()
  requestAnimationFrame(frame)
  addEventListener('load',()=>{if(mode==='menu') prepare(unlocked%4).catch(()=>{})})
})()
