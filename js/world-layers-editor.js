import {freshPoint,total} from './gm-route-data.js';
import {pointProblem,routeLeg,snapPoint} from './gm-route-land.js';
import {species} from './lantern-enemies.js';

const roles={
  side:['支线','#267466','循序走访每一处灯签，终点领取补给。'],
  patrol:['巡逻','#bc5723','首点配队伍，沿线往返。靠近后会发出预警。'],
  npc:['人物','#386899','靠近后互动，对话内容和人物名字可改。'],
  safe:['安全区','#188352','区域内禁止战斗，可恢复体力。不可覆盖主线任务和战斗点。'],
  camp:['营地','#a93428','走进范围后分队来袭，清场后按设置刷新。'],
  elite:['精英','#82386d','队伍的领队强化为精英，先预警再接敌。'],
  territory:['领主','#584397','领地首领带随从，离开范围后返回守点。']
};
const multi=kind=>kind==='side'||kind==='patrol';
const hostile=kind=>!['side','npc','safe'].includes(kind);
const css=`
#gw-layers{font:14px/1.5 "Microsoft Yahei",sans-serif;color:#f5e9cc}
#gw-layers .wl-line,#gw-layers label{display:flex;gap:8px;align-items:center;margin:8px 0}
#gw-layers strong{color:#ffdc92}#gw-layers label>input{flex:1;min-width:0}
#gw-layers button,#gw-layers input,#gw-layers select,#gw-layers textarea{box-sizing:border-box;border:1px solid #ad956455;font:inherit;border-radius:5px;color:#ffeac4;background:#10292a;padding:5px 8px}
#gw-layers textarea,#gw-layers select{width:100%}
#gw-layers input:focus,#gw-layers textarea:focus{outline:1px solid #f8c671}
#gw-layers small{display:block;color:#b3d2c3;font:12px/1.7 "Microsoft Yahei",sans-serif}
#gw-layers .wl-line>*{flex:1;min-width:0}
#gw-layers button{cursor:pointer}
#gw-layers button:hover,#gw-layers .wl-on{background:#e6bc78;color:#112d2d}
#gw-layers .wl-roster{display:grid;grid-template-columns:1fr 1fr;gap:5px}
#gw-layers .wl-roster label{margin:0;gap:4px;font-size:12px}
#gw-layers .wl-roster canvas{width:28px;height:27px}
#gw-layers .wl-points{display:flex;flex-wrap:wrap;gap:4px}
#gw-layers input[type=number]{max-width:85px}
`;
export class WorldLayersEditor{
  constructor(editor,mount){
    this.ed=editor;this.el=mount;
    this.tabs=Object.entries(roles).map(([id,[label]])=>[id,label]);
    this.cache=new WeakMap();
    const style=document.createElement('style');style.textContent=css;document.head.append(style);
    this.reset();
  }
  reset(){this.index=-1;this.pos=0;}
  get list(){return this.ed.world.layers;}
  get selected(){const layer=this.list[this.index];return layer?.kind===this.kind?layer:null;}
  select(kind){
    this.kind=kind;this.index=this.list.findIndex(l=>l.kind===kind);this.pos=0;
  }
  clean(p){
    const q=snapPoint(this.ed.land,p);
    return {x:Math.round(q.x*10)/10,z:Math.round(q.z*10)/10};
  }
  click(hit,at){
    if(hit){
      this.index=hit.index;this.pos=hit.pos;
      return this.ed.refresh('拖动图标可移动这个点');
    }
    const l=this.selected,k=this.kind,e=this.ed;
    if(!roles[k])return;
    const add=multi(k)&&l;
    if(!add&&this.list.length>=40)return e.hint('每册最多 40 处额外配置',true);
    if(add&&l.points.length>=64)return e.hint('每条路线最多 64 个点',true);
    const name=roles[k][0]+(this.list.filter(v=>v.kind===k).length+1);
    const p=freshPoint(this.clean(at),add?'路点'+(l.points.length+1):name);
    if(hostile(k)&&!add){
      if(k==='territory'){p.kind='territory';p.boss='beast';}
      else{p.kind='ambush';p.mobs=[{type:k==='elite'?'beetle':'cap',count:2}];}
    }
    const problem=pointProblem(e.land,p);
    if(problem)return e.hint(problem,true);
    e.change(()=>{
      if(add){l.points.push(p);this.pos=l.points.length-1;}
      else{
        this.index=this.list.length;this.pos=0;
        this.list.push({name,kind:k,text:k==='npc'?'天色将晚，带好你的灯。':'',radius:10,
          respawn:hostile(k)&&k!=='territory'?38:0,points:[p]});
      }
    },multi(k)?'点空白处继续连线，也可以另起一条。':'已放置 · 拖动可改位置');
  }
  move(hit,at){
    const l=this.list[hit.index],p=l.points[hit.pos],q=this.clean(at);
    const problem=pointProblem(this.ed.land,{...p,...q});
    if(problem)return this.ed.hint(problem,true);
    this.index=hit.index;this.pos=hit.pos;
    this.ed.change(()=>Object.assign(p,q),'已移动');
  }
  hit(at,view){
    let nearest=null,best=22;
    this.list.forEach((l,index)=>{
      if(l.kind!==this.kind)return;
      l.points.forEach((p,pos)=>{
        const q=view.xy(p),d=Math.hypot(q.x-at.x,q.y-at.y);
        if(d<best){best=d;nearest={index,pos};}
      });
    });
    return nearest;
  }
  render(){
    const root=this.el,k=this.kind,e=this.ed;
    if(!roles[k]||!e.world)return;
    const l=this.selected,[title,,help]=roles[k];
    const get=id=>root.querySelector('#wl-'+id);
    root.innerHTML='<strong>'+title+' · '+this.list.filter(v=>v.kind===k).length+'</strong><small>'+help+'</small>'+
      '<select id="wl-list" aria-label="已放置的对象"></select>'+
      '<div class="wl-line"><button id="wl-new">新增'+title+'</button>'+(l?'<button id="wl-delete">移除'+title+'</button>':'')+'</div>'+
      (l?'':'<small>点击地图选择落点。'+(multi(k)?'再点一处画出第一段路线。':'')+'</small>');
    const sel=get('list');sel.add(new Option('选择对象或点击地图新建','-1'));
    this.list.forEach((v,i)=>{if(v.kind===k)sel.add(new Option(v.name+' · '+v.points.length+' 点',i));});
    sel.value=String(l?this.index:-1);
    sel.onchange=()=>{this.index=+sel.value;this.pos=0;if(this.selected)e.focus(this.selected.points[0]);e.refresh();};
    get('new').onclick=()=>{this.reset();e.refresh('点击地图放下起点');};
    if(!l)return;
    get('delete').onclick=()=>e.change(()=>{this.list.splice(this.index,1);this.reset();},'已移除，可撤销');
    this.pos=Math.min(this.pos,l.points.length-1);
    const o=l.points[this.pos],first=l.points[0];
    root.insertAdjacentHTML('beforeend','<label>名称<input id="wl-name" maxlength="18"></label>'+
      (multi(k)?'<div class="wl-points"></div><div class="wl-line"><button id="wl-cut">删除当前点</button></div>':'')+
      '<div class="wl-line"><label>X<input type="number" step=".1" id="wl-x"></label><label>Z<input type="number" step=".1" id="wl-z"></label></div>'+
      (multi(k)&&l.points.length<2?'<small>需要至少两个点才能保存。</small>':'')+
      (k==='npc'||k==='side'?'<label>对白</label><textarea id="wl-text" maxlength="100" rows="3" aria-label="对白"></textarea>':
      '<label>半径（步）<input type="number" id="wl-radius" min="5" max="20"></label>')+
      (hostile(k)?'<label>刷新（秒）<input type="number" id="wl-respawn" min="0" max="300"></label><small>0 表示本次探索内不再刷新</small><strong>'+
      (k==='territory'?'街灯兽 · 随从':'出战队伍')+' × '+total(first)+'</strong><div class="wl-roster"></div>':''));
    const field=(id,val,apply)=>{
      const el=get(id);if(!el)return;el.value=String(val);
      el.onchange=()=>apply(el.value.trim());
    };
    field('name',l.name,v=>e.change(()=>{first.name=l.name=v||title;}));
    field('text',l.text,v=>e.change(()=>{l.text=v;}));
    for(const key of ['x','z'])field(key,o[key],v=>this.move({index:this.index,pos:this.pos},{...o,[key]:+v}));
    field('radius',l.radius,v=>e.change(()=>{first.radius=l.radius=Math.min(20,Math.max(5,Math.round(+v)));}));
    field('respawn',l.respawn,v=>e.change(()=>{l.respawn=Math.min(300,Math.max(0,Math.round(+v)));}));
    if(multi(k)){
      l.points.forEach((p,i)=>{
        const btn=document.createElement('button');btn.textContent=i+1;
        if(this.pos===i)btn.className='wl-on';
        btn.onclick=()=>{this.pos=i;e.focus(p);e.refresh();};
        root.querySelector('.wl-points').append(btn);
      });
      get('cut').disabled=l.points.length<2;
      get('cut').onclick=()=>e.change(()=>{
        if(!this.pos)Object.assign(l.points[1],{kind:first.kind,mobs:first.mobs,name:l.name,radius:l.radius});
        l.points.splice(this.pos,1);this.pos=Math.max(0,this.pos-1);
      });
    }
    if(hostile(k))for(const [type,mob] of Object.entries(species)){
      const label=document.createElement('label');
      label.innerHTML='<canvas width="90" height="82"></canvas><span></span><input id="wl-'+type+'" type="number" min="0" max="100">';
      label.querySelector('span').textContent=mob.name;
      root.querySelector('.wl-roster').append(label);
      e.sprite(label.querySelector('canvas'),type);
      const old=first.mobs.find(m=>m.type===type)?.count||0;
      field(type,old,v=>e.change(()=>{
        const n=Math.max(0,Math.min(100-total(first)+old,Math.round(+v)));
        first.mobs=first.mobs.filter(m=>m.type!==type);
        if(n)first.mobs.push({type,count:n});
      }));
    }
  }
  draw(c,view,active,preview){
    if(!this.ed.world)return;
    c.save();c.beginPath();c.rect(13,13,1174,800);c.clip();
    c.font='bold 19px "Microsoft Yahei",sans-serif';c.textBaseline='middle';c.textAlign='center';
    this.list.forEach((l,index)=>{
      const focus=active&&l.kind===this.kind,sel=focus&&index===this.index;
      const color=roles[l.kind][1],drag=preview?.hit?.index===index;
      const ps=drag?l.points.map((p,i)=>i===preview.hit.pos?preview.at:p):l.points;
      const pts=ps.map(view.xy),p=pts[0];
      c.globalAlpha=focus?1:.62;
      if(multi(l.kind)){
        const key=JSON.stringify(ps.map(o=>[o.x,o.z]));
        let path=this.cache.get(l);
        if(!path||key!==path.key||path.land!==this.ed.land){
          const route=ps.slice(1).flatMap((o,i)=>routeLeg(this.ed.land,ps[i],o));
          path={key,route,land:this.ed.land};this.cache.set(l,path);
        }
        c.beginPath();for(const o of path.route){const v=view.xy(o);c.lineTo(v.x,v.y);}
        c.strokeStyle=color;c.lineWidth=5;c.setLineDash([10,6]);c.stroke();c.setLineDash([]);
      }
      if(l.kind!=='npc'&&l.kind!=='side'){
        c.beginPath();c.arc(p.x,p.y,l.radius*view.k,0,Math.PI*2);c.fillStyle=color+'36';c.fill();
        c.strokeStyle=color;c.lineWidth=2;c.stroke();
      }
      pts.forEach(({x,y},i)=>{
        const r=sel&&this.pos===i?17:focus?13:7;
        c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=color;c.fill();c.lineWidth=3;c.strokeStyle=sel?'#ffce62':'#fff3d3';c.stroke();
        if(focus){c.fillStyle='#fff6df';c.fillText(multi(l.kind)?String(i+1):roles[l.kind][0][0],x,y);}
      });
      if(focus){c.strokeStyle='#fff1ce';c.lineWidth=5;c.strokeText(l.name,p.x,p.y-31);c.fillStyle=color;c.fillText(l.name,p.x,p.y-31);}
    });
    c.restore();
  }
}
