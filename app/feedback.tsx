import {useLayoutEffect,useRef} from 'react'
import {fx} from './sfx'
import type {GameId} from './games'
import {SCENE_STEP} from './scenery'

const words={
 es:['¡Genial!','¡Excelente!','¡Increíble!','¡Espectacular!','¡Imparable!','¡Legendario!'],
 en:['Great!','Excellent!','Amazing!','Spectacular!','Unstoppable!','Legendary!'],
 pt:['Ótimo!','Excelente!','Incrível!','Espetacular!','Imparável!','Lendário!'],
 fr:['Super !','Excellent !','Incroyable !','Spectaculaire !','Inarrêtable !','Légendaire !'],
 it:['Ottimo!','Eccellente!','Incredibile!','Spettacolare!','Inarrestabile!','Leggendario!'],
 de:['Super!','Exzellent!','Unglaublich!','Spektakulär!','Unaufhaltsam!','Legendär!']
}
export function tier(n:number){return [2,3,4,5,7,10].filter(k=>n>=k).length-1}
export const less=()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches
function center(node:Element){
 const b=node.getBoundingClientRect()
 return {x:b.left+b.width/2,y:b.top+b.height/2}
}
function float(layer:HTMLElement,cls:string,x:number,y:number,frames:Keyframe[],duration:number,label='',delay=0){
 const item=document.createElement('span')
 item.className=cls;item.textContent=label
 item.style.left=x+'px';item.style.top=y+'px'
 layer.appendChild(item)
 const a=item.animate(frames,{duration,delay,fill:'both',easing:'linear'})
 a.onfinish=()=>item.remove()
 return item
}
export function Feedback({score,id,lang}:{score:number,id:GameId,lang:keyof typeof words}){
 const layer=useRef<HTMLDivElement>(null)
 const previous=useRef(0)
 useLayoutEffect(()=>{
  const root=layer.current!,game=root.closest('.gm-root')!
  const delta=score-previous.current
  const change=Math.floor(score/SCENE_STEP)>Math.floor(previous.current/SCENE_STEP)
  previous.current=score
  if(delta<=0)return
  const target=game.querySelector('.land-score b')
  const source=game.querySelector('[data-origin="yes"]')||game.querySelector('.gm-tile-pop,.sea-break,.gm-board,.kiln,.tide')
  if(!source||!target)return
  const chain=Number(game.querySelector('[data-chain]')?.getAttribute('data-chain')||1)
  const rank=tier(chain)
  const dest=center(target),pos=center(source)
  const x=Math.min(innerWidth-44,Math.max(44,pos.x)), y=Math.max(75,pos.y)
  const dx=dest.x-x,dy=dest.y-y
  const reduced=less()
  const point=(a:number,b:number,s:number)=>'translate(-50%,-50%) translate('+a+'px,'+b+'px) scale('+s+')'
  float(root,'gain54',x,y,reduced?[{opacity:1},{opacity:0}]:[
   {transform:point(0,0,.5),opacity:0},{offset:.16,transform:point(0,-18,1.24),opacity:1},
   {offset:.46,transform:point(0,-32,1),opacity:1},{offset:.75,transform:point(dx*.33,dy*.7-16,.92),opacity:1},
   {transform:point(dx,dy,.38),opacity:0}],760,'+'+delta)
  if(!reduced){
   target.animate([{scale:'1'},{scale:'1.17',color:'#ffeda3'},{scale:'1'}],{duration:260,delay:620})
   const count=12+Math.max(rank,0)*3
   for(let i=0;i<count;i++){
    const a=i*Math.PI*2/count,r=30+(i*29)%48
    const vx=Math.cos(a)*r,vy=Math.sin(a)*r
    const chip=float(root,'chip54',x,y,[
     {transform:point(0,0,0)},{offset:.37,transform:point(vx*.72,vy*.72-14,1.2)+' rotate(130deg)',opacity:1},
     {transform:point(vx,vy+36,.23)+' rotate(310deg)',opacity:0}],420+i%5*50)
    chip.style.background=i%3===0?'#fff':i%2?'var(--glow)':'#ffd676'
   }
  }
  if(rank>=0){
   fx(id,12+rank)
   root.querySelector('.cheer54')?.remove()
   const board=game.querySelector('.gm-board,.kiln,.tide')||source
   const b=board.getBoundingClientRect()
   const msg=float(root,'cheer54',b.x+b.width/2,Math.max(52,b.top+22),reduced?[{opacity:1},{opacity:0}]:[
    {opacity:0,transform:point(0,18,.45)},{offset:.2,opacity:1,transform:point(0,0,1.13)},
    {offset:.65,opacity:1,transform:point(0,0,1)},{opacity:0,transform:point(0,-30,.92)}],830,words[lang][rank]+' ×'+chain)
   msg.style.color=['#adffee','#97edff','#fff6ac','#ffd688','#ffc1ec','#fffac7'][rank]
   msg.style.fontSize=18+rank*2+'px'
  }
  if(change&&!reduced){
   float(root,'horizon54',0,0,[{opacity:0},{opacity:.8,offset:.38},{opacity:0}],950)
  }
 },[score,id,lang])
 return <div aria-hidden ref={layer} className="feedback54"/>
}
