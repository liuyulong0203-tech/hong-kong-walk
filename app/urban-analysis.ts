import * as T from 'three';

export const ANALYSIS_MODES=[
 {id:'commercial',label:'商业分析',color:'#a965e5',bit:1},
 {id:'office',label:'商务办公分析',color:'#55a1ec',bit:2},
 {id:'medical',label:'医疗分析',color:'#ef7973',bit:4},
 {id:'residential',label:'居住分析',color:'#f1ed56',bit:8},
 {id:'greenery',label:'绿化分析',color:'#63bc73',bit:16}
] as const;
export type AnalysisMode='none'|typeof ANALYSIS_MODES[number]['id'];
export type UrbanAnalysisData={buildings:Record<string,number>;counts:Record<string,number>;sources:string[]};
export function createUrbanAnalysis(data:UrbanAnalysisData){
 const masks=new Map(Object.entries(data.buildings).map(([id,mask])=>[Number(id),mask]));
 const materials=new Map<string,T.MeshStandardMaterial>();
 function selection(id:number,mode:AnalysisMode){const active=ANALYSIS_MODES.find(m=>m.id===mode),color=active&&((masks.get(id)||0)&active.bit)?active.color:'#eeeae3';let m=materials.get(color);if(!m){m=new T.MeshStandardMaterial({name:'Analysis_selection_'+mode,color,roughness:.9,side:T.DoubleSide});materials.set(color,m);}return m;}
 function prepare(mesh:T.Mesh){
  const g=mesh.geometry;if(g.hasAttribute('architectureUse'))return;
  const a=new Uint8Array(g.getAttribute('position').count),id=mesh.userData.sourceBuildingId;
  if(id!==undefined)a.fill(masks.get(id)||0);
  else for(const r of mesh.userData.buildingRanges||[])a.fill(masks.get(r.id)||0,r.start,r.start+r.count);
  g.setAttribute('architectureUse',new T.BufferAttribute(a,1));
 }
 function isVegetation(mesh:T.Mesh,source:T.Material|T.Material[]){
  if(/^(Reference_green_ground|Fine_leaf_trees|Broadleaf_trees|Distant_tree_canopies|Low_green_shrubs)/.test(mesh.name))return true;
  return (Array.isArray(source)?source:[source]).some(m=>/leaf|leaves|foliage|canop|grass|lawn|hedge|planting|sloped_soil|sloping_groundcover|understory_soil/i.test(m.name)&&!/^City_ground_grass$/.test(m.name));
 }
 return{prepare,selection,isVegetation,counts:data.counts,dispose(){materials.forEach(m=>m.dispose());}};
}
