type Surface=(x:number,z:number,y:number)=>number|null;
/** Player-controlled road vehicles may use real grass triangles. Water and
 * terrain underneath buildings are never synthesized as drivable surfaces. */
export function createGrassDriving(paved:Surface,grass:(x:number,z:number,y:number)=>number|undefined,pavedFactor:(x:number,z:number,y:number)=>number){
 function grassHeight(x:number,z:number,y:number){const h=grass(x,z,y);return h!==undefined&&Math.abs(h+.025-y)<=.38?h+.025:null;}
 return {height(x:number,z:number,y:number){return paved(x,z,y)??grassHeight(x,z,y);},speedFactor(x:number,z:number,y:number){return paved(x,z,y)!==null?pavedFactor(x,z,y):grassHeight(x,z,y)!==null?.68:1;}};
}
