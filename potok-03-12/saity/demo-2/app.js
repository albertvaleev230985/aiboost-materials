const one = s => document.querySelector(s), all = s => [...document.querySelectorAll(s)]
const motion = matchMedia('(prefers-reduced-motion: reduce)')
const head = one('header'), stage = one('.stage'), hero = one('.hero'), product = one('.product')
const burger = one('#burger')
function toggle(open) {
  head.classList.toggle('open', open)
  burger.setAttribute('aria-expanded', open)
  render()
}
burger.onclick = () => toggle(!head.classList.contains('open'))
document.addEventListener('click', e => {
  if(!burger.contains(e.target) && head.classList.contains('open')) toggle(false)
})
document.addEventListener('keydown', e => { if(e.key==='Escape') toggle(false) })
all('a[href^="https"]').forEach(a => {a.target='_blank'; a.rel='noopener'})
hero.onpointermove = e => {
  if (motion.matches || e.pointerType!=='mouse') return
  stage.style.setProperty('--x',(e.clientX/innerWidth-.5)*18+'px')
  stage.style.setProperty('--y',(e.clientY/innerHeight-.5)*18+'px')
}
hero.onpointerleave = () => stage.removeAttribute('style')
let filter = false
all('.controls button').forEach(button => button.onclick = () => {
  filter = !filter
  one('source').srcset = filter?'assets/filter.webp':'assets/small.webp'
  one('picture img').src = filter?'assets/filter.webp':'assets/cup.webp'
  one('picture img').alt = one('.label span').textContent = filter?'Фильтр-кофе':'Капучино'
  product.classList.toggle('filter',filter)
  one('.count').textContent = filter?'02':'01'
  one('.controls').style.setProperty('--offset',filter?'100%':'0%')
  if(!motion.matches) product.animate([{opacity:0,scale:.82},{opacity:1,scale:1}],{duration:480,easing:'ease-out'})
})
const story = one('#story'), scenes = all('.movie article'), titles = all('h1,.pad h2')
const clamp = x => Math.max(0,Math.min(1,x))
function render(){
  head.classList.toggle('solid',scrollY>20||head.classList.contains('open'))
  if(motion.matches) return
  const box = story.getBoundingClientRect()
  const progress = clamp(-box.top/(box.height-one('.movie').offsetHeight))*3
  scenes.forEach((s,i)=>{
    const fade = clamp((progress-i+.35)/.7)
    const blend = fade*fade*(3-2*fade)
    s.style.opacity = i?blend:1
    s.firstElementChild.style.transform='scale('+(1+.14*clamp((progress-i+.35)/1.7))+')'
    s.lastElementChild.style.opacity = (i===2?1:clamp((i+1-progress)*4))*(i===0?1:clamp((progress-i)*4))
    s.lastElementChild.style.transform='translateY('+((i+.5-progress)*5)+'vh)'
  })
  for(const t of titles){
    const r=t.getBoundingClientRect()
    t.style.opacity=clamp((r.bottom-74)/Math.min(r.height,120))*clamp((innerHeight-r.top)/110)
  }
}
let busy=false
function update(){
  if(!busy) requestAnimationFrame(()=>{render();busy=false})
  busy=true
}
addEventListener('scroll',update,{passive:true})
addEventListener('resize',update)
motion.onchange=()=>{
  for(const el of [...titles,...all('.movie article,.movie img,.movie article div'),stage])el.removeAttribute('style')
  render()
}
render()
