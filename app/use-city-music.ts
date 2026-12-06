'use client';
import {useEffect,useRef,useState} from 'react';
import {createCityMusic,type MusicState} from './city-music';
import type {GameSettings} from './game-settings';
export function useCityMusic(settings:GameSettings){
 const controller=useRef<ReturnType<typeof createCityMusic>|null>(null);
 const [musicState,setMusicState]=useState<MusicState>({status:'stopped',source:'original',title:'中环散步',message:'开始漫游时播放。'});
 useEffect(()=>{const player=createCityMusic(settings);controller.current=player;const unsubscribe=player.subscribe(setMusicState);setMusicState(player.getState());return()=>{unsubscribe();player.dispose();controller.current=null;};},[]);
 useEffect(()=>{controller.current?.setSettings(settings);},[settings]);
 return {musicState,startGameplayMusic:()=>controller.current?.startGameplay(),onMusicPlay:()=>{void controller.current?.play();},onMusicPause:()=>controller.current?.pause()};
}
