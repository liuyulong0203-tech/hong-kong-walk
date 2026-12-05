/** Static, allocation-free ground/point-collision queries for these two civic landmarks only.
 * y in civicBlocked is the caller's WORLD collision sample (normally feet + .85),
 * currentY in civicGround is the actor's WORLD foot elevation.
 * undefined delegates to the existing city logic; false overrides the generic building box.
 */
const COURT={x:108.89,z:497.12,b:4.4,c:Math.cos(-1.8461628694558316),s:Math.sin(-1.8461628694558316),hw:35.125,hd:19.17};
const CENO={x:93.78,z:388.36,b:4,c:Math.cos(-.2860514417173182),s:Math.sin(-.2860514417173182)};
const COURT_FLOOR=.668,COURT_RISE=COURT_FLOOR/4,COURT_RUN=.30;
const CENO_STEPS:readonly (readonly [number,number,number])[]=[
 [9.3,6.65,.1524],[8.94,6.29,.3048],[8.58,5.93,.4572],
 [8.22,5.57,.6096],[7.86,5.21,.762],[7.5,4.85,.9144],
 [3.59,2.36,1.0668],[3.29,2.06,1.2192],[2.99,1.76,1.3716],
];
const COURT_PIERS:readonly (readonly [number,number,number,number])[]=(()=>{
 const result:[number,number,number,number][]=[];
 for(let i=0;i<=13;i++){const x=-33.925+i*67.85/13;result.push([x,-18.37,.61,.38],[x,18.37,.61,.38]);}
 for(let i=0;i<=6;i++){const z=-17.97+i*35.94/6;result.push([-34.325,z,.38,.61],[34.325,z,.38,.61]);}
 return result;
})();
function courtSurface(ax:number,az:number){
 if(ax<=COURT.hw&&az<=COURT.hd)return COURT.b+COURT_FLOOR;
 // Three external stone treads lead to the fourth riser at the existing floor.
 for(let level=3;level>=1;level--){const extra=(4-level)*COURT_RUN;if(ax<=COURT.hw+extra&&az<=COURT.hd+extra)return COURT.b+COURT_RISE*level;}
 return undefined;
}
function cenotaphSurface(ax:number,az:number){
 for(let i=CENO_STEPS.length-1;i>=0;i--){const step=CENO_STEPS[i];if(ax<=step[0]&&az<=step[1])return CENO.b+step[2];}
 if(ax<=20.9&&az<=14)return CENO.b+.043;
 return undefined;
}
export function civicGround(x:number,z:number,currentY:number,kind?:'court'|'cenotaph'):number|undefined{
 if(!Number.isFinite(currentY))return undefined;
 // Coarse world-space tests keep almost all city calls to a few scalar comparisons.
 if(kind!=='cenotaph'&&Math.abs(x-COURT.x)<49&&Math.abs(z-COURT.z)<49&&currentY>=COURT.b-1){
  const dx=x-COURT.x,dz=z-COURT.z,u=dx*COURT.c-dz*COURT.s,v=dx*COURT.s+dz*COURT.c;
  const floor=courtSurface(Math.abs(u),Math.abs(v));if(floor!==undefined)return floor;
 }
 if(kind!=='court'&&Math.abs(x-CENO.x)<25&&Math.abs(z-CENO.z)<25&&currentY>=CENO.b-1){
  const dx=x-CENO.x,dz=z-CENO.z,u=dx*CENO.c-dz*CENO.s,v=dx*CENO.s+dz*CENO.c;
  return cenotaphSurface(Math.abs(u),Math.abs(v));
 }
 return undefined;
}
export function civicBlocked(kind:string|undefined,x:number,z:number,y:number):boolean|undefined{
 if(kind==='court'){
  const dx=x-COURT.x,dz=z-COURT.z;if(Math.abs(dx)>49||Math.abs(dz)>49)return undefined;
  const u=dx*COURT.c-dz*COURT.s,v=dx*COURT.s+dz*COURT.c,ax=Math.abs(u),az=Math.abs(v),floor=courtSurface(ax,az);
  if(floor===undefined||y<COURT.b-.25||y>=COURT.b+6.2)return undefined;
  if(y<floor-.025)return true;
  // Enclosed rooms remain solid. Only the 4m-deep arcade receives the exception.
  if(ax<=31.125&&az<=15.17)return true;
  for(const p of COURT_PIERS)if(Math.abs(u-p[0])<=p[2]&&Math.abs(v-p[1])<=p[3])return true;
  return false;
 }
 if(kind==='cenotaph'){
  const dx=x-CENO.x,dz=z-CENO.z;if(Math.abs(dx)>25||Math.abs(dz)>25)return undefined;
  const u=dx*CENO.c-dz*CENO.s,v=dx*CENO.s+dz*CENO.c,ax=Math.abs(u),az=Math.abs(v),floor=cenotaphSurface(ax,az);
  if(floor===undefined||y<CENO.b-.25||y>CENO.b+10.10)return undefined;
  if(y<floor-.025)return true;
  // The plinth and shaft cannot be walked through; the surrounding nine treads can.
  if(ax<=2.82&&az<=1.48&&y>=CENO.b+1.35)return true;
  return false;
 }
 return undefined;
}
