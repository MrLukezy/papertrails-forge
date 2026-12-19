import * as THREE from 'three';
import {cutout} from './lantern-cast.js';
import {frame} from './lantern-film.js';
import {handPosition} from './lantern-motion.js';
import {Cards} from './paper-craft.js';

// 直接裁正篇的阿拾、小狐与灯门。微信的占位节点不能传给 WebGL，等真图解码才建材质。
const ready=id=>window.__PT_MOBILE__?window.__PT_LANTERN__?.image?.(id):document.getElementById(id)?.naturalWidth;
export const foxZ=i=>i<0?2.07:3.78;

export function bookCast(scene,uv,glow){
  const maps=new Map(),group=new THREE.Group();
  scene.add(group);
  const light=new Cards(uv),stage={motion:{}};
  light.stand('shade',0,0,.95,.95,0,'#ff9e24',-.475);
  const lamp=light.mesh(glow);
  lamp.visible=false;lamp.rotation.x=-.8;lamp.renderOrder=4;
  scene.add(lamp);
  const card=(name,size)=>{
    const {geometry,material}=cutout(maps,name,size,size);
    const o=new THREE.Mesh(geometry,material);
    o.name='book-'+name;
    group.add(o);
    return o;
  };
  let boy,back,fox,arch,wheat,reeds,facing=1;
  return {group,
    pose(p,t,step,walk,yaw,i,fold,center){
      if(!boy&&ready('home-cast')){
        boy=card('boy',1.7);back=stage.back=card('back',1.7);fox=card('fox',1.41);
      }
      if(boy){
        const dx=Math.sin(yaw),dz=Math.cos(yaw);
        if(Math.abs(dx)>.18)facing=Math.sign(dx);
        const away=dz<-.67;
        if(walk&&(maps.has('ashi-reel')||ready('ashi-reel'))){
          frame(boy,maps,'ashi-reel',away?8+Math.floor(step*.5)%4:Math.floor(step)%8);
          back.visible=false;
        }else{
          frame(boy,maps,null);
          back.visible=away;
        }
        boy.visible=!back.visible;
        const o=boy.visible?boy:back,bob=walk?Math.cos(step*Math.PI/4):0;
        o.position.copy(p);
        o.position.y+=.085*bob*bob;
        o.scale.set(facing,1+.012*Math.sin(t*3)+.031*bob*bob,1);
        o.rotation.set(-.8,.06,.028*bob-(walk?dx*.086:.01*Math.sin(t*2)));
        stage.motion.card=o;
        handPosition(stage,p,lamp.position);
        lamp.visible=true;lamp.scale.setScalar(1+.1*Math.sin(t*4));
        const side=i%2?1:-1;
        fox.visible=fold>0;
        fox.position.set(center+side*1.46,.045,foxZ(i));
        fox.scale.set(side,fold*(1+.021*Math.sin(t*2)),1);
        fox.rotation.set(-.79,.05,.028*Math.cos(t*2));
      }
      if(!arch&&ready('valley-art')){
        arch=card('arch',4.08);
        wheat=card('wheatField',1.4);
        reeds=card('reeds',1.81);
      }
      if(arch){
        arch.visible=i<0&&fold>0;
        arch.position.set(center,.06,-2.24);
        arch.scale.y=fold;arch.rotation.x=-.49;
        wheat.visible=reeds.visible=i===0&&fold>0;
        wheat.position.set(2.99,.07,4.81);
        reeds.position.set(-2.66,.07,-5.24);
        wheat.scale.y=reeds.scale.y=fold;
        wheat.rotation.x=reeds.rotation.x=-.5;
      }
    },
    dispose(){
      for(const o of group.children)o.material.dispose();
      for(const tex of maps.values())tex.dispose();
    }
  };
}
