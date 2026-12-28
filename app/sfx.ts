import type {GameId} from './games'

let audio:AudioContext|undefined
let muted=false,held=false
let song:HTMLAudioElement|undefined,volume:GainNode|undefined
let bus:GainNode|undefined
export const defaults={music:32,effects:80,haptic:false}
let mix=defaults
export function setMix(m:typeof defaults){
 mix=m
 if(volume)volume.gain.value=m.music/100
 else if(song)song.volume=m.music/100
 if(bus)bus.gain.value=muted?0:m.effects/100
 try{localStorage.setItem('nh-mix',JSON.stringify(m))}catch{}
 holdAudio(held)
}
export function holdAudio(pause:boolean){
 held=pause
 if(!song)return
 if(muted||pause||document.hidden||!mix.music)song.pause()
 else if(song.paused)void song.play().catch(()=>{})
}
export function track(id?:GameId){
 song?.pause()
 volume?.disconnect();volume=undefined;song=undefined
 if(!id)return
 song=new Audio('/game/music-'+id+'.mp3')
 song.loop=true
 if(audio){
  try{
   const g=audio.createGain()
   audio.createMediaElementSource(song).connect(g).connect(audio.destination)
   volume=g
  }catch{}
 }
 held=false;setMix(mix)
}
export function switchAudio(off:boolean){
 muted=off
 holdAudio(held)
 try{
  if(off&&bus)bus.gain.value=0
  if(!window.AudioContext)return
  audio??=new AudioContext()
  if(!bus){bus=audio.createGain();bus.connect(audio.destination)}
  bus.gain.value=off?0:mix.effects/100
  if(audio.state!=='running')void audio.resume().catch(()=>{})
 }catch{/* Audio is optional on embedded browsers. */}
}
export function fx(id:GameId,variant=0){
 const context=audio
 if(variant===5&&!held&&mix.haptic&&!document.hidden)navigator.vibrate?.(12)
 if(!context||muted||held||document.hidden||context.state!=='running')return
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
  osc.connect(gain).connect(bus!)
  osc.start(start);osc.stop(start+duration+.01)
 }
 if(variant>=12&&variant<=17&&id!=='eco'){
  const strength=variant-12
  tone(240+strength*65,.048,.16)
  tone(775+strength*120,.034,.22,.043)
  if(strength>1)tone(1570+strength*97,.017,.22,.098)
  return
 }
 tone(hz,.065,time)
 if(['miel','dulces','eco'].includes(id))tone(hz*(id==='miel'?2.73:2.01),.022,time*.55)

 // Resonance, secondary pops and a short impact for each material.
 if(id==='miel')tone(hz*1.52,.021,.16,.024)
 if(id==='dulces')tone(hz*1.51,.026,.27,.045)
 if(id==='piezas')tone(hz*.55,.055,.095,.004)
 if(id==='luces')tone(hz*1.72,.016,.22,.013)
 if(id==='bolitas'&&variant)tone(hz*.5,.068,.07,.006)
 if(id==='dulces'&&variant>=4)tone(155,.09,.17)
 if(id==='cruzada'&&variant>=2)tone(hz*.51,.034,.15,.05)
}
