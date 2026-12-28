// Ejecutar tras npm run build. Solo utiliza una base temporal aislada.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { mkdtempSync, rmSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { once } from 'node:events'
const tmp = mkdtempSync(join(tmpdir(),'nh-test-'))
const port = 32000+Math.floor(Math.random()*10000)
const base = 'http://127.0.0.1:'+port
const env = {...process.env, DATA_DIR:tmp, DATABASE_URL:'', TURSO_DATABASE_URL:'', TURSO_AUTH_TOKEN:'', EDIT_PASSWORD:'',NEXT_TELEMETRY_DISABLED:'1'}
if (process.argv.includes('--libsql')) env.TURSO_DATABASE_URL='file:'+join(tmp,'cloud.db')
const server = spawn(process.execPath,['node_modules/next/dist/bin/next','start','-H','127.0.0.1','-p',String(port)],{env,stdio:'inherit'})
let cookie = ''
async function api(path,body,status=200) {
  const form = body instanceof FormData
  const res = await fetch(base+'/api/'+path,{method:path==='settings'?'PATCH':body?'POST':'GET',headers:{cookie,...(form?{}:{'content-type':'application/json'})},body:form?body:JSON.stringify(body)})
  const data = await res.text()
  assert.equal(res.status,status,path+' '+data.slice(0,140))
  if (res.headers.has('set-cookie')) cookie = res.headers.get('set-cookie').split(';')[0]
  return data && JSON.parse(data)
}
try {
  await Promise.race([once(server,'exit').then(()=>{throw Error('start')}), (async()=>{
    for (let i=0;i<100;i++) {
      try { if ((await fetch(base+'/api/state')).status===401) return } catch {}
      await delay(100)
    }
    throw Error('timeout')
  })()])
  const username='prueba1'
  const password=crypto.randomUUID()
  await api('auth/register',{username,password,hasGuest:true})
  const state=await api('state')
  const {bookId}=state.me
  assert.equal(state.entries.length,0)
  const form=new FormData()
  form.append('file',new Blob([readFileSync('app/icon.png')],{type:'image/png'}),'photo.png')
  for (const [k,v] of Object.entries({guestImport:'1',username,bookId})) form.append(k,String(v))
  const {url}=await api('upload',form)
  assert.equal((await api('upload',form)).url,url)
  const entry={type:'photo',content:url,marco:36,x:54,y:30,width:55,size:1,rotation:10,color:'default',pageNum:7}
  const data={username,bookId,settings:{...state.settings,totalSheets:5,bgStyle:'jardin',title:'Recuerdos'},entries:[entry,{...entry,type:'text',content:'hola',font:'hand',marco:0}],coins:1250,owned:['gato'],frames:[36],stickers:{230:2},day:'2026-12-27'}
  await api('guest-import',{...data,entries:[entry,{...entry,content:'/api/photos/'+crypto.randomUUID()}]},409)
  assert.equal((await api('state')).entries.length,0)
  assert.equal((await api('state')).me.coins,0)
  for(let i=0;i<2;i++) assert.equal((await api('guest-import',data)).count,2)
  const check=await api('state')
  assert.equal(check.entries.length,2)
  assert.equal(check.entries.find(e=>e.type==='photo').marco,36)
  assert.equal(check.entries.find(e=>e.type==='text').font,'hand')
  assert.equal(check.settings.totalSheets,5)
  assert.equal(check.settings.bgStyle,'jardin')
  for(const bgStyle of ['estrellas','galaxia','planetas','aurora','bosque','jardin']){
    assert.equal((await api('settings',{bgStyle})).bgStyle,bgStyle)
    const saved=await api('state')
    assert.equal(saved.settings.bgStyle,bgStyle)
    assert.equal(saved.me.coins,check.me.coins)
    assert.deepEqual(saved.entries,check.entries)
  }
  assert.equal(check.me.coins,1250)
  assert(check.me.owned.includes('gato'))
  assert.deepEqual((await api('unlocks')).stickers,{'230':2})
  assert((await api('unlocks')).marcos.includes(36))
  const sticker={pageNum:2,type:'sticker',content:'p230'}
  assert.equal((await api('entries',sticker)).remainingUses,1)
  assert.equal((await api('entries',sticker)).remainingUses,0)
  await api('entries',sticker,409)
  assert.equal((await api('state')).entries.length,4)
  await Promise.all([1,2].map(()=>api('shop/buy',{itemId:'rana'})))
  assert.equal((await api('state')).me.coins,1130)
  const msg={text:'carta',kind:'letter',deliveryId:crypto.randomUUID()}
  const stream=await fetch(base+'/api/chat/events',{headers:{cookie},signal:AbortSignal.timeout(5000)})
  const reader=stream.body.getReader()
  await reader.read()
  await api('chat',msg)
  assert.match(new TextDecoder().decode((await reader.read()).value),/refresh/)
  await reader.cancel()
  await api('chat',msg)
  const messages=(await api('chat')).messages
  assert.equal(messages.length,1)
  await api('chat?version='+messages[0].id+'-1',undefined,204)
  await api('auth/logout',{})
  await api('auth/register',{username:'prueba2',password})
  assert.equal((await api('state')).entries.length,0)
  assert.equal((await api('chat')).messages.length,0)
  assert.equal((await fetch(base+url,{headers:{cookie}})).status,404)
  await api('guest-import',data,409)
  for (const game of ['luces','eco','miel']) assert.equal((await api('games/score',{game,score:75,roundKey:crypto.randomUUID()})).coins,0)
  const play=(points,key=crypto.randomUUID())=>api('games/score',{game:'dulces',score:points,roundKey:key})
  assert.equal((await play(99)).coins,0)
  const key=crypto.randomUUID()
  assert.equal((await play(15000,key)).coins,12)
  assert.equal((await play(15000,key)).total,12)
  await Promise.all(Array.from({length:7},()=>play(12000)))
  assert.equal((await play(15000)).coins,0)
  assert.equal((await api('state')).me.coins,60)
  await api('shop/buy',{itemId:'gato'},402)
  await api('games/spend',{n:60})

  assert.equal((await api('state')).me.coins,0)
  await api('games/spend',{n:1},402)
  console.log('OK: migración, rollback, fotos, compras, saldo, chat, eventos y separación de cuentas')
} finally {
  if(server.exitCode===null) { server.kill(); await once(server,'exit') }
  rmSync(tmp,{recursive:true,force:true})
}
