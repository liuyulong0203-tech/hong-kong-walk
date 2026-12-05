'use client';
import {loadingOrbit,type CityLoadProgress} from './loading-progress';
import {useEffect,useRef,useState} from 'react';
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {buildingsMesh,landmarkModel,type Manifest,type Building} from './city-model';

// Buildings rise from their bases while the camera circles the Central district.
const TILE_KEYS=['0_0','-1_0','1_0','-2_0','2_0','0_1','-1_1','1_1','-2_1','2_1','0_2'];
const DETAILED=new Set(['boc','ifc','oneifc','henderson','lippo-high','lippo-low']);
export function LoadingCity({status,progress,onComplete}:{status:string;progress:CityLoadProgress;onComplete:(done:boolean)=>void}){
 const host=useRef<HTMLDivElement>(null),complete=useRef(onComplete);const[introReady,setIntroReady]=useState(false);
 useEffect(()=>{complete.current=onComplete;},[onComplete]);
 useEffect(()=>{if(!introReady||progress.percent<100)return;const timer=setTimeout(()=>complete.current(true),350);return()=>clearTimeout(timer);},[introReady,progress.percent]);
 useEffect(()=>{
  if(!host.current)return;
  const container=host.current,scene=new T.Scene(),abort=new AbortController();
  scene.background=new T.Color(0xe0e3e1);scene.fog=new T.Fog(0xe0e3e1,6500,14000);
  const renderer=new T.WebGLRenderer({antialias:true,alpha:false});
  renderer.setPixelRatio(Math.min(devicePixelRatio,1));renderer.toneMapping=T.ACESFilmicToneMapping;
  container.appendChild(renderer.domElement);
  const camera=new T.PerspectiveCamera(48,1,1,15000);
  camera.position.set(1200,780,-550);camera.lookAt(50,70,570);
  scene.add(new T.HemisphereLight(0xffffff,0x9a9f9a,1.2));
  const sun=new T.DirectionalLight(0xffffff,2.2);sun.position.set(-2500,4500,-1800);scene.add(sun);
  const sea=new T.Mesh(new T.PlaneGeometry(20000,20000),new T.MeshLambertMaterial({color:0xb6c5c9}));
  sea.rotation.x=-Math.PI/2;sea.position.y=-.2;scene.add(sea);
  let disposed=false,frame=0,start=0,end=0,loaded=false,notified=false;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const time={value:0},white=new T.MeshLambertMaterial({color:0xefeee9});
  white.onBeforeCompile=shader=>{
   shader.uniforms.loadingTime=time;
   shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute vec2 loadingRise;\nuniform float loadingTime;\nvarying float loadingVisible;').replace('#include <begin_vertex>',`#include <begin_vertex>
    float growth=smoothstep(loadingRise.y,loadingRise.y+3.2,loadingTime);
    transformed.y=loadingRise.x+(transformed.y-loadingRise.x)*max(0.002,growth);
    loadingVisible=step(loadingRise.y,loadingTime);`);
   shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying float loadingVisible;').replace('#include <clipping_planes_fragment>','#include <clipping_planes_fragment>\nif(loadingVisible<0.5)discard;');
  };
  white.customProgramCacheKey=()=> 'loading-white-growth-v1';
  const seen=new Set<number>();
  const elapsed=()=>start?(performance.now()-start)/1000:0;
  function riseAttribute(g:T.BufferGeometry,base:number,delay:number){
   const values=new Float32Array(g.getAttribute('position').count*2);
   for(let i=0;i<values.length;i+=2){values[i]=base;values[i+1]=delay;}
   g.setAttribute('loadingRise',new T.BufferAttribute(values,2));
  }
  function addBuildings(rows:Building[],detailed=false){
   if(disposed)return;
   const visible=rows.filter(b=>!seen.has(b.id)&&b.z>-850&&b.z<3300&&b.x>-2800&&b.x<2900);
   if(!visible.length)return;
   if(!start)start=performance.now();
   const timings=new Map<number,{base:number;delay:number}>(),simple:Building[]=[];
   for(const b of visible){
    seen.add(b.id);
    const delay=elapsed()+Math.min(7,Math.hypot(b.x-200,b.z-500)/430)+(Math.abs(b.id)*.61803398875%1)*2;
    end=Math.max(end,delay+3.7);timings.set(b.id,{base:b.b,delay});
    if(!detailed||!DETAILED.has(b.kind||'')){simple.push({...b,modelled:false});continue;}
    const model=landmarkModel(b),pieces:T.BufferGeometry[]=[],geometries=new Set<T.BufferGeometry>(),materials=new Set<T.Material>();
    model.updateMatrixWorld(true);
    model.traverse(o=>{
     if(!(o instanceof T.Mesh))return;
     const clone=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();
     clone.applyMatrix4(o.matrixWorld);
     for(const name of Object.keys(clone.attributes))if(name!=='position'&&name!=='normal')clone.deleteAttribute(name);
     if(!clone.getAttribute('normal'))clone.computeVertexNormals();
     riseAttribute(clone,b.b,delay);pieces.push(clone);geometries.add(o.geometry);
     for(const material of Array.isArray(o.material)?o.material:[o.material])materials.add(material);
    });
    if(pieces.length){const geometry=mergeGeometries(pieces,false);if(geometry){const mesh=new T.Mesh(geometry,white);mesh.name='Loading_'+b.kind;scene.add(mesh);}}
    pieces.forEach(g=>g.dispose());geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());
   }
   const group=buildingsMesh(simple,[white]);
   group.traverse(o=>{
    if(!(o instanceof T.Mesh))return;
    const ids=o.geometry.getAttribute('architectureId'),values=new Float32Array(ids.count*2);
    for(let i=0;i<ids.count;i++){const timing=timings.get(ids.getX(i))!;values[i*2]=timing.base;values[i*2+1]=timing.delay;}
    o.geometry.setAttribute('loadingRise',new T.BufferAttribute(values,2));
   });
   scene.add(group);
  }
  async function fetchAsset(path:string){const response=await fetch('/city/'+path,{signal:abort.signal});if(!response.ok)throw Error(path);return response;}
  const terrain=fetchAsset('terrain-surface.bin').then(r=>r.arrayBuffer()).then(data=>{
   if(disposed)return;const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.BufferAttribute(new Float32Array(data),3));geometry.computeVertexNormals();
   scene.add(new T.Mesh(geometry,new T.MeshLambertMaterial({color:0xcdd0c8,side:T.DoubleSide})));
  }).catch(()=>{});
  const roads=(async()=>{
   const {layers}=await fetchAsset('road-surfaces.json').then(r=>r.json()) as {layers:{name:string;file:string}[]};
   for(const layer of layers.filter(layer=>layer.name==='asphalt')){
    const data=await fetchAsset(layer.file).then(r=>r.arrayBuffer());if(disposed)return;
    const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.BufferAttribute(new Float32Array(data),3));geometry.computeVertexNormals();
    scene.add(new T.Mesh(geometry,new T.MeshLambertMaterial({color:0xaeb5b4,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1})));
   }
  })().catch(()=>{});
  const buildings=(async()=>{
   const manifest=await fetchAsset('manifest.json').then(r=>r.json()) as Manifest;
   addBuildings(manifest.landmarks,true);
   const keys=TILE_KEYS.filter(key=>manifest.tiles.some(t=>t.key===key));
   async function worker(){while(keys.length&&!disposed){const key=keys.shift()!;try{addBuildings(await fetchAsset(key+'.json').then(r=>r.json()) as Building[]);}catch{/* The main loader reports required-asset failures. */}await new Promise(resolve=>setTimeout(resolve,0));}}
   await Promise.all([worker(),worker()]);
  })().catch(()=>{});
  void Promise.all([terrain,roads,buildings]).finally(()=>{loaded=true;});
  const resize=()=>{const width=container.clientWidth,height=Math.max(1,container.clientHeight);renderer.setSize(width,height);camera.aspect=width/height;camera.updateProjectionMatrix();};
  resize();const observer=new ResizeObserver(resize);observer.observe(container);let last=0,orbitSeconds=0,orbitLast=performance.now();
  const visibility=()=>{orbitLast=performance.now();};document.addEventListener('visibilitychange',visibility);
  function draw(t:number){
   if(disposed)return;frame=requestAnimationFrame(draw);if(document.hidden){orbitLast=t;return;}if(t-last<33)return;last=t;
   orbitSeconds+=(t-orbitLast)/1000;orbitLast=t;if(!reduced){const p=loadingOrbit(orbitSeconds);camera.position.set(p.x,p.y,p.z);camera.lookAt(50,70,570);}
   time.value=reduced?10000:elapsed();renderer.render(scene,camera);
   if(loaded&&!notified&&(reduced||time.value>=end)){notified=true;setIntroReady(true);}
  }
  frame=requestAnimationFrame(draw);
  return()=>{
   disposed=true;document.removeEventListener('visibilitychange',visibility);abort.abort();cancelAnimationFrame(frame);observer.disconnect();
   const geometries=new Set<T.BufferGeometry>(),materials=new Set<T.Material>([white]);
   scene.traverse(o=>{if(o instanceof T.Mesh){geometries.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material])materials.add(m);}});
   geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());renderer.dispose();renderer.domElement.remove();
  };
 },[]);
 const failed=status.startsWith('加载失败'),percent=Math.min(introReady?100:99,progress.percent),detail=progress.percent===100&&!introReady?'正在完成中环开场画面':progress.detail;
 return <section className="city-loading" aria-label="香港城市加载画面" aria-busy={!failed&&percent<100}><div className="city-loading-view" ref={host}/><div className="city-loading-caption">
  <p className="city-loading-title">{failed?'加载未完成':<>正在加载 <span className="city-loading-percent">{percent}<small>%</small></span></>}</p>
  {!failed&&<div className="city-loading-track" role="progressbar" aria-label="中环城市加载进度" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} aria-valuetext={percent+'%，'+detail}><i style={{width:percent+'%'}}/></div>}
  <div className="city-loading-detail" role="status" aria-live="polite">{failed?status:detail}</div>
 </div></section>;
}
