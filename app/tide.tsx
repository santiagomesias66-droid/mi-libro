import {useState,useRef,useEffect} from 'react'
import {fx} from './sfx'

type Point={x:number,y:number}
type Orb=Point & {k:number,id:number}
type Props={finish:string,paused:boolean,onScore:(n:number)=>void,onFinish:()=>void}
const palette=['#21c5eb','#fa5488','#ffb820','#7bd46d','#ae80ff']
const origin={x:162,y:402}
const choose=(a:Orb[])=>a[Math.floor(Math.random()*a.length)].k
const dist=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.y-b.y)
function slots(row:number,drop:number){
 return Array.from({length:9-row%2},(_,i)=>({x:18+36*i+18*(row%2),y:18+31.18*(drop+row)}))
}
function initial(lv:number){
 const a:Orb[]=[]
 for(let r=0;r<Math.min(6,3+Math.floor(lv/3));r++){
  for(const pt of slots(r,0)){
   const k=Math.random()<.34&&a.length?a[a.length-1].k:Math.floor(Math.random()*Math.min(5,3+Math.floor(lv/3)))
   a.push({...pt,k,id:a.length})
  }
 }
 return {a,drop:0,left:Math.max(4,8-Math.floor(lv/2)),k:choose(a),next:choose(a)}
}
function connected(seed:Orb[],board:Orb[]){
 const group=new Set(seed)
 for(const p of group)for(const q of board)if(dist(p,q)<37)group.add(q)
 return group
}
function trace(angle:number,a:Orb[],drop:number){
 const path=[origin]
 let x=origin.x,y=origin.y,vx=4*Math.sin(angle)
 const vy=-4*Math.cos(angle)
 while(y>18+drop*31.18){
  x+=vx;y+=vy
  if(x<=18||x>=306){x=Math.max(18,Math.min(306,x));vx*=-1}
  path.push({x,y})
  if(a.some(b=>dist(b,{x,y})<35.96))break
 }
 const dest=Array.from({length:13},(_,r)=>slots(r,drop)).flat().filter(p=>
  !a.some(b=>dist(p,b)<35)&&(p.y===18+drop*31.18||a.some(b=>dist(p,b)<37))
 ).sort((a,b)=>dist(a,{x,y})-dist(b,{x,y}))[0]
 return {path,dest}
}
export function Tide(p:Props){
 const [lv,level]=useState(1),[board,set]=useState(()=>initial(1))
 const [angle,aim]=useState(0),[flight,shoot]=useState<ReturnType<typeof trace>|null>(null)
 const [at,move]=useState(0),[popped,burst]=useState<Orb[]>([])
 const [won,win]=useState(false)
 const id=useRef(100),score=useRef(0)
 const {a,k,next,left,drop}=board
 const line=flight||trace(angle,a,drop)
 const busy=!!flight||!!popped.length||won||p.paused
 function fire(r:number){
  if(busy)return
  fx('bolitas');move(0);shoot(trace(r,a,drop))
 }
 useEffect(()=>{
  if(!flight||p.paused)return
  let frame=0,start=performance.now()
  function animate(now:number){
   if(!flight)return
   const pos=Math.floor((now-start)*.32)
   if(pos<flight.path.length){move(pos);frame=requestAnimationFrame(animate);return}
   shoot(null);move(0)
   if(!flight.dest){p.onFinish();return}
   const added={...flight.dest,k,id:id.current++}
   const tiles=[...a,added]
   const group=connected([added],tiles.filter(t=>t.k===k))
   let rest=tiles
   const match=group.size>=3
   if(match){
    rest=tiles.filter(t=>!group.has(t))
    const fixed=connected(rest.filter(t=>t.y<=19+drop*31.18),rest)
    rest=rest.filter(t=>fixed.has(t))
    const gone=tiles.filter(t=>!fixed.has(t))
    burst(gone);fx('bolitas',5)
    score.current+=group.size*3+(gone.length-group.size)*5+(rest.length?0:35)
    p.onScore(score.current)
    if(!rest.length){win(true);set({...board,a:[]});return}
   }
   const descend=!match&&left===1
   if(descend)rest=rest.map(t=>({...t,y:t.y+31.18}))
   if(rest.some(t=>t.y+18>=362)){p.onFinish();return}
   set({a:rest,k:rest.some(t=>t.k===next)?next:choose(rest),next:choose(rest),left:descend?Math.max(4,8-Math.floor(lv/2)):left-Number(!match),drop:drop+Number(descend)})
  }
  frame=requestAnimationFrame(animate)
  return ()=>cancelAnimationFrame(frame)
 },[flight,p.paused])
 useEffect(()=>{
  if(!popped.length||p.paused)return
  const timer=setTimeout(()=>{burst([]);if(won){const speed=1+Math.floor(score.current/125);level(speed);set(initial(speed));win(false)}},won?960:325)
  return ()=>clearTimeout(timer)
 },[popped,won,p.paused,lv])
 function direction(e:React.PointerEvent<SVGSVGElement>){
  const r=e.currentTarget.getBoundingClientRect()
  const theta=Math.atan2((e.clientX-r.left)*324/r.width-162,Math.max(35,402-(e.clientY-r.top)*444/r.height))
  return Math.max(-1.16,Math.min(1.16,theta))
 }
 function ball(pt:Point,key:number,col:number,r=17,cls=''){
  return <g key={key} transform={'translate('+pt.x+' '+pt.y+')'}><g className={cls}>
   <circle r={r} fill={'url(#orb'+col+')'} stroke="#ffffff90" strokeWidth="1.2"/>
   <path d={'M'+(-.72*r)+' '+(.31*r)+' Q0 '+(1.42*r)+' '+(.81*r)+' '+(.24*r)} fill="none" stroke={palette[col]} strokeWidth="2.1" opacity=".8"/>
   <ellipse cx={r*.47} cy={-r*.46} rx={r*.075} ry={r*.075} fill="#fff" opacity=".8"/>
   <ellipse cx={-r*.31} cy={-r*.48} rx={r*.29} ry={r*.15} transform="rotate(-20)" fill="#fff" opacity=".83"/>
  </g></g>
 }
 return <div className="gm-game">
  <div className="gm-hud"><b style={{color:left<3?'#ffad91':'white'}}>↓ {left}</b><button className="gm-ghost" onClick={p.onFinish}>{p.finish}</button></div>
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
   <rect width="324" height={drop*31.18} fill="#101b3b88"/>
   <path d="M0 362H324" stroke="#ffa8a8" strokeDasharray="5 6"/>
   {!flight&&line.path.filter((_,i)=>i%4===0).map((t,i)=><circle key={i} cx={t.x} cy={t.y} r="2.4" fill="white" opacity=".6"/>)}
   {a.map(t=>ball(t,t.id,t.k))}
   {popped.map(t=>ball(t,t.id,t.k,17,'orb-pop'))}
   <circle cx="162" cy="402" r="28" fill="#080e3355" stroke="#fff5" strokeWidth="2"/>
   {ball(flight?.path[at]||origin,-1,k)}
   {ball({x:239,y:402},-2,next,13)}
   <text x="209" y="407" fill="#fff">›</text>
   {won&&<text x="162" y="205" fill="#ffdc95" fontSize="30" textAnchor="middle">✦ +35</text>}
  </svg>
 </div>
}
