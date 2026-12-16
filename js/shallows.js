import * as THREE from 'three';

// 只有脚下最近的一块水域需要绘制。由镜像顶点向相机投影，避免额外渲染整幅场景。
const bounds=`
uniform vec2 center;
uniform vec2 radius;
uniform float ford;
uniform float band;
uniform float phase;
uniform float ice;
uniform float sun;
float shore(vec2 p){
  if(band>.5)return abs(p.y)/radius.y;
  vec2 q=abs(p/radius);
  if(ford>.5)q.y=min(abs(abs(p.y)-3.),abs(p.y))/radius.y;
  return max(q.x,q.y)+.414214*min(q.x,q.y);
}
`;
export class Shallows{
  constructor(scene){
    const uniforms=this.u={band:{value:0},center:{value:new THREE.Vector2()},radius:{value:new THREE.Vector2()},phase:{value:0},ice:{value:0},ford:{value:0},sun:{value:1},foot:{value:new THREE.Vector3(0,0,2)}};
    this.plane=new THREE.Mesh(new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2),new THREE.ShaderMaterial({
      uniforms,vertexShader:`uniform vec2 center;varying vec2 v;void main(){v=(modelMatrix*vec4(position,1.)).xz-center;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:bounds+`
      varying vec2 v;uniform vec3 foot;
      void main(){
        float r=shore(v);
        if(r>1.)discard;
        float t=phase,x=v.x,z=v.y;
        float a=sin(z*4.+x*1.3+t*1.4)+.55*sin(z*9.-x*2.-t);
        float s=sin(z*15.+x*2.+a*2.+t*2.2)+sin(x*4.-z*2.+t);
        float light=pow(max(0.,1.-abs(x+1.9+z*.38+.21*a)*.32),2.);
        vec3 c=mix(vec3(.013,.205,.27),vec3(.09,.62,.57),clamp(r*.74+.09*a+.11*z,0.,1.));
        if(band>.5){
          float tide=.5+.5*sin(x*.74+z*1.34+t*.9+.38*a);
          float foam=.04*a+.018*sin(x*3.+z+t);
          float coast=smoothstep(.74,1.,r+foam);
          vec3 shallow=mix(vec3(.076,.51,.46),vec3(.34,.84,.67),.18+.52*tide+.24*r);
          vec3 deep=mix(vec3(.009,.078,.174),vec3(.018,.32,.39),.14+.28*tide+.55*coast);
          c=band>1.5?deep:shallow;
          c+=vec3(.24,.39,.36)*coast;
          c+=vec3(.33,.51,.46)*(1.-smoothstep(.008,.024,abs(r-.946-foam*.46)));
          float glint=sin(x*2.+sin(z*4.+t)+t*.91)+sin(z*12.+.8*a+1.65*t);
          c+=vec3(.52,.54,.45)*smoothstep(1.64,2.,glint);
          light*=.46;
        }
        if(ice>.5){
          vec2 cell=vec2(x+z*.35,z-x*.42);
          vec2 f=fract(cell*.57+.06*sin(cell.yx*3.));
          float line=min(min(f.x,f.y),abs(f.x+f.y-1.));
          float facets=fract(floor(cell.x*.57)*.37+floor(cell.y*.57)*.25+floor(f.x+f.y)*.2);
          c=mix(vec3(.055,.26,.51),vec3(.55,.92,1.),.24+facets*.25+r*.29);
          c+=vec3(.42,.66,.78)*(1.-smoothstep(.001,.018,line))*.48;
          c+=vec3(.29,.4,.48)*pow(max(0.,cos(x*.97+z*.69+t*.26)),20.);
        }else{
          float ripple=abs(length(v-foot.xy)-.22-foot.z*1.6);
          c+=vec3(.44,.78,.92)*((1.-smoothstep(.0,.056,ripple))*max(0.,1.-foot.z)+smoothstep(1.55,1.98,s)*.5);
        }
        c+=vec3(.77,.87,.79)*smoothstep(.91,.995,r+.009*a);
        c+=light*vec3(1.,.89,.63)*(.22+smoothstep(.7,1.95,s))*(1.-.8*ice);
        gl_FragColor=vec4(c*mix(.38,1.,sun),1.);
        #include <colorspace_fragment>
      }`
    }));
    this.plane.visible=false;scene.add(this.plane);
    this.reflection=new THREE.ShaderMaterial({uniforms,vertexColors:true,side:THREE.DoubleSide,transparent:true,depthWrite:false,
      vertexShader:bounds+`varying vec3 shade;varying vec2 v;
      void main(){
        vec3 p=(modelMatrix*vec4(position,1.)).xyz;
        float h=max(0.,p.y-.085);
        p.y=.085-h;
        p=mix(p,cameraPosition,h/(cameraPosition.y-p.y));
        p.y=.09;
        p.x+=.055*sin(p.z*14.+phase*4.)*(1.-ice);
        v=p.xz-center;
        shade=color;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
      fragmentShader:bounds+`varying vec3 shade;varying vec2 v;
      void main(){
        float r=shore(v);if(r>.995)discard;
        gl_FragColor=vec4(shade*vec3(.62,.8,.9)*sun+.018,(.33+.21*ice)*(1.-smoothstep(.78,1.,r)));
        #include <colorspace_fragment>
      }`});
    this.reflection.forceSinglePass=true;
    this.mirror=new THREE.Mesh(undefined,this.reflection);
    this.mirror.visible=false;this.mirror.frustumCulled=false;this.mirror.renderOrder=1;
    scene.add(this.mirror);
  }
  update(g,s,index,dt){
    const p=g.player,u=this.u;
    this.plane.visible=this.mirror.visible=false;
    if(!s)return;
    const band=s.bridge?.half;
    let a;
    if(band){
      for(const o of [s.bridge,s.ford,s.terrain]){
        if(o.half&&Math.abs(p.z-o.z)<o.half+36 && (!a||Math.abs(p.z-o.z)-o.half<Math.abs(p.z-a.z)-a.half))a=o;
      }
      if(!a)return;
    }else{
      if(![0,3,5,6,8].includes(index))return;
      a=Math.abs(p.z-s.ford.z)<26?s.ford:s.terrain;
    }
    const ford=a===s.ford,dx=p.x-a.x,dz=p.z-a.z;
    if(!band && (Math.abs(dx)>22||Math.abs(dz)>28))return;
    this.plane.visible=true;
    this.plane.position.set(band?p.x:a.x,.083,a.z);
    this.plane.scale.set(band?Math.max(135,g.camera.aspect*98):12,1,band?a.half*2:14);
    u.band.value=band?(a===s.terrain?1:2):0;
    u.center.value.set(a.x,a.z);u.radius.value.set(ford?4.36:5.68,band?a.half:ford?3.25:3.66);
    u.ice.value=+(index%5===3);u.phase.value=g.time;u.ford.value=+ford;
    u.sun.value=1-g.world.night;
    const foot=u.foot.value;
    foot.z+=dt;
    if(band?Math.abs(dz)<a.half:Math.abs(dx)<6&&Math.abs(dz)<7){
      if(p.moving && foot.z>.61)foot.set(dx,dz,0);
      const m=this.mirror,h=g.playerGroup;
      m.geometry=h.userData.body.geometry;m.position.copy(h.position);m.quaternion.copy(h.quaternion);m.scale.copy(h.scale);m.visible=true;
    }
  }
}
