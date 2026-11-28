import {useEffect,useRef} from 'react';
export default function useModalFocus(open,onClose){
 const ref=useRef(null),close=useRef(onClose);close.current=onClose;
 useEffect(()=>{
  if(!open||!ref.current)return;
  const modal=ref.current,previous=document.activeElement;
  const focusable=()=>[...modal.querySelectorAll('button:not(:disabled),a[href],input:not(:disabled),select:not(:disabled),textarea:not(:disabled),[tabindex="0"]')].filter(el=>!el.hidden);
  const focus=()=> (focusable()[0]||modal).focus();
  const outside=[];
  for(let node=modal;node.parentElement;node=node.parentElement){
   for(const sibling of node.parentElement.children)if(sibling!==node){outside.push([sibling,sibling.inert]);sibling.inert=true;}
  }
  focus();
  const key=e=>{
   if(e.key==='Escape'&&close.current){e.preventDefault();e.stopPropagation();close.current();}
   if(e.key==='Tab'){
    const items=focusable(),first=items[0],last=items[items.length-1];
    if(!first){e.preventDefault();modal.focus();}
    else if(e.shiftKey&&(document.activeElement===first||document.activeElement===modal)){e.preventDefault();last.focus();}
    else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}
   }
  };
  const contain=e=>{if(!modal.contains(e.target))focus();};
  document.addEventListener('keydown',key,true);document.addEventListener('focusin',contain);
  return()=>{document.removeEventListener('keydown',key,true);document.removeEventListener('focusin',contain);outside.forEach(([el,inert])=>{el.inert=inert;});if(previous?.isConnected)previous.focus();};
 },[open]);
 return ref;
}
