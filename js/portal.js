import * as THREE from 'three';

// 门留在战场上，光点和路标把玩家引向门心。
export class Portal{
  constructor(scene){
    const root=this.root=new THREE.Group();
    scene.add(root);root.visible=false;
    const box=new THREE.BoxGeometry(),post=new THREE.CylinderGeometry(.5,.5,1,8);
    const mat=color=>new THREE.MeshBasicMaterial({color});
    const red=mat('#a23214'),gold=mat('#ffc954'),wood=mat('#512a19'),cream=mat('#fff2b2'),jade=mat('#164642');
    const add=(geo,m,x,y,z,w,h,d)=>{
      const a=new THREE.Mesh(geo,m);
      a.position.set(x,y,z);a.scale.set(w,h,d);root.add(a);
      return a;
    };
    for(const sign of [-1,1]){
      const x=sign*2;
      add(box,wood,x,2,0,.38,4,.38);
      add(box,red,x,2,.04,.33,3.9,.39);
      for(const y of [.25,3.5])add(box,gold,x,y,0,.45,.23,.46);
      add(box,jade,x,.19,0,.62,.38,.62);
      add(box,wood,x*1.23,3.26,0,.06,.77,.06);
      add(post,red,x*1.23,2.94,0,.57,.92,.57);
      add(post,cream,x*1.23,2.95,0,.61,.66,.61);
      add(box,gold,sign*1.85,4.32,0,2.33,.19,.73).rotation.z=sign*.17;
      add(box,jade,sign*1.85,4.46,0,2.36,.16,.78).rotation.z=sign*.17;
    }
    add(box,red,0,3.8,0,5.88,.33,.52);
    add(box,jade,0,4.03,0,3.56,.4,.75);
    add(box,gold,0,4.13,.46,.93,.93,.14).rotation.z=Math.PI/4;
    add(box,red,0,4.13,.56,.65,.65,.12).rotation.z=Math.PI/4;
    const ring=new THREE.TorusGeometry(1.62,.066,6,48);
    this.ring=add(ring,cream,0,1.84,0,1,1,1);
    const veil=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,
      uniforms:{phase:{value:0}},vertexShader:'varying vec2 v;void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:'varying vec2 v;uniform float phase;void main(){float r=length(v);float k=sin(27.*r-phase*3.+v.y*2.);gl_FragColor=vec4(mix(vec3(.3,.79,.77),vec3(1.,.85,.36),r*r),.47+.32*r+.13*k);}'});
    this.veil=add(new THREE.CircleGeometry(1.62,48),veil,0,1.84,0,1,1,1);
    for(let j=0;j<11;j++)add(box,j%2?gold:cream,0,.086,1.2+j*1.17,.35,.03,.35).rotation.y=Math.PI/4;
    this.motes=Array.from({length:18},(_,i)=>add(box,i%3?gold:cream,0,0,.14,.1,.1,.1));
  }
  update(g){
    const a=g.rogue.portal;
    this.root.visible=!!a;
    if(!a)return;
    this.root.position.set(a.x,0,a.z);
    const t=g.reducedMotion?0:g.time;
    this.veil.material.uniforms.phase.value=t;
    this.ring.scale.setScalar(1+.032*Math.sin(t*3));
    this.motes.forEach((m,i)=>{
      const q=t*.47+i*2.399,r=1.19+.46*Math.cos(q*3+i);
      m.position.set(r*Math.cos(q),1.84+r*Math.sin(q),.22);
      m.rotation.z=q;
    });
  }
}

function describe(g){
  const r=g.rogue,p=g.player,s=g.world.local;
  if(!s||g.state!=='play'||r.guard||g.intro)return '';
  if(r.portal)return '驿路灯门 · 走入门中'+r.portal.name;
  if(r.stage!=='explore')return '';
  const near=(o,d)=>o&&Math.hypot(o.x-p.x,o.z-p.z)<d;
  const b=s.bridge;
  if(near(s.npc,8))return s.npc.name+' · 安全区';
  if(near(s.shrine,5))return s.shrine.name+' · '+(s.shrine.looted?'已搜寻':'可搜寻');
  if(near(s.shop,6))return '纸摊 · 补给与交易';
  if(near(s.stele,10))return s.stele.name+' · '+(s!==r.stop?'已收复':s.tasks?.some(a=>!a.done)?'还需找回两枚铜铃':'首领战场');
  if(b?.half&&Math.abs(p.z-b.z)<b.half+6){
    if(b.lamps){
      const n=b.lamps.filter(l=>l.lit).length;
      return g.ferry?'双灯渡 · 竹筏渡河中':n<2?'双灯渡 · 走近岸灯点亮 '+n+'/2':'双灯渡 · 走到竹筏前登船';
    }
    return b.open?'深水河 · 沿木桥过河':s.tasks[0].done?'杉木桥 · 杉木梁已备好':'深水河 · 先取回杉木梁';
  }
  if(s.tasks){
    if(Math.abs(p.z-s.terrain.z)<s.terrain.half+3)return '碧波湖 · 浅水可涉，移速降低';
    if(Math.abs(p.z-s.ford.z)<s.ford.half+5)return '听泉河 · 深水，只能踏石过河';
    const a=s.tasks.find(t=>near(t.post||t,14));
    if(a)return (a===s.tasks[0]?'木料场':a.name)+' · '+(a.done?'已收复':a.drop?'靠近拾取'+a.item:'击退守卫，取回'+a.item);
  }
  if(near(s.terrain,6.5))return s.land+' · '+['涉水减速','踏苔加速','沙地减速','冰面加速','花田回血'][s.index===6?0:s.index%5];
  if(near(s.ford,8))return (s.index===1?'苔石径':'渡灯汀')+' · 白石可加速';
  if(near(s.start,13))return ['拾灯村 · 村口','松林驿 · 雨林入口'][s.index]||'驿路 · '+s.weather;
  if(near(s.gate,7))return s.index===1?'松针径 · 跟随信鸟':'小狐巷 · 村道';
  if(g.nearHouse)return '驿舍 · 可搜寻';
  const den=s.dens?.find(d=>near(d,14));
  if(den)return den.name+' · '+(den.down?'已收复':'首领领地');
  if(s.tasks){
    if(p.z>s.terrain.z)return '拾灯村 · 村外草甸';
    if(p.z>b.z)return '杉木林 · 河岸小路';
    return p.z>s.ford.z?'风铃古道 · 山间草甸':'钟楼山麓 · 林间小径';
  }
  if(b?.lamps)return p.z>b.z?'松针径 · 雨林小径':'引蛾林 · 北岸松林';
  return '驿路 · '+s.weather;
}
export function locationLabel(g){
  const el=document.getElementById('locality');
  if(!el)return;
  const desc=describe(g);
  if(desc!==el.textContent){
    el.textContent=desc;
    el.classList.toggle('on',!!desc);
  }
}
