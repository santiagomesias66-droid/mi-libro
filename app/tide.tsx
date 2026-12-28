import {useState,useRef,useEffect} from 'react'
import {heat} from './pressure'
import {fx} from './sfx'

type Point={x:number,y:number}
type Orb=Point & {k:number,id:number}
type Props={finish:string,paused:boolean,onScore:(n:number)=>void,onFinish:()=>void}
const palette=['#21c5eb','#fa5488','#ffb820','#7bd46d','#ae80ff','#ff7932']
const origin={x:162,y:402}
const choose=(a:Orb[])=>a[Math.floor(Math.random()*a.length)].k
const dist=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.y-b.y)
const dy=31.18
function slots(row:number,drop:number,parity:number){
 const odd=(row+parity)%2
 return Array.from({length:9-odd},(_,i)=>({x:18+36*i+18*odd,y:18+dy*(drop+row)}))
}
function row(r:number,drop:number,parity:number,stage:number,id:{current:number}){
 let k=0
 return slots(r,drop,parity).map((pt,i)=>{
  if(!i||Math.random()>.32-stage*.04)k=Math.floor(Math.random()*Math.min(6,3+Math.ceil(stage/2)))
  return {...pt,k,id:id.current++}
 })
}
function initial(){
 const id={current:1}
 const a=[0,1,2,3,4].flatMap(r=>row(r,-1,0,0,id))
 return {a,drop:-1,parity:0,left:8,k:choose(a),next:choose(a)}
}
export function connected(seed:Orb[],board:Orb[]){
 const group=new Set(seed)
 for(const p of group)for(const q of board)if(dist(p,q)<37)group.add(q)
 return group
}
export function trace(angle:number,a:Orb[],drop:number,parity:number){
 const path=[origin]
 let x=origin.x,y=origin.y,vx=4*Math.sin(angle)
 const vy=-4*Math.cos(angle)
 while(y>18+drop*31.18){
  x+=vx;y+=vy
  if(x<=18||x>=306){x=Math.max(18,Math.min(306,x));vx*=-1}
  path.push({x,y})
  if(a.some(b=>dist(b,{x,y})<35.96))break
 }
 const dest=Array.from({length:13},(_,r)=>slots(r,drop,parity)).flat().filter(p=>
  !a.some(b=>dist(p,b)<35)&&(p.y===18+drop*31.18||a.some(b=>dist(p,b)<37))
 ).sort((a,b)=>dist(a,{x,y})-dist(b,{x,y}))[0]
 return {path,dest}
}
export function blastGroup(added:Orb,tiles:Orb[],power:number){
 const same=tiles.filter(t=>t.k===added.k)
 if(power===2)return new Set([added,...same.filter(t=>t!==added).sort((a,b)=>dist(a,added)-dist(b,added))])
 if(power===1)return new Set([added,...tiles.filter(t=>t!==added&&dist(added,t)<74).sort((a,b)=>dist(a,added)-dist(b,added))])
 return connected([added],same)
}
export function trail(path:Point[],at:number){
 const end=Math.max(0,Math.min(path.length,at))
 return path.slice(Math.max(0,end-28),end).reverse().filter((_,i)=>i%3===0)
}
export function Tide(p:Props){
 const [board,set]=useState(initial)
 const [angle,aim]=useState(0),[flight,shoot]=useState<ReturnType<typeof trace>|null>(null)
 const [at,move]=useState(0),[popped,burst]=useState<(Orb&{fall:boolean,delay:number})[]>([])
 const [won,win]=useState(false)
 const id=useRef(100),score=useRef(0)
 const streak=useRef(0),charged=useRef(0)
 const usedPower=useRef(0)
 const [impact,hit]=useState<Orb|null>(null)
 const power=charged.current===6?2:charged.current===3?1:0
 const {a,k,next,left,drop,parity}=board
 const line=flight||trace(angle,a,drop,parity)
 const busy=!!flight||!!popped.length||p.paused
 const push=useRef(0),elapsed=useRef(0),ended=useRef(false)
 const danger=a.some(t=>t.y+18>=362)
 const stage=heat(score.current)
 useEffect(()=>{
  if(danger&&!busy&&!ended.current){ended.current=true;p.onFinish()}
 },[busy,danger,p.onFinish])
 useEffect(()=>{
  if((busy&&!won)||p.paused||danger)return
  const timer=setInterval(()=>{
   if(document.hidden)return
   const boost=Math.min(push.current,won?.20:.105)
   push.current-=boost
   const step=(a.length<18?.054:.006+stage*.0018)+boost
   set(prev=>{
    let off=prev.drop+step,flip=prev.parity
    const tiles=prev.a.map(t=>({...t,y:t.y+step*dy}))
    if(off>=0){
     off--;flip=1-flip
     tiles.unshift(...row(0,off,flip,stage,id))
    }
    return {...prev,a:tiles,drop:off,parity:flip}
   })
  },66)
  return ()=>clearInterval(timer)
 },[busy,danger,a.length,stage,won,p.paused])
 function fire(r:number){
  if(busy||danger)return
  hit(null);elapsed.current=0;fx('bolitas');move(0);shoot(trace(r,a,drop,parity))
 }
 useEffect(()=>{
  if(!flight||p.paused)return
  let frame=0,start=performance.now()
  function animate(now:number){
   if(!flight)return
   elapsed.current+=Math.max(0,Math.min(42,now-start));start=now
   const pos=Math.floor(elapsed.current*.47)
   if(pos<flight.path.length){move(pos);frame=requestAnimationFrame(animate);return}
   shoot(null);move(0)
   if(!flight.dest){p.onFinish();return}
   const added={...flight.dest,k,id:id.current++}
   const tiles=[...a,added]
   usedPower.current=power;hit(added)
   const group=blastGroup(added,tiles,power)
   let rest=tiles
   const match=group.size>=3||!!power
   streak.current=match?streak.current+1:0
   if(power===2)charged.current=0
   else if(match)charged.current++
   if(match){
    rest=tiles.filter(t=>!group.has(t))
    const fixed=connected(rest.filter(t=>t.y<=19+drop*31.18),rest)
    rest=rest.filter(t=>fixed.has(t))
    const gap=Math.max(10,Math.min(59,590/group.size))
    const gone=[...[...group].map((t,i)=>({...t,delay:Math.round(i*gap),fall:false})),
     ...tiles.filter(t=>!fixed.has(t)&&!group.has(t)).map((t,i)=>({...t,delay:Math.round(group.size*gap)+i*8,fall:true}))]
    burst(gone)
    score.current+=group.size*3+(gone.length-group.size)*5+(rest.length?0:35)
    p.onScore(score.current)
    if(!rest.length){
     win(true)
     const incoming=[0,1,2].flatMap(r=>row(r,-3,0,heat(score.current),id))
     set({a:incoming,drop:-3,parity:0,left:8-stage,k:choose(incoming),next:choose(incoming)})
     push.current=2.5
     return
    }
   }else fx('bolitas',1)
   const descend=!match&&left===1
   if(descend)push.current+=.85
   set({...board,a:rest,k:rest.some(t=>t.k===next)?next:choose(rest),next:choose(rest),left:descend?Math.max(3,8-stage):left-Number(!match)})
  }
  frame=requestAnimationFrame(animate)
  return ()=>cancelAnimationFrame(frame)
 },[flight,p.paused])
 useEffect(()=>{
  if(!popped.length||p.paused)return
  const timers=popped.map((t,i)=>window.setTimeout(()=>fx('bolitas',t.fall?1:2+i%8),t.delay))
  timers.push(window.setTimeout(()=>{burst([]);win(false)},Math.max(...popped.map(t=>t.delay+(t.fall?490:275)))))
  return ()=>timers.forEach(n=>clearTimeout(n))
 },[popped,p.paused])
 function direction(e:React.PointerEvent<SVGSVGElement>){
  const r=e.currentTarget.getBoundingClientRect()
  const theta=Math.atan2((e.clientX-r.left)*324/r.width-162,Math.max(35,402-(e.clientY-r.top)*444/r.height))
  return Math.max(-1.16,Math.min(1.16,theta))
 }
 function ball(pt:Point,key:number,col:number,r=17,cls='',delay=0){
  return <g key={key} data-origin={cls==='sea-break'&&delay===0?'yes':undefined} transform={'translate('+pt.x+' '+pt.y+')'}><g className={cls} style={{animationDelay:delay+'ms',animationPlayState:p.paused?'paused':'running'}}>
   {cls==='sea-break'&&Array.from({length:8},(_,i)=><path key={i} d="M0 15V20" transform={'rotate('+i*45+')'} stroke="#fff" strokeWidth="2" strokeLinecap="round"/>)}

   <circle r={r} fill={'url(#orb'+col+')'} stroke="#ffffff90" strokeWidth="1.2"/>
   <path d={'M'+(-.72*r)+' '+(.31*r)+' Q0 '+(1.42*r)+' '+(.81*r)+' '+(.24*r)} fill="none" stroke={palette[col]} strokeWidth="2.1" opacity=".8"/>
   <ellipse cx={r*.47} cy={-r*.46} rx={r*.075} ry={r*.075} fill="#fff" opacity=".8"/>
   <ellipse cx={-r*.31} cy={-r*.48} rx={r*.29} ry={r*.15} transform="rotate(-20)" fill="#fff" opacity=".83"/>
  </g></g>
 }
 return <div className="gm-game" data-chain={streak.current}>
  <div className="gm-hud"><b style={{color:left<3?'#ffad91':'white'}}>↓ {left}</b><b className="charge54">{power===2?'✺':power===1?'✹':'✧'} {charged.current%3===0&&power?3:charged.current%3}/3</b><button className="gm-ghost" onClick={p.onFinish}>{p.finish}</button></div>
  <svg className="tide" tabIndex={0} viewBox="0 0 324 444"
   onKeyDown={e=>{
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();aim(Math.max(-1.16,Math.min(1.16,angle+(e.key==='ArrowLeft'?-.045:.045))))}
    if(e.key===' '||e.key==='Enter'){e.preventDefault();fire(angle)}
   }}
   onPointerDown={e=>{if(e.isPrimary&&!busy){e.currentTarget.setPointerCapture(e.pointerId);aim(direction(e))}}}
   onPointerMove={e=>{if(!busy&&e.isPrimary)aim(direction(e))}}
   onPointerUp={e=>{if(e.isPrimary&&e.currentTarget.hasPointerCapture(e.pointerId))fire(direction(e))}}>
   <defs>{palette.map((c,i)=><radialGradient id={'orb'+i} key={i} cx=".32" cy=".24" r=".81">
    <stop stopColor="#fff" stopOpacity=".95"/><stop offset=".28" stopColor={c}/><stop offset=".6" stopColor={c}/><stop offset="1" stopColor="#192559"/>
   </radialGradient>)}</defs>

   <path d="M0 362H324" stroke="#ffa8a8" strokeDasharray="5 6"/>
   {!flight&&line.path.filter((_,i)=>i%4===0).map((t,i)=><circle key={i} cx={t.x} cy={t.y} r="2.4" fill="white" opacity=".6"/>)}
   {a.map(t=>ball(t,t.id,t.k,17,impact&&dist(t,impact)<39?'jelly54':''))}
   {impact&&<circle key={'hit'+impact.id} className={'ripple54 pulse54-'+usedPower.current} cx={impact.x} cy={impact.y} r="19" stroke={palette[impact.k]} strokeWidth="2" fill="none"/>}
   {flight&&trail(flight.path,at).map((pt,i)=><circle key={i} cx={pt.x} cy={pt.y} r={10-i*.88} fill={palette[k]} opacity={.56-i*.05}/>)}
   {popped.map(t=>ball(t,t.id,t.k,17,t.fall?'sea-fall':'sea-break',t.delay))}
   <circle cx="162" cy="402" r="28" fill="#080e3355" stroke="#fff5" strokeWidth="2"/>
   {ball(flight?.path[at]||origin,-1,k)}
   {!!power&&!popped.length&&<g transform={'translate('+(flight?.path[at]?.x??162)+' '+(flight?.path[at]?.y??402)+')'}>
    <circle r="20" stroke={power===1?'#ffda60':'#fca2ff'} strokeWidth="3" fill="none" strokeDasharray="5 3" className="spin54"/>
    <text textAnchor="middle" y="7" fontSize="22" stroke="#180b45" strokeWidth=".7" fill="#fff">{power===1?'✹':'✺'}</text>
   </g>}
   {ball({x:239,y:402},-2,next,13)}
   <text x="209" y="407" fill="#fff">›</text>

  </svg>
 </div>
}
