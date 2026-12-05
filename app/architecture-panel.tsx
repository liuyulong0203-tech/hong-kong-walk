"use client";
import {useEffect,useState,useRef} from 'react';
import {ANALYSIS_MODES,type AnalysisMode} from './urban-analysis';
import type {World} from './world';
import type {ArchitectureEntry,ArchitectureSelection} from './architecture-types';
function SketchUnderline(){return <svg className="sketch-underline" viewBox="0 0 240 12" preserveAspectRatio="none" aria-hidden="true"><path d="M 2 7 C 29 4 50 9 79 6 S 125 4 151 6 S 203 7 237 3"/><path d="M 9 10 C 60 8 88 10 129 8 S 196 9 228 6"/></svg>;}
export function ArchitecturePanel({world,selection,onExit}:{world:World;selection:ArchitectureSelection|null;onExit:()=>void}){
 const [entries,setEntries]=useState<ArchitectureEntry[]>([]),[failed,setFailed]=useState(false),[style,setStyle]=useState(world.architecture.style),[projection,setProjection]=useState(world.architecture.projection),[tool,setTool]=useState(world.architecture.editTool);
 const [analysis,setAnalysis]=useState<AnalysisMode>(world.architecture.analysisMode);
 const topic=ANALYSIS_MODES.find(m=>m.id===analysis);
 const notes=useRef<(HTMLElement|null)[]>([]),columns=useRef<(HTMLDivElement|null)[]>([]),lines=useRef<(SVGPathElement|null)[]>([]),toolbar=useRef<HTMLDivElement>(null);
 useEffect(()=>{const controller=new AbortController();fetch('/city/architecture-info.json',{signal:controller.signal,cache:'no-store'}).then(r=>{if(!r.ok)throw Error();return r.json() as Promise<ArchitectureEntry[]>;}).then(setEntries).catch(e=>{if(e.name!=='AbortError')setFailed(true);});return()=>controller.abort();},[]);
 const entry=selection&&entries.find(e=>e.kind===selection.kind),missing='待核实';
 useEffect(()=>{if(!selection)return;let frame=0;
  function update(){const p=world.architecture.annotation(),width=window.innerWidth,height=window.innerHeight,compact=width<=720;
   if(p){const top=(toolbar.current?.getBoundingClientRect().bottom||80)+28,noteWidth=Math.min(340,width*.24),gap=30;
    const left=Math.max(28,Math.min(p.left-noteWidth-gap,width*.28-noteWidth-16)),right=Math.min(width-noteWidth-28,Math.max(p.right+gap,width*.72+16));
    // Each side flows as one column: long fields can never push into the next note.
    columns.current.forEach((column,i)=>{if(!column)return;column.style.visibility=p.visible?'visible':'hidden';if(!compact){const y=Math.max(top,Math.min(p.top+8,height*.11));column.style.left=`${i?right:left}px`;column.style.top=`${y}px`;column.style.width=`${noteWidth}px`;column.style.maxHeight=`${Math.max(120,height-y-82)}px`;}else{column.style.removeProperty('left');column.style.removeProperty('top');column.style.removeProperty('width');column.style.removeProperty('max-height');}});
    lines.current.forEach((line,i)=>{const node=notes.current[i],column=columns.current[i%2];if(!line||!node||!column)return;const r=node.getBoundingClientRect(),bounds=column.getBoundingClientRect(),a=p.anchors[i],x=i%2?r.left-8:r.right+8,y=r.top+Math.min(r.height*.55,70),side=i%2?-1:1,ex=a.x+side*(i<2?-12:8),ey=a.y;line.style.visibility=p.visible&&!compact&&y>=bounds.top&&y<=bounds.bottom?'visible':'hidden';line.setAttribute('d',`M ${x} ${y} C ${x+side*42} ${y-9}, ${ex-side*76} ${ey+(i<2?-24:35)}, ${ex} ${ey}`);});
   }frame=requestAnimationFrame(update);
  }frame=requestAnimationFrame(update);return()=>cancelAnimationFrame(frame);
 },[selection,world,entries]);
 return <>
  <div ref={toolbar} className="architecture-toolbar architecture-sketch-toolbar" role="group" aria-label="建筑介绍视角">
   <span><i/> 建筑手记 <small>{projection==='top'?'正俯视':'正交轴测'}</small></span>
   <div className="architecture-style" role="group" aria-label="城市表现方式">{(['white','illustration'] as const).map(value=><button key={value} aria-pressed={style===value} onClick={()=>{world.architecture.setStyle(value);setStyle(value);setAnalysis(world.architecture.analysisMode);}}>{value==='white'?'白模':'插画'}</button>)}</div>
   <select className="architecture-landmark-index" aria-label="选择介绍建筑" value={selection?.kind||''} onChange={e=>e.target.value?world.architecture.selectKind(e.target.value):world.architecture.clear()}><option value="">选择一座建筑</option>{world.manifest.landmarks.map(b=><option key={b.id} value={b.kind}>{b.n||b.en}</option>)}</select>
   <button aria-pressed={projection==='top'} onClick={()=>{const next=projection==='top'?'axonometric':'top';world.architecture.setProjection(next);setProjection(next);}}>{projection==='top'?'切回轴测':'屋顶俯视'}</button><button onClick={()=>world.architecture.overview()}>城市总览</button><button onClick={()=>world.architecture.rotate()}>转向 90°</button>
   {selection&&<details className="architecture-tool-disclosure"><summary>调整建筑</summary><section className="architecture-editor"><div className="architecture-edit-tools" role="group" aria-label="建筑编辑工具">{(['view','move','rotate'] as const).map(value=><button key={value} aria-pressed={tool===value} onClick={()=>{world.architecture.setEditTool(value);setTool(value);}}>{value==='view'?'观察':value==='move'?'移动建筑':'旋转建筑'}</button>)}</div><p>选择工具后，左键拖动建筑；右键平移镜头。</p><div className="architecture-edit-fields">{(['dx','dz','yaw'] as const).map(key=><label key={selection.id+'/'+key+'/'+world.architecture.selectedEdit?.[key]}>{key==='dx'?'东西位移（m）':key==='dz'?'南北位移（m）':'旋转角度（°）'}<input type="number" step={key==='yaw'?5:1} aria-label={key==='dx'?'建筑东西位移':key==='dz'?'建筑南北位移':'建筑旋转角度'} defaultValue={Number((world.architecture.selectedEdit?.[key]||0).toFixed(2))} onBlur={e=>{const value=Number(e.target.value);if(Number.isFinite(value))world.architecture.editSelected({[key]:value});}} onKeyDown={e=>{if(e.key==='Enter')e.currentTarget.blur();}}/></label>)}</div><button onClick={()=>world.architecture.resetSelected()}>复位这栋建筑</button><small>{world.architecture.storageAvailable?'调整自动保存于此浏览器':'调整在本次浏览中生效'}</small></section></details>}
   <button className="architecture-exit" onClick={onExit}>退出介绍 ×</button>
   {style==='white'&&<div className="architecture-analysis" role="group" aria-label="白模城市分析">
    <span className="analysis-label">城市分析</span>
    <button aria-pressed={analysis==='none'} onClick={()=>{world.architecture.setAnalysis('none');setAnalysis('none');}}>全部白模</button>
    {ANALYSIS_MODES.map(m=><button key={m.id} style={{'--analysis-color':m.color} as React.CSSProperties} aria-pressed={analysis===m.id} onClick={()=>{world.architecture.setAnalysis(m.id);setAnalysis(m.id);}}><i/>{m.label}</button>)}
    {topic&&<small className="analysis-legend" role="status">仅显示{topic.label.replace('分析','')} · 其余保持白模</small>}
   </div>}
  </div>
  {selection?<>
   <svg className="architecture-sketch-lines" aria-hidden="true"><defs><marker id="sketch-arrow" viewBox="0 0 12 12" refX="10" refY="6" markerWidth="7" markerHeight="7" orient="auto"><path d="M 1 1 Q 6 5 10 6 L 2 11" fill="none" stroke="#191919" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round"/></marker></defs>{[0,1,2,3].map(i=><path key={i} ref={node=>{lines.current[i]=node;}} fill="none" stroke="#191919" strokeWidth={i===0?1.7:1.3} strokeLinecap="round" markerEnd="url(#sketch-arrow)"/>)}</svg>
   <div className="architecture-sketch-notes" aria-label="建筑手绘信息" key={selection.id}>
    <div ref={node=>{columns.current[0]=node;}} className="architecture-sketch-column sketch-column-left">
    <section ref={node=>{notes.current[0]=node;}} className="architecture-sketch-note sketch-name"><small>城市建筑手记 / HONG KONG</small><h2>{entry?.nameZh||selection.nameZh}<SketchUnderline/></h2><p className="sketch-english">{entry?.nameEn||selection.nameEn}</p><p>{entry?.style||'城市建筑 · 体量与立面'}</p></section>
    <section ref={node=>{notes.current[2]=node;}} className="architecture-sketch-note sketch-scale"><h3>体量与尺度<SketchUnderline/></h3><dl><dt>{entry?.height?'建筑高度':'模型高度'}</dt><dd>{entry?.height||`约 ${selection.modelHeight.toFixed(1)} 米（模型估算）`}</dd><dt>建筑层数</dt><dd>{entry?.floors||missing}</dd><dt>轮廓占地</dt><dd>约 {Math.round(selection.footprintArea).toLocaleString()} m² <small>地图轮廓估算</small></dd></dl></section>
    </div>
    <div ref={node=>{columns.current[1]=node;}} className="architecture-sketch-column sketch-column-right">
    <section ref={node=>{notes.current[1]=node;}} className="architecture-sketch-note sketch-design"><h3>设计与年代<SketchUnderline/></h3><dl><dt>建筑设计师</dt><dd>{entry?.architect||missing}</dd><dt>建成年份</dt><dd>{entry?.completionDate||missing}</dd>{entry?.designDate&&<><dt>设计时间</dt><dd>{entry.designDate}</dd></>}</dl></section>
    <section ref={node=>{notes.current[3]=node;}} className="architecture-sketch-note sketch-concept"><h3>面积与设计<SketchUnderline/></h3><dl><dt>建筑面积</dt><dd>{entry?.floorArea||'总楼面面积待核实'}</dd></dl><p>{entry?.concept||'观察体量、立面与街道之间的关系。'}</p></section>
    </div>
   </div>
   <div className="architecture-sketch-footer"><details className="architecture-archive"><summary>查阅资料与建筑故事 ↗</summary><div className="architecture-archive-paper"><h3>{entry?.nameZh||selection.nameZh}</h3>{entry?.stories?.map(story=><article key={story.title}><h4>{story.title}{story.category==='folklore'?' · 民间说法':''}</h4><p>{story.text}</p></article>)}<h4>资料来源</h4>{entry?.sources?.map((source,i)=><a key={source.url+i} href={source.url} target="_blank" rel="noreferrer">{i+1}. {source.title} ↗</a>)}<p>总楼面面积与轮廓占地采用不同口径，不能互相替代。未核实字段保留为空；模型含照片估算尺寸。</p></div></details><button onClick={()=>world.architecture.clear()}>取消选择</button></div>
  </>:<div className="architecture-sketch-empty"><h2>点选建筑，展开一页城市手记</h2><p>{topic?topic.label+' · '+(analysis==='greenery'?'公园、花园与绿化植被':'建筑用途与相关设施'):'真实材质 · 手绘注释 · 光影与街道'}</p>{topic&&<small className="analysis-source-note">按现有地图资料分类；未识别建筑保留白色{analysis!=='greenery'?'。混合用途可出现在不同分析中。':'。'}</small>}</div>}
  {failed&&<p className="architecture-load-error" role="alert">建筑资料暂未载入，模型仍可点选。</p>}
  <div className="architecture-caption">HONG KONG / ARCHITECTURE SKETCHBOOK <span>E / Q 缩放 · W A S D 平移 · 右键平移 · 滚轮缩放</span></div>
 </>;
}
