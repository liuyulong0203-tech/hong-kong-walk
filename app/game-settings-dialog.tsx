'use client';
import {useEffect,useRef,useState} from 'react';
import {GameSettingsPanel} from './game-settings-panel';
import type {MusicState} from './city-music';
import type {GameSettings} from './game-settings';
import type {World} from './world';
import './settings-shell.css';

export function GameSettingsDialog({settings,onChange,onClose,onResume,onMap,onTitle,onControls,musicState,onMusicPlay,onMusicPause}:{onControls?:()=>void;musicState:MusicState;onMusicPlay:()=>void;onMusicPause:()=>void;settings:GameSettings;onChange:(value:GameSettings)=>void;onClose:()=>void;onResume:()=>void;onMap:()=>void;onTitle:()=>void}){
 const dialog=useRef<HTMLDialogElement>(null),[notice,setNotice]=useState('');
 useEffect(()=>{const previous=document.activeElement as HTMLElement|null;dialog.current?.showModal();return()=>{dialog.current?.close();previous?.focus();};},[]);
 async function fullscreen(){try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}catch{setNotice('当前浏览器未允许全屏，请使用浏览器的全屏功能。');}}
 return <dialog ref={dialog} className="settings-dialog" aria-labelledby="settings-title" onCancel={event=>{event.preventDefault();onClose();}}>
  <div className="settings-shell">
   <div className="settings-heading"><div className="settings-brand"><span>港</span><div><small>漫游香港</small><h1 id="settings-title">游戏设置</h1></div></div><button className="settings-close" autoFocus onClick={onClose} aria-label="关闭设置">×</button></div>
   <nav className="settings-nav" aria-label="游戏菜单"><button onClick={onResume}>▷ 继续漫游</button><button onClick={onMap}>城市地图</button><span aria-current="page">设置</span>{onControls&&<button onClick={onControls}>键盘与鼠标</button>}<button onClick={fullscreen}>全屏切换</button><button onClick={onTitle}>返回开场</button></nav>
   <div className="settings-scroll"><GameSettingsPanel musicState={musicState} onMusicPlay={onMusicPlay} onMusicPause={onMusicPause} settings={settings} onChange={onChange}/><p className="settings-note" role="status">{notice||'设置即时生效 · 按 Esc 返回游戏菜单'}</p></div>
  </div>
 </dialog>;
}
export function FrameRateDisplay({world}:{world:World}){
 const[fps,setFps]=useState(0);
 useEffect(()=>{const timer=setInterval(()=>{if(!document.hidden)setFps(world.getFrameRate());},500);return()=>clearInterval(timer);},[world]);
 return <output className="game-fps" aria-label="当前帧率">{fps>0?Math.round(fps):'—'} <span>帧/秒</span></output>;
}
