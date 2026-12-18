import * as T from 'three';
import {rng} from './util.js';
import {print} from './lantern-print.js';

// 山道从灯市外沿穿过石阶、松林和残灯，通往长影的灯阵。
// 纸路、沿路照明和林线取自同一条通行曲线。画布上下延伸至镜头以外。
export function mountainScene(stage,land,{add,material,cottage,gardens,contact}){
  const r=rng(land.id+433),{width,center}=land.pass;
  const top=-34,bottom=land.home.z+32,span=bottom-top,across=88;
  const lights=[],lamps=stage.passLamps=[];
  const gaps=[18,38,56,80];
  const tilt=.28;
  // 靠外的树冠颜色随深度压暗。内侧用低矮碎石和草簇勾勒边沿，留出走位视野。
  for(const d of [-1,1]){
    for(let z=11;z<bottom;z+=1.85+r()*1.44){
      const edge=center(z)+d*width(z),frost=z>32&&z<70;
      for(let j=0;j<8;j++){
        if(j>1&&r()<.26)continue;
        const x=edge+d*(2.16+j*2.69+r()*1.4);
        const v=z+1.6*r();
        const s=(.71+r()*.73)*(j>2?1.32:1);
        const key=frost?(r()<.82?'pine':'jade'):r()<.58?'maple':r()<.53?'ochre':'pine';
        const tint=j>2?'#696495':j?'#9197be':frost?'#a5d7ee':'#ffded6';
        gardens.stand(key,x,v,3.36*s,4.42*s,.48*r()-.24,tint);
        contact(x+.39,v-.12,s*4.46,s*1.91);
      }
      if(gaps.some(g=>Math.abs(z-g)<1.9))continue;
      const x=edge+.84*d;
      gardens.stand(r()<.48?'wild':'hedge',x,z,2.15,.82,.38*r()-.19,frost?'#76bdd7':'#f3ad99');
      if(r()<.69)gardens.stand('rock',x+.24*d,z+.21,1+r(),.68+r()*.41,.36*r()-.18,'#b5b0d8');
      contact(x,z,2.45,1.04);
    }
    // 屋檐与林中的石灯龛交替，保留远山开口。
    cottage(d*10.2,land.home.z-.47,1.46,-.48*d,d>0);
    for(const [i,z] of gaps.entries()){
      const x=center(z)+d*(width(z)+1.91),h=i%2?3.45:4.38;
      const key=i===3?'shop':i===1?'rack':'shrine';
      const card=stage.card(key,x,0,z,h,h);
      card.material.color.set('#c8bded');
      contact(x,z,h*1.4,h*.48);
    }
  }
  for(let i=0,z=land.home.z-4.38;z>14;i++,z-=6.72+r()*2.16){
    for(const d of i%4===0?[-1,1]:[i%2?-1:1]){
      const x=center(z)+d*(width(z)+.49),h=2.34+r()*.45;
      gardens.stand('lamp',x,z,h*.74,h,0,'#fff');
      contact(x,z,h,.44*h);
      const glow=stage.glow(x+.145*h,h*.47,z+.09-h*.47*tilt,2.61,0xff9b26);
      lamps.push(glow);lights.push([x+.11*h,z]);
      if(i%3===0)gardens.stand('rail',x+d*.78,z+1.44,2.55,1.12,d*.98,'#e5b5a4');
    }
  }
  // 横屏能越过山门近处的树篱，远景继续铺暗色松林。树冠向后折起，避免在近景压成细线。
  const distant=rng(land.id+117);
  for(const d of [-1,1])for(let z=-11;z<=10;z+=2.58){
    for(let j=0;j<6;j++){
      const x=d*(13+j*2.58+distant()*1.81),s=1.1+.65*distant();
      gardens.stand(j%3?'pine':'jade',x,z+distant()*1.52,3.32*s,4.61*s,.44*distant()-.22,j<2?'#6771a8':'#535484');
    }
  }
  land.gmRoad?.plant(gardens,contact);
  for(let i=0;i<gardens.v.length;i+=3)gardens.v[i+2]-=gardens.v[i+1]*tilt;
  const map=print(({c,grad,poly,line,oval,dot,glow,star})=>{
    c.scale(256/across,256/span);c.translate(across/2,-top);
    c.fillStyle=grad(0,0,0,land.home.z,'#201f40','#413152','#183345','#24455a','#40304a');
    c.fillRect(-across/2,top,across,span);
    for(let i=0;i<810;i++){
      const z=top+r()*span;
      oval((r()-.5)*across,z,1.42+r()*2.84,.94+r()*2.6,i%2?'#6b83aa26':'#080f2b26');
    }
    const side=[];
    for(let z=-4;z<bottom+1;z+=.72){
      const x=center(z),w=width(z)-.68;
      side.push([x,z,w+.41*r()-.25,w+.51*r()-.23]);
    }
    const layer=(color,border)=>{
      const points=[];
      for(const [x,z,w] of side)points.push(x-w-border,z);
      for(let i=side.length-1;i>=0;i--){
        const [x,z,,w]=side[i];points.push(x+w+border,z);
      }
      poly(color,...points);
    };
    layer('#111c38',1.74);
    layer(grad(0,12,0,land.home.z,'#5d3b51','#39415c','#2e5563','#385c5c','#795062'),1.47);
    layer('#151b32',.21);
    layer('#b58e78',.074);
    layer(grad(0,10,0,land.home.z,'#674c5d','#594a64','#4e586d','#4b6072','#735b65'),0);
    layer('#ffe2b30e',-1.08);
    for(let i=0;i<1620;i++){
      const z=5+r()*(bottom-5),x=center(z)+(r()*2-1)*width(z);
      line(i%2?'#e0dcff22':'#24203636',.023+.084*r(),x,z,x+.04+r()*.29,z+.026);
    }
    // 在三个山坳里凿出短阶，纸边的高光朝向灯市，前缘的厚度留在背阴侧。
    for(const flight of [21,43,67]){
      for(let j=0;j<9;j++){
        const z=flight+j*.68,x=center(z),w=width(z)-.69-.21*r();
        const a=x-w,b=x+w,seam=a+1.5+r()*(w*2-3);
        poly('#242038aa',a,z,b,z,b-.08,z+.64,a+.09,z+.64);
        poly(j%2?'#65647b':'#616079',a+.04,z,b-.04,z,b-.11,z+.52,seam+.07,z+.5,seam-.19,z+.04,seam-.02,z+.5,a+.11,z+.53);
        line('#dbc4a581',.06,a+.12,z+.5,b-.2,z+.5);
        for(let k=0;k<11;k++)dot(a+.26+r()*(w*2-.5),z+.31,.05*r(),'#e0af826e');
      }
    }
    for(const [x,z] of lights){
      glow(x,z+.07,6.16,'#ff923e7c');glow(x,z,2.14,'#ffbe568f');
      for(let i=0;i<21;i++)dot(x+(r()-.5)*3.68,z+(r()-.5)*3.46,.025+r()*.073,'#ffde8b8c');
    }
    for(let i=0;i<1400;i++){
      const z=10+r()*(bottom-10),x=center(z)+(i%2?-1:1)*(width(z)-.15-r()**2*2.28);
      const f=z>32&&z<70?'#86c7e493':i%3?'#f99a4ea9':'#ff473397';
      c.save();c.translate(x,z);c.rotate(r()*Math.PI);
      poly(f,-.18,0,-.04,-.084,.18,0,-.04,.05);
      c.restore();
      if(!(i%13))star(x,z,.136,'#ffefa6ab');
    }
    land.gmRoad?.draw(c);
  },2048);
  const floor=add(new T.Mesh(new T.PlaneGeometry(across,span),material({map})),0,-.016,(bottom+top)*.5);
  floor.rotation.x=-Math.PI/2;
  return floor;
}
