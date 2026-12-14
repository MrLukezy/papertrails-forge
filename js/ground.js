import * as THREE from 'three';
import {actBoard,tickEcho,replay,notes,listening,weights,totals,slideEnds,bellNames} from './puzzles.js';
import {required} from './expedition.js';

export const order=[0,3,4,1,2,5],corners=[2,1,2,0,3,0];
const paint=['#c1543d','#58689c','#298575','#c3882e','#964c7f'];
const verbs={patch:'转动',lamp:'拨灯',line:'铺路',ice:'推舟',scale:'放砝码',tree:'种花',echo:'敲铃'};
export const rules={patch:'转弯接线 · 左上入，右下出',lamp:'切换自己和四邻 · 全部点亮',line:'顺着金线走遍空格，最后入印',ice:'站到箭头推舟 · 滑至岸或冰峰',tree:'行列各一，同字不重，斜角不邻'};
const $=id=>document.getElementById(id);
export const tile=1.34;
const shapes={patch:[3,2],scale:[3,3],echo:[4,1]};
// 同时只有一处机关上屏。四个批次分别画台座、纸面、机关实体和选格。纹理只在谜面改变时更新。
export class Ground{
  constructor(g){
    this.g=g;
    this.root=new THREE.Group();this.root.visible=false;
    g.scene.add(this.root);
    this.active=null;this.selected=-1;
    this.o=new THREE.Object3D();this.col=new THREE.Color();
  }
  init(){
    const a=this.root;
    const cv=this.cv=document.createElement('canvas');cv.width=cv.height=window.__PT_LOW_END__?384:512;
    const map=this.map=new THREE.CanvasTexture(cv);map.colorSpace=THREE.SRGBColorSpace;
    map.generateMipmaps=false;map.minFilter=THREE.LinearFilter;
    this.top=new THREE.Mesh(new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({map,alphaTest:.4}));
    this.top.position.y=.121;
    const batch=geo=>new THREE.InstancedMesh(geo,new THREE.MeshLambertMaterial({flatShading:true}),84);
    this.base=batch(new THREE.BoxGeometry());this.icons=batch(new THREE.OctahedronGeometry(.5));
    this.cursor=new THREE.Mesh(new THREE.RingGeometry(.77,.91,4,1,Math.PI/4).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({color:'#ffdc51'}));
    a.add(this.top,this.base,this.icons,this.cursor);
    this.base.frustumCulled=this.icons.frustumCulled=false;
  }
  update(dt){
    const g=this.g,r=g.rogue,p=g.player,s=g.world.local;
    let site=null;
    if(s && r.stage==='explore' && !r.guard && !r.returning){
      const near=(q,z=0)=>q&&(p.x-q.x)**2+(p.z-q.z-z)**2<8**2;
      const gate=s===r.stop&&r.firstTrail?required(r):null;
      if(s.shrine.turns&&!s.shrine.looted&&near(s.shrine,1.4))site=s.shrine;
      else if(!s.puzzle.open&&near(s.puzzle)&&(!gate||gate===s.puzzle))site=s.puzzle;
      else if(near(s.chimes,1.85)&&!s.chimes.done&&(!gate||gate===s.chimes))site=s.chimes;
    }
    if(site!==this.active){
      this.active=site;this.root.visible=!!site;this.selected=-1;
      if(g.puzzleMesh)g.puzzleMesh.visible=!site || site!==r.puzzle;
      if(site){
        if(!this.map)this.init();
        this.owner=s;this.kind=site.turns?'patch':site.board.rule.kind;
        const k=this.kind,n=site.board?.rule.n;
        [this.cols,this.rows]=shapes[k]||[n,n];
        this.count=site.board?.rule.pieces||this.cols*this.rows;
        this.x=site.x;this.z=site.z+(k==='patch'?1.4:k==='echo'?1.85:0);
        this.root.position.set(this.x,0,this.z);
        this.top.scale.set(this.cols*tile,1,this.rows*tile);
        if(k==='echo')replay(site.board);
        this.draw();
      }
    }
    if(!site)return;
    const b=site.board;
    if(this.kind==='echo'&&tickEcho(b,dt,i=>g.audio.play('bell',notes[i],true)))this.draw();
    const col=Math.floor((p.x-this.x)/tile+this.cols/2),row=Math.floor((p.z-this.z)/tile+this.rows/2);
    const index=row*this.cols+col;
    this.selected=col>=0&&col<this.cols&&row>=0&&row<this.rows&&index<this.count?index:-1;
    this.cursor.visible=this.selected>=0;
    this.cursor.position.set((col-(this.cols-1)/2)*tile,.145,(row-(this.rows-1)/2)*tile);
    this.cursor.scale.setScalar(.986+.023*Math.sin(g.time*6));
  }
  cell(i){
    return {x:this.x+(i%this.cols-(this.cols-1)/2)*tile,z:this.z+(Math.floor(i/this.cols)-(this.rows-1)/2)*tile};
  }
  instructions(){
    const q=this.active,b=q.board,k=this.kind,i=this.selected;
    let title=q.name+' · '+(b?.rule.name||'续接灯芯'),body=rules[k];
    const wait=k==='echo'&&listening(b);
    if(k==='echo')body=wait?'看亮起的石铃 · 先听完':b.round?'把后五声倒过来敲':'按之前的顺序敲四声';
    if(k==='scale'){
      const t=totals(b),v=b.rule;
      body='枚 '+t.placed+'/'+v.count+'  重 '+t.mass+'/'+v.mass+'  火 '+t.heat+'/'+v.heat;
    }
    if(b?.message)body=b.message;
    let verb=i<0?'走上石格':wait?'听铃中':verbs[k];
    if(i>=0&&k==='scale')verb=(b.bits&(1<<i)?'取':'放')+weights[i][0]+'重'+weights[i][1]+'火';
    if(i>=0&&k==='tree'&&b.bits&(1<<i))verb='移花';
    if(i>=0&&k==='echo'&&!wait)verb+=' · '+bellNames[i];
    if(i>=0&&k==='patch')verb='转动 '+(i+1);
    return {title,body,verb,help:k==='echo'?'重听':'提示',undo:k==='patch'?'复原':'撤销'};
  }
  act(key=0){
    const g=this.g,q=this.active,i=this.selected,k=this.kind;
    if(!q||g.state!=='play'||key===0&&i<0)return false;
    if(!key){
      const a=this.cell(i);
      if(Math.max(Math.abs(g.player.x-a.x),Math.abs(g.player.z-a.z))>tile*.5+.001)return false;
    }
    if(k==='patch'){
      if(key===8)q.tip=order.find(j=>q.turns[j]);
      else if(key===7){q.turns=[3,2,3,3,2,1];q.tip=null;}
      else{q.turns[i]=(q.turns[i]+1)%4;q.tip=null;g.audio.play('bell',1+i*.05,true);}
      if(!q.turns.some(Boolean)){
        q.looted=true;g.collect('patch');g.rogue.addGold(12);g.rogue.addPotion('heal');g.rogue.addClue();
        g.showLetter('阿笺刻下了一盏灯。试试去悬灯塔，一次拨亮相邻几盏。','灯芯已续 · 青萤灯');
        g.fx.wave(q.x,q.z,3);g.sealFlash=.35;g.sfx('win');
        g.log.push({ev:'repair',t:g.time});
      }
    }else{
      const b=q.board;
      if(k==='echo'&&listening(b))return true;
      actBoard(b,key||10+i);
      if(b.message&&b.tip<0)g.sfx('warn');
      else if(!key)g.audio.play('bell',k==='echo'?notes[i]:1+(i%7)*.065,true);
      if(b.solved)g.rogue.finishPuzzle(q,this.owner);
    }
    this.draw();this.update(0);g.scanHouse();g.updateHud();return true;
  }
  draw(){
    const q=this.active,k=this.kind,b=q.board,c=this.cv.getContext('2d'),res=this.cv.width;
    const cols=this.cols,rows=this.rows;
    const ends=k==='ice'?slideEnds(b):[];
    c.setTransform(res/(cols*80),0,0,res/(rows*80),0,0);c.clearRect(0,0,cols*80,rows*80);
    this.base.count=this.icons.count=0;
    const put=(m,color,x,y,z,w,h,d,rz=0)=>{
      const o=this.o;o.position.set(x,y,z);o.scale.set(w,h,d);o.rotation.set(0,0,rz);o.updateMatrix();
      m.setMatrixAt(m.count,o.matrix);m.setColorAt(m.count++,this.col.set(color));
    };
    for(let i=0;i<this.count;i++){
      const j=i%cols,l=Math.floor(i/cols),x=(j-(cols-1)/2)*tile,z=(l-(rows-1)/2)*tile;
      const on=k==='patch'?!q.turns[i]:k==='echo'?b.flash===i:b.bits&(1<<i)||b.path.includes(i);
      const rock=b?.rule.rocks?.includes(i),marked=k==='patch'?q.tip===i:b.tip===i;
      const hot=marked||k==='echo'&&on;
      put(this.base,'#623f2b',x,.052,z,1.313,.134,1.313);
      c.save();c.translate(j*80+40,l*80+40);
      c.fillStyle=rock?'#464758':k==='tree'?paint[Number(b.rule.plots[i])]:k==='echo'?paint[i]:on?'#19907f':k==='ice'?'#598cb1':'#214d4d';
      c.fillRect(-38,-38,76,76);c.lineWidth=hot?7:2;c.strokeStyle=hot?'#fff547':on?'#ffdb62':'#bdd4b5';c.strokeRect(-34,-34,68,68);
      const label=(str,y=0,n=29)=>{
        c.fillStyle=hot?'#fff451':'#fff2ca';c.font='bold '+n+'px "Songti SC",serif';c.textAlign='center';c.textBaseline='middle';c.fillText(str,0,y);
      };
      if(rock)put(this.icons,k==='ice'?'#b1edff':'#81788d',x,.41,z,1.14,1.29,1.08);
      else if(k==='patch'){
        c.save();c.rotate((corners[i]+q.turns[i])*Math.PI/2);c.lineWidth=10;c.strokeStyle=on?'#fff686':'#ffb74e';
        c.beginPath();c.moveTo(0,-39);c.lineTo(0,0);c.lineTo(39,0);c.stroke();c.restore();
        if(i===0||i===5)label(i?'出':'入',-21,17);
      }else if(k==='line'||k==='ice'){
        if(i===cols-1)label('印');
        if(k==='line' && on){
          const a=b.path.indexOf(i);
          c.strokeStyle='#ffda6d';c.lineWidth=7;
          for(const j of [b.path[a-1],b.path[a+1]])if(j!==undefined){
            c.beginPath();c.moveTo(0,0);c.lineTo(40*(j%cols-i%cols),40*(Math.floor(j/cols)-l));c.stroke();
          }
        }
        if(ends.includes(i))label('◆',20,21);
        if(i===b.path[b.path.length-1]){
          for(const side of [-1,1])put(this.icons,side>0?'#fffadb':'#ffc757',x+side*.14,.36,z,.65,.68,.45,-side*.72);
        }
      }else if(k==='tree'){
        label('春夏秋冬月'[b.rule.plots[i]],on?17:0,26);
        if(on)for(let a=0;a<4;a++)put(this.icons,'#ffce9a',x+Math.cos(a*1.57)*.19,.36,z+Math.sin(a*1.57)*.19-.14,.42,.6,.42);
      }else if(k==='scale'){
        label(weights[i][0]+'重',-15,24);label(weights[i][1]+'火',15,24);
        if(on)put(this.icons,'#ffab2c',x+.4,.36,z,.29,.66,.35);
      }else{
        if(k==='echo')label(bellNames[i],13,31);
        put(this.icons,on?'#ffcb42':'#88adb0',x,on?.51:.26,z-.2,on?.57:.38,on?.86:.36,on?.54:.35);
        if(on)put(this.icons,'#fff5b5',x,.92,z-.2,.24,.39,.24);
      }
      if(hot)put(this.icons,'#ffde40',x,1.39,z,.36,.7,.36);
      c.restore();
    }
    for(const m of [this.base,this.icons])if(m.count)m.instanceMatrix.needsUpdate=m.instanceColor.needsUpdate=true;
    this.map.needsUpdate=true;
  }
}
