"use client";
import { useEffect, useState } from "react";
export function PhilippineClock() {
 const [time,setTime]=useState<string>("Philippine Standard Time (PHT)");
 useEffect(()=>{ const update=()=>setTime(new Intl.DateTimeFormat("en-PH",{timeZone:"Asia/Manila",weekday:"long",year:"numeric",month:"long",day:"numeric",hour:"2-digit",minute:"2-digit",second:"2-digit",hour12:true}).format(new Date())+" (PHT)"); update(); const id=setInterval(update,1000); return ()=>clearInterval(id); },[]);
 return <time suppressHydrationWarning>{time}</time>;
}
