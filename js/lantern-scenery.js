import {print} from './lantern-print.js';
import {rng} from './util.js';

// 与原地标图集按相同的九宫格排列，河面倒影、灯芯和纸片使用同一套坐标。
// 画笔采用书封的暖色勾边和块面，远处依靠屋檐、帆、穗和叶子的外轮廓辨认地点。
export function meadowPrint(){
  const r=rng(2411);
  return print(({c,at,line,poly,oval,dot,stroke,star})=>{
    const ink='#6a341f',clay='#ae4321',red='#e65e24',sun='#ffcd61',cream='#fff2b3';
    const dark='#174b44',leaf='#39785b',light='#89a349',wood='#ad592b',oak='#db8b42';
    c.scale(1/3,1/3);
    function tile(i,draw){
      c.save();c.translate(i%3*256,Math.floor(i/3)*256);
      c.beginPath();c.rect(5,5,246,246);c.clip();draw();c.restore();
    }
    const shape=(f,...v)=>{poly(f,...v);stroke(ink,3.5);};
    const plank=(x,y,w,h,f)=>shape(f,x,y,x+w,y,x+w,y+h,x,y+h);
    const bead=(x,y,d,f)=>{dot(x,y,d,f);stroke(ink,3.5);};
    function lantern(x,y,s=1){
      at(x,y,s,()=>{
        line(ink,4,0,-36,0,32);
        line(clay,6,0,17,0,38);
        plank(-9,-23,18,44,wood);
        oval(0,0,20,17,red);stroke(ink,3.5);
        oval(0,0,12,16,sun);star(0,-1,11,cream);
      });
    }
    function roof(x,y,s,scarlet=false){
      at(x,y,s,()=>{
        const f=scarlet?red:leaf,d=scarlet?clay:dark,lit=scarlet?sun:'#a9c067';
        shape(d,-113,-12,-82,0,-56,-25,56,-25,82,0,113,-12,89,22,0,24,-89,22);
        for(let i=-5;i<=5;i++){
          const u=i*18,v=Math.max(0,Math.abs(i)-3)*4;
          oval(u,13-v,10.7,9.6,f);stroke(ink,2.8);
        }
        shape(f,-114,-11,-87,-6,-52,-40,52,-40,87,-6,114,-11,94,9,-94,9);
        for(let i=-5;i<=5;i++)line(lit,2.7,i*9.8,-36,i*18,7);
        shape(d,-63,-47,-49,-42,49,-42,63,-47,56,-33,-56,-33);
        line(sun,3,-93,9,93,9);
      });
    }
    function blade(x,y,w,h,angle,f){
      c.save();c.translate(x,y);c.rotate(angle);
      c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(-w,-h*.41,2,-h);
      c.quadraticCurveTo(w,-h*.43,0,0);c.fillStyle=f;c.fill();stroke(ink,2.4);c.restore();
    }
    const grass=(x,y)=>{
      for(let i=-2;i<=2;i++)blade(x+4*i,y,13,35+r()*16,i*.54,i%2?leaf:light);
    };
    tile(0,()=>{ // 灯铺
      plank(43,106,170,135,'#ffd489');
      for(let y=126;y<240;y+=22)line('#c67b41',3,46,y,210,y);
      plank(101,150,54,91,wood);plank(111,157,34,22,cream);
      for(const x of [47,196])plank(x,105,14,136,clay);
      roof(128,98,1,true);
      for(const x of [74,182])lantern(x,153,1.16);
      grass(31,243);grass(223,243);
    });
    tile(1,()=>{ // 渡船
      line(ink,7,133,40,133,211);
      shape('#f4bc58',140,52,201,174,140,174);
      shape(cream,126,51,119,173,52,173);
      for(let y=100;y<175;y+=23)line(oak,3,126,y,105-(y-100)*.59,y);
      shape(clay,134,36,182,50,134,62);
      shape(wood,13,190,66,204,194,204,243,185,209,232,61,232);
      line(sun,5,24,202,65,213,194,213,230,201);
      line(ink,5,36,117,36,195);line(ink,4,36,118,55,118);lantern(54,140,.74);
      for(const x of [58,105,164])line('#ffefab',4,x,238,x+38,238);
    });
    tile(2,()=>{ // 风车
      shape('#ffcf87',80,241,100,98,153,98,177,241);
      for(let y=153;y<227;y+=20)line('#c88046',3,97,y,155,y);
      plank(112,195,33,46,wood);
      shape(clay,76,123,127,51,180,123);
      for(let i=0;i<4;i++){
        c.save();c.translate(127,112);c.rotate(i*Math.PI*.5+.57);
        shape(cream,0,-36,9,-100,40,-105,28,-42);
        for(let y=-54;y>=-94;y-=17)line(oak,4,4,y,30,y-2);
        line(ink,5,0,0,8,-102);c.restore();
      }
      bead(127,112,15,red);dot(127,112,7,sun);grass(80,243);grass(174,243);
    });
    tile(3,()=>{ // 两排麦穗
      for(let i=0;i<11;i++){
        const x=26+i*19,y=62+(i%2)*53+r()*24,a=(i%3-1)*.19+.14;
        line(wood,6,x,246,x+a*48,y+24);
        blade(x,242,18,70+r()*42,i%2?.44:-.37,i%3?light:'#e9a331');
        c.save();c.translate(x+a*48,y+30);c.rotate(a);
        for(let j=0;j<3;j++)for(const side of [-1,1])
          blade(0,20-j*16,16,31,.65*side,side>0?'#fcb335':'#ffdf69');
        blade(0,-20,16,33,0,sun);c.restore();
      }
    });
    tile(4,()=>{ // 芦花
      for(let i=-4;i<=4;i++){
        const x=128+i*21,top=50+r()*59;
        line(ink,5,x,234,x+i*4,top);
        blade(x+i*4,top+36,19,72,i*.06,'#ffe6a6');
        blade(x,240,24,116+r()*44,i*.086-.23,light);
        blade(x,241,21,74+r()*49,i*.053+.5,leaf);
      }
      for(const x of [56,130,197]){oval(x,232,43,11,leaf);stroke(ink,3);}
      for(let i=-2;i<=2;i++)blade(71,228,21,34,.62*i,'#ef926c');
      dot(71,220,8,sun);
    });
    tile(5,()=>{ // 晒灯架
      for(const x of [30,204])plank(x,60,16,179,wood);
      plank(13,67,230,13,oak);
      for(let i=0;i<4;i++){
        const x=58+46*i,y=117+(i%2)*36;
        line(ink,3,x,80,x,y);
        if(i%2)lantern(x,y,.9);
        else{shape(sun,x,y-25,x+21,y,x,y+25,x-21,y);star(x,y,14,red);}
      }
      grass(32,239);grass(220,239);
    });
    tile(6,()=>{ // 水柳
      shape(wood,107,241,127,164,101,106,151,53,148,108,173,81,153,138,148,196,166,240);
      for(let i=0;i<9;i++){
        const x=31+i*24,y=57+Math.abs(4-i)*7,d=88+r()*64;
        line(dark,3,x,y,x-14,y+d);
        for(let j=0;j<4;j++)blade(x-j*4,y+25*j,16,d*.31,Math.PI+(j%2?.32:-.1),j%2?light:leaf);
      }
      for(const [x,y,d] of [[52,89,32],[88,67,42],[134,54,42],[174,69,43],[205,90,32]]){
        bead(x,y,d,leaf);dot(x,y-5,d-7,light);
        for(let j=-1;j<=1;j++)blade(x,y+12,13,25,j*.83,j?leaf:'#cad277');
      }
      grass(118,243);grass(170,243);
    });
    tile(7,()=>{ // 石灯
      plank(94,146,68,90,'#cc9558');plank(66,221,124,21,'#dcac69');
      plank(88,128,80,39,wood);plank(83,81,90,71,'#ffb838');
      plank(102,94,52,58,cream);line(wood,5,128,95,128,150);
      plank(62,149,132,16,oak);roof(128,83,.75);
      bead(128,39,12,sun);grass(68,242);grass(184,242);
    });
    tile(8,()=>{ // 路门
      for(const x of [39,202]){
        plank(x,83,15,156,clay);plank(x-7,210,29,33,oak);
        line(sun,4,x+4,109,x+4,208);
      }
      plank(24,92,208,17,wood);
      for(const x of [51,205])lantern(x,135,.92);
      roof(128,74,1);plank(94,79,68,42,dark);star(128,99,16,sun);
    });
  },768);
}
