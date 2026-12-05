'use client';

import {useEffect,useRef,useState} from 'react';

type Mode='walk'|'drive'|'fly'|'tools';
type Entry={key:string;action:string;note?:string};
const sections:{id:Mode;name:string;intro:string;entries:Entry[]}[]=[
 {id:'walk',name:'步行与战斗',intro:'移动鼠标即可转动视角；人物随视角朝向移动，无需按住鼠标拖动。',entries:[
  {key:'W A S D / 方向键',action:'前进、后退、向左 / 向右平移'},{key:'Shift',action:'按住跑步'},{key:'空格',action:'跳跃；靠近可翻越的栏杆时翻越'},
  {key:'鼠标左键 / J',action:'徒手攻击',note:'连续按下：左拳 → 右拳 → 踢腿；靠近并面向目标。'},
  {key:'鼠标左键 / J',action:'手枪射击 / 水枪喷水',note:'先装备对应道具；按住可连续使用，手枪需要弹药。'},
  {key:'鼠标右键',action:'手枪进入 / 退出瞄准',note:'瞄准时移动鼠标改变视角，左键射击。'},
  {key:'滚轮 / 1–6',action:'切换持有的装备'},{key:'F',action:'靠近停靠或缓慢行驶的车辆，上车'}]},
 {id:'drive',name:'汽车与船机',intro:'车辆、游艇和直升机都可直接移动鼠标环顾；C 键循环切换驾驶视角。',entries:[
  {key:'W / ↑',action:'汽车加速、游艇前进、直升机前飞'},
  {key:'S / ↓',action:'汽车刹车 / 倒车、游艇减速 / 倒航、直升机后飞'},
  {key:'A D / ← →',action:'汽车转向、游艇操舵、直升机转向'},
  {key:'空格',action:'汽车手刹 / 游艇减速 / 直升机减速悬停',note:'汽车有一定速度时，按住空格并转向可漂移；松开空格恢复抓地。'},
  {key:'E',action:'Roadster 喷气跃起',note:'跃起约 2.5 米，冷却 4 秒；需上方净空，按住不会连续触发。'},
  {key:'E / Q',action:'直升机上升 / 下降'},
  {key:'C',action:'切换跟随、车头 / 驾驶舱、高位视角'},
  {key:'R',action:'停稳后摆正翻覆车辆'},
  {key:'F',action:'停稳后下车',note:'Roadster 跃起时不可下车；直升机需降落停机坪，游艇需停靠码头。'}]},
 {id:'fly',name:'自由飞行',intro:'在菜单选择「自由飞行」后使用。这是观察城市的镜头模式，与直升机驾驶不同。',entries:[
  {key:'W A S D',action:'镜头前后左右移动'},{key:'E / Q',action:'镜头上升 / 下降'},
  {key:'Shift',action:'按住加速移动'},{key:'左键拖动',action:'转动镜头方向'},{key:'右键拖动',action:'沿画面平面移动镜头'}]},
 {id:'tools',name:'遥控车与拍照',intro:'先用 4 或 5 装备道具，再按 E 使用；使用时不会同时控制主角移动。',entries:[
  {key:'E',action:'使用 / 退出遥控小车或拍立得'},
  {key:'W A S D / 方向键',action:'驾驶遥控小车'},{key:'空格',action:'遥控小车刹车'},
  {key:'C',action:'遥控小车切换视角 / 拍立得切换自拍'},
  {key:'R',action:'将遥控小车放回附近可用位置'},
  {key:'左键拖动',action:'拍立得转动取景方向'},
  {key:'画面快门按钮',action:'拍摄照片',note:'取景界面可调整画幅；照片在相册中查看。'},
  {key:'Esc',action:'退出当前道具'}]}
];
const equipment=['徒手','水枪','棒球棒','遥控小车','拍立得','手枪'];
const keyboardRows=[['Esc','1','2','3','4','5','6','7','8','9','0','−','='],['Tab','Q','W','E','R','T','Y','U','I','O','P'],['Caps','A','S','D','F','G','H','J','K','L'],['Shift','Z','X','C','V','B','N','M','↑'],['Ctrl','Alt','空格','←','↓','→']];
const activeKeys:Record<Mode,string[]>={walk:['W','A','S','D','↑','←','↓','→','Shift','空格','F','J','1','2','3','4','5','6'],drive:['W','A','S','D','↑','←','↓','→','空格','E','Q','C','R','F'],fly:['W','A','S','D','Q','E','Shift'],tools:['W','A','S','D','↑','←','↓','→','E','C','R','空格','4','5']};

/** Kept separate from the simulation. The host pauses gameplay while open. */
export function ControlsGuide({onClose,onResume}:{onClose:()=>void;onResume?:()=>void}){
 const [mode,setMode]=useState<Mode>('walk'),dialog=useRef<HTMLDialogElement>(null),close=useRef<HTMLButtonElement>(null);
 const section=sections.find(s=>s.id===mode)!;
 useEffect(()=>{
  const previous=document.activeElement as HTMLElement|null;close.current?.focus();
  const key=(event:KeyboardEvent)=>{
   if(event.key==='Escape'){event.preventDefault();event.stopImmediatePropagation();onClose();return;}
   if(event.key!=='Tab')return;
   const buttons=Array.from(dialog.current?.querySelectorAll<HTMLElement>('button:not([disabled]),[tabindex="0"]')??[]),first=buttons[0],last=buttons.at(-1);
   if(event.shiftKey&&document.activeElement===first){event.preventDefault();last?.focus();}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first?.focus();}
  };
  window.addEventListener('keydown',key,true);return()=>{window.removeEventListener('keydown',key,true);previous?.focus?.();};
 },[onClose]);
 return <div className="controls-guide-overlay" onPointerDown={event=>{if(event.target===event.currentTarget)onClose();}}>
  <style>{styles}</style>
  <dialog open className="controls-guide" ref={dialog} aria-labelledby="controls-guide-title" aria-describedby="controls-guide-intro" aria-modal="true" onCancel={event=>{event.preventDefault();onClose();}}>
   <header className="controls-guide-header"><div><span className="controls-guide-kicker">香港 GTA · 操作手册</span><h2 id="controls-guide-title">键盘与鼠标操作</h2><p id="controls-guide-intro">从街头漫游，到驾驶与探索。</p></div><button ref={close} type="button" className="controls-guide-close" aria-label="关闭操作说明" onClick={onClose}>×</button></header>
   <div className="controls-guide-body">
    <div className="controls-guide-tabs" role="group" aria-label="选择操作场景">{sections.map(s=><button type="button" key={s.id} aria-pressed={mode===s.id} onClick={()=>setMode(s.id)}>{s.name}</button>)}</div>
    <p className="controls-guide-context">{section.intro}</p>
    <div className="controls-guide-diagrams">
     <section className="controls-guide-keyboard-panel" aria-label="键盘按键图"><div className="controls-guide-caption"><b>键盘</b><span><i/> 当前场景常用键</span></div><div className="controls-guide-keyboard" aria-hidden="true">{keyboardRows.map((row,i)=><div className={'controls-guide-keyrow controls-guide-keyrow-'+i} key={i}>{row.map(k=><span key={k} className={['controls-guide-key',activeKeys[mode].includes(k)?'controls-guide-key-active':'',['Esc','M','H'].includes(k)?'controls-guide-key-menu':'',k==='空格'?'controls-guide-key-space':'',['Shift','Tab','Caps','Ctrl','Alt'].includes(k)?'controls-guide-key-wide':''].join(' ')}>{k}</span>)}</div>)}</div><p className="controls-guide-keyboard-note">W / A / S / D 控制方向 · Esc 返回 · M 地图 · H 隐藏界面</p></section>
     <section className="controls-guide-mouse-panel" aria-label="鼠标操作图"><div className="controls-guide-caption"><b>鼠标</b><span>{mode==='fly'||mode==='tools'?'按住拖动取景':'移动即可环顾'}</span></div><div className="controls-guide-mouse-layout"><svg viewBox="0 0 124 166" role="img" aria-label="鼠标左键、滚轮和右键"><path d="M62 8C31 8 16 27 16 58v54c0 29 17 46 46 46s46-17 46-46V58C108 27 93 8 62 8Z" fill="#1b2b35" stroke="#779197" strokeWidth="2"/><path d="M62 9v64H17V58C17 28 31 9 62 9Z" fill="#b9e8db"/><path d="M63 9v64h44V58c0-30-14-49-44-49Z" fill="#638ea0"/><path d="M17 73h90M62 10v64" stroke="#0b1821" strokeWidth="2"/><rect x="54" y="29" width="16" height="31" rx="8" fill="#15242e" stroke="#e1f1ed" strokeWidth="2"/><path d="M60 38h4m-4 6h4m-4 6h4" stroke="#8ebcac" strokeWidth="2"/><text x="35" y="48" fill="#15242e" fontSize="16" fontWeight="700" textAnchor="middle">左</text><text x="88" y="48" fill="#f5fbfa" fontSize="16" fontWeight="700" textAnchor="middle">右</text><path d="M51 110h22m-6-6 6 6-6 6m-10-12-6 6 6 6" fill="none" stroke="#93b4b5" strokeWidth="2"/></svg><div className="controls-guide-mouse-legend"><p><b>左键</b><span>{mode==='walk'?'攻击 / 射击 / 喷水':mode==='fly'?'按住拖动转动视角':mode==='tools'?'拍立得：拖动取景':'点击画面捕获鼠标'}</span></p><p><b>右键</b><span>{mode==='walk'?'手枪：切换瞄准':mode==='fly'?'按住拖动画面平移':'该场景无需右键'}</span></p><p><b>滚轮</b><span>{mode==='walk'?'切换装备':'返回步行后切换装备'}</span></p></div></div></section>
    </div>
    <section className="controls-guide-action-panel" aria-labelledby="controls-guide-action-title"><h3 id="controls-guide-action-title">{section.name}</h3><dl className="controls-guide-actions">{section.entries.map((entry,i)=><div key={i}><dt><kbd>{entry.key}</kbd></dt><dd>{entry.action}{entry.note&&<small>{entry.note}</small>}</dd></div>)}</dl></section>
    {mode==='walk'&&<section className="controls-guide-equipment" aria-label="装备快捷键">{equipment.map((name,i)=><div key={name}><kbd>{i+1}</kbd><span>{name}<small>{i===2?'持握展示':i===5?'拾取后可用':' '}</small></span></div>)}</section>}
    <aside className="controls-guide-common"><b>菜单与界面</b><p><kbd>M</kbd> 打开 / 关闭地图 <span>·</span> <kbd>H</kbd> 隐藏 / 显示界面 <span>·</span> <kbd>Esc</kbd> 返回或打开菜单</p><small>Esc 优先关闭地图或退出道具；隐藏界面时恢复显示。进入菜单后停止战斗操作，鼠标恢复用于点击。</small></aside>
   </div>
   <footer className="controls-guide-footer"><span>鼠标灵敏度与纵向反转可在游戏设置中调整。</span><button type="button" onClick={onResume??onClose}>{onResume?'返回游戏':'知道了'} <span aria-hidden="true">↗</span></button></footer>
  </dialog>
 </div>;
}

const styles=`
.controls-guide-overlay{position:fixed;inset:0;z-index:160;background:rgba(3,10,17,.79);backdrop-filter:blur(12px);display:flex;align-items:center;justify-content:center;padding:24px;color:#ecf4f0;font-family:Arial,"Microsoft YaHei",sans-serif}
.controls-guide{position:relative;inset:auto;margin:0;width:min(1100px,100%);max-height:92dvh;padding:0;display:flex;flex-direction:column;border:1px solid #3b5158;border-radius:22px;background:#101f28;color:#ecf4f0;box-shadow:0 28px 100px #0008;overflow:hidden;line-height:1.5;text-align:left}
.controls-guide *{box-sizing:border-box}.controls-guide button{font:inherit;cursor:pointer}.controls-guide button:focus-visible{outline:3px solid #e2c885;outline-offset:3px}.controls-guide-header{position:relative;inset:auto;width:auto;flex:none;pointer-events:auto;display:flex;justify-content:space-between;align-items:flex-start;padding:25px 30px 19px;border-bottom:1px solid #33434b;background:linear-gradient(110deg,#182c35,#101f28)}
.controls-guide-kicker{font-size:11px;letter-spacing:.18em;font-weight:700;color:#a8d7c9}.controls-guide-header h2{font-size:28px;letter-spacing:.02em;margin:5px 0 3px;font-weight:750}.controls-guide-header p{font-size:13px;color:#b1c2c8;margin:0}.controls-guide-close{width:36px;height:36px;border:1px solid #4b6269;border-radius:50%;background:transparent;color:#edf4f1;font-size:24px!important;line-height:1}.controls-guide-close:hover{background:#30434b}
.controls-guide-body{min-height:0;flex:1;overflow:auto;padding:22px 30px;overscroll-behavior:contain}.controls-guide-tabs{display:flex;gap:7px;flex-wrap:wrap}.controls-guide-tabs button{border:1px solid #425861;border-radius:7px;background:transparent;color:#bbced1;font-size:13px;padding:9px 17px}.controls-guide-tabs button[aria-pressed=true]{border-color:#b9e8db;background:#b9e8db;color:#152a2c;font-weight:700}.controls-guide-context{font-size:13px;color:#bbced1;margin:16px 0}
.controls-guide-diagrams{display:grid;grid-template-columns:minmax(0,1.8fr) minmax(260px,1fr);gap:16px}.controls-guide-keyboard-panel,.controls-guide-mouse-panel{border:1px solid #344d58;border-radius:12px;padding:15px;background:#132630}.controls-guide-caption{display:flex;align-items:center;justify-content:space-between;margin-bottom:17px;font-size:12px}.controls-guide-caption b{font-size:14px;letter-spacing:.1em}.controls-guide-caption span{font-size:10px;color:#9db7bc}.controls-guide-caption i{display:inline-block;width:7px;height:7px;border-radius:2px;background:#b9e8db;margin-right:6px}
.controls-guide-keyboard{display:flex;flex-direction:column;gap:6px}.controls-guide-keyrow{display:flex;gap:5px}.controls-guide-key{display:flex;align-items:center;justify-content:center;flex:1;min-width:0;height:29px;background:#1d333e;border:1px solid #3a505a;border-bottom:3px solid #0a161e;border-radius:5px;font-size:10px;color:#7f99a3}.controls-guide-key-wide{flex:1.4;font-size:9px}.controls-guide-key-active{background:#b9e8db;border-color:#b9e8db;border-bottom-color:#699a90;color:#123b3b;font-weight:700}.controls-guide-key-menu:not(.controls-guide-key-active){color:#efcf90;border-color:#78694f;background:#3a3830}.controls-guide-key-space{flex:6}.controls-guide-keyrow-2{padding-left:4px;padding-right:8px}.controls-guide-keyrow-3{padding-right:26px}.controls-guide-keyboard-note{font-size:10px;color:#8faab2;margin:13px 0 0}.controls-guide-mouse-layout{display:flex;gap:16px;align-items:center}.controls-guide-mouse-layout svg{width:95px;flex:none;height:151px}.controls-guide-mouse-legend p{margin:0 0 12px;display:flex;flex-direction:column;gap:3px}.controls-guide-mouse-legend b{font-size:11px;color:#c3e9de}.controls-guide-mouse-legend span{font-size:11px;color:#9fb6bd}
.controls-guide-action-panel{margin-top:23px}.controls-guide-action-panel h3{font-size:15px;letter-spacing:.04em;margin:0 0 12px}.controls-guide-actions{display:grid;grid-template-columns:1fr 1fr;gap:0 28px;margin:0}.controls-guide-actions>div{display:grid;grid-template-columns:148px 1fr;gap:10px;padding:12px 0;border-top:1px solid #2c404a;align-items:start}.controls-guide-actions dt,.controls-guide-actions dd{margin:0}.controls-guide-actions dd{font-size:12px;line-height:1.7;color:#d5e2e3}.controls-guide-actions small{display:block;color:#8faab2;font-size:11px;line-height:1.6;margin-top:3px}.controls-guide kbd{font:600 11px Arial,"Microsoft YaHei",sans-serif;display:inline-block;padding:4px 7px;color:#c2e8dd;border:1px solid #45616a;border-bottom-width:2px;border-radius:4px;background:#1a303b;white-space:nowrap}
.controls-guide-equipment{display:grid;grid-template-columns:repeat(6,1fr);gap:8px;margin-top:17px}.controls-guide-equipment>div{display:flex;gap:9px;align-items:center;border:1px solid #344a54;border-radius:7px;padding:10px}.controls-guide-equipment span{font-size:11px;color:#c2d2d6}.controls-guide-equipment small{display:block;font-size:9px;color:#8da3aa;min-height:13px}.controls-guide-common{margin-top:20px;padding:15px 17px;border-left:3px solid #c6b27e;background:#1b2b32;border-radius:0 6px 6px 0}.controls-guide-common>b{font-size:12px;color:#e0c990}.controls-guide-common p{font-size:12px;margin:7px 0 5px;color:#c6d5d7}.controls-guide-common p>span{padding:0 9px;color:#5e7981}.controls-guide-common small{font-size:10px;color:#92aab1}
.controls-guide-footer{position:relative;inset:auto;width:auto;flex:none;display:flex;justify-content:space-between;align-items:center;gap:16px;border-top:1px solid #344952;padding:16px 30px;background:#11232c}.controls-guide-footer>span{font-size:11px;color:#a2b7bd}.controls-guide-footer button{border:0;border-radius:6px;background:#c0e7db;color:#183833;padding:10px 24px;font-size:13px;font-weight:700;white-space:nowrap}.controls-guide-footer button>span{padding-left:18px}
@media(max-width:850px){.controls-guide-diagrams{grid-template-columns:1fr}.controls-guide-mouse-layout{justify-content:center;gap:28px}.controls-guide-mouse-layout svg{height:130px}.controls-guide-actions{grid-template-columns:1fr}.controls-guide-actions>div{grid-template-columns:150px 1fr}.controls-guide-equipment{grid-template-columns:repeat(3,1fr)}}
@media(max-width:550px){.controls-guide-overlay{padding:8px}.controls-guide{max-height:96dvh;border-radius:14px}.controls-guide-header{padding:18px}.controls-guide-header h2{font-size:23px}.controls-guide-body{padding:17px}.controls-guide-tabs{gap:5px}.controls-guide-tabs button{font-size:11px;padding:8px 10px}.controls-guide-keyboard-panel{padding:11px}.controls-guide-key{height:25px;font-size:9px}.controls-guide-keyrow{gap:3px}.controls-guide-keyboard-note{font-size:9px}.controls-guide-actions>div{grid-template-columns:128px 1fr;gap:8px}.controls-guide kbd{font-size:10px;padding:4px}.controls-guide-common p>span{padding:0 3px}.controls-guide-footer{padding:14px 18px}.controls-guide-footer>span{max-width:52%;font-size:10px}.controls-guide-footer button{padding:10px 16px}.controls-guide-equipment>div{padding:8px;gap:6px}}
`;
