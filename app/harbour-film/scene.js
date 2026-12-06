import * as T from 'three';
import {surface,filmLandmark} from './facades.js';
import {elevatedLobby} from './lobby.js';
import {office} from './office.js';
import {podiumFixtures} from './podium.js';
import {roofSigns} from './signs.js';
import {wanChaiSigns} from './wanchai.js';
import {centralPiers} from './piers.js';
import {daylight} from './light.js';
import {glassClock} from './glazing.js';
import {glassLens} from './day-glass.js';

// The film rendered into a linear intermediate target. Integrate those materials
// with the game's display transform and both of its supported depth buffers.
function prepareMaterials(group){
 group.traverse(object=>{
  const mat=object.material;
  if(!mat?.isShaderMaterial||mat.userData.gameDepth)return;
  mat.userData.gameDepth=true;
  mat.vertexShader='#include <common>\n#include <logdepthbuf_pars_vertex>\n'+mat.vertexShader.replace(/}\s*$/,'\n#include <logdepthbuf_vertex>\n}');
  mat.fragmentShader='#include <logdepthbuf_pars_fragment>\n'+mat.fragmentShader.replace(/}\s*$/,'\n#include <logdepthbuf_fragment>\n#include <colorspace_fragment>\n}');
 });
}

export function cityFilmDetails(){
 const mat=surface(), builds=new Map(), pairs=[];
 const area=new T.Group();
 let animateOffice,spin;
 const kinds=new Set(['henderson','boc','ckc','wheel','plaza','ifc','hkcec']);
 return {
  landmark(record,original,host){
   if(!kinds.has(record.kind))return;
   const film=new T.Group(), shell=filmLandmark(original,record,mat);
   film.name=record.en+' · 夜景';film.add(shell);builds.set(record.kind,shell);
   if(record.kind==='henderson'){
    elevatedLobby(film,shell);animateOffice=office(film,shell);podiumFixtures(film);
   }
   if(record.kind==='wheel')spin=shell.userData.setTime;
   prepareMaterials(film);
   const normal=host.children.slice();
   film.visible=false;host.add(film);pairs.push({normal,film,kind:record.kind});
  },
  async coast(){
   const {mountainPass}=await import('./coast.js');
   const group=await mountainPass();prepareMaterials(group);return group;
  },
  finish(city,records){
   const byId=new Map(records.map(r=>[r.id,r]));
   centralPiers(area,byId);wanChaiSigns(area,byId);roofSigns(area,byId,builds.get('ckc'));
   prepareMaterials(area);city.add(area);
  },
  update(time,night,atlas,range){
   daylight.value=1-night;glassClock.value=time;
   glassLens.value.set(1,range);
   mat.uniforms.focusDepth.value=range;
   for(const {normal,film,kind} of pairs){
    const visible=!atlas&&(night>.025||kind==='henderson'||kind==='wheel');
    if(film.visible===visible)continue;
    film.visible=visible;normal.forEach(mesh=>{mesh.visible=!visible;});
   }
   area.visible=!atlas;
   animateOffice?.(time);spin?.(time);
  }
 };
}
