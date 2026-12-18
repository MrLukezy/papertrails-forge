import {drawEditor} from './gm-chart.js';
import {routeLeg,snapPoint} from './gm-route-land.js';
import {clamp} from './util.js';

const colors=['#934320','#277064','#6d4c8a','#286282','#ab6c20','#497430','#6e4b8f','#1d7683','#af4836','#852750'];
const dist=(p,q)=>Math.hypot(p.x-q.x,p.y-q.y);
const coord=p=>({x:Math.round(p.x*10)/10,z:Math.round(p.z*10)/10});

export class WorldMap{
  constructor(ed){
    this.ed=ed;this.all=true;this.legs=new Map();this.reset();
    const c=ed.canvas;
    const at=e=>{
      const r=c.getBoundingClientRect();
      return {x:(e.clientX-r.left)*c.width/r.width,y:(e.clientY-r.top)*c.height/r.height};
    };
    const hit=p=>ed.active==='main'?ed.view.hit(p):ed.layers.hit(p,ed.view);
    const chapter=p=>this.labels.find(q=>dist(p,q)<30);
    const rounded=p=>snapPoint(ed.land,coord(ed.view.world(p)));
    c.onwheel=e=>{e.preventDefault();this.scale(e.deltaY<0?1.25:.8,ed.view.world(at(e)));};
    c.onpointerdown=e=>{
      if(e.button!==0||this.drag)return;
      document.activeElement?.blur();
      const q=at(e),pin=hit(q),page=chapter(q)?.page;
      this.drag={id:e.pointerId,q,pin,page,view:ed.view,x:e.clientX,y:e.clientY,key:ed.active};
      c.setPointerCapture(e.pointerId);
    };
    c.onpointermove=e=>{
      const q=at(e),d=this.drag;
      if(!ed.view||d&&d.id!==e.pointerId)return;
      const p=ed.view.world(q);
      document.getElementById('gw-xy').textContent='X '+p.x.toFixed(1)+'　Z '+p.z.toFixed(1);
      if(!d){
        const over=hit(q)||chapter(q);
        c.style.cursor=over?'grab':'crosshair';
        if(ed.active==='main')this.draw(!over&&ed.view.inside(q)?rounded(q):null);
        return;
      }
      if(!d.moved&&Math.hypot(e.clientX-d.x,e.clientY-d.y)<5)return;
      d.moved=true;
      if(d.pin!=null){
        d.at=rounded(q);
        this.draw();
      }else if(this.zoom>1){
        const a=d.view.world(d.q),b=d.view.world(q),{center}=d.view,l=ed.land;
        this.center={x:clamp(center.x+a.x-b.x,-l.halfX,l.halfX),z:clamp(center.z+a.z-b.z,-l.halfZ,l.halfZ)};
        this.draw();
      }
    };
    c.onpointerup=e=>{
      const d=this.drag;if(!d||d.id!==e.pointerId)return;
      this.drag=null;
      if(d.key!==ed.active)return;
      const main=ed.active==='main';
      if(d.at){
        if(main){ed.selected=d.pin.index;ed.move(d.pin.index,d.at);}
        else ed.layers.move(d.pin,d.at);
      }else if(!d.moved){
        if(d.pin!=null&&main)ed.select(d.pin.index);
        else if(d.page&&d.pin==null)ed.selectPage(d.page);
        else if(d.pin==null&&!ed.view.inside(d.q))ed.hint('请点地图内的可通行区域。',true);
        else if(main)ed.add(rounded(d.q));
        else ed.layers.click(d.pin,rounded(d.q));
      }
    };
    c.onpointercancel=()=>{this.drag=null;this.draw();};
    c.onpointerleave=()=>{if(ed.world&&!this.drag)this.draw();};
  }
  reset(){this.zoom=1;this.center=null;this.drag=null;}
  scale(factor,anchor=this.ed.view.center){
    const {center}=this.ed.view,z=clamp(this.zoom*factor,1,8),t=1-this.zoom/z;
    this.center=z===1?null:{x:center.x+(anchor.x-center.x)*t,z:center.z+(anchor.z-center.z)*t};
    this.zoom=z;this.ed.draw();
  }
  routes(c,v){
    const {world,land,page,active}=this.ed,next=new Map();
    if(!this.all)return;
    c.save();
    for(const plan of world.pages){
      if(page===plan.page&&active==='main')continue;
      const pts=plan.points;
      c.beginPath();
      for(let i=1;i<pts.length;i++){
        const a=pts[i-1],b=pts[i],key=[world.seed,a.x,a.z,b.x,b.z].join(':');
        const leg=this.legs.get(key)||routeLeg(land,a,b);
        next.set(key,leg);
        for(const [j,p] of leg.entries()){
          const {x,y}=v.xy(p);
          if(j)c.lineTo(x,y);else c.moveTo(x,y);
        }
      }
      c.strokeStyle='#fff5d3';c.lineWidth=10;c.stroke();
      c.strokeStyle=colors[plan.page-1];c.lineWidth=5;c.stroke();
      for(const point of pts.slice(1)){
        const {x,y}=v.xy(point);c.beginPath();c.arc(x,y,6,0,Math.PI*2);
        c.fillStyle=point.kind==='path'?c.strokeStyle:'#ae3125';c.fill();
      }
    }
    c.restore();this.legs=next;
  }
  draw(hover){
    const ed=this.ed,{canvas,land,plan,selected,active}=ed;
    const main=active==='main',moving=this.drag?.at?{hit:this.drag.pin,at:this.drag.at}:null;
    const points=!main?[]:moving?plan.points.map((p,i)=>i===moving.hit.index?{...p,...moving.at}:p):plan.points;
    const v=ed.view=drawEditor(canvas,land,{points},{zoom:this.zoom,center:this.center,selected,
      hover,hoverFrom:ed.insert?selected:points.length-1,background:(c,view)=>this.routes(c,view)});
    const c=canvas.getContext('2d');this.labels=[];
    c.save();c.beginPath();c.rect(14,14,1172,790);c.clip();
    if(main&&this.all){
      c.textAlign='center';c.textBaseline='middle';c.font='bold 27px Georgia';
      for(const item of ed.world.pages){
        if(item.page===ed.page||!item.points.length)continue;
        const p=v.xy(item.points[0]);
        if(p.x<12||p.y<12||p.x>1188||p.y>800)continue;
        for(let i=0;i<96;i++){
          const a=i*2.4,r=32+i*1.32;
          const x=p.x+Math.cos(a)*r,y=p.y+Math.sin(a)*r;
          if(x<48||x>1152||y<48||y>774||x>1020&&y<166||x<210&&y<98)continue;
          if(this.labels.some(q=>dist({x,y},q)<55)||v.pins.some(q=>{
            const b=q.box;return dist({x,y},q)<58||x>b.x-28&&x<b.x+b.w+28&&y>b.y-28&&y<b.y+b.h+28;
          }))continue;
          const color=colors[item.page-1];
          c.strokeStyle=color;c.lineWidth=3;c.beginPath();c.moveTo(p.x,p.y);c.lineTo(x,y);c.stroke();
          c.fillStyle=color;c.beginPath();c.arc(x,y,24,0,Math.PI*2);c.fill();
          c.strokeStyle='#fff2ce';c.stroke();c.fillStyle='#fff8e3';c.fillText(item.page,x,y+1);
          this.labels.push({x,y,page:item.page});break;
        }
      }
    }
    ed.layers.draw(c,v,!main,main?null:moving);
    c.restore();
  }
}
