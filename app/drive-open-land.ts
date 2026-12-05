type Height=(x:number,z:number,y:number)=>number|null|undefined;
type Options={road:Height;paved:Height;grass:Height;terrain:Height;site:Height;land:(x:number,z:number)=>boolean;dry:(x:number,z:number,y:number)=>boolean};
/** Player tyres use the actual visible land surface. Rebuilt ground replaces
 * survey triangles; it never becomes a ramp up to an unrelated elevated deck. */
export function createOpenLandDriving(o:Options){
 const reachable=(h:number|null|undefined,y:number):h is number=>h!=null&&Number.isFinite(h)&&Math.abs(h-y)<=.38;
 function sample(x:number,z:number,y:number):{height:number;factor:number}|null{
  if(!Number.isFinite(y)||!o.land(x,z))return null;
  const road=o.road(x,z,y),site=o.site(x,z,y);
  // Keep the current road level when a flyover crosses a lower garden. The
  // ground query must not pull an elevated car down through the deck.
  if(reachable(road,y)&&site!=null&&road>site+1.1)return{height:road,factor:1};
  if(!o.dry(x,z,y))return null;
  if(site!=null)return reachable(site,y)?{height:site,factor:.78}:null;
  const paved=o.paved(x,z,y),grass=o.grass(x,z,y),terrain=o.terrain(x,z,y);
  const candidates=[{height:road,factor:1},{height:paved==null?paved:paved+.025,factor:.85},{height:grass==null?grass:grass+.025,factor:.68},{height:terrain==null?terrain:terrain+.025,factor:.68}].filter((p):p is {height:number;factor:number}=>reachable(p.height,y));
  if(!candidates.length)return null;
  // Choose the visible upper surface at a kerb, instead of the ground buried
  // under its pavement. All candidates are constrained to the current level.
  return candidates.reduce((a,b)=>b.height>a.height+.005?b:a);
 }
 return{height:(x:number,z:number,y:number)=>sample(x,z,y)?.height??null,speedFactor:(x:number,z:number,y:number)=>sample(x,z,y)?.factor??1};
}
