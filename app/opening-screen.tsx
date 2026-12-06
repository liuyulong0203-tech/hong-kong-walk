'use client';
import {useEffect,useRef,useState,type KeyboardEvent} from 'react';
import {GameSettingsPanel} from './game-settings-panel';
import type {MusicState} from './city-music';
import type {GameSettings} from './game-settings';
import './settings-shell.css';
import type {CityLoadProgress} from './loading-progress';
import type {CharacterId} from './player-outfits';
import './opening-screen.css';

const OPENING_ICONS={
 arrow:'M4 12H20M13 5L20 12L13 19',check:'M5 12L10 17L20 6',chevron:'M9 5L16 12L9 19',
 expand:'M9 4H4V9M15 4H20V9M4 15V20H9M20 15V20H15',shrink:'M4 9H9V4M20 9H15V4M9 20V15H4M15 20V15H20',
 close:'M5 5L19 19M19 5L5 19',person:'M12 3a2.5 2.5 0 1 0 0 5a2.5 2.5 0 1 0 0-5M5 11L12 10L19 11M12 10V15M12 15L8 21M12 15L16 21',
 globe:'M12 2a10 10 0 1 0 0 20a10 10 0 1 0 0-20M2 12H22M12 2C6 6 6 18 12 22M12 2C18 6 18 18 12 22',
 settings:'M4 6H9M15 6H20M4 12H14M20 12H20M4 18H6M12 18H20M12 3a3 3 0 1 0 0 6a3 3 0 1 0 0-6M17 9a3 3 0 1 0 0 6a3 3 0 1 0 0-6M9 15a3 3 0 1 0 0 6a3 3 0 1 0 0-6',
 gamepad:'M8 6H16C19 6 20 8 21 13L22 17C22 20 19 21 17 18L15 16H9L7 18C5 21 2 20 2 17L3 13C4 8 5 6 8 6ZM5 11H11M8 8V14M16 10H16.01M19 13H19.01',
 heart:'M12 21L3.6 12.6C-2 7 5.5-1 12 5.5C18.5-1 26 7 20.4 12.6Z',
 share:'M18 2a3 3 0 1 0 0 6a3 3 0 1 0 0-6M6 9a3 3 0 1 0 0 6a3 3 0 1 0 0-6M18 16a3 3 0 1 0 0 6a3 3 0 1 0 0-6M8.7 10.4L15.3 6.6M8.7 13.6L15.3 17.4'
} as const;
type OpeningIconProps={size?:number;className?:string};
function openingIcon(name:keyof typeof OPENING_ICONS){return function OpeningIcon({size=24,className}:OpeningIconProps){return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true" focusable="false"><path d={OPENING_ICONS[name]}/></svg>;};}
const ArrowRight=openingIcon('arrow'),Check=openingIcon('check'),ChevronRight=openingIcon('chevron'),Expand=openingIcon('expand'),Shrink=openingIcon('shrink'),X=openingIcon('close'),PersonStanding=openingIcon('person'),Globe2=openingIcon('globe'),Settings2=openingIcon('settings'),Gamepad2=openingIcon('gamepad'),Heart=openingIcon('heart'),Share2=openingIcon('share');


export type OpeningPreferences={version:1;character:CharacterId;destination:'henderson'|'ifc'|'chater';quality:'auto'|'high'|'balanced';time:'day'|'dusk'|'night';motion:boolean};
export const OPENING_PREFERENCES_KEY='hk-opening-preferences';
export const DEFAULT_OPENING_PREFERENCES:OpeningPreferences={version:1,character:'traveler',destination:'henderson',quality:'auto',time:'night',motion:true};
export function readOpeningPreferences():OpeningPreferences{
 const fallback={...DEFAULT_OPENING_PREFERENCES,motion:typeof matchMedia==='function'?!matchMedia('(prefers-reduced-motion: reduce)').matches:true};
 try{const stored=JSON.parse(localStorage.getItem(OPENING_PREFERENCES_KEY)||'null');if(!stored||stored.version!==1)return fallback;
  return {version:1,character:['traveler','leather-man'].includes(stored.character)?stored.character:fallback.character,destination:['henderson','ifc','chater'].includes(stored.destination)?stored.destination:fallback.destination,quality:['auto','high','balanced'].includes(stored.quality)?stored.quality:fallback.quality,time:['day','dusk','night'].includes(stored.time)?stored.time:fallback.time,motion:typeof stored.motion==='boolean'?stored.motion:fallback.motion};
 }catch{return fallback;}
}
const CHARACTERS=[
 {id:'traveler',name:'城市旅人',en:'THE TRAVELER',kind:'女生 · 暖红外套',note:'暖红外套 · 轻装出发',coat:'#9a4544'},
 {id:'leather-man',name:'黑皮衣旅人',en:'THE LEATHER TRAVELER',kind:'男生 · 黑色皮衣',note:'反光黑皮衣 · 全新男性角色',coat:'linear-gradient(110deg,#111923,#8d959a 42%,#1c242d 65%,#080b11)'},
] as const;
const DESTINATIONS=[{id:'henderson',name:'花园道街口',zh:'中环街头',en:'GARDEN ROAD',detail:'从遮打花园巴士站旁出发，面向 The Henderson 与中银大厦。',number:'01'}, {id:'ifc',name:'国际金融中心',zh:'走向维港',en:'INTERNATIONAL FINANCE CENTRE',detail:'走进中环海滨，探索国际金融中心与维多利亚港。',number:'02'}, {id:'chater',name:'遮打花园',zh:'绿意中环',en:'CHATER GARDEN',detail:'从喷泉与棕榈之间开始，在城市中心慢慢散步。',number:'03'}] as const;
type Panel='character'|'city'|'settings'|'controls'|'support';
const PANEL_NAMES:Record<Panel,[string,string]>={character:['选择角色','CHOOSE YOUR CHARACTER'],city:['选择城市','CHOOSE YOUR STARTING POINT'],settings:['游戏设置','MAKE IT YOUR OWN'],controls:['操作说明','FIND YOUR WAY'],support:['打赏支持','KEEP THE CITY GROWING']};
const CONTROLS={walk:[['W A S D / 方向键','前后移动 · 左右平移'],['移动鼠标','改变朝向；菜单关闭后恢复'],['Shift / 空格','跑步 / 跳跃，靠近栏杆翻越'],['滚轮 / 1–6','切换装备，6 为已拾取的手枪'],['E / C','使用遥控小车、拍立得 / 切换视角'],['手枪右键','进入 / 退出瞄准；瞄准时移动鼠标转视角'],['左键 / J','按住射击或喷水；Esc 释放瞄准鼠标'],['路人反应','枪声引起尖叫与逃跑；命中两枪倒地并掉落现金'],['靠近悬浮道具','手枪与弹药自动拾取；爱心恢复 35 生命值'],['五角星 / 金钱','靠近自动拾取：清空通缉星 / 增加金钱']],drive:[['W / S','油门 / 刹车、倒车'],['A / D','转向'],['空格','手刹'],['F','下车 / 下船 / 离机'],['直升机 Q / E','下降 / 上升'],['直升机空格','悬停']],fly:[['W A S D','前后与左右飞行'],['Q / E','下降 / 上升'],['Shift','加速飞行'],['鼠标左键拖动','改变视角'],['鼠标右键拖动','平移视角']]} as const;

function moveChoice<T extends string>(event:KeyboardEvent<HTMLDivElement>,choices:readonly T[],value:T,select:(value:T)=>void,columns=1){
 const keys=['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'];if(!keys.includes(event.key))return;event.preventDefault();
 const step=event.key==='ArrowUp'||event.key==='ArrowDown'?columns:1;
 const index=event.key==='Home'?0:event.key==='End'?choices.length-1:(choices.indexOf(value)+(event.key==='ArrowLeft'||event.key==='ArrowUp'?-step:step)+choices.length)%choices.length;
 select(choices[index]);event.currentTarget.querySelectorAll<HTMLButtonElement>('[role=radio]')[index]?.focus();
}
export function OpeningScreen({onControls,ready,status,progress,preferences,onPreferencesChange,onStart,getCharacterPreview,gameSettings,onGameSettingsChange,musicState,onMusicPlay,onMusicPause,characterLoading,characterError,starting,onRetryCharacter}:{onControls?:()=>void;ready:boolean;status:string;progress:CityLoadProgress;musicState:MusicState;onMusicPlay:()=>void;onMusicPause:()=>void;gameSettings:GameSettings;onGameSettingsChange:(s:GameSettings)=>void;preferences:OpeningPreferences;onPreferencesChange:(p:OpeningPreferences)=>void;onStart:()=>void;getCharacterPreview:()=>Promise<string>;characterLoading:boolean;characterError:string;starting:boolean;onRetryCharacter:()=>void}){
 const [panel,setPanel]=useState<Panel|null>(null),[controlMode,setControlMode]=useState<keyof typeof CONTROLS>('walk'),[fullscreen,setFullscreen]=useState(false),[notice,setNotice]=useState(''),[characterPreview,setCharacterPreview]=useState({url:'',loading:false,error:false});
 const filmVideo=useRef<HTMLVideoElement>(null);
 const [filmMuted,setFilmMuted]=useState(true);
 async function toggleFilmSound(){
  const video=filmVideo.current;
  if(!video)return;
  const muted=!video.muted;
  video.muted=muted;
  setFilmMuted(muted);
  if(muted)return;
  if(musicState.status==='playing'||musicState.status==='loading')onMusicPause();
  try{await video.play();}catch{
   video.muted=true;
   setFilmMuted(true);
   setNotice('影片声音未能开启，请再试一次。');
  }
 }
 const previewFactory=useRef(getCharacterPreview);previewFactory.current=getCharacterPreview;
 const dialog=useRef<HTMLDialogElement>(null),dialogClose=useRef<HTMLButtonElement>(null),trigger=useRef<HTMLElement|null>(null);
 useEffect(()=>{const update=()=>setFullscreen(!!document.fullscreenElement);update();document.addEventListener('fullscreenchange',update);return()=>document.removeEventListener('fullscreenchange',update);},[]);
 useEffect(()=>{const modal=dialog.current;if(!modal)return;if(panel&&!modal.open){modal.showModal();dialogClose.current?.focus();}else if(!panel&&modal.open){modal.close();trigger.current?.focus();}},[panel]);
 useEffect(()=>{if(panel!=='character')return;if(characterError){setCharacterPreview({url:'',loading:false,error:true});return;}setCharacterPreview({url:'',loading:true,error:false});if(!ready||characterLoading)return;let live=true;previewFactory.current().then(url=>{if(live)setCharacterPreview({url,loading:false,error:false});}).catch(()=>{if(live)setCharacterPreview({url:'',loading:false,error:true});});return()=>{live=false;};},[panel,ready,preferences.character,characterLoading,characterError]);
 useEffect(()=>{if(!notice)return;const timer=setTimeout(()=>setNotice(''),4500);return()=>clearTimeout(timer);},[notice]);
 function openPanel(next:Panel){trigger.current=document.activeElement as HTMLElement;setPanel(next);}
 function update(patch:Partial<OpeningPreferences>){onPreferencesChange({...preferences,...patch});}
 async function toggleFullscreen(){try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}catch{setNotice('当前浏览器未允许全屏，可使用浏览器的全屏功能。');}}
 async function share(){try{await navigator.clipboard.writeText(location.origin+location.pathname);setNotice('城市链接已复制，邀请朋友一起来漫游。');}catch{setNotice('复制未成功，请复制浏览器地址栏中的城市链接。');}}
 const failed=status.startsWith('加载失败');
 const canStart=ready&&!characterLoading&&!characterError&&!starting;
 const startLabel=starting?'正在进入城市':characterError?'角色尚未就绪':characterLoading&&ready?'正在准备角色':ready?'开始漫游':failed?'城市暂未就绪':'正在走近香港';
 return <section className="opening-screen" aria-label="漫游香港开场菜单">
  <div className="opening-harbour" aria-hidden="true">
   <div className="opening-island">
    <img fetchPriority="high" src="/opening/victoria-harbour-rain-poster.jpg" width="960" height="540" alt=""/>
    {preferences.motion&&<video className="opening-orbit" src="/opening/victoria-harbour-rain-film.mp4" poster="/opening/victoria-harbour-rain-poster.jpg" ref={filmVideo} muted={filmMuted} autoPlay playsInline loop disablePictureInPicture tabIndex={-1}/>}
   </div>
  </div>
  <div className="opening-scrim" aria-hidden="true"/>
  <div className="opening-topbar"><div className="opening-edition"><span className="opening-edition-mark">港</span><span>一座城市，无数种相遇<small>AN OPEN CITY TO EXPLORE</small></span></div><div className="opening-top-actions">{preferences.motion&&<button type="button" className="opening-film-sound" aria-label={filmMuted?'开启原片声音':'关闭原片声音'} aria-pressed={!filmMuted} onClick={toggleFilmSound}>{filmMuted?'开启原声':'关闭原声'}</button>}<span className="opening-language">简体中文</span><button type="button" onClick={toggleFullscreen} aria-label={fullscreen?'退出全屏':'进入全屏'}>{fullscreen?<Shrink size={16}/>:<Expand size={16}/>}<span>{fullscreen?'退出全屏':'全屏'}</span></button></div></div>
  <div className="opening-content"><div className="opening-title"><p className="opening-eyebrow"><span/> HONG KONG · CENTRAL</p><h1>漫游<span>香港</span><i aria-hidden="true">。</i></h1><div className="opening-title-english">WANDER <b>HONG KONG</b></div><p className="opening-description">走过熟悉的街角，发现另一面的城市。</p></div>
   <nav className="opening-nav" aria-label="主菜单"><button type="button" className="opening-start" disabled={!canStart} onClick={onStart}><span className="opening-start-icon">{canStart||characterError?<ArrowRight size={21}/>:<span className="opening-spinner"/>}</span><span><strong>{startLabel}</strong><small>{canStart?'START EXPLORING':characterLoading?'PREPARING YOUR CHARACTER':'PREPARING THE CITY'}</small></span><ChevronRight size={17}/></button>
    <div className="opening-menu-links"><button type="button" onClick={()=>openPanel('character')}><PersonStanding/><span>选择角色<small>CHARACTER</small></span><span className="opening-choice-note">{CHARACTERS.find(c=>c.id===preferences.character)?.name}</span></button><button type="button" onClick={()=>openPanel('city')}><Globe2/><span>选择城市<small>CITY</small></span><span className="opening-choice-note">香港 · 中环</span></button><button type="button" onClick={()=>openPanel('settings')}><Settings2/><span>设置<small>SETTINGS</small></span></button><button type="button" onClick={()=>onControls?onControls():openPanel('controls')}><Gamepad2/><span>操作说明<small>CONTROLS</small></span></button><button type="button" className="opening-support-link" onClick={()=>openPanel('support')}><Heart/><span>打赏支持<small>SUPPORT THE CITY</small></span></button></div>
   </nav>
   {characterError&&<div className="opening-character-error" role="alert"><span>{characterError}</span><button type="button" onClick={onRetryCharacter}>重试加载角色</button></div>}
   {!ready&&<div className="opening-load" role="status" aria-live="polite"><div className="opening-load-meta"><span>{failed?status:progress.detail}</span><b>{Math.min(100,Math.round(progress.percent))}%</b></div><div className="opening-load-track" role="progressbar" aria-label="城市加载进度" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(100,Math.round(progress.percent))}><i style={{width:Math.min(100,progress.percent)+'%'}}/></div></div>}
  </div>
  <div className="opening-scene-label" aria-hidden="true"><span>01 — 香港岛</span><i/><b>城市，正在发生。</b><small>22° 16′ N / 114° 09′ E</small></div>
  <div className="opening-bottom"><p><span className="opening-tip-label">漫游提示</span><span>进入城市后，按 <kbd>Esc</kbd> 打开菜单，按 <kbd>M</kbd> 查看地图。</span></p><div className="opening-location"><span className="opening-live-dot"/><span>香港 · 中环<small>HONG KONG · CENTRAL</small></span></div></div>
  <div className="opening-notice" role="status" aria-live="polite">{!panel&&notice}</div>
  <dialog ref={dialog} className={'opening-dialog'+(panel==='settings'?' opening-settings-dialog':panel==='character'?' opening-character-dialog':'')} aria-labelledby="opening-panel-title" onCancel={e=>{e.preventDefault();setPanel(null);}} onClick={e=>{if(e.target===e.currentTarget){const r=e.currentTarget.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)setPanel(null);}}}>
   {panel&&<><div className="opening-panel-heading"><div><span className="opening-panel-kicker">{PANEL_NAMES[panel][1]}</span><h2 id="opening-panel-title">{PANEL_NAMES[panel][0]}</h2></div><button type="button" ref={dialogClose} className="opening-close" aria-label="关闭，返回开场菜单" onClick={()=>setPanel(null)}><X size={21}/></button></div>
    <div className="opening-panel-body">
     {panel==='character'&&<div className="opening-character-layout"><p className="opening-panel-intro">选择角色，开始自己的城市故事。</p><div className="opening-live-preview" aria-busy={!ready||characterLoading||characterPreview.loading}>{characterPreview.url?<img src={characterPreview.url} alt={CHARACTERS.find(c=>c.id===preferences.character)?.name+'的实际游戏角色'}/>:<div>{characterPreview.error?'人物预览暂未载入':<><span className="opening-spinner"/>{characterLoading?'正在加载所选角色':'正在准备人物预览'}</>}</div>}<span className="opening-live-preview-label">IN-GAME CHARACTER / 实际角色</span></div><div className="opening-characters" role="radiogroup" aria-label="游戏角色" onKeyDown={e=>{if(!starting)moveChoice(e,CHARACTERS.map(c=>c.id),preferences.character,character=>update({character}),1);}}>{CHARACTERS.map(c=><button type="button" role="radio" disabled={starting} aria-checked={preferences.character===c.id} tabIndex={preferences.character===c.id?0:-1} key={c.id} onClick={()=>update({character:c.id})} className={'opening-character-choice '+(preferences.character===c.id?'is-selected':'')}><span className="opening-character-number">0{CHARACTERS.indexOf(c)+1}</span><span className="opening-outfit-swatch" style={{background:c.coat}}/><span className="opening-character-name">{c.name}</span><span className="opening-character-kind">{c.kind}</span><small>{c.en}</small><span className="opening-option-check">{preferences.character===c.id?<Check size={15}/>:null}</span></button>)}</div><div className="opening-selection-detail"><span>当前选择</span><strong>{CHARACTERS.find(c=>c.id===preferences.character)?.note}</strong></div>{characterError?<div className="opening-character-error" role="alert"><span>{characterError}</span><button type="button" onClick={onRetryCharacter}>重试加载角色</button></div>:<p className="opening-subtle">红夹克女孩与黑皮衣男性，选择会自动保存，进入城市后使用当前角色。</p>}<button type="button" className="opening-panel-primary" disabled={!canStart} onClick={()=>setPanel(null)}>{characterLoading?'正在准备角色':'使用这个角色'} <ArrowRight size={17}/></button></div>}
     {panel==='city'&&<><div className="opening-city-heading"><span>HKG</span><div><h3>香港</h3><p>从中环开始，向城市深处走去。</p></div><b>已开放</b></div><p className="opening-section-label">选择出发地点 <span>STARTING POINT</span></p><div className="opening-destinations" role="radiogroup" aria-label="香港出发地点" onKeyDown={e=>moveChoice(e,DESTINATIONS.map(d=>d.id),preferences.destination,destination=>update({destination}))}>{DESTINATIONS.map(d=><button type="button" key={d.id} role="radio" aria-checked={preferences.destination===d.id} tabIndex={preferences.destination===d.id?0:-1} onClick={()=>update({destination:d.id})} className={preferences.destination===d.id?'is-selected':''}><span className="opening-destination-number">{d.number}</span><span><small>{d.zh} / {d.en}</small><strong>{d.name}</strong><p>{d.detail}</p></span><span className="opening-option-check">{preferences.destination===d.id?<Check size={15}/>:null}</span></button>)}</div><button type="button" className="opening-panel-primary" disabled={!canStart} onClick={onStart}>{starting?'正在进入城市':'从这里出发'} <ArrowRight size={17}/></button><p className="opening-subtle">目前开放香港中环。可在城市地图中继续前往其他地标。</p></>}
     {panel==='settings'&&<><GameSettingsPanel musicState={musicState} onMusicPlay={onMusicPlay} onMusicPause={onMusicPause} settings={gameSettings} onChange={onGameSettingsChange}/><fieldset className="opening-setting"><legend>城市光线 <span>LIGHT</span></legend><div className="opening-segments">{([['day','日间'],['dusk','黄昏'],['night','夜景']] as const).map(([v,n])=><button key={v} type="button" aria-pressed={preferences.time===v} onClick={()=>update({time:v})}>{n}</button>)}</div><p>选择进入城市后的出发时段。进入城市后，每秒推进一分钟，昼夜自动交替。</p></fieldset><div className="opening-setting opening-motion"><div><h3>播放开场影片 <span>OPENING FILM</span></h3><p>关闭后显示影片封面。</p></div><button type="button" role="switch" aria-checked={preferences.motion} aria-label="播放开场影片" onClick={()=>update({motion:!preferences.motion})}><span/></button></div><p className="opening-saved"><Check size={14}/> 设定自动保存在当前浏览器</p><button type="button" className="opening-panel-primary" onClick={()=>setPanel(null)}>返回开场 <ArrowRight size={17}/></button></>}
     {panel==='controls'&&<><p className="opening-panel-intro">以自己的步调认识香港。</p><div className="opening-segments opening-control-tabs" role="group" aria-label="操作类型">{([['walk','角色漫游'],['drive','交通工具'],['fly','自由飞行']] as const).map(([v,n])=><button type="button" key={v} aria-pressed={controlMode===v} onClick={()=>setControlMode(v)}>{n}</button>)}</div><dl className="opening-control-list">{CONTROLS[controlMode].map(([key,description])=><div key={key}><dt>{key}</dt><dd>{description}</dd></div>)}</dl><div className="opening-common-controls"><span><kbd>Esc</kbd> 游戏菜单</span><span><kbd>M</kbd> 城市地图</span><span><kbd>H</kbd> 隐藏界面</span></div><p className="opening-subtle">手机和平板：在游戏菜单中使用屏幕方向按钮，拖动画面改变视角。车辆可从菜单中的交通工具选项开始驾驶。</p></>}
     {panel==='support'&&<div className="opening-support"><Heart className="opening-support-heart" size={35}/><h3>让这座城市，<br/>继续生长。</h3><p>谢谢你来到这里。每一次漫游、分享和反馈，都让这段城市旅程更有意义。</p><button type="button" className="opening-panel-primary" onClick={share}><Share2 size={17}/> 分享城市链接</button><p className="opening-subtle">把香港的这一面，分享给想一起散步的人。</p></div>}
    {notice&&<p className="opening-dialog-notice" role="status" aria-live="polite">{notice}</p>}</div><div className="opening-panel-foot"><span>WANDER HONG KONG</span><button type="button" onClick={()=>setPanel(null)}>返回 <kbd>Esc</kbd></button></div></>}
  </dialog>
 </section>;
}
