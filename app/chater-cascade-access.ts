// Shared dimensions for the spill tables and their walkable top surfaces.
export const CHATER_CASCADE_TIERS=[
 {u:34.5,v:-30.5,w:10.8,d:6.3,top:8.12},
 {u:33.8,v:-24,w:11.4,d:6.2,top:6.94}
] as const;
export function cascadeSurface(u:number,v:number){
 for(const t of CHATER_CASCADE_TIERS){
  const x=Math.abs(u-t.u),z=Math.abs(v-t.v),edge=Math.min(t.w/2-x,t.d/2-z);
  if(edge<0||x+z>t.w/2+t.d/2-.28)continue;
  return t.top-.55*(1-Math.min(1,edge/.25))+.03;
 }
 // The smaller southern spill basin is also a solid, jumpable surface.
 const edge=Math.min(5.8-Math.abs(u-33.5),3.5-Math.abs(v-2));
 if(edge>=0)return 6.4+.8*Math.min(1,edge/.8);
}
export function cascadeHeight(u:number,v:number,feet:number){
 const top=cascadeSurface(u,v);return top!==undefined&&feet>=top-.42?top:undefined;
}
export function cascadeBlocks(u:number,v:number,bodyY:number){
 const top=cascadeSurface(u,v);
 return top!==undefined&&bodyY<top+.43;
}
