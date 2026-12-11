import Link from "next/link";
import { PhilippineClock } from "./philippine-clock";
import { publicNavigation } from "@/constants/navigation";
export function SiteHeader(){ return <header><div className="topbar"><div className="shell"><PhilippineClock/><span>Official social links will appear after verification</span></div></div><div className="nav"><div className="shell"><Link href="/" className="brand"><span className="seal" aria-label="Seal pending verification">BI</span><span>BARANGAY IGDANLOG<small>Location and official seal pending verification</small></span></Link><nav aria-label="Main navigation" className="navlinks">{publicNavigation.map(item=><Link key={item.href} href={item.href}>{item.label}</Link>)}</nav></div></div></header> }
