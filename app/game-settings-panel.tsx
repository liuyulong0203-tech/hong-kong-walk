'use client';

import {useId, type CSSProperties, type ReactNode} from 'react';
import type {GameSettings} from './game-settings';
import type {MusicState} from './city-music';
import './game-settings.css';

type GameSettingsPanelProps = {
  settings: GameSettings;
  onChange: (settings: GameSettings) => void;
  musicState?: MusicState;
  onMusicPlay?: () => void;
  onMusicPause?: () => void;
};

const QUALITY_OPTIONS: {value: GameSettings['quality']; label: string; detail: string}[] = [
  {value: 'auto', label: '自动', detail: '根据设备表现自动调整画面。'},
  {value: 'low', label: '低', detail: '降低画面开销，优先保持流畅。'},
  {value: 'medium', label: '中', detail: '兼顾画面细节和运行流畅度。'},
  {value: 'high', label: '高', detail: '保留更丰富的画面细节。'},
  {value: 'ultra', label: '极高', detail: '呈现更多细节，适合性能较强的设备。'},
];

function SettingsIcon({kind}: {kind: 'person' | 'screen' | 'audio' | 'controls'}) {
  const paths = {
    person: 'M12 12a4 4 0 1 0 0-8a4 4 0 1 0 0 8M4 21v-2a8 8 0 0 1 16 0v2',
    screen: 'M4 4h16v12H4zM8 21h8M12 16v5',
    audio: 'M4 9h4l5-5v16l-5-5H4zM17 8a6 6 0 0 1 0 8M20 5a10 10 0 0 1 0 14',
    controls: 'M4 6h5m6 0h5M4 12h10m6 0h0M4 18h2m6 0h8M12 3a3 3 0 1 0 0 6a3 3 0 1 0 0-6M17 9a3 3 0 1 0 0 6a3 3 0 1 0 0-6M9 15a3 3 0 1 0 0 6a3 3 0 1 0 0-6',
  };
  return <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false"><path d={paths[kind]}/></svg>;
}

function SettingsSection({title, kind, children}: {title: string; kind: 'screen' | 'audio' | 'controls'; children: ReactNode}) {
  const id = useId();
  return <section className="game-settings-section" aria-labelledby={id}>
    <h3 id={id} className="game-settings-section-title"><SettingsIcon kind={kind}/><span>{title}</span></h3>
    <div className="game-settings-section-body">{children}</div>
  </section>;
}

function SettingsToggle({label, description, value, onChange}: {label: string; description?: string; value: boolean; onChange: (value: boolean) => void}) {
  const id = useId();
  return <label className="game-settings-toggle-row" htmlFor={id}>
    <span className="game-settings-control-copy"><span className="game-settings-label" id={`${id}-label`}>{label}</span>{description && <span className="game-settings-description" id={`${id}-description`}>{description}</span>}</span>
    <span className="game-settings-switch-control">
      <input id={id} type="checkbox" role="switch" checked={value} aria-checked={value} aria-labelledby={`${id}-label`} aria-describedby={description ? `${id}-description` : undefined} onChange={event => onChange(event.target.checked)}/>
      <span className="game-settings-switch-track" aria-hidden="true"><span/></span>
      <span className="game-settings-switch-state" aria-hidden="true">{value ? '开启' : '关闭'}</span>
    </span>
  </label>;
}

function SettingsRange({label, description, value, min, max, step = 1, format, onChange, disabled = false}: {
  label: string; description?: string; value: number; min: number; max: number; step?: number;
  format: (value: number) => string; onChange: (value: number) => void; disabled?: boolean;
}) {
  const id = useId();
  const fill = Math.max(0, Math.min(100, ((value - min) / (max - min)) * 100));
  return <div className={`game-settings-range-row${disabled ? ' is-disabled' : ''}`}>
    <div className="game-settings-range-heading"><label htmlFor={id} className="game-settings-label">{label}</label><output htmlFor={id} className="game-settings-value">{disabled ? '未开放' : format(value)}</output></div>
    {description && <p className="game-settings-description" id={`${id}-description`}>{description}</p>}
    <input id={id} type="range" min={min} max={max} step={step} value={value} disabled={disabled} aria-valuetext={format(value)} aria-describedby={description ? `${id}-description` : undefined} onChange={event => onChange(Number(event.target.value))} style={{'--settings-range-fill': `${fill}%`} as CSSProperties}/>
  </div>;
}

const percent = (value: number) => `${value}%`;
const sensitivity = (value: number) => `${Number(value.toFixed(2))} 倍`;

function MusicSettings({settings, onChange, musicState, onMusicPlay, onMusicPause}: GameSettingsPanelProps) {
  const id = useId();
  const source = settings.musicSource;
  const activeState = musicState?.source === source ? musicState : undefined;
  const status = activeState?.status ?? 'stopped';
  const playing = status === 'playing', loading = status === 'loading';
  const radio = source === 'radio';
  const title = radio ? (settings.radioStation === 'chillsynth' ? '舒缓电子 · Chillsynth' : '霓虹夜行 · Synthwave') : settings.originalTrack==='night'?'《维港夜行》':'《中环散步》';
  const statusText = activeState?.message || (loading ? '正在连接，请稍候…' : playing ? '正在播放' : status === 'error' ? '暂时无法播放，请重试。' : '已停止 · 点击播放开始收听');
  const muteText = playing ? settings.masterVolume === 0 ? ' · 总音量已静音' : settings.musicVolume === 0 ? ' · 音乐音量已静音' : '' : '';
  return <div className="game-settings-music-row">
    <fieldset className="game-settings-music-source" aria-describedby={`${id}-help`}>
      <legend className="game-settings-label">音乐与电台</legend>
      <div className="game-settings-segments">
        <label><input type="radio" name={`${id}-source`} value="original" checked={!radio} onChange={() => onChange({...settings, musicSource: 'original'})}/><span>原创音乐</span></label>
        <label><input type="radio" name={`${id}-source`} value="radio" checked={radio} onChange={() => onChange({...settings, musicSource: 'radio'})}/><span>网络电台</span></label>
      </div>
      <p className="game-settings-description" id={`${id}-help`}>开始漫游时播放原创配乐。切换曲目或电台后，点播放试听。</p>
    </fieldset>
    {!radio && <div className="game-settings-station"><label htmlFor={`${id}-track`}>选择配乐</label><select id={`${id}-track`} value={settings.originalTrack} onChange={event=>onChange({...settings,originalTrack:event.target.value as GameSettings['originalTrack']})}>
      <option value="promenade">中环散步</option><option value="night">维港夜行</option>
    </select></div>}
    {radio && <div className="game-settings-station"><label htmlFor={`${id}-station`}>选择电台</label><select id={`${id}-station`} value={settings.radioStation} onChange={event => onChange({...settings, radioStation: event.target.value as GameSettings['radioStation']})}>
      <option value="nightride">霓虹夜行 · Synthwave</option>
      <option value="chillsynth">舒缓电子 · Chillsynth</option>
    </select></div>}
    <div className={`game-settings-music-player is-${status}`}>
      <div className="game-settings-music-art" aria-hidden="true"><span/><span/><span/><span/><span/></div>
      <div className="game-settings-music-copy"><strong>{title}</strong><span>{radio ? 'Nightride FM · 网络直播' : settings.originalTrack==='night'?'90 BPM · 轻柔电子器乐':'112 BPM · 电钢琴与木琴'}</span></div>
      <button type="button" className="game-settings-music-button" disabled={playing || loading ? !onMusicPause : !onMusicPlay} onClick={playing || loading ? onMusicPause : onMusicPlay}>
        <span aria-hidden="true">{playing ? 'Ⅱ' : loading ? '×' : '▷'}</span>{playing ? '暂停' : loading ? '取消' : status === 'error' ? '重试播放' : '播放'}
      </button>
      <output className="game-settings-music-status" aria-live="polite"><i aria-hidden="true"/>{statusText}{muteText}</output>
    </div>
    {radio && <p className="game-settings-music-credit">电台来源：<a href="https://nightride.fm/" target="_blank" rel="noopener noreferrer">Nightride FM ↗</a><span>网络电台为第三方直播；录制视频建议使用原创音乐。</span></p>}
  </div>;
}

export function GameSettingsPanel({settings, onChange, musicState, onMusicPlay, onMusicPause}: GameSettingsPanelProps) {
  const groupId = useId();
  const update = <K extends keyof GameSettings>(key: K, value: GameSettings[K]) => onChange({...settings, [key]: value});
  return <div className="game-settings-panel">
    <div className="game-settings-player"><span className="game-settings-player-icon"><SettingsIcon kind="person"/></span><div><strong>本地玩家</strong><span>设置保存在此浏览器</span></div><span className="game-settings-save-label"><i aria-hidden="true"/>自动保存</span></div>

    <SettingsSection title="画面与显示" kind="screen">
      <fieldset className="game-settings-choice-row" aria-describedby={`${groupId}-quality-help`}>
        <legend className="game-settings-label">画质</legend>
        <div className="game-settings-segments game-settings-quality">
          {QUALITY_OPTIONS.map(option => <label key={option.value}><input type="radio" name={`${groupId}-quality`} value={option.value} checked={settings.quality === option.value} onChange={() => update('quality', option.value)}/><span>{option.label}</span></label>)}
        </div>
        <p id={`${groupId}-quality-help`} className="game-settings-description">{QUALITY_OPTIONS.find(option => option.value === settings.quality)?.detail}</p>
      </fieldset>
      <fieldset className="game-settings-choice-row">
        <legend className="game-settings-label">帧率上限</legend>
        <div className="game-settings-segments game-settings-frame-rate">
          <label><input type="radio" name={`${groupId}-frame-rate`} value="60" checked={settings.frameRate === 60} onChange={() => update('frameRate', 60)}/><span>60 帧<span className="game-settings-segment-note">流畅</span></span></label>
          <label><input type="radio" name={`${groupId}-frame-rate`} value="30" checked={settings.frameRate === 30} onChange={() => update('frameRate', 30)}/><span>30 帧<span className="game-settings-segment-note">省电</span></span></label>
        </div>
      </fieldset>
      <SettingsToggle label="显示帧率" description="在画面角落显示当前帧率。" value={settings.showFps} onChange={value => update('showFps', value)}/>
      <SettingsRange label="界面大小" description="调整状态栏、小地图和驾驶界面的大小。" value={settings.hudScale} min={75} max={125} step={5} format={percent} onChange={value => update('hudScale', value)}/>
    </SettingsSection>

    <SettingsSection title="声音" kind="audio">
      <SettingsRange label="总音量" value={settings.masterVolume} min={0} max={100} format={percent} onChange={value => update('masterVolume', value)}/>
      <MusicSettings settings={settings} onChange={onChange} musicState={musicState} onMusicPlay={onMusicPlay} onMusicPause={onMusicPause}/>
      <SettingsRange label="音乐音量" description="单独调整原创音乐或网络电台的音量。" value={settings.musicVolume} min={0} max={100} format={percent} onChange={value => update('musicVolume', value)}/>
      <SettingsRange label="音效音量" description="控制引擎、枪声和路人等游戏音效。" value={settings.effectsVolume} min={0} max={100} format={percent} onChange={value => update('effectsVolume', value)}/>
    </SettingsSection>

    <SettingsSection title="操作" kind="controls">
      <SettingsRange label="视角灵敏度" description="移动鼠标即可转动步行视角，瞄准时同样生效。" value={settings.lookSensitivity} min={0.25} max={2.5} step={0.05} format={sensitivity} onChange={value => update('lookSensitivity', value)}/>
      <SettingsToggle label="反转纵向视角" description="开启后，向上移动鼠标时视角向下。" value={settings.invertY} onChange={value => update('invertY', value)}/>
      <SettingsToggle label="操作提示" description="显示漫游与互动的操作提醒。" value={settings.tutorialHints} onChange={value => update('tutorialHints', value)}/>
    </SettingsSection>
    <p className="game-settings-footnote">调整即时生效，下次进入城市时沿用。</p>
  </div>;
}
