'use client';
import {useEffect,useState} from 'react';
export function PhilippineClock(){const [value,setValue]=useState('Philippine Standard Time (PHT)');useEffect(()=>{const update=()=>setValue(new Intl.DateTimeFormat('en-PH',{timeZone:'Asia/Manila',weekday:'long',month:'long',day:'numeric',year:'numeric',hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:true}).format(new Date())+' (PHT)');update();const id=setInterval(update,1000);return()=>clearInterval(id)},[]);return <time suppressHydrationWarning>{value}</time>}
