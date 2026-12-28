// Purely per-round. A saved best or the wallet never enters the calculation.
export const heat=(score:number)=>Math.min(6,Math.floor(Math.max(0,score)/5000))
export const glow=['#80ffcf','#d8fa8c','#ffda66','#ffac57','#ff7969','#ff5062','#ff274b']
