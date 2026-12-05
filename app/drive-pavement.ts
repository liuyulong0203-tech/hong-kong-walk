type Surface=(x:number,z:number,previousY:number)=>number|null;
/** Only rendered pavement/kerb tops are eligible; grass, water and high decks
 * are not synthesized from terrain. NPC routing keeps its asphalt-only sampler. */
export function createPavementDriving(road:Surface,pavement:(x:number,z:number,y:number)=>number|undefined){
 function pavementHeight(x:number,z:number,y:number,roadY:number|null){
  const h=pavement(x,z,y);
  if(h===undefined||Math.abs(h+.025-y)>.38)return null;
  if(roadY!==null&&(h+.025<roadY-.04||h+.025>roadY+.35))return null;
  return h+.025;
 }
 return{
  height(x:number,z:number,y:number){const r=road(x,z,y),p=pavementHeight(x,z,y,r);return p===null?r:Math.max(p,r??-Infinity);},
  speedFactor(x:number,z:number,y:number){const r=road(x,z,y),p=pavementHeight(x,z,y,r);return p!==null&&(r===null||p>r+.04)?.85:1;}
 };
}
