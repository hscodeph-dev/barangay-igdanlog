import {SectionPage} from '@/components/dashboards/section-page';
export default function Page({params,searchParams}:{params:Promise<{section:string}>;searchParams:Promise<Record<string,string|string[]|undefined>>}){return <SectionPage role="barangay_official" params={params} searchParams={searchParams}/>}
