import {fx} from './sfx'
import {Token} from './marks'
import {useState,useEffect,useRef} from 'react'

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
 const n=level<4?4:5
 const limit=Math.min(14,5+level)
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
  const challenge=1+Math.floor(total/80)
  const next=puzzle(challenge<4?4:5,Math.min(13,1+challenge))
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
  const timer=setTimeout(()=>show(s=>s+1),step===0?750:step%2?Math.max(240,520-level*30):145)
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
  const speed=1+Math.floor(points.current/55)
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
function stack(level:number){
 const width=level<3?4:level<6?5:6
 const layers=width===4?[4,3,1,1]:width===5?[5,4,3,1]:[6,5,4,2]
 const pieces:Vessel[]=[]
 layers.forEach((size,z)=>{
  for(let i=0;i<size*size;i++){
   const shift=(width-size)/2
   const x=width===4&&z>=2?z-1:i%size+shift
   pieces.push({id:pieces.length,x,y:Math.floor(i/size)+shift,z:width===4&&z===3?2:z,k:0})
  }
 })
 // Assign complete triples along a legal removal order. Interleave up to
 // three triples at a time so the reference path never needs an eighth slot.
 let pool=pieces.slice()
 const types=Math.min(8,level+4)
 let last=-1
 while(pool.length){
  const colors:number[]=[]
  const count=Math.min(pool.length/3,level<2?2:3)
  while(colors.length<count){
   const k=random(types)
   if(!colors.includes(k)&&k!==last)colors.push(k)
  }
  last=colors[0]
  const bag=colors.flatMap(k=>[k,k,k])
  while(bag.length){
   const free=pool.filter(v=>clearOfOthers(v,pool))
   const v=free[random(free.length)]
   v.k=bag.splice(random(bag.length),1)[0]
   pool=pool.filter(t=>t!==v)
  }
 }
 return {width,pieces}
}
export function Studio(p:Round){
 const [layout,replace]=useState(()=>stack(1))
 const [tray,place]=useState<Vessel[]>([])
 const [undo,setUndo]=useState(3)
 const [burst,celebrate]=useState<number|null>(null)
 const [complete,win]=useState(false)
 const points=useRef(0)
 const {pieces,width}=layout
 const full=tray.length===7
 useEffect(()=>{
  if(burst===null||p.paused)return
  const timer=setTimeout(()=>{
   celebrate(null)
   if(complete){
    replace(stack(1+Math.floor(points.current/150)));setUndo(3);win(false)
   }
  },complete?980:400)
  return ()=>clearTimeout(timer)
 },[burst,complete,p.paused])
 function pick(v:Vessel){
  if(full||burst!==null||!clearOfOthers(v,pieces))return
  const rest=pieces.filter(t=>t!==v)
  replace({width,pieces:rest})
  const next=[...tray,v]
  if(next.filter(t=>t.k===v.k).length===3){
   points.current+=12+(!rest.length?40:0)
   p.onScore(points.current);celebrate(v.k);win(!rest.length)
   place(next.filter(t=>t.k!==v.k));fx('miel',5)
  }else{
   fx('miel',v.k%4);place(next)
  }
 }
 function back(){
  if(!undo||!tray.length||burst!==null)return
  replace({width,pieces:[...pieces,tray[tray.length-1]]})
  place(tray.slice(0,-1));setUndo(undo-1)
 }
 return <div className="gm-game">
  <Controls p={p}><b>▱ {pieces.length}</b></Controls>
  <div className="kiln">
   {pieces.map(v=><button key={v.id} className="porcelain" aria-label={String(v.k+1)} disabled={full||!clearOfOthers(v,pieces)}
    style={{width:97/width+'%',left:100*(v.x+.015)/width+'%',top:100*(v.y+.015)/width+'%',zIndex:v.z}} onClick={()=>pick(v)}>
    <Token kind={8+v.k}/>
   </button>)}
   {burst!==null&&<div className="kiln-win"><Token kind={burst+8}/><Token kind={burst+8}/><Token kind={burst+8}/><b>{complete?'✦ +52':' +12'}</b></div>}
  </div>
  <div className={'tray '+(tray.length>=6?'warn':'')}>
   {Array.from({length:7},(_,i)=><div key={i}>{tray[i]&&<Token key={tray[i].id} kind={8+tray[i].k}/>}</div>)}
  </div>
  <div className="arc-actions"><button disabled={!undo||!tray.length||burst!==null} onClick={back}>↶ {undo}</button>
   {full?<button className="attention" style={{width:'auto',fontSize:14,padding:10}} onClick={p.onFinish}>{p.finish}</button>:<span>{tray.length}/7</span>}
  </div>
 </div>
}

// Shuffle using legal slides so every picture can be reconstructed.
export function Mosaic({lv,done}:{lv:number,done:(points:number)=>void}){
 const near=(i:number,j:number)=>Math.abs(i%3-j%3)+Math.abs(Math.floor(i/3)-Math.floor(j/3))===1
 const [board,set]=useState(()=>{
  const b=Array.from({length:9},(_,i)=>i)
  let gap=8,last=-1
  for(let n=0;n<Math.min(40,4+lv*2)||b.every((v,i)=>v===i);n++){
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
