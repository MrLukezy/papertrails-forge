import * as THREE from 'three';
import { STOPS } from './expedition.js';

// 使用单次透明覆盖绘制天气色调、低生命脉冲与燃灯闪光。无场景拷贝、无离屏渲染目标。
const skies=['#ffeabb','#aecdd5','#ffdc99','#d5edfa','#ffdfd8','#edc485','#8caabe','#ffc79b','#b3ddee','#e6c9f9'].map(c=>new THREE.Color(c));
export class Weather {
  constructor(scene){
    const state=this.state=new THREE.Vector4();
    const layer=this.layer=new THREE.Vector4();
    const material=new THREE.ShaderMaterial({
      uniforms:{pulse:{value:state},atmos:{value:layer}},
      transparent:true,depthWrite:false,depthTest:false,toneMapped:false,
      vertexShader:`varying vec2 coords;
        void main(){coords=uv*2.-1.;gl_Position=vec4(position.xy,0.,1.);}`,
      fragmentShader:`varying vec2 coords;
        uniform vec4 pulse;
        uniform vec4 atmos;
        void main(){
          float r=dot(coords,coords);
          float edge=smoothstep(.21,1.85,r);
          vec3 shade=mix(vec3(.055,.128,.152),vec3(.91,.17,.065),pulse.x);
          float alpha=edge*(.26+.35*pulse.x);
          float sun=max(0.,coords.y*.75-coords.x*.34);
          float light=sun*sun*pulse.w+pulse.y*(.18+.76*edge);
          vec3 lit=mix(vec3(1.,.86,.52),vec3(.62,.83,1.),pulse.z);
          // 直线投影叠出林隙光束，风雨和破印共用这一次合成。
          float shaft=fract((coords.x-.48*coords.y)*1.37+atmos.x);
          shaft=max(0.,1.-abs(shaft-.52)*4.);
          light+=shaft*shaft*sun*atmos.y+atmos.z;
          shade=mix(shade,vec3(.13,.11,.31),atmos.w);
          alpha+=.11*atmos.w;
          gl_FragColor=vec4(mix(shade,lit,light/(.001+alpha+light)),min(.64,alpha+light));
        }`
    });
    this.mesh=new THREE.Mesh(new THREE.PlaneGeometry(2,2),material);
    this.mesh.frustumCulled=false;
    this.mesh.renderOrder=40;
    scene.add(this.mesh);
  }
  update(g,dt){
    const i=g.world.local?.index??g.rogue.zoneIndex,t=g.time;
    this.kind=i%5;
    this.name=STOPS[i][1];
    const cool=this.kind===1 || this.kind===3;
    this.storm=i===6||i===8;
    this.dusk=i===5||i===7;
    this.rain=this.kind===1;
    this.strength=.65+.21*Math.sin(t*.29+i)+.13*Math.sin(t*.85);
    if(this.storm)this.strength+=.28;
    const lightning=i===6?Math.max(0,1-(t%13)*4)*.2:0;
    this.layer.set(.09*Math.sin(t*.39),g.quality>0?.115*this.strength:0,lightning,this.dusk?.86:0);
    this.wind=Math.sin(t*.46+i)*.62+.72;
    const night=g.world.night;
    g.scene.background.copy(skies[i]).lerp(g.bgNight,night);
    g.scene.fog.color.copy(g.scene.background);
    g.scene.fog.far-=this.strength*(cool?5:2);
    if(cool)g.sun.intensity*=1-.32*this.strength;
    g.hurtFlash=Math.max(0,(g.hurtFlash||0)-dt);
    g.sealFlash=Math.max(0,(g.sealFlash||0)-dt);
    const alert=g.player.hp<=2?.28+.18*Math.sin(t*5.7):0;
    this.state.set(Math.max(alert,g.hurtFlash*2.55),g.sealFlash*.79,cool?1:0,
      (.09+.11*this.strength)*(1-night));
    this.mesh.visible=g.quality>0 || !!alert || g.hurtFlash>0 || g.sealFlash>0;
  }
}
