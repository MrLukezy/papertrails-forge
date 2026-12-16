// 预警贴在纸面之上。外圈固定在真实判定边缘，内圈推进到外圈时出招。
import * as THREE from 'three';
import { clamp } from './util.js';

function decal(scene, geometry, color, opacity, flat = false) {
  const m = new THREE.Mesh(flat ? geometry : geometry.rotateX(-Math.PI/2),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite:false }));
  m.renderOrder = 6;
  m.visible = false;
  scene.add(m);
  return m;
}

// 一张固定的纸印遮罩保留判定外沿，环内让出主角脚下位置。
function makeImprint() {
  const cv=document.createElement('canvas');
  cv.width=cv.height=256;
  const c=cv.getContext('2d');
  c.translate(128,128);
  const g=c.createRadialGradient(0,0,0,0,0,128);
  g.addColorStop(0,'rgba(255,255,255,.16)');
  g.addColorStop(.68,'rgba(255,255,255,.47)');
  g.addColorStop(1,'white');
  c.fillStyle=g;c.fillRect(-128,-128,256,256);
  c.lineWidth=3;c.fillStyle=c.strokeStyle='#fff';
  for(let i=0;i<12;i++){
    c.rotate(Math.PI/6);
    c.beginPath();c.arc(0,0,106,-.17,.17);c.stroke();
    c.beginPath();c.moveTo(0,116);c.lineTo(6,106);c.lineTo(0,86);c.lineTo(-6,106);c.fill();
    c.beginPath();c.moveTo(0,85);c.lineTo(35,61);c.lineTo(74,42.5);c.stroke();
  }
  const map=new THREE.CanvasTexture(cv);
  return map;
}

export class Marks {
  constructor(scene) {
    this.area = decal(scene, new THREE.CircleGeometry(1,56), '#ed361c', .72);
    this.area.material.map=makeImprint();
    this.edge = decal(scene, new THREE.RingGeometry(0.963,1,56), '#ffefab', 1);
    this.time = decal(scene, new THREE.RingGeometry(0.935,1,56), '#ef4925', 1);
    this.lane = decal(scene, new THREE.PlaneGeometry(1,1), '#df3323', 0.48);
    this.line = decal(scene, new THREE.PlaneGeometry(1,1), '#fff3c1', 0.95);
    // 扇射预警使用实际弹道，合成一次绘制。
    this.rays = new THREE.InstancedMesh(this.lane.geometry,this.lane.material,7);
    this.rays.frustumCulled = false;
    this.rays.renderOrder = 6;
    this.rays.visible = false;
    scene.add(this.rays);
    this.parts = [this.rays,this.area,this.edge,this.time,this.lane,this.line];
  }
  set visible(v) { if (!v) for (const m of this.parts) m.visible = false; }
  update(b,p,r) {
    this.visible = false;
    if (!b || b.dead) return;
    if (b.state === 'tired') {
      this.edge.visible = true;
      this.edge.material.color.set('#ffe07b');
      this.edge.position.set(b.x,0.125,b.z);
      this.edge.scale.setScalar(b.r+0.24);
      return;
    }
    if (b.state !== 'aim') return;
    const t = clamp(1-b.stateT/b.wind,0.02,1);
    this.area.rotation.y = t*.47;
    if (b.move === 'fan') {
      const n = b.phase === 1 ? 5 : 7;
      this.rays.visible = true;
      this.rays.count = n;
      for (let i=0; i<n; i++) {
        const a = b.rot + (i-(n-1)/2)*0.205;
        this.lane.position.set(b.x+Math.sin(a)*5,0.13,b.z+Math.cos(a)*5);
        this.lane.rotation.y = a;
        this.lane.scale.set(0.12+t*0.22,1,10);
        this.lane.updateMatrix();
        this.rays.setMatrixAt(i,this.lane.matrix);
      }
      this.rays.instanceMatrix.needsUpdate = true;
    } else if (b.move === 'dash') {
      const len = Math.hypot(b.tx-b.x,b.tz-b.z);
      for (const m of [this.lane, this.line]) {
        const l = m === this.line ? len*t : len;
        m.visible = true;
        m.position.set(b.x+Math.sin(b.rot)*l/2,m === this.line ? 0.15 : 0.13,b.z+Math.cos(b.rot)*l/2);
        m.rotation.y = b.rot;
        m.scale.set(m === this.line ? 0.14 : b.radius*2,1,l);
      }
    } else if (!['ice','spores','flames','press'].includes(b.move)) {
      this.edge.material.color.set('#fff4c4');
      for (const m of [this.area,this.edge,this.time]) {
        m.visible = true;
        m.position.set(b.tx,m === this.area ? 0.11 : 0.14,b.tz);
        m.scale.setScalar(b.radius * (m === this.time ? t : 1));
      }
    }
  }
}

const COLORS = { seal:'#ce2647', ink:'#542968', frost:'#309cdf', ember:'#ed431e' };
export class Pools {
  constructor(scene) {
    this.list = [];
    this.free = [];
    const disc = new THREE.CircleGeometry(1,24).rotateX(-Math.PI/2);
    const ring = new THREE.RingGeometry(0.91,1,24).rotateX(-Math.PI/2);
    for (let i = 0; i < 6; i++) {
      const mesh = decal(scene,disc, COLORS.ink, 0.45, true);
      const rim = decal(scene,ring, '#ffe49a', 0.95, true);
      this.free.push({mesh,rim});
    }
  }
  spawn(x,z,r,life=3.2,kind='ink') {
    const p = this.free.pop();
    if (!p) return;
    Object.assign(p,{x,z,r,life,kind,age:0,tick:0});
    p.mesh.position.set(x,0.11,z);
    p.rim.position.set(x,0.125,z);
    p.rim.scale.setScalar(r);
    p.mesh.material.color.set(COLORS[kind]);
    p.rim.material.color.set(kind === 'frost' ? '#c8faff' : '#ffba58');
    p.mesh.visible = p.rim.visible = true;
    this.list.push(p);
  }
  update(dt,g) {
    const pl = g.player;
    for (let i=this.list.length-1;i>=0;i--) {
      const p = this.list[i];
      p.age += dt;
      if (p.age >= p.life) { this.remove(i); continue; }
      const f = Math.min(1,p.age/(p.kind==='seal'?1.05:.85));
      p.mesh.scale.setScalar(p.r*f);
      p.mesh.material.opacity = (0.16+0.46*f)*Math.min(1,(p.life-p.age)*4);
      p.tick -= dt;
      if(p.kind==='seal' && p.age>=1.05 && p.age-dt<1.05)g.fx.wave(p.x,p.z,p.r,0xf87545);
      if (f < 1 || (pl.x-p.x)**2+(pl.z-p.z)**2 >= p.r*p.r) continue;
      if (p.kind === 'frost') pl.chill = 0.38;
      else if (p.tick <= 0) {
        p.tick = 1.1;
        // 初灯首次教学的地印只扣一心，失误后还有机会练习躲避。
        const sealDamage=g.rogue.zoneIndex===0 ? 1 : g.boss ? 3 : 2;
        g.hurtPlayer(p.kind === 'seal' ? sealDamage : p.kind === 'ember' ? 2 : 1, p.kind);
      }
    }
  }
  remove(i) {
    const p = this.list[i];
    p.mesh.visible = p.rim.visible = false;
    this.free.push(p);
    this.list[i] = this.list[this.list.length-1];
    this.list.pop();
  }
  clear() { while (this.list.length) this.remove(this.list.length-1); }
}
