"use client";
import {useEffect,useRef,useState} from 'react';
import type {World} from './world';
export function WalkMinimap({world,onOpen}:{world:World;onOpen:()=>void}){
 const [route,setRoute]=useState(()=>world.navigationState());const canvas=useRef<HTMLCanvasElement>(null),[labels,setLabels]=useState({street:'正在定位街道…',location:'香港'});
 useEffect(()=>{const draw=()=>{if(!canvas.current)return;setRoute(world.navigationState());const value=world.drawMinimap(canvas.current);if(value)setLabels(old=>old.street===value.street&&old.location===value.location?old:value);};draw();const timer=setInterval(draw,120);return()=>clearInterval(timer);},[world]);
 return <aside className="walk-minimap" aria-label="香港步行小地图"><button className="minimap-dial" onClick={onOpen} aria-label="打开城市地图"><canvas ref={canvas} role="img" aria-label={'随朝向旋转，N 指向北方，当前位置：'+labels.street+'，'+labels.location}/></button><div className="minimap-street">{labels.street}</div><div className="minimap-location">{labels.location}</div>{route.selected&&<div className="minimap-route">{route.name}<br/>{route.path.length?(route.distance/1000).toFixed(2)+' km · 沿高亮道路':route.message}</div>}</aside>;
}
