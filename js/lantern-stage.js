import {lanternSprite,meadowFlies} from './lantern-guides.js';
import {AttackSignals} from './lantern-signals.js';
import {Afterglow} from './lantern-afterglow.js';
import {LanternSkills} from './lantern-skills.js';
import {Atmosphere} from './lantern-atmosphere.js';
import {frame,partyFrame,reelFrame} from './lantern-film.js';
import * as T from 'three';
import {Motion,heroFrame,companionFrame} from './lantern-motion.js';
import {valley} from './lantern-valley.js';
import {mountainScene} from './lantern-pass-art.js';
import {P} from './geo.js';
import {setCardOpacity,propOpacity} from './prop-visibility.js';
import {Cards,paperHouse} from './paper-craft.js';
import {rng} from './util.js';
import {InkCast,cutout} from './lantern-cast.js';
import {PaperShadows} from './lantern-shadows.js';
import {illustration,print} from './lantern-print.js';

const gold='#ffcf61';
export class LanternStage {
  constructor(g,page,land){
    const center=land.end;this.people=[];this.motion=new Motion(page?"boy":"mother");
    const night=this.night=!page,market=!page;
    this.scenery=[];this.fields=[];this.forkGroups=[];
    this.root=new T.Group();g.scene.add(this.root);
    this.lights=[];this.marks=[];this.maps=new Map();this.tilted=[];
    const r=rng(901+land.id),{uv,tex}=g.story.atlas;
    const material=(opts={})=>new T.MeshBasicMaterial({side:T.DoubleSide,...opts});
    const paper=this.paper=material({map:tex,vertexColors:true,alphaTest:.38});
    this.shadow=material({map:tex,vertexColors:true,transparent:true,depthWrite:false,opacity:.62});
    this.uv=uv;this.glowMap=g.glowTex;
    const shade=new Cards(uv),gardens=new Cards(uv),homes=new Cards(uv);
    const contact=(x,z,w,h)=>shade.flat('shade',x,.025,z,w,h,night?'#160d28':'#552910');
    const add=(o,x=0,y=0,z=0)=>{o.position.set(x,y,z);this.root.add(o);return o;};
    g.scene.background.set(night?'#151533':'#f7d797');
    g.scene.fog=new T.Fog(night?'#282449':'#f8d58f',18,37);
    g.hemi.color.set(night?'#d3d8ff':'#fff6dc');
    g.hemi.groundColor.set(night?'#aa8599':'#ac7242');
    g.sun.color.set(night?'#ffc588':'#ffedcb');
    g.sun.position.set(-7,15,5);g.sun.target.position.set(0,0,0);
    if(market){
      // 林道在这里展开成一片空地，边缘渐隐，接回底纸上通往远山的路。
      const clearing=print(({c,poly,line})=>{
        const noise=rng(713),pool=c.createRadialGradient(128,128,0,128,128,128);
        pool.addColorStop(0,'#856260');
        pool.addColorStop(.42,'#564965');
        pool.addColorStop(.69,'#303451f2');
        pool.addColorStop(1,'#27294300');
        c.fillStyle=pool;c.fillRect(0,0,256,256);
        for(let i=0;i<520;i++){
          const a=noise()*Math.PI*2,d=22+noise()*102;
          c.save();c.translate(128+Math.cos(a)*d,128+Math.sin(a)*d);
          c.rotate(noise()*Math.PI);
          c.globalAlpha=Math.min(1,d/100,(128-d)/18);
          if(i%3)line('#ffdeb039',.28,-.6,0,.6,0);
          else poly(i%2?'#e9a95976':'#d35c496b',-1.58,0,-.35,-.71,1.57,0,-.13,.44);
          c.restore();
        }
      },1024);
      this.square=add(new T.Mesh(new T.PlaneGeometry(22,20),material({map:clearing,transparent:true,depthWrite:false})));
      this.square.rotation.x=-Math.PI/2;
      this.square.renderOrder=-1;
    }
    if(night){
      const sky=this.sky=this.card('sky',0,-.6,-14,55,21);
      sky.material.fog=false;
      this.horizon=new T.Group();this.root.add(this.horizon);
      this.horizon.add(sky);
    }
    // 和书封的立树一样，两片花纸沿树干十字插接，背纸颜色略深。
    this.boughs=[];
    const tree=(key,x,z,w,h,angle)=>{
      if(page)this.boughs.push({key,x,z,w,h,angle,first:gardens.v.length/3});
      gardens.stand(key,x,z,w,h,angle);
      gardens.stand(key,x,z,w*.8,h*.98,angle-Math.PI/2+.12,'#e8bc91');
      contact(x+.12,z,w*1.29,w*.53);
    };
    const foliage=(x,z,size=1)=>{
      const fir=page&&x< -24&&z>22&&r()<.7;
      const palette=z>4&&x> -24&&x<40?['maple','maple','ochre','ochre','jade']:['maple','ochre','jade'];
      const key=fir?'pine':palette[Math.floor(r()*palette.length)];
      const angle=r()*.58-.29;
      if(land.gmRoad?.near(x,z,2.36))return false;
      tree(key,x,z,(fir?1.93:2.41)*size,2.94*size,angle);
      return true;
    };
    const flowers=(x,z,n=3)=>{
      for(let i=0;i<n;i++){
        const u=x+(i-(n-1)*.5)*(page?.79:.56),v=z+r()*.43;
        const key=['rose','hedge','wild'][Math.floor(r()*3)],w=1+r()*(page?.56:.61);
        const h=page?w*(.78+r()*.22):.52+r()*.42,angle=(r()-.5)*(page?.52:.72);
        if(land.gmRoad?.near(u,v,1.46))continue;
        gardens.stand(key,u,v,w,h,angle);
        contact(u,v,1.59,.66);
      }
    };
    this.nearHomes=[];
    const cottage=(x,z,size,a,slate=false)=>{
      const nearby=!!page;
      const cards=nearby?new Cards(uv):homes;
      paperHouse(cards,x,z,size,a,slate?'slate':'roof');
      if(nearby){
        const mesh=add(cards.mesh(paper));mesh.castShadow=true;
        this.nearHomes.push({x,z,mesh});
      }
      contact(x,z,4.9*size,3.9*size);
      if(!nearby){
        gardens.stand('rail',x,z+size*1.37,2.62*size,.83*size,a*.42);
        flowers(x,z+size*1.55,5);
        return;
      }
      // 门外留空，两侧分开放置矮篱，纸偶能沿着路直接走到门口。
      for(const side of [-1,1]){
        const u=x+side*1.69*size,v=z+size*(1.14+side*a);
        if(!land.gmRoad?.near(u,v,1.33))gardens.stand('rail',u,v,1.52*size,.76*size,a*.55);
        flowers(u,v+.37,2);
      }
    };
    const scene={add,material,cottage,foliage,tree,flowers,gardens,contact};
    this.floor=market?mountainScene(this,land,scene):valley(this,page,land,scene);
    if(market)for(const d of [-1,1]){
      // 靠山一侧留出望向灯市的缺口，镜头下沿只铺矮草和碎石。
      for(let i=0;i<14;i++){
        const x=d*(i<5?3.7+i*2.15:10+r()*2.7);
        const z=i<5?-10.6-r()*2.5:-8.6+(i-5)*2.23+r();
        const size=.83+r()*.61;
        gardens.stand(i%4===3?'jade':'pine',x,z,3.23*size,4.27*size,r()*.46-.23,i%2?'#91a8d3':'#7080bb');
        contact(x,z,3.52*size,1.66*size);
        gardens.stand('wild',x-d*.96,z+.38,1.73,.81,0,'#a9aad8');
        if(i%3===0)gardens.stand('rock',x-d*1.47,z+.72,1.43,.85,0,'#aaa0c6');
      }
      for(let i=0;i<6;i++){
        const x=d*(3.42+i*1.66),z=8.55+r()*1.86;
        gardens.stand(i%3?'wild':'rock',x,z,1.32+r(),.52+r()*.45,0,'#a4a4c8');
        contact(x,z,1.8,.81);
      }
    }
    add(homes.mesh(paper));const grove=add(gardens.mesh(paper)),shadows=add(shade.mesh(this.shadow));
    if(page){
      this.canopy=grove.material=paper.clone();
      // 目录里的落影按光向压平同一批纸片。低画质关闭动态阴影时也能看清树冠轮廓。
      const cast=material({map:tex,color:'#693315',transparent:true,depthWrite:false,alphaTest:.023,forceSinglePass:true});
      this.gardenCast=add(new T.Mesh(grove.geometry,cast));
      this.gardenCast.matrixAutoUpdate=false;
      this.gardenCast.renderOrder=-1;
      // 庭院草木和路牌合批绘制。对白时按每张纸片的落脚点整张让出镜头，
      // 避免裁掉半棵树，或只看得到说话人的头顶。
      this.garden=grove.geometry;
      this.groundShade=shadows.geometry;
      for(const geo of [this.garden,this.groundShade]){
        const count=geo.attributes.position.count;
        geo.setIndex(new T.BufferAttribute(count>65535?new Uint32Array(count):new Uint16Array(count),1));
      }
      const flat=this.floor.material;
      this.floor.material=new T.MeshLambertMaterial({map:flat.map});flat.dispose();this.floor.receiveShadow=true;
      this.atmosphere=new Atmosphere(this,land);
    }
    // 近景纸景的折边不与可走动角色争夺深度。
    for(const sheet of page?[this.paper,this.canopy]:[this.paper]){
      sheet.polygonOffset=true;
      sheet.polygonOffsetFactor=1;
      sheet.polygonOffsetUnits=1;
    }
    const lamp=(x,z,h=2.1)=>{
      if(land.gmRoad)({x,z}=land.gmRoad.verge(x,z));
      const post=this.stand('lamp',x,z,h*.74,h);
      const glow=this.glow(x+h*.145,h*.484,z+.05,night?2.48:1.64,0xffa42d);
      this.lights.push({post,glow});
    };
    if(market){
      for(const d of [-1,1]){
        lamp(d*8.36,d*3.94,2.28);
        const row=this.card('garland',d*1.68,.22,-13.35,3.42,1.56);
        row.material.alphaTest=.015;row.material.transparent=true;row.material.depthWrite=false;
        const glow=this.glow(d*1.68,1.25,-13.29,4.1,0xff9e51);
        glow.material.opacity=.47;this.horizon.add(row,glow);
      }
      this.moon=this.card('moon',-2.5,3,-10.3,4,4);
      this.moonGlow=this.glow(-2.5,5,-10.4,8,0xffad60);
      this.horizon.add(this.moon,this.moonGlow);
      lamp(-3.62,-6.64,2.53);
    }else{
      for(const [i,o] of land.roads.entries())lamp(o.x+(i%3===0?-2.16:i%2?-2.2:2.2),o.z-.92,2.12);
    }
    if(page){
      this.bonus=land.forks.map(({x,z})=>{
        const mesh=this.card('spirit',x,.4,z,.98,1.43);
        mesh.add(this.glow(0,.5,0,2.15,0xffbd65));
        // 子节点的 visible 表示尚未拾取，只在上层开关渲染，以免影响存档和地图标点。
        const group=add(new T.Group());group.add(mesh);
        this.forkGroups.push({x,z,group});
        return mesh;
      });
      this.frameGarden(land.home,null);
    }
    this.shadows=new PaperShadows();
    this.dim(g,0);
    this.goal=this.ring('#ffe09b',.973);this.wave=this.ring('#fa6947',.971);
    const rimLight=this.ring('#ffd982',.991);
    rimLight.rotation.x=0;rimLight.position.set(0,0,.012);
    this.wave.add(rimLight);
    const echo=this.ring('#b35276',.991);
    echo.rotation.x=0;echo.position.set(0,0,.01);echo.scale.setScalar(.931);
    this.wave.add(echo);
    this.pointer=new T.Group();this.root.add(this.pointer);
    this.flies=page?meadowFlies(this):Array.from({length:12},(_,i)=>{
      const fire=this.basic(P.ico,i%2?'#ffdf69':'#fffcd4',0,0,0,.057,.057,.057);
      fire.material.fog=false;
      const glow=this.glow(0,0,0,.82,0xffc837);
      fire.add(glow);this.pointer.add(fire);
      return fire;
    });
    this.goal.visible=this.pointer.visible=this.wave.visible=false;
    this.spirit=this.card('spirit',0,1.7,0,.8,1.05);
    this.spirit.add(this.glow(0,.54,0,2.65,0x63deff));this.spirit.visible=false;
    this.ink=new InkCast(this);
    this.fox=this.card('fox',0,0,0,1.43,1.43);this.fox.visible=false;
    this.fox.userData.motion=new Motion('fox');
    if(page)this.shadows.attach(this.fox);
    this.fox.position.set(0,0,0);
    this.heroLight=this.glow(0,0,0,1,0xffb850);this.heroLight.visible=false;
    if(market){
      this.mother=this.hero=this.card('mother',0,0,0,2.17,2.23);
      this.handLamp=this.glow(.68,.97,.04,1.28,0xffab3a);
      this.mother.add(this.handLamp);
    }else{
      this.hero=this.card('boy',0,0,0,1.92,1.92);
      this.back=this.card('back',0,0,0,1.92,1.92);
      this.back.visible=false;
    }
    // 每个纸偶以脚底为锚点参与深度检测。
    this.frames={idle:this.hero};
    if(this.back)this.frames.back=this.back;
    for(const pose of ['stride','raise','hurt','kneel']){
      const o=this.frames[pose]=market?this.card('mother',0,0,0,2.23,2.23):this.card('boy',0,0,0,1.94,1.96);
      o.visible=false;
    }
    for(const o of Object.values(this.frames))this.shadows.attach(o);
    this.skills=new LanternSkills(this);
    this.afterglow=new Afterglow(this);
    if(page)this.signals=new AttackSignals(this);
  }
  gesture(o,index){frame(o,this.maps,'home-reel',index);}
  reel(o,index){reelFrame(this,o,index);}
  stand(key,x,z,w,h){
    const cards=new Cards(this.uv);cards.stand(key,0,0,w,h);
    const obj=cards.mesh(this.paper.clone());
    obj.position.set(x,0,z);this.root.add(obj);
    return obj;
  }
  card(key,x,y,z,w,h){
    const cut=cutout(this.maps,key,w,h);
    if(!cut&&!this.maps.has(key))this.maps.set(key,illustration(key));
    const mat=cut?.material??new T.MeshBasicMaterial({map:this.maps.get(key),alphaTest:.35,side:T.DoubleSide});
    const obj=new T.Mesh(cut?.geometry??new T.PlaneGeometry(w,h).translate(0,h/2,0),mat);
    obj.position.set(x,y,z);this.root.add(obj);
    if(!['garland','moon','sky'].includes(key))this.tilted.push(obj);
    return obj;
  }
  glow(x,y,z,size,color){
    const glow=new T.Sprite(new T.SpriteMaterial({map:this.glowMap,color,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
    glow.scale.setScalar(size);glow.position.set(x,y,z);this.root.add(glow);return glow;
  }
  dim(g,f){
    const night=this.night;
    g.sun.intensity=(night?1.74:2.1)*(1-.85*f);
    g.hemi.intensity=(night?1.92:1.72)*(1-.67*f);
    g.lamp.intensity=(night?3:.35)*(1-f);
    this.shadows.update(g,night);
    this.paper.color.set(night?'#aba0d6':'#fff4dd').multiplyScalar(1-.86*f);
    this.floor.material.color.setScalar(1-.91*f);
    if(this.square)this.square.material.color.copy(this.floor.material.color);
    this.lights.forEach(({post,glow},i)=>{
      const lit=i>=Math.floor(f*this.lights.length);
      post.material.color.set(lit?'#ffffff':'#4a476c');glow.visible=lit;
    });
  }
  frameGarden(p,talk){
    // 雾外的纸片不提交给 GPU。镜头跟随玩家，跨过八步网格或切换对白时才更新。
    const cx=Math.round(p.x/8)*8,cz=Math.round(p.z/8)*8;
    if(cx===this.gardenX&&cz===this.gardenZ&&this.dialogue===talk)return;
    this.gardenX=cx;this.gardenZ=cz;this.dialogue=talk;
    const inView=(x,z)=>Math.abs(x-cx)<52&&Math.abs(z-cz)<52;
    const cutBack=talk&&!talk.scene?2.65:.6;
    for(const geo of [this.garden,this.groundShade]){
      const attr=geo.attributes.position;
      let count=0;
      for(let i=0;i<attr.count;i+=6){
        const x=(attr.getX(i)+attr.getX(i+1))*.5,z=(attr.getZ(i)+attr.getZ(i+1))*.5;
        if(!inView(x,z)||talk&&z>p.z-cutBack&&z<p.z+10&&Math.abs(x-p.x)<3.85)continue;
        for(let j=0;j<6;j++)geo.index.array[count++]=i+j;
      }
      geo.index.needsUpdate=true;geo.setDrawRange(0,count);
    }
    for(const {cards,matrices,colors} of this.fields){
      let count=0;
      for(let i=0;i<matrices.length;i+=16){
        if(!inView(matrices[i+12],matrices[i+14]))continue;
        cards.instanceMatrix.array.set(matrices.subarray(i,i+16),count*16);
        if(colors)cards.instanceColor.array.set(colors.subarray(i/16*3,i/16*3+3),count*3);
        count++;
      }
      cards.count=count;cards.visible=count>0;
      cards.instanceMatrix.needsUpdate=true;
      if(colors)cards.instanceColor.needsUpdate=true;
    }
    for(const {x,z,group} of this.forkGroups)group.visible=inView(x,z);
  }
  pose(g,angle=.44,dt=0){
    for(const o of this.tilted)o.rotation.x=-angle;
    const p=g.player,b=g.story,q=b.talk,near=q&&!q.scene;
    if(this.horizon){
      // 近景对白与山顶特写共享同一轮月亮，俯视赶路时天幕退回山顶。
      this.horizon.position.z=q||b.launch&&!b.leader?b.land.home.z:0;
      for(const lamp of this.passLamps){
        lamp.visible=lamp.position.z>p.z-19&&lamp.position.z<p.z+14;
        if(lamp.visible)lamp.material.opacity=.82+.13*Math.sin(g.time*4+lamp.position.z);
      }
    }
    if(this.garden)this.frameGarden(p,q);
    const partner=q?.actor?.position;
    const inFront=(x,z)=>z>p.z-1.6&&z<p.z+11&&Math.abs(x-p.x)<4.1;
    for(const {x,z,mesh} of this.nearHomes){
      mesh.visible=!(q&&inFront(x,z));
      if(mesh.visible)setCardOpacity(mesh,this.paper,propOpacity(x,z,4.5,p.x,p.z,g.camera,partner));
    }
    if(this.atmosphere)this.atmosphere.update(g,q?0:dt);
    this.shadows.update(g,this.night);
    if(this.back)for(const {post,glow} of this.lights){
      const {x,z}=post.position;
      const front=z>p.z-.34&&z<p.z+2.4&&Math.abs(x+.3-p.x)<1.09;
      post.visible=glow.visible=!(q&&inFront(x,z))&&!front;
    }
    if(this.back)for(const v of b.visits||[]){
      v.obj.visible=!(q&&inFront(v.x,v.z));
      if(q)v.light.visible=false;
    }
    // 灯圈与靠近点灯、堤岸修灯和挡住街灯兽的距离一致。
    if(b.items?.[2]){
      const final=b.leg===2;
      const guard=!(b.reunion||b.ending||b.routed||b.sheltered||b.fallen||q);
      b.items[2].visible=guard&&final;
      const target=b.sites[b.leg];
      this.goal.visible=guard&&(b.page===2||final);
      if(this.goal.visible){
        this.goal.position.set(target.x,.045,target.z);
        this.goal.scale.setScalar(!final?1.65:b.page===2?2.35:2);
      }
    }else this.goal.visible=false;
    if(q)this.pointer.visible=false;
    if(this.back&&this.spirit.visible){
      // 第一页开场才出现灯灵。后续页的引灯和支路拾取物保留原有的冷色轮廓。
      const greeting=near&&b.page===1;
      if(greeting&&!this.maps.has('guide'))this.maps.set('guide',lanternSprite());
      this.spirit.material.map=this.maps.get(greeting?'guide':'spirit');
      this.spirit.scale.set(greeting?1.52:1,greeting?1.16:1,1);
      this.spirit.children[0].visible=!greeting;
    }
    heroFrame(this,g,angle,dt);
    if(this.fox.visible){
      const fox=this.fox,pet=b.pet||{},mode=q?'listen':pet.action||'idle';
      companionFrame(fox,dt,angle,mode,q?p.x-fox.position.x:pet.direction||1,near);
      const m=fox.userData.motion,run=mode==='follow';
      const bringing=q&&q.actor===b.speaker&&b.reunion;
      const index=bringing?11:run?Math.floor(m.age*13)%8:
        mode==='cast'?12+Math.min(3,Math.floor(m.age*10)):mode==='sniff'?[8,9,10,9][Math.floor(m.age*5)%4]:
        m.age<.38?8+Math.floor(m.age*8):11;
      frame(fox,this.maps,'fox-reel',index);
      if(bringing&&!this.blueCord)this.blueCord=this.lampCord();
      if(this.blueCord){
        this.blueCord.visible=!!bringing;
        if(bringing)this.blueCord.rotation.z=.12*Math.sin(q.t*3.5);
      }
      fox.position.y-=([.238,.175,.115,.113,.12,.185,.258,.23,.166,.17,.161,.17,.17,.17,.27,.16][index]||0)*(near?1:.85);
    }
    for(const o of this.people)if(o.visible){
      const role=o.userData.motion.role;
      const escort=o===b.person&&b.escorting;
      const speaking=q?.actor===o&&q.scene[q.index][0]!=='阿拾';
      const emotion=q?(speaking?'speak':'listen'):escort?(b.threat?'scared':b.following?'follow':'idle'):
        b.ending?(role==='son'?'mend':'cheer'):role==='sister'?'bow':
        o===b.ally?b.allyState:'idle';
      companionFrame(o,dt,angle,emotion,p.x-o.position.x,near);
      partyFrame(this,o);
      if(role==='sister'){
        const waving=!near&&Math.hypot(p.x-o.position.x,p.z-o.position.z)<7;
        this.gesture(o,waving?[0,1,2,3,2,3,2,1][Math.floor(g.time*7)%8]:0);
      }
    }
    for(const o of this.bonus||[])if(o.visible)o.position.y=.5+.15*Math.sin(g.time*3);
  }
  lampCord(){
    // 第 11 格是小狐抬头停下的一帧。灯线从嘴边垂落，跟着头部侧转和轻晃。
    const cord=new T.Group();
    cord.position.set(.51,.84,.054);this.fox.add(cord);
    for(const side of [-1,1]){
      const line=new T.CubicBezierCurve3(new T.Vector3(),new T.Vector3(.15*side,-.14,0),
        new T.Vector3(-.04*side,-.35,0),new T.Vector3(.12*side,side<0?-.38:-.52,0));
      const silk=this.basic(new T.TubeGeometry(line,15,.022,6),side<0?'#4996dc':'#86fafa',0,0,0,1,1,1);
      cord.add(silk);
    }
    cord.add(this.basic(P.ico,'#ffe49d',.115,-.52,0,.047,.079,.042));
    cord.add(this.glow(.115,-.52,.02,.62,0x56dfff));
    return cord;
  }
  basic(geo,color,x,y,z,w,h,d){
    const o=new T.Mesh(geo,new T.MeshBasicMaterial({color,side:T.DoubleSide}));
    o.position.set(x,y,z);o.scale.set(w,h,d);this.root.add(o);return o;
  }
  ring(color,inner){
    const o=this.basic(new T.RingGeometry(inner,1,64),color,0,.05,0,1,1,1);
    o.rotation.x=-Math.PI/2;return o;
  }
  mark(i,e){
    const o=this.marks[i]??=this.basic(P.ico,gold,0,0,0,.29,.47,.29);
    o.visible=true;o.position.set(e.x,e.leader?3:e.y+1.65,e.z);
  }
  person(x,z,child=false){
    const role=typeof child==='string'?child:child?'child':'son';
    const o=this.card(role,x,0,z,child===true?1.34:1.83,child===true?1.42:1.87);
    o.userData.motion=new Motion(role);this.people.push(o);
    this.shadows.attach(o);
    return o;
  }
  monster(shadow){
    const w=shadow?4.9:3.9;
    const body=this.card(shadow?'shadow':'beast',0,0,0,w,w);
    body.userData.motion=new Motion(shadow?'night':'beast');
    this.shadows.attach(body);
    if(shadow){
      this.core=this.glow(0,w*.435,.04,1,0xff9a28);
      body.add(this.core);
      return body;
    }
    this.core=this.card('flame',0,w*.144,.04,.96,1.33);
    body.add(this.core);
    this.core.add(this.glow(0,.5,.04,1.9,0xff9238));
    this.core.rotation.x=0;this.tilted.splice(this.tilted.indexOf(this.core),1);
    return body;
  }
  dispose(){
    this.root.removeFromParent();
    this.skills.nail.dispose();
    for(const map of this.maps.values())map.dispose();
    this.floor.material.map.dispose();this.square?.material.map.dispose();
    const materials=new Set(),geometries=new Set();
    this.root.traverse(o=>{
      if((o.isMesh||o.isLine)&&!Object.values(P).includes(o.geometry))geometries.add(o.geometry);
      if(o.isInstancedMesh)o.dispose();
      if(o.material)materials.add(o.material);
    });
    for(const geo of geometries)geo.dispose();
    for(const mat of materials)mat.dispose();
  }
}
