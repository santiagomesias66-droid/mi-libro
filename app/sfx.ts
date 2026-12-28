import type {GameId} from './games'

let audio:AudioContext|undefined
let muted=false
export function switchAudio(off:boolean){
 muted=off
 try{
  if(off){void audio?.suspend().catch(()=>{});return}
  if(!window.AudioContext)return
  audio??=new AudioContext()
  if(audio.state!=='running')void audio.resume().catch(()=>{})
 }catch{/* Audio is optional on embedded browsers. */}
}
export function fx(id:GameId,variant=0){
 const context=audio
 if(!context||muted||document.hidden||context.state!=='running')return
 const [pitch,ratio,time]={
  bolitas:[255,2.6,.12],dulces:[945,1.1,.24],piezas:[480,.38,.08],
  cruzada:[740,1.76,.14],luces:[1220,.88,.17],eco:[294,1,.43],miel:[760,.97,.25]
 }[id]
 const hz=pitch*(id==='eco'?2**(variant/8):1+.08*(variant%6))
 const now=context.currentTime
 function tone(f:number,v:number,duration:number,delay=0){
  const start=now+delay
  const osc=context!.createOscillator(),gain=context!.createGain()
  osc.type=id==='piezas'||id==='cruzada'?'triangle':'sine'
  osc.frequency.setValueAtTime(f,start)
  osc.frequency.exponentialRampToValueAtTime(f*ratio,start+duration*.7)
  gain.gain.setValueAtTime(0,start)
  gain.gain.linearRampToValueAtTime(v,start+.007)
  gain.gain.exponentialRampToValueAtTime(.0001,start+duration)
  osc.connect(gain).connect(context!.destination)
  osc.start(start);osc.stop(start+duration+.01)
 }
 tone(hz,.065,time)
 if(['miel','dulces','eco'].includes(id))tone(hz*(id==='miel'?2.73:2.01),.022,time*.55)

 // Resonance, secondary pops and a short impact for each material.
 if(id==='miel')tone(hz*1.52,.021,.16,.024)
 if(id==='dulces')tone(hz*1.51,.026,.27,.045)
 if(id==='piezas')tone(hz*.55,.055,.095,.004)
 if(id==='luces')tone(hz*1.72,.016,.22,.013)
 if(id==='bolitas'&&variant){tone(hz*.67,.05,.13,.048);tone(hz*1.17,.034,.095,.086)}
 if(id==='cruzada'&&variant>=2)tone(hz*.51,.034,.15,.05)
}
