import {heat} from './pressure'
import {fx} from './sfx'
import {Token} from './marks'
import {less} from './feedback'
import {useState,useEffect,useRef,useLayoutEffect} from 'react'

type Round={finish:string,onScore:(n:number)=>void,onFinish:()=>void,paused:boolean}
const random=(n:number)=>Math.floor(Math.random()*n)
function Controls({p,children}:{p:Round,children:React.ReactNode}){
 return <div className="gm-hud">{children}<button className="gm-ghost" onClick={p.onFinish}>{p.finish}</button></div>
}
function flip(board:boolean[],i:number,n:number){
 return board.map((v,j)=>Math.abs(i%n-j%n)+Math.abs(Math.floor(i/n)-Math.floor(j/n))<=1?!v:v)
}
function puzzle(n:number,moves:number){
 // Generate from the solved state. Reversing the scramble is always a solution.
 const pool=Array.from({length:n*n},(_,i)=>i)
 let b=pool.map(()=>true)
 for(let k=0;k<moves;k++) b=flip(b,pool.splice(random(pool.length),1)[0],n)
 return b.every(Boolean)?flip(b,0,n):b
}
export function Lights(p:Round){
 const [level,setLevel]=useState(1),[score,setScore]=useState(0)
 const n=level<4?4:level<8?5:6
 const limit=Math.min(18,6+level+(level>4?level-4:0))
 const [start,reset]=useState(()=>puzzle(4,2))
 const [history,set]=useState([start])
 const board=history[history.length-1],left=limit-history.length+1
 function touch(i:number){
  if(!left)return
  fx("luces",i)
  const b=flip(board,i,n)
  if(!b.every(Boolean)){set([...history,b]);return}
  fx('luces',5)
  const total=score+65+Math.min(level,8)*5+(left-1)*3
  setScore(total);p.onScore(total)
  const challenge=1+Math.min(2,Math.floor(total/1600))+heat(total)
  const next=puzzle(challenge<4?4:challenge<8?5:6,1+challenge+Math.max(0,challenge-4))
  setLevel(challenge);reset(next);set([next])
 }
 return <div className="gm-game">
  <Controls p={p}><b aria-live="polite">✦ {left}</b></Controls>
  <div className="gm-board grove" style={{gridTemplateColumns:'repeat('+n+',1fr)'}}>
   {board.map((on,i)=><button key={i} aria-label={String(i+1)} aria-pressed={on} disabled={!left} onClick={()=>touch(i)}>
    <svg viewBox="0 0 60 60" width="84%" fill="currentColor"><path fill="none" stroke="currentColor" strokeWidth="2" d="M30 21Q27 10 20 11M30 21Q33 10 40 11"/><circle cx="30" cy="36" r="12"/><circle cx="30" cy="22" r="7"/><path fill="#fff" opacity=".7" d="M27 24Q6 16 9 34T27 24M33 24Q54 16 51 34T33 24"/></svg>
   </button>)}
  </div>
  <div className="arc-actions"><button disabled={history.length<2} onClick={()=>set(history.slice(0,-1))}>↶</button><button className={!left?'attention':''} onClick={()=>set([start])}>⟳</button></div>
 </div>
}
const sequence=(length:number)=>Array.from({length},()=>random(9))
export function Echo(p:Round){
 const [level,advance]=useState(1),[seq,replace]=useState(()=>sequence(3))
 const [step,show]=useState(0),[index,accept]=useState(0),[lives,lose]=useState(3)
 const points=useRef(0)
 const [hidden,setHidden]=useState(false)
 useEffect(()=>{
  const update=()=>setHidden(document.hidden)
  document.addEventListener('visibilitychange',update)
  return ()=>document.removeEventListener('visibilitychange',update)
 },[])
 const watching=step<=seq.length*2
 useEffect(()=>{
  if(!watching||p.paused||hidden)return
  if(step%2)fx("eco",seq[(step-1)/2])
  const timer=setTimeout(()=>show(s=>s+1),step===0?750:step%2?Math.max(240,550-level*19):145)
  return ()=>clearTimeout(timer)
 },[watching,p.paused,hidden,step,level])
 function tap(i:number){
  if(watching||hidden||p.paused)return
  fx("eco",i)
  if(i!==seq[seq.length-1-index]){
   if(lives===1){p.onFinish();return}
   lose(lives-1);accept(0);show(0);return
  }
  if(index+1<seq.length){accept(index+1);return}
  points.current+=35+5*seq.length;p.onScore(points.current)
  const speed=1+Math.min(3,Math.floor(points.current/1400))+heat(points.current)*2
  if(Math.floor(speed/3)>Math.floor(level/3))lose(Math.min(3,lives+1))
  advance(speed);replace(sequence(Math.min(10,3+Math.floor(speed/2))));accept(0);show(0)
 }
 return <div className="gm-game">
  <Controls p={p}><strong style={{color:'#ffbcd9'}}>{'♥'.repeat(lives)}</strong></Controls>
  <div className="gm-board ice" data-phase={watching?'show':'play'}>
   {Array.from({length:9},(_,i)=><button key={i} disabled={watching} onClick={()=>tap(i)} aria-pressed={!!(step%2 && watching && seq[(step-1)/2]===i)}>{i+1}</button>)}
  </div>
  <div className="arc-actions" aria-live="polite">{watching?'◉':'←'} {seq.map((_,i)=><span key={i}>{(watching?Math.ceil(step/2)>i:index>i)?'◆':'◇'}</span>)}</div>
 </div>
}

type Vessel={id:number,x:number,y:number,z:number,k:number}
function clearOfOthers(a:Vessel,b:Vessel[]){
 return !b.some(t=>t.z>a.z&&Math.abs(a.x-t.x)<1&&Math.abs(a.y-t.y)<1)
}
// Rows of seven bits. The outline stays visible between raised sections.
const forms=[
 [8,28,28,62,62,127,127], // pyramid
 [28,28,127,127,127,28,28], // cross
 [8,28,62,127,62,28,8],
 [65,99,119,62,119,99,65], // butterfly
 [127,1,125,69,93,65,127], // spiral
 [28,62,119,127,119,62,28],
 [54,127,127,127,62,28,8],
 [8,28,127,62,62,119,65],
 [127,62,28,8,28,62,127],
 [73,93,127,127,62,62,62],
 [28,62,15,7,15,62,28],
 [127,65,93,85,117,69,125]
]
export function stack(turn:number,score:number,solution?:number[]){
 const stage=heat(score),width=7,pattern=forms[turn%forms.length]
 const pieces:Vessel[]=[]
 const add=(x:number,y:number,z:number)=>pieces.push({id:pieces.length,x,y,z,k:0})
 pattern.forEach((mask,y)=>{
  for(let x=0;x<width;x++)if(mask&(1<<x)){
   const rotated=Math.floor(turn/forms.length)%4
   add([x,6-y,6-x,y][rotated],[y,x,6-y,6-x][rotated],0)
  }
 })
 const total=3*(17+Math.min(4,turn)+stage*3+turn%3)
 for(let z=1;pieces.length<total;z++){
  const base=pieces.filter(t=>!t.z)
  const spots=[]
  for(let x=.5;x<6;x++)for(let y=.5;y<6;y++){
   const support=base.filter(t=>Math.abs(t.x-x)<1&&Math.abs(t.y-y)<1).length
   if(support>=2)spots.push({x,y,weight:support+Math.random()*2})
  }
  for(const t of spots.sort((a,b)=>b.weight-a.weight).slice(0,Math.max(8,22-z*3))){
   if(pieces.length>=total)break
   const offset=z%2?0:.23
   add(t.x+offset,t.y+offset,z)
  }
 }
 const themes=Array.from({length:20},(_,i)=>(turn*7+i*13)%20)
 // Assign complete triples along a legal removal order. Interleave up to
 // three triples at a time so the reference path never needs an eighth slot.
 let pool=pieces.slice()
 const types=Math.min(20,7+Math.min(3,turn)+stage*2)
 let last=-1
 while(pool.length){
  const colors:number[]=[]
  const count=Math.min(pool.length/3,stage===0&&turn<2?2:3)
  while(colors.length<count){
   const k=themes[random(types)]
   if(!colors.includes(k)&&k!==last)colors.push(k)
  }
  last=colors[0]
  const bag=colors.flatMap(k=>[k,k,k])
  while(bag.length){
   const free=pool.filter(v=>clearOfOthers(v,pool))
   const v=free[random(free.length)]
   v.k=bag.splice(random(bag.length),1)[0]
   solution?.push(v.id)
   pool=pool.filter(t=>t!==v)
  }
 }
 return {width,pieces}
}
export function Studio(p:Round){
 const turn=useRef(0)
 const [layout,replace]=useState(()=>stack(0,0))
 const [tray,place]=useState<Vessel[]>([])
 const [undo,setUndo]=useState(3)
 const [burst,celebrate]=useState<number|null>(null)
 const [complete,win]=useState(false)
 const points=useRef(0)
 const {pieces,width}=layout
 const full=tray.length===7&&burst===null
 const rail=useRef<HTMLDivElement>(null)
 const before=useRef(new Map<number,DOMRect>())
 const streak=useRef(0),picks=useRef(0)
 const [merging,merge]=useState(false)
 const ordered=tray.slice().sort((a,b)=>tray.findIndex(t=>t.k===a.k)-tray.findIndex(t=>t.k===b.k))
 function remember(){
  const rects=before.current
  rects.clear()
  rail.current?.querySelectorAll<HTMLElement>('[data-piece]').forEach(el=>rects.set(Number(el.dataset.piece),el.getBoundingClientRect()))
 }
 useLayoutEffect(()=>{
  const saved=before.current
  if(!rail.current||less())return
  const cells=Array.from(rail.current.querySelectorAll<HTMLElement>('[data-piece]'))
  const match=cells.filter(el=>Number(el.dataset.kind)===burst)
  const mid=match[1]?.offsetLeft
  cells.forEach(el=>{
   const id=Number(el.dataset.piece)
   if(merging&&match.includes(el)){
    const dx=mid-el.offsetLeft
    el.animate([{transform:'translateY(0)'},{offset:.44,transform:'translate('+dx+'px,-16px) scale(1.14)',filter:'brightness(1.5)'},{transform:'translate('+dx+'px,-21px) scale(.2)',opacity:0}],{duration:310,fill:'forwards'})
    return
   }
   const prev=saved.get(id)
   if(!prev)return
   const dest=el.getBoundingClientRect(),x=prev.left-dest.left,y=prev.top-dest.top
   if(Math.abs(x)+Math.abs(y)<1)return
   const flight=Math.abs(y)>15
   const frames=[{transform:'translate('+x+'px,'+y+'px)'}]
   if(flight)frames.push({transform:'translate('+(x*.78)+'px,'+(y-37)+'px) scale(1.16) rotate(-7deg)'},{transform:'translate('+(x*.26)+'px,'+(y*.58)+'px) scale(1.08)'})
   frames.push({transform:'translate(0,0)'})
   el.animate(frames,{duration:flight?290:175,easing:'cubic-bezier(.24,.55,.36,1)'})
  })
  saved.clear()
 },[tray,merging,burst])
 useEffect(()=>{
  if(burst===null||p.paused)return
  const timer=setTimeout(()=>{
   if(!merging){merge(true);fx('miel',5);return}
   remember();place(old=>old.filter(t=>t.k!==burst));merge(false);celebrate(null)
   if(complete){
    replace(stack(++turn.current,points.current));setUndo(Math.max(1,3-Math.floor(heat(points.current)/2)));win(false)
   }
  },merging?(complete?575:320):300)
  return ()=>clearTimeout(timer)
 },[burst,complete,p.paused,merging])
 function pick(v:Vessel,el:HTMLButtonElement){
  if(p.paused||full||burst!==null||!clearOfOthers(v,pieces))return
  remember();before.current.set(v.id,el.getBoundingClientRect())
  const rest=pieces.filter(t=>t!==v)
  replace({width,pieces:rest})
  const next=[...tray,v]
  place(next);picks.current++;fx('miel',v.k%4)
  if(next.filter(t=>t.k===v.k).length===3){
   streak.current=picks.current<=4?streak.current+1:1;picks.current=0
   points.current+=12+(!rest.length?40:0)
   p.onScore(points.current);celebrate(v.k);win(!rest.length)
  }
 }
 function back(){
  if(!undo||!tray.length||burst!==null)return
  remember()
  replace({width,pieces:[...pieces,tray[tray.length-1]]})
  place(tray.slice(0,-1));setUndo(undo-1)
 }
 return <div className="gm-game" data-chain={streak.current}>
  <Controls p={p}><b>▱ {pieces.length}</b></Controls>
  <div className={'kiln '+(complete?'finished54':'')} key={turn.current}>
   {pieces.map(v=><button key={v.id} className="porcelain" aria-label={String(v.k+1)} disabled={full||!clearOfOthers(v,pieces)} data-z={v.z}
    style={{animationDelay:v.y*24+'ms',width:97/width+'%',left:100*(v.x+.015)/width+'%',top:100*(v.y+.015)/width+'%',zIndex:v.z}} onClick={e=>pick(v,e.currentTarget)}>
    <Token kind={8+v.k}/>
   </button>)}
   {complete&&merging&&<div className="seal54">✦</div>}
  </div>
  <div ref={rail} className={'tray '+(tray.length>=6&&burst===null?'warn':'')}>
   {Array.from({length:7},(_,i)=>{
    const v=ordered[i]
    if(!v)return <div key={'slot'+i}/>
    const middle=v.k===burst&&ordered[i-1]?.k===burst&&ordered[i+1]?.k===burst
    return <div key={v.id} data-piece={v.id} data-kind={v.k} data-origin={middle?'yes':undefined}><Token kind={8+v.k}/></div>
   })}
   {merging&&<span className="gold54" style={{left:((ordered.findIndex(t=>t.k===burst)+1.5)/7)*100+'%'}}>{Array.from({length:16},(_,i)=><i key={i} style={{rotate:i*22.5+'deg'}}/>)}</span>}
  </div>
  <div className="arc-actions"><button disabled={!undo||!tray.length||burst!==null} onClick={back}>↶ {undo}</button>
   {full?<button className="attention" style={{width:'auto',fontSize:14,padding:10}} onClick={p.onFinish}>{p.finish}</button>:<span>{tray.length}/7</span>}
  </div>
 </div>
}

// Shuffle using legal slides so every picture can be reconstructed.
export function Mosaic({lv,done,stage}:{stage:number,lv:number,done:(points:number)=>void}){
 const near=(i:number,j:number)=>Math.abs(i%3-j%3)+Math.abs(Math.floor(i/3)-Math.floor(j/3))===1
 const [board,set]=useState(()=>{
  const b=Array.from({length:9},(_,i)=>i)
  let gap=8,last=-1
  for(let n=0;n<Math.min(40,4+Math.min(6,lv)+stage*5)||b.every((v,i)=>v===i);n++){
   const options=b.map((_,i)=>i).filter(i=>near(i,gap)&&i!==last)
   const i=options[random(options.length)]
   b[gap]=b[i];b[i]=8;last=gap;gap=i
  }
  return b
 })
 const image=['luces','eco','cruzada','bolitas','dulces','miel'][lv/2%6]
 const [moves,count]=useState(0)
 const solved=board.every((v,i)=>i===v)
 function slide(i:number){
  const j=board.indexOf(8)
  if(!near(i,j)||solved)return
  const b=board.slice()
  b[j]=board[i];b[i]=8;set(b);count(moves+1)
  fx('piezas',moves)
  if(b.every((v,i)=>v===i))done(80+Math.max(0,32-moves))
 }
 return <>
  <div className="mosaic-ref"><span style={{backgroundImage:'url(/game/atelier-'+image+'.webp)'}}/>⇄ {moves}</div>
  <div className="gm-board mosaic">
   {board.map((v,i)=><button key={v} style={{transform:'translate('+i%3*100+'%,'+Math.floor(i/3)*100+'%)',backgroundImage:'url(/game/atelier-'+image+'.webp)',backgroundPosition:v%3*50+'% '+Math.floor(v/3)*50+'%',opacity:v===8&&!solved?0:1}} disabled={v===8||solved} onClick={()=>slide(i)}>{!solved&&<span>{v+1}</span>}</button>)}
  </div>
 </>
}
