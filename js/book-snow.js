// 序章立纸。让远山沿原屋脊的折线立起来，近处雪松和路灯随花木展开。
export function snowPass({cards,home,light,print,contact,prop,r}){
  const tri=(a,b,c,f)=>home.quad('white',a,b,c,c,f);
  const moon=[1.58,3.89,-8.6],edge=(angle,radius)=>[
    moon[0]+Math.cos(angle)*radius,moon[1]+Math.sin(angle)*radius,moon[2]-.32*Math.sin(angle)*radius
  ];
  for(let j=0;j<32;j++){
    const a=Math.PI*j/16,b=Math.PI*(j+1)/16;
    tri(moon,edge(a,.89),edge(b,.89),'#fff1bc');
    home.quad('white',edge(a,1.01),edge(b,1.01),edge(b,1.04),edge(a,1.04),'#e8c085');
  }
  light.stand('shade',moon[0],-8.43,3.4,4.1,0,'#ffba41',1.95);
  function peak(x,z,w,h,colors){
    const top=[x,h,z],foot=[x+w*.17,0,z+1.1];
    for(const side of [-1,1]){
      const end=[x+side*w,0,z+.22];
      const at=(t,f)=>top.map((v,k)=>v+((1-t)*foot[k]+t*end[k]-v)*f);
      const path=[.4,.28,.47,.34,.41,.28,.34];
      for(let n=0;n<6;n++){
        const u=n/6,v=(n+1)/6,left=at(u,path[n]),right=at(v,path[n+1]);
        tri(top,left,right,side<0?'#fff9e2':'#b9e2f7');
        home.quad('white',left,right,at(v,1),at(u,1),colors[(side<0?0:2)+n%2]);
      }
    }
  }
  peak(-.59,-8.37,3.49,4.83,['#73bccc','#82c9d8','#315576','#476990']);
  peak(2.46,-7.74,1.71,3.44,['#55a5b4','#70b6c6','#243e5c','#28526d']);
  peak(-2.52,-7.52,1.66,3.15,['#559baa','#6ab9be','#214268','#335e7b']);
  for(let j=0;j<9;j++){
    const x=-3.64+j*.91,s=1.47+r()*.92;
    cards.stand('snow',x,-7.55+r()*.26,s*.66,s,r()*.25-.13,'#7da9ce');
  }
  // 苍蓝冰面上积雪沿林线漫开，驿道横向接缝保持和其余十折一致。
  for(const side of [-1,1]){
    for(let j=0;j<26;j++){
      const z=-5.6+r()*13.84,x=side*(1.3+r()*2.4);
      if(Math.abs(z-1)<1.18)continue;
      const w=Math.min(4.18-Math.abs(x),.33+r()*.69),d=.21+r()*.32;
      for(let k=0;k<10;k++){
        const point=a=>[x+w*Math.cos(a),.028+j*.0001,z+d*Math.sin(a)];
        const a=Math.PI*k/5;
        print.quad('white',[x,.028+j*.0001,z],point(a),point(a+Math.PI/5),[x,.028+j*.0001,z],j%2?'#c7e4eb':'#a8d4e1');
      }
    }
    for(const [x,z,h] of [[2.48,-5.17,2.86],[3.34,-3.23,3.75],[2.91,-1.7,2.43],[3.35,3.71,2.81],[3.04,6.72,3.62],[1.8,7.34,2.12]]){
      prop('snow',side*x,z+r()*.31,h*.63,h+r()*.32,r()*.44-.22,true);
    }
    for(const [x,z] of [[2.79,-.61],[1.91,4.78],[3.41,7.67],[2.34,6.31]]){
      prop('rock',side*x,z,.91,.62);
      cards.stand('wild',side*x-.32,z+.17,.82,.75,.11,'#91bfdd');
    }
    for(const [x,z] of [[1.8,-.71],[2.48,2.79],[1.33,5.92]]){
      prop('lamp',side*x,z,-side*1.02,1.89,.04*side);
      light.stand('shade',side*(x-.2),z+.05,1.72,2.02,0,'#ff9d36');
      light.flat('shade',side*(x-.2),.05,z,2.27,1.72,'#ffc055');
    }
    light.stand('shade',side*1.23,-2.66,1.9,1.92,0,'#ff8c23',.58);
    contact(side*.73,-2.28,1.98,1.16);
    prop('rail',side*2.29,5.28,1.69,.92,side*.26);
  }
  for(let j=0;j<8;j++){
    const z=-4.9+j*.43;
    print.flat('white',.06,.029,z,1.38,.39,'#5b7c96');
    print.flat('white',.06,.031,z-.05,1.39,.29,'#bddeea');
    print.flat('white',.06,.032,z-.12,1.4,.11,'#fcf9e7');
  }
  // 一串小爪印从路边绕向雪地里的小狐。
  for(let j=0;j<8;j++){
    const x=-.31+.023*j*j+(j%2?.09:-.09),z=5.44-j*.46;
    print.flat('white',x,.032,z,.109,.087,'#9fbccc');
    for(const side of [-1,0,1])print.flat('white',x+.032+.066*side,.032,z-.1+.022*side,.044,.043,'#86afc5');
  }
}
