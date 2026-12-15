const PI=Math.PI;
export function brushes(c) {
  const fill=f=>{c.fillStyle=f;c.fill();};
  const stroke=(f,s)=>{c.lineWidth=s;c.strokeStyle=f;c.stroke();};
  function path(pts){
    c.beginPath();c.moveTo(pts[0],pts[1]);
    for(let j=2;j<pts.length;j+=2)c.lineTo(pts[j],pts[j+1]);
  }
  function poly(f,...pts){path(pts);c.closePath();fill(f);}
  function line(f,s,...pts){path(pts);stroke(f,s);}
  function oval(x,y,rx,ry,f){
    c.save();c.translate(x,y);c.scale(rx,ry);c.beginPath();c.arc(0,0,1,0,2*PI);c.restore();fill(f);
  }
  const dot=(x,y,r,f)=>oval(x,y,r,r,f);
  function glow(x,y,r,f){
    const g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,f);g.addColorStop(1,'rgba(255,189,64,0)');dot(x,y,r,g);
  }
  function grad(x,y,X,Y,...colors){
    const g=c.createLinearGradient(x,y,X,Y);
    colors.forEach((f,i)=>g.addColorStop(i/(colors.length-1),f));return g;
  }
  function at(x,y,s,draw,ys=s){
    c.save();c.translate(x,y);c.scale(s,ys);draw();c.restore();
  }
  function star(x,y,r,f){
    poly(f,x,y-r,x+r*.22,y-r*.22,x+r*.72,y,x+r*.22,y+r*.2,x,y+r,x-r*.2,y+r*.2,x-r*.72,y,x-r*.22,y-r*.22);
  }
  function crane(x,y,s){
    at(x,y,s,()=>{
      poly('#bd6135',-26,1,-11,-3,0,1,-6,8);
      poly('#fffcdf',-26,1,-10,-4,4,2,-8,4);
      poly('#ed9d4f',-7,3,13,-14,6,1,0,7);
      poly('#fff9e2',-5,5,-20,-21,-1,-7,5,4);
      poly('#ebc085',-20,-21,-2,-2,5,4,3,-1);
      poly('#fffcdf',-6,7,7,1,16,-9,15,-4,8,7);
      poly('#b64d2a',15,-9,22,-5,15,-6);
      poly('#d8a672',-6,7,7,1,1,7);
    },Math.abs(s));
  }
  function lamp(x,y,s){
    at(x,y,s,()=>{
      glow(0,1,36,'#ffae40cb');
      line('#9a512d',1,0,-21,0,40);
      for(let i=-2;i<=2;i++)line(i%2?'#f69d32':'#b24320',.85,0,21,i*1.35,39-Math.abs(i)*2);
      dot(0,21,2.4,'#c9441c');dot(0,18,1.8,'#ffe191');
      poly('#8e2d20',-8,-12,8,-12,13,-4,12,6,7,13,-7,13,-12,6,-13,-4);
      poly(grad(0,-11,0,12,'#bb2716','#fb5424','#f48329','#cc341a'),-7,-11,7,-11,11,-3,10,6,6,11,-6,11,-10,6,-11,-3);
      poly(grad(0,-10,0,10,'#f34b1e','#ffbf47','#ffe894','#ff9227'),-3,-11,3,-11,6,-3,5,5,3,12,-3,12,-6,5,-6,-3);
      for(const d of [-1,1]){
        line('#fdd487',.7,-9,10*d,9,10*d);
        poly('#633326',-7,11*d,7,11*d,6,14*d,-6,14*d);
        line('#ebaf54',1,-6,13*d,6,13*d);
      }
      star(0,0,4,'#fff2ad');
    });
  }
  return {c,fill,stroke,poly,line,oval,dot,glow,grad,at,star,crane,lamp};
}
