import {memo,useEffect,useState} from 'react'
import type {GameId} from './games'

export const SCENE_STEP=100
export const SCENE_COUNT=15
export const sceneFor=(score:number)=>Math.floor(score/SCENE_STEP)%SCENE_COUNT

// Only the active world is fetched. The next landscape is already in its sheet.
export const Scenery=memo(function Scenery({id,scene}:{id:GameId,scene:number}){
 const [last,setLast]=useState(scene)
 useEffect(()=>{
  if(last===scene)return
  const timer=setTimeout(()=>setLast(scene),1150)
  return ()=>clearTimeout(timer)
 },[last,scene])
 function landscape(index:number,fade=false){
  return <div key={index} data-landscape={index} className={'vista'+(fade?' reveal-land':'')} style={{
   backgroundImage:'url(/game/land-'+id+'.webp)',
   backgroundPosition:(index%5)*25+'% '+Math.floor(index/5)*50+'%'
  }}/>
 }
 return <div className="backdrop-game" data-scene={scene} aria-hidden>
  {last!==scene&&landscape(last)}
  {landscape(scene,last!==scene)}
  <div className="land-shade"/>
  <div className="floating-dust">
   {Array.from({length:14},(_,i)=><i key={i} style={{left:(i*37+4)%100+'%',top:(i*23+6)%100+'%',animationDelay:-i*1.8+'s',animationDuration:9+i%5*2+'s'}}/>)}
  </div>
 </div>
})
