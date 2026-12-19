import * as T from 'three';
import {rng} from './util.js';
import {cutout} from './lantern-cast.js';
import {print} from './lantern-print.js';
import {meadowPrint} from './lantern-scenery.js';
import {villageScene} from './lantern-village.js';
// 比可通行区多画一圈树篱与远山，俯视时看不到矩形底板。
// 四周额外留 24 步供镜头取景，水面和纸纤维着色器从地板取相同尺寸。
const size=352,edge=size/2;
function parchment(land,groups,sheet){
  const r=rng(land.id+97);
  return print(({c,line,oval,grad,stroke})=>{
    c.scale(256/size,256/size);c.translate(edge,edge);
    c.fillStyle=grad(-115,-121,115,121,'#b1ad6e','#b7b86c','#c6b36a','#b8a165');
    c.fillRect(-edge,-edge,size,size);
    const wash=(x,z,w,h,color)=>{
      c.save();c.translate(x,z);c.scale(w,h);
      const g=c.createRadialGradient(0,0,0,0,0,1);
      g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+'00');
      c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore();
    };
    // 草甸沿用目录的麦秆纸。跨区换色，东林留暖赭色，水边转豆绿。
    for(const [x,z,w,h,f] of [[-71,-81,95,70,'#ecaf44f5'],[78,68,73,60,'#eeb34de8'],
      [-95,85,91,69,'#628455df'],[22,-86,58,63,'#62a68bcc'],[114,-71,47,68,'#57865ce5'],
      [-124,-20,69,32,'#679977db'],[0,110,53,36,'#a8bb52bc'],[-44,36,36,30,'#92a057cf'],
      [21,-42,32,22,'#488880b5'],[0,0,236,10,'#86a465c5'],[20,18,39,20,'#c7ae72dd']])wash(x,z,w,h,f);
    for(let i=0;i<1680;i++)wash((r()-.5)*size,(r()-.5)*size,3+r()*10,2+r()*6,i%2?'#fcdc8035':'#546a3434');
    for(const {x,z,scale} of groups.get('wheatField')||[])wash(x,z,scale*2.1,scale*1.1,'#ffc04f65');
    for(const h of land.hamlets){
      wash(h.x,h.z,h.rx*1.36,h.rz*1.36,'#efbd61ca');
      if(h===land.town)continue;
      oval(h.x,h.z,h.rx,h.rz,'#ffdc752f');
      for(let j=0;j<90;j++){
        const a=j*Math.PI/45,x=h.x+Math.cos(a)*h.rx,z=h.z+Math.sin(a)*h.rz;
        oval(x,z,.13,.12,'#fff3a1');
        if(!(j%3))oval(x+.23,z-.13,.095,.09,'#db753f');
      }
    }
    for(const o of land.trees)wash(o.x+.25,o.z,2.4,1.64,'#50362369');
    for(const o of land.blocked)wash(o.x+.24,o.z,3.14,2.37,'#522d1f7c');
    for(const [key,list] of groups)if(key!=='wheatField'&&key!=='reeds'){
      for(const o of list)wash(o.x+.22,o.z,o.scale*.76,o.scale*.4,'#583b2266');
    }

    // 道路轮廓存在底纸的透明通道，着色时沿轮廓剪出米色纸带。
    // 一步只有约 6 个底图像素，直接把彩色路画在这里会在近景放大成一圈毛边。
    c.save();c.globalCompositeOperation='destination-out';
    const paths=land.paths.map(path=>path.map(({x,z})=>Math.abs(z)<=4?{x,z}:
      {x:x+.24*Math.sin(z*.61+x*.19),z:z+.28*Math.cos(x*.53-z*.16)}));
    function trail(nodes,w){
      const start=nodes[0],end=nodes[nodes.length-1];
      c.beginPath();c.moveTo(start.x,start.z);
      for(let i=1;i<nodes.length-1;i++){
        const a=nodes[i],b=nodes[i+1];
        c.quadraticCurveTo(a.x,a.z,(a.x+b.x)/2,(a.z+b.z)/2);
      }
      c.lineTo(end.x,end.z);stroke('#000',w);
    }
    for(const [i,nodes] of paths.entries())trail(nodes,i<30||land.paths[i]===land.woodland?1.77:1.12);
    for(const p of land.roads)oval(p.x,p.z,1.13,1.04,'#000');
    const hut=land.near(24,8);
    if(hut?.house)trail([hut,{x:24.55,z:12},land.roads[0]],1.58);
    c.restore();
    land.gmRoad?.draw(c);
    {
      const z=land.river,course=[];
      for(let x=-edge;x<=edge;x+=.5)course.push(x,land.riverAt(x));
      for(const [w,f] of [[7.45,'#588b65'],[6.98,'#937856'],[6.74,'#efce8f'],[5.52,'#97c49b'],[4.12,'#448e87'],[3.43,'#216378']])line(f,w,...course);
      for(let i=0;i<2020;i++){
        const x=(r()-.5)*size,y=land.riverAt(x)+(i%2?1:-1)*(1.65+r()*2.06),s=r()*.23+.07;
        oval(x,y,s,s*.68,'#2748587c');oval(x,y-.08,s*.97,s*.61,i%3?'#e0d9ac':'#82ab97');
      }
      // 倒影印在水底同一张图，水着色器再沿水流扰动采样。无需场景拷贝。
      const w=sheet?.naturalWidth||sheet?.width,h=sheet?.naturalHeight||sheet?.height;
      if(w&&h)for(const [key,tile] of [['willow',6],['reeds',4],['boat',1]]){
        for(const {x,z,scale} of groups.get(key)||[]){
          const bank=land.riverAt(x);
          if(Math.abs(z-bank)>3.3)continue;
          c.save();c.translate(x,bank+Math.sign(z-bank)*Math.min(2.92,Math.abs(z-bank)));
          c.scale(1,key==='boat'?-1:Math.sign(z-bank)||1);c.globalAlpha=.9;
          c.drawImage(sheet,(tile%3+.02)*w/3,(Math.floor(tile/3)+.02)*h/3,w*.32,h*.32,-scale/2,-scale*.66,scale,scale*.66);
          c.restore();
        }
      }
      for(const x of land.crossings){
        c.fillStyle='#6a3826';c.fillRect(x-2.03,z-3.26,4.06,6.52);
        for(let j=-6;j<=6;j++){
          const y=z+j*.496;
          c.fillStyle=j%2?'#ca8550':'#e2a461';c.fillRect(x-1.98,y-.21,3.96,.422);
          line('#ffdb97',.083,x-1.9,y-.17,x+1.9,y-.17);
          line('#9b4f2e88',.065,x-1.42+r(),y+.08,x+.18+r()*1.46,y+.06);
          for(const side of [-1,1])oval(x+side*1.53,y,.084,.084,'#583321');
        }
        for(const side of [-1,1])line('#8c4423',.19,x+side*1.88,z-3.19,x+side*1.88,z+3.19);
      }
    }
  },2048);
}

export function valley(stage,page,land,{add,material,cottage,foliage,tree,flowers,gardens,contact}){
  const r=rng(land.id+29);
  // 按原种子留住每个树位，避免新路移除一棵树后让远处整片树林重新抽样。
  const treeSlots=land.gmRoad?[]:land.trees;
  const groups=new Map();
  // 按节点记录每段小路的两端，避免转弯或分岔时在另一条路上种花。
  const branches=new Map();
  for(const path of land.paths)for(let j=1;j<path.length;j++){
    const a=path[j-1],b=path[j];
    for(const node of [a,b]){
      if(!branches.has(node))branches.set(node,new Set());
      branches.get(node).add(node===a?b:a);
    }
  }
  const overRoad=(x,z,margin=1.28)=>{
    const a=land.near(x,z),ways=branches.get(a);
    if(!ways)return false;
    for(const b of ways){
      const u=b.x-a.x,v=b.z-a.z;
      const t=Math.max(0,Math.min(1,((x-a.x)*u+(z-a.z)*v)/(u*u+v*v||1)));
      if((x-a.x-t*u)**2+(z-a.z-t*v)**2<margin*margin)return true;
    }
    return false;
  };
  stage.overRoad=overRoad;
  const pools=stage.lampPools=[];
  const wicks=stage.windowLights=[];
  // 图集内灯芯的位置相对纸片的底边中心。随纸片倾角一起退到对应的深度。
  const lamps={shop:[[-.21,.4],[.21,.4]],rack:[[-.09,.4],[.27,.4]],boat:[[-.29,.46]],
    shrine:[[0,.53]],arch:[[-.3,.47],[.3,.47]],mill:[[0,.18]]};
  const place=(key,x,z,scale)=>{
    if(land.gmRoad){
      if(['wheatField','willow','reeds'].includes(key)){
        if(land.gmRoad.near(x,z,2.2))return;
      }else if(key!=='boat')({x,z}=land.gmRoad.verge(x,z,scale));
    }
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push({x,z,scale});
    if(lamps[key]){
      if(key!=='boat')pools.push({x,z:z+.24,r:scale*1.13});
      for(const [u,v] of lamps[key])wicks.push({x:x+u*scale,y:.1+.95*v*scale,z:z-.31*v*scale+.08,r:scale*.42});
    }
    contact(x,z,scale*1.27,scale*.51);
  };
  for(const {x,z} of land.blocked){
    const lodge=x===24&&z===8;
    const scale=lodge?1.49:1.24+r()*.23,angle=lodge?-.46:(r()-.5)*.61;
    cottage(x,z,scale,angle,!lodge&&r()>.57);
    const door=x-Math.sin(angle)*scale,front=z+Math.cos(angle)*scale;
    pools.push({x:door,z:front+.27,r:3.27});
    for(const h of [.83,1.69])wicks.push({x:door,y:h*scale,z:front+.04,r:h>1?.91:1.36});
  }
  for(const n of land.nodes){
    const {x,z}=n;
    if(n.house||land.inTown(x,z)||!page&&Math.abs(x)<14&&Math.abs(z)<13)continue;
    if(page&&Math.abs(z-land.river)<5){
      if(land.crossings.some(v=>Math.abs(v-x)<4.2))continue;
      const bank=z<land.river?-1:1,stream=land.riverAt(x);
      flowers(x,stream+bank*2.69,3);
      if(r()<.51)place('reeds',x+.86,stream+bank*2.21,1.36+r()*.59);
      else if(r()<.65)place('willow',x,stream+bank*3.21,2.65+r());
      continue;
    }
    if(Math.abs(x-24)<6.1&&z>=8&&z<=20)continue;
    const plaza=land.roads.some(b=>(b.x-x)**2+(b.z-z)**2<5.43**2);
    if(n.road||plaza){
      const side=r()<.5?-1:1;
      if(page&&plaza&&!n.road&&r()<.68){
        flowers(x,z,3);
        if(x< -23&&z>22&&r()<.64){
          if(!land.gmRoad?.near(x,z-.15))gardens.stand('jade',x,z-.15,2.06,2.55);
        }
        else if(z< -28&&x<4||x>28&&z>18)place('wheatField',x,z,1.76);
      }else if(!plaza&&r()<.47)flowers(x+side*2.18,z,2);
      continue;
    }
    const u=x+r()*1.16-.58,v=z+r()*1.16-.58;
    const grain=(x<2&&x> -125&&z< -27&&z> -114||x>27&&x<120&&z>22&&z<105);
    const marsh=(x>0&&x<48&&z< -22||x< -24&&Math.abs(z)<20);
    if(page&&grain&&n.height<.72){
      for(let j=0;j<3;j++)place('wheatField',u-1.07+j*1.16,v+r()*.52,1.07+r()*.61);
    }else if(page&&marsh&&r()<.5)place(r()<.45?'willow':'reeds',u,v,1.87+r());
    else if(n.height>.17||r()<(page&&x< -24&&z>24?.85:.29)){
      const visible=foliage(u,v,.82+r()*.56);
      if(land.gmRoad)treeSlots.push({x:u,z:v});
      if(visible&&page)land.trees.push({x:u,z:v});
    }
    if(r()<.48)flowers(u+.52,v+1.05,2+Math.floor(r()*4));
    if(r()<.15&&!land.gmRoad?.near(u-.7,v)){
      gardens.stand('rock',u-.7,v,1.26,.82);contact(u-.7,v,1.27,.78);
    }
    if(r()<.07){
      const angle=r()-.5;
      if(!land.gmRoad?.near(u,v+.65))gardens.stand('rail',u,v+.65,2.52,.95,angle);
    }
  }
  for(const d of [-1,1])for(let j=-land.halfX-3;j<=land.halfX+3;j+=2.47){
    foliage(d*(land.halfX+2+r()*3),j,1.65);foliage(j,d*(land.halfZ+2+r()*3),1.5);
  }
  if(page){
    // 东林林舍与书封共用折屋、红瓦和路牌。坡下留出第一场战斗的走位空间。
    const prop=(key,x,z,w,h,a=0)=>{
      if(land.gmRoad?.near(x,z,1.4)||overRoad(x,z))return;
      gardens.stand(key,x,z,w,h,a);
      contact(x+.06,z,w*1.23,w*.48);
    };
    const openingTrees=[
      ['ochre',19.49,6.1,3.35],['maple',20.76,8.14,3.04],['ochre',27.53,6.84,3.15],['maple',28.36,9.23,3.64],
      ['maple',19.91,12.5,3.23],['ochre',20.89,11.32,2.38],['ochre',27.73,12.87,2.48],
      ['maple',28.02,19.26,3.38],['ochre',27.12,20.26,2.85],['maple',20.36,22.42,3.02]
    ];
    for(const [key,x,z,h] of openingTrees){
      if(land.near(x,z)?.road)continue;
      if(land.gmRoad)treeSlots.push({x,z});
      if(land.gmRoad?.near(x,z,2.36))continue;
      tree(key,x,z,h*.81,h,(x-24)*.056);
      land.trees.push({x,z});
    }
    for(const [x,z,n] of [[19.98,9.14,3],[21.48,13.38,3],[27.6,13.55,3],
      [20.59,14,2],[27.1,18.93,2],[27.51,20.85,4],[23.82,21.05,3],[23.15,19.53,2]]){
      if(!land.near(x,z)?.road||z>18.8)flowers(x,z,n);
    }
    prop('sign0',25.93,13.63,1.82,1.93,-.09);
    prop('cap',21.65,14.28,.62,.92,-.12);
    prop('cap',26.14,18.02,.56,.84,.14);
    prop('rock',25.55,17.02,.52,.46,-.18);
    prop('rock',22.6,12.26,.54,.45,.21);
    prop('rail',26.04,19.57,1.87,.95,.15);
    prop('rail',21.2,12.98,1.9,.95,-.26);
    // 在靠近纸屋和小径处留些细小的花、落叶和双生菇，不加碰撞。
    const trim=rng(land.id+771),marked=new Set();
    for(const path of land.paths)for(const [j,node] of path.entries()){
      if(marked.has(node)||land.inTown(node.x,node.z,2)||Math.abs(node.z)<6)continue;
      marked.add(node);
      const other=path[j+1]||path[j-1];
      if(!other)continue;
      const angle=Math.atan2(other.z-node.z,other.x-node.x);
      for(const d of [-1,1]){
        const along=trim()*3-1.5,w=d*(1.47+trim()*.82);
        const x=node.x+along*Math.cos(angle)-w*Math.sin(angle),z=node.z+along*Math.sin(angle)+w*Math.cos(angle);
        const key=trim()<.87?'daisies':'cap',size=.36+trim()*.31;
        if(!overRoad(x,z)&&!land.gmRoad?.near(x,z,1.24))gardens.stand(key,x,z,size,size*1.14,.15*d);
        if(trim()<.41)gardens.flat('fallen',x-d*.34,.014,z+.32,d*(.64+trim()*.48),.73);
      }
    }
    for(const [x,z] of [[21.45,15.21],[26.6,14.52],[25.64,18.52],[20.86,19.76],[24.8,21.65]]){
      prop('daisies',x,z,.67,.73);
      if(z>16)gardens.flat('fallen',x-.67,.014,z+.52,1.05,.85);
    }
    // 路旁树丛疏密错开。各次布景使用独立随机序列，编辑路径只挪动压路的纸片。
    const grove=rng(land.id+236);
    const nearRoad=(x,z,d)=>{
      const a=Math.floor(x/4)*4,b=Math.floor(z/4)*4;
      for(const u of [a,a+4])for(const v of [b,b+4])
        if((u-x)**2+(v-z)**2<d*d&&land.near(u,v)?.road)return true;
      return false;
    };
    const border=(x,z)=>{
      if(Math.abs(x-24)<5.86&&z>5&&z<22)return;
      const clearing=land.roads[3];
      if(Math.hypot(x-clearing.x,z-clearing.z-.85)<5.3)return;
      if(land.village(x,z,1.46)||land.roads.some(o=>Math.hypot(o.x-x,o.z-z)<3.15)
        ||nearRoad(x,z,2.3)
        ||treeSlots.some(o=>Math.hypot(x-o.x,z-o.z)<1.62))return;
      const h=2.65+grove()*1.03,key=['maple','ochre','maple','jade'][Math.floor(grove()*4)],angle=.51*grove()-.25,wild=grove()<.57;
      if(land.gmRoad)treeSlots.push({x,z});
      if(land.gmRoad?.near(x,z,2.36))return;
      tree(key,x,z,h*.81,h,angle);
      prop('hedge',x+.56,z+.72,1.36,1.28);
      if(wild)prop('wild',x-.64,z+.66,1.23,1.05);
      else prop('cap',x-.63,z+.4,.76,.84);
      land.trees.push({x,z});
    };
    for(const path of [...land.paths.slice(0,3),land.woodland])for(const [i,a] of path.entries()){
      const next=path[i+1]||a,prev=path[i-1]||a;
      const dx=next.x-prev.x,dz=next.z-prev.z,d=Math.hypot(dx,dz)||1;
      for(const side of [-1,1])for(const depth of [3.8,6.9]){
        const width=side*(depth+grove()*.74),along=(grove()-.5)*3.2;
        border(a.x+(dz*width+dx*along)/d,a.z+(-dx*width+dz*along)/d);
      }
    }
    // 三盏林灯沿途的树带和菌丛延伸到小道边缘。
    for(const route of land.paths.slice(3,6))for(const [i,node] of route.entries()){
      const ahead=route[i+1]||node,prev=route[i-1]||node;
      const dx=ahead.x-prev.x,dz=ahead.z-prev.z,length=Math.hypot(dx,dz)||1;
      for(const side of [-1,1]){
        const off=side*(3.3+r()*1.15),x=node.x+off*dz/length,z=node.z-off*dx/length;
        if(land.roads.some(p=>Math.hypot(p.x-x,p.z-z)<3.2)||nearRoad(x,z,2.24))continue;
        const h=3.74+r()*1.15;
        if(land.gmRoad?.near(x,z,2.36))continue;
        tree('pine',x,z,2.67,h,.18);
        gardens.stand('cap',x+.66,z+.57,.79,.71);
        gardens.stand('wild',x-.84,z+.35,1.34,1.03);
        land.trees.push({x,z});
      }
    }
    for(const x of land.crossings)for(const sign of [-1,1]){
      const u=x+sign*1.95;
      // 大地表仍只用一张 2048 纹理。桥面细缝、板沿和铁钉单独并入草木批次，近看不糊成一块。
      for(let i=-6;i<=6;i++){
        const v=i*.496;
        if(sign>0){
          gardens.flat('white',x,.056,v-.223,3.84,.051,'#753b23');
          gardens.flat('white',x,.056,v-.16,3.84,.049,i%2?'#d08b4b':'#e2ab62');
        }
        gardens.flat('white',x+sign*1.59,.056,v,.102,.09,'#67381f');
      }
      // 桥栏沿河的截面有厚度，从上方看不再只剩一条竖线。
      gardens.quad('white',[u-.077,.53,-3],[u+.077,.53,-3],[u+.077,.53,3],[u-.077,.53,3],'#db8743');
      gardens.quad('white',[u,.35,-3],[u,.53,-3],[u,.53,3],[u,.35,3],'#974528');
      for(const v of [-3,-1,1,3]){
        gardens.stand('white',u,v,.21,.76,0,'#763823');
        gardens.stand('white',u,v+.01,.27,.105,0,'#e7a040',.65);
        gardens.flat('white',u,.76,v,.27,.2,'#ffdc88');
      }
      gardens.stand('lamp',u+sign*.11,-3,1.12,1.52);
      pools.push({x:u,z:-3,r:2.15});
      wicks.push({x:u+sign*.11+.22,y:.79,z:-2.93,r:1.15});
    }
    for(const [j,p] of land.paths.slice(0,30).entries()){
      p.forEach(({x,z},k)=>{
        if(k%3!==1||Math.abs(z-land.river)<4||land.inTown(x,z,3)||land.roads.some(o=>Math.hypot(o.x-x,o.z-z)<6))return;
        const side=(k+j)%2?1:-1;
        if(land.gmRoad?.near(x+side*2.13,z))return;
        gardens.stand('lamp',x+side*2.13,z,1.18,1.59);
        pools.push({x:x+side*2.13+.25,z,r:1.87});
      });
    }
    const site=(i,key,dx,dz,scale)=>place(key,land.roads[i].x+dx,land.roads[i].z+dz,scale);
    villageScene(stage,land,{add,place,flowers,contact});
    for(const [i,key] of [null,'shrine',null,'willow','shrine','willow','shrine','rack','shop','arch',
        'willow','willow','shrine','wheatField','mill','wheatField','reeds','willow','rack','shop',
        'shrine','arch','willow','reeds','shrine','wheatField','mill','mill','willow',null,'arch'].entries()){
      if(key)site(i,key,i%3===0?0:i%2?3.6:-3.7,i%3===0?-4.2:-1.83,key==='mill'?5.54:3.44);
    }
    for(const spot of land.camps){
      if(land.gmRoad?.near(spot.x,spot.z))continue;
      gardens.stand('rock',spot.x,spot.z,1.84,1.4);
      for(const d of [-1,1])gardens.stand('cap',spot.x+d*.93,spot.z+.37,1.1,.85);
    }
    for(const [i,spot] of land.forks.entries()){
      const {x,z}=spot;
      place(['shop','shrine','rack'][i%3],x-1.35,z-1.65,2.54);
      flowers(x+1.16,z-.51,3);
    }
    for(const {x,z} of land.hamlets.slice(1)){
      gardens.stand('sign0',x+2.92,z+.4,1.7,1.45,-.13);
      flowers(x+3.7,z+1,4);flowers(x-3.52,z+1.16,3);
    }
    for(const v of land.crossings)place('boat',v+4.1,land.riverAt(v+4.1)+.34,3.43);
  }
  land.gmRoad?.plant(gardens,contact);
  land.indexTrees();
  stage.maps.set('valley-art',meadowPrint());
  const obj=new T.Object3D();
  for(const [key,list] of groups){
    const {geometry,material:mat}=cutout(stage.maps,key,1,1);
    if(stage.night)mat.color.set('#dfb8b9');
    const cards=add(new T.InstancedMesh(geometry,mat,list.length));
    const tint=new T.Color();
    cards.userData.lit=!!lamps[key];
    cards.castShadow=true;stage.scenery.push(cards);
    list.forEach(({x,z,scale},i)=>{
      obj.position.set(x,.025,z);obj.rotation.set(-.32,0,0);
      obj.scale.setScalar(scale);
      if(key==='wheatField'){
        obj.scale.y*=.94+.16*Math.sin(x+z);
        cards.setColorAt(i,tint.setRGB(1.06,.79+.25*Math.sin(x*.56+z*.39),.62+.22*Math.cos(x*.52-z*.49)));
      }
      obj.updateMatrix();cards.setMatrixAt(i,obj.matrix);
    });
    // 大片麦田按玩家周围的范围收缩提交数量，不为每块田新建材质和绘制批次。
    if(list.length>96){
      cards.frustumCulled=false;
      stage.fields.push({cards,matrices:cards.instanceMatrix.array.slice(),colors:cards.instanceColor?.array.slice()});
    }
  }
  const map=parchment(land,groups,stage.maps.get('valley-art')?.image);
  const floor=add(new T.Mesh(new T.PlaneGeometry(size,size),material({map})),0,page?0:-.016);
  floor.rotation.x=-Math.PI/2;
  return floor;
}
