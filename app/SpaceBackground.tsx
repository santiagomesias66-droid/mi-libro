'use client'
import { useMemo, useRef, useState, useEffect, type ReactNode } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'

function streakTexture() {
  const c = document.createElement('canvas')
  c.width = 256
  c.height = 32
  const g2d = c.getContext('2d')!
  const grad = g2d.createLinearGradient(0, 0, 256, 0)
  grad.addColorStop(0, 'rgba(255,255,255,0)')
  grad.addColorStop(0.6, 'rgba(255,205,235,0.55)')
  grad.addColorStop(0.92, 'rgba(255,255,255,1)')
  grad.addColorStop(1, 'rgba(255,255,255,0)')
  g2d.fillStyle = grad
  g2d.fillRect(0, 0, 256, 32)
  return new THREE.CanvasTexture(c)
}

function StarLayer({
  count,
  color,
  size,
  opacity = 0.9,
  rMin,
  rMax,
  speed = 0.004,
}: {
  count: number
  color: string
  size: number
  opacity?: number
  rMin: number
  rMax: number
  speed?: number
}) {
  const ref = useRef<THREE.Points>(null!)
  const geo = useMemo(() => {
    const pos = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) {
      let x = 0, y = 0, z = 0
      do {
        const r = rMin + Math.random() * (rMax - rMin)
        const th = Math.random() * Math.PI * 2
        const ph = Math.acos(2 * Math.random() - 1)
        x = r * Math.sin(ph) * Math.cos(th)
        y = r * Math.sin(ph) * Math.sin(th) * 0.62
        z = r * Math.cos(ph) - 30
      } while (z > 8) // evita estrellas demasiado cerca de la cámara
      pos[i * 3] = x
      pos[i * 3 + 1] = y
      pos[i * 3 + 2] = z
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    return g
  }, [count, rMin, rMax])

  useFrame((_, dt) => {
    ref.current.rotation.y += Math.min(dt,.1) * speed
  })

  return (
    <points ref={ref} geometry={geo} frustumCulled={false}>
      <pointsMaterial
        color={color}
        size={size}
        sizeAttenuation
        transparent
        opacity={opacity}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  )
}

function ShootingStar() {
  const ref = useRef<THREE.Mesh>(null!)
  const tex = useMemo(() => streakTexture(), [])
  const st = useRef({
    t: 2,
    wait: 1.5,
    dur: 1.2,
    from: new THREE.Vector3(),
    to: new THREE.Vector3(),
  })
  useEffect(()=>()=>tex.dispose(),[tex])
  const dir = useMemo(() => new THREE.Vector3(), [])
  const xAxis = useMemo(() => new THREE.Vector3(1, 0, 0), [])

  useFrame((_, dt) => {
    const s = st.current
    const mat = ref.current.material as THREE.MeshBasicMaterial
    if (s.wait > 0) {
      s.wait -= dt
      mat.opacity = 0
      return
    }
    if (s.t >= 1) {
      s.t = 0
      s.dur = 0.9 + Math.random() * 0.9
      const slope = 0.55 + Math.random() * 0.5 // pendiente descendente
      s.from.set((Math.random() * 2 - 1) * 34, 10 + Math.random() * 14, -48 - Math.random() * 22)
      const len = 24 + Math.random() * 14
      s.to.set(s.from.x - len, s.from.y - len * slope, s.from.z)
      dir.copy(s.to).sub(s.from).normalize()
    }
    s.t += dt / s.dur
    const p = Math.min(1, s.t)
    mat.opacity = Math.sin(p * Math.PI) * 0.95
    ref.current.position.lerpVectors(s.from, s.to, p)
    ref.current.quaternion.setFromUnitVectors(xAxis, dir)
    if (s.t >= 1) s.wait = 3 + Math.random() * 6
  })

  return (
    <mesh ref={ref} frustumCulled={false}>
      <planeGeometry args={[9, 0.55]} />
      <meshBasicMaterial
        map={tex}
        transparent
        opacity={0}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        side={THREE.DoubleSide}
      />
    </mesh>
  )
}

const noise=`
float hash(vec2 x){vec3 p=fract(x.xyx*.1031); p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
float n(vec2 x){
 vec2 f=fract(x);f=f*f*(3.-2.*f);vec2 p=floor(x);
 return mix(mix(hash(p),hash(p+vec2(1.,0.)),f.x),mix(hash(p+vec2(0.,1.)),hash(p+1.),f.x),f.y);
}
float cloud(vec2 q){
 float v=0.,w=.51;
 for(int i=0;i<5;i++){v+=w*n(q);q=mat2(1.61,1.27,-1.27,1.61)*q+3.5;w*=.5;}
 return v;
}`
const screen=`
varying vec2 v;
void main(){v=uv;gl_Position=vec4(position.xy,1.,1.);}`
const atmosphere=`
varying vec2 v;uniform float time,aspect,kind;uniform vec2 mouse;
`+noise+`
void main(){
 float t=time;
 vec2 p=(v-.5)*vec2(aspect,1.)+mouse*.065;
 vec3 c=vec3(0.);
 if(kind<2.5){
  if(kind>1.5){
   vec2 q=mat2(.92,.39,-.39,.92)*(p-vec2(-.23,.13));
   q.y*=1.85;float d=length(q);
   float a=atan(q.y,q.x)+t*.052+d*7.;
   float arms=pow(.52+.48*cos(a*3.+1.5*n(q*8.)),3.);
   float fog=cloud(vec2(cos(a),sin(a))*d*8.+.02*t);
   c=vec3(.8,.52,1.)*exp(-5.*d)*(.32+arms*2.)*fog+vec3(1.,.8,.58)*exp(-19.*d);
  }
  vec2 q=p*2.6+vec2(.016*t,.055*sin(t*.25));
  float w=cloud(q+vec2(0.,.042*t));
  float h=cloud(q+2.*w-.04*t);
  float dust=cloud(q*8.+4.*h);
  float a=pow(w,2.)*h*(1.+dust*1.7);
  c+=mix(vec3(.12,.42,1.),vec3(.93,.19,.61),smoothstep(.3,.76,h))*a*(kind<.5?.97:.47);
 }else if(kind<3.5){
  float x=p.x;
  float y=v.y;
  bool lake=y<.32;
  if(lake){y=.64-y*1.8+.045*n(vec2(x*44.,y*170.+t));x+=.027*sin(y*75.+t);}
  for(int i=0;i<3;i++){
   float l=float(i);
   float u=x+.06*sin(6.*x+.25*t+l)+.033*t+l;
   float base=.62+.064*l+.064*sin(4.*u+.4*t+l)+.037*sin(u*11.+l);
   float dy=y-base;
   float ray=smoothstep(-.033,.02,dy)*exp(-7.*max(0.,dy))*(.41+.54*n(vec2(u*120.+dy*4.,t*.6))+ .26*sin(23.*u));
   c+=mix(vec3(.06,.95,.6),vec3(.42,.12,.96),smoothstep(.015,.22,dy))*ray*.68;
  }
  if(lake)c*=.42;
 }else{
  float u=p.x+v.y*.43;
  c=vec3(.85,.87,.54)*pow(n(vec2(13.*u+t*.13,t*.17)),3.)*v.y*.19;
  if(v.y<.18)c+=vec3(.48,.81,.95)*pow(n(vec2(22.*p.x+t*.5,v.y*220.+t)),10.)*.18;
 }
 gl_FragColor=vec4(c,kind>2.5?min(.88,max(c.r,max(c.g,c.b))+.07):1.);
}`
function SkyLight({kind,look}:{kind:number,look:THREE.Vector2}){
 const uniforms=useMemo(()=>({time:{value:0},aspect:{value:1},kind:{value:kind},mouse:{value:look}}),[kind,look])
 useFrame(({size},dt)=>{
  uniforms.time.value+=Math.min(dt,.08)
  uniforms.aspect.value=size.width/size.height
 })
 return <mesh renderOrder={-10} frustumCulled={false}>
  <planeGeometry args={[2,2]}/>
  <shaderMaterial uniforms={uniforms} vertexShader={screen} fragmentShader={atmosphere} premultipliedAlpha transparent blending={THREE.AdditiveBlending} depthWrite={false} depthTest={false}/>
 </mesh>
}
const vertex=`varying vec3 point;varying vec3 normalV;
void main(){point=position;normalV=normalMatrix*normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`
const planet=`varying vec3 point;varying vec3 normalV;`+noise+`
void main(){
 vec3 p=normalize(point),N=normalize(normalV);
 float f=cloud(p.xy*4.+p.z*.82);
 float latitude=p.y+.1*(f-.5);
 float bands=.5+.28*sin(latitude*23.)+.12*sin(latitude*51.)+.1*sin(latitude*122.);
 vec3 gas=mix(vec3(.23,.17,.47),vec3(.98,.69,.55),bands);
 gas=mix(gas,vec3(.94,.88,1.),.42*smoothstep(.45,.83,f));
 float light=dot(N,normalize(vec3(-.79,.68,.33)));
 float rim=pow(1.-max(0.,N.z),2.7);
 gl_FragColor=vec4(gas*(.09+.98*smoothstep(-.35,.8,light))+vec3(.5,.6,1.)*rim*(.55+light*.38),1.);
}`
function Orbit(){
 const core=useRef<THREE.Mesh>(null!),satellite=useRef<THREE.Group>(null!)
 const aspect=useThree(s=>s.size.width/s.size.height)
 const radius=Math.min(2.55,aspect*3.2)
 useFrame((_,d)=>{
  core.current.rotation.y+=Math.min(d,.09)*.14
  satellite.current.rotation.y+=Math.min(d,.09)*.22
 })
 return <group position={[aspect*5.34,4.89,0]} rotation={[.31,0,.36]} scale={radius}>
  <mesh ref={core}><sphereGeometry args={[1,64,48]}/><shaderMaterial vertexShader={vertex} fragmentShader={planet}/></mesh>
  <mesh rotation={[-Math.PI/2,0,0]}>
   <ringGeometry args={[1.23,1.97,144]}/>
   <shaderMaterial vertexShader={vertex} side={THREE.DoubleSide} transparent depthWrite={false} fragmentShader={`
    varying vec3 point;void main(){float r=length(point);float a=.42+.14*sin(112.*r)+.15*sin(r*38.);
    gl_FragColor=vec4(mix(vec3(.62,.56,.98),vec3(1.,.82,.63),.5+.5*cos(21.*r)),a*(1.-smoothstep(1.8,1.98,r))*(abs(r-1.59)<.032?.06:1.));}`}/>
  </mesh>
  <group ref={satellite}>
   <mesh position={[-2.08,.42,.65]} scale={.17}><sphereGeometry args={[1,24,16]}/><meshStandardMaterial color="#f6e0d8"/></mesh>
  </group>
  <directionalLight position={[-4,6,3]} intensity={3}/><ambientLight intensity={.23}/>
 </group>
}
function Drift({kind}:{kind:number}){
 const count=kind===5?80:145
 const ref=useRef<THREE.InstancedMesh>(null!)
 const aspect=useThree(s=>s.size.width/s.size.height)
 const sim=useMemo(()=>Array.from({length:count},()=>({x:Math.random()-.5,y:Math.random(),z:Math.random()*14-8,r:Math.random(),phase:Math.random()*6.28})),[count])
 const tmp=useMemo(()=>new THREE.Object3D(),[])
 const clock=useRef(0)
 useFrame((_,dt)=>{
  const t=clock.current+=Math.min(.075,dt)
  sim.forEach(({x,y,z,r,phase},i)=>{
   const h=(16-z)*1.19,s=phase+t*(.5+r*.55)
   const leaf=kind===5||kind===4&&i%7===0
   const fall=kind===3||leaf
   tmp.position.set(x*h*aspect+Math.sin(s+phase)*(leaf?1.14:.47),h*(fall?.5-(y+t*(.018+r*.032))%1:y-.5)+.3*Math.sin(s*.97),z)
   tmp.rotation.set(leaf?s*.88:0,leaf?Math.sin(s)*1.3:0,s+phase)
   const w=leaf?.055+.085*r:kind===3?.017+r*.024:.012+.05*(.52+.5*Math.sin(s*2.4))
   tmp.scale.set(w,w*(leaf?.51:1),w*.22)
   tmp.updateMatrix();ref.current.setMatrixAt(i,tmp.matrix)
  })
  ref.current.instanceMatrix.needsUpdate=true
 })
 return <instancedMesh ref={ref} args={[undefined,undefined,count]} frustumCulled={false}>
  <sphereGeometry args={[1,8,5]}/>
  <meshBasicMaterial transparent opacity={.88} color={kind===3?'#ceefff':kind===4?'#ffe683':'#ffd0de'} blending={kind===4?THREE.AdditiveBlending:THREE.NormalBlending}/>
 </instancedMesh>
}
function Rig({ children,target,look }: { children: ReactNode,target:THREE.Vector2,look:THREE.Vector2 }) {
 const ref=useRef<THREE.Group>(null!)
 useFrame((_,dt)=>{
  look.lerp(target,Math.min(.26,dt*3))
  ref.current.rotation.y=.072*look.x
  ref.current.rotation.x=-.05*look.y
  ref.current.position.x=-.64*look.x
  ref.current.position.y=.43*look.y
 })
 return <group ref={ref}>{children}</group>
}
let supported:boolean|undefined
function canRender(){
 if(supported!==undefined)return supported
 const gl=document.createElement('canvas').getContext('webgl2')
 supported=!!gl
 gl?.getExtension('WEBGL_lose_context')?.loseContext()
 return supported
}
export default function SpaceBackground({sky}:{sky:string}){
 const [active,set]=useState(true),[reduced,reduce]=useState(false),[enabled,enable]=useState(false)
 const surface=useRef<HTMLDivElement>(null)
 const [target,look]=useMemo(()=>[new THREE.Vector2(),new THREE.Vector2()],[])
 const kind=Math.max(0,['estrellas','planetas','galaxia','aurora','bosque','jardin'].indexOf(sky))
 useEffect(()=>{
  try{enable(canRender())}catch{}
  const media=matchMedia('(prefers-reduced-motion: reduce)')
  const sync=()=>{set(!document.hidden);reduce(media.matches)}
  const pointer=(e:PointerEvent)=>{
   if(media.matches)return
   target.set(e.clientX/innerWidth*2-1,e.clientY/innerHeight*2-1)
   surface.current?.style.setProperty('--pan-x',-target.x*3+'%')
   surface.current?.style.setProperty('--pan-y',-target.y*2+'%')
  }
  sync();media.addEventListener('change',sync);document.addEventListener('visibilitychange',sync)
  window.addEventListener('pointermove',pointer,{passive:true})
  window.addEventListener('pointerdown',pointer,{passive:true})
  return ()=>{
   document.removeEventListener('visibilitychange',sync);media.removeEventListener('change',sync)
   window.removeEventListener('pointermove',pointer);window.removeEventListener('pointerdown',pointer)
  }
 },[target])
 return <div ref={surface} className={'space-canvas '+(enabled?'':'no-gl')} aria-hidden>
  <div className="horizon" key={sky}/>
  {enabled&&<Canvas frameloop={!active?'never':reduced?'demand':'always'} dpr={[.85,1.25]} camera={{position:[0,0,16],fov:55}} gl={{alpha:true,antialias:false,powerPreference:'low-power'}}>
   <SkyLight kind={kind} look={look}/>
   <Rig target={target} look={look}>
    {kind<3?<><StarLayer count={2500} color="#fcf7ff" size={.32} rMin={40} rMax={95} speed={.005}/>
      <StarLayer count={580} color="#ffd0b9" size={.63} rMin={38} rMax={80} speed={.009}/>
      <ShootingStar/>{kind===1&&<Orbit/>}</>:<Drift kind={kind}/>}
   </Rig>
  </Canvas>}
 </div>
}
