import type {GameId} from './games'

export function Mark({id}:{id:GameId}){
 return <span aria-hidden className="world-art" style={{backgroundImage:'url(/game/atelier-'+id+'.webp)'}}/>
}
export function Token({kind}:{kind:number}){
 if(kind>=16)return <span aria-hidden className="kiln-icon glazed" style={{backgroundPosition:(kind%4)*100/3+'% '+Math.floor((kind-16)/4)*50+'%'}}/>
 return <span aria-hidden className="kiln-icon"  style={{backgroundPosition:(kind%4)*100/3+'% '+Math.floor(kind/4)*100/3+'%'}}/>
}
export function Charm({kind}:{kind:number}){
 return <span aria-hidden className="sky-token" style={{backgroundPosition:(kind%4)*100/3+'% '+Math.floor(kind/4)*50+'%'}}/>
}
