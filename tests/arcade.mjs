// Node 24. Load the same game functions as the web build without starting a server.
import assert from 'node:assert/strict'
import ts from 'typescript'
import {readFileSync,existsSync} from 'node:fs'
import {createRequire} from 'node:module'
const require=createRequire(import.meta.url)
const compiled=new Map()
function source(name){
 if(!name.startsWith('.'))return require(name)
 if(compiled.has(name))return compiled.get(name)
 const file='app/'+name+(existsSync('app/'+name+'.ts')?'.ts':'.tsx')
 const js=ts.transpileModule(readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022}}).outputText
 const exports={}
 compiled.set(name,exports)
 new Function('exports','require',js)(exports,source)
 return exports
}
const {heat}=source('./pressure')
const {stack}=source('./arcade')
const {patterns,craft}=source('./games')
assert.deepEqual([0,4999,5000,9999,10000,15000,20000,25000,30000,99999,0].map(heat),[0,0,1,1,2,3,4,5,6,6,0])
const forms=new Set(),kinds=new Set()
for(let round=0;round<48;round++)for(let score=0;score<=30000;score+=5000){
 const order=[]
 let {pieces}=stack(round,score,order)
 assert(pieces.length%3===0&&pieces.length>=51)
 if(round<12)forms.add(JSON.stringify(pieces.filter(t=>t.z===0).map(t=>[t.x,t.y])))
 let tray=[]
 for(const i of order){
  const v=pieces.find(t=>t.id===i)
  assert(v&&!pieces.some(t=>t.z>v.z&&Math.abs(v.x-t.x)<1&&Math.abs(v.y-t.y)<1))
  assert(v.x>=0&&v.y>=0&&v.x<=6&&v.y<=6)
  pieces=pieces.filter(t=>t!==v)
  kinds.add(v.k)
  tray.push(v.k)
  if(tray.filter(k=>k===v.k).length===3)tray=tray.filter(k=>k!==v.k)
  assert(tray.length<7)
 }
 assert(!tray.length&&!pieces.length)
}
assert.equal(forms.size,12)
assert.equal(kinds.size,20)
for(const [expected,ids] of [[0,[0,1,2]],[1,[0,1,2,3]],[2,[0,8,16,24]],[3,[0,8,16,17,18]],[3,[0,1,2,9,17]],[6,[0,1,2,3,4]],[7,[9,10,17,18]],[8,[0,1,2,3,4,5]],[0,[6,7,8,9]]]){
 const b=Array.from({length:64},(_,id)=>({id,s:ids.includes(id)?0:id+1,sp:0}))
 const made=craft(patterns(b),ids[0])
 assert.equal(made.length,expected?1:0)
 assert.equal(made[0]?.sp||0,expected)
}
console.log('OK · 336 tableros resueltos, 12 siluetas, 20 cerámicas, poderes y progresión')

const {tier}=source('./feedback')
assert.deepEqual([1,2,3,4,5,6,7,8,9,10,11].map(tier),[-1,0,1,2,3,3,4,4,4,5,5])
const {blastGroup,trace,trail}=source('./tide')
const orbs=[0,1,2,3,4].map((id)=>({id,k:id===2?1:0,x:18+36*id,y:18}))
for(const [i,size] of [2,3,4].entries())assert.equal(blastGroup(orbs[0],orbs,i).size,size)
for(const a of [-1.16,-.5,0,.5,1.16]){
 const {path,dest}=trace(a,orbs,0,0)
 assert(dest&&path.every(p=>p.x>=18&&p.x<=306))
 for(let t=-3;t<path.length+3;t++)assert(trail(path,t).length<=10)
 assert.equal(trail(path,-1).length,0)
}
console.log('OK · combos, rebotes, estelas y disparos especiales')
