/** Camera input only while dragging the primary pointer on the viewport. */
export function bindDragLook(canvas:HTMLCanvasElement,active:()=>boolean,look:(dx:number,dy:number)=>void,onDrag?:(dragging:boolean)=>void,secondary=false){
 let id:number|null=null,x=0,y=0,button=0;
 const stop=()=>{if(id===null)return;id=null;onDrag?.(false);};
 const down=(e:PointerEvent)=>{if(!active()||(e.button!==0&&(!secondary||e.button!==2))||id!==null)return;id=e.pointerId;button=e.button;x=e.clientX;y=e.clientY;canvas.setPointerCapture?.(id);onDrag?.(true);};
 const move=(e:PointerEvent)=>{if(id!==e.pointerId)return;if(!active()||(e.pointerType==='mouse'&&(e.buttons&(button===2?2:1))===0)){stop();return;}look(e.clientX-x,e.clientY-y);x=e.clientX;y=e.clientY;};
 canvas.addEventListener('pointerdown',down);canvas.addEventListener('pointermove',move);canvas.addEventListener('pointerup',stop);canvas.addEventListener('pointercancel',stop);canvas.addEventListener('lostpointercapture',stop);window.addEventListener('blur',stop);
 return()=>{stop();canvas.removeEventListener('pointerdown',down);canvas.removeEventListener('pointermove',move);canvas.removeEventListener('pointerup',stop);canvas.removeEventListener('pointercancel',stop);canvas.removeEventListener('lostpointercapture',stop);window.removeEventListener('blur',stop);};
}
