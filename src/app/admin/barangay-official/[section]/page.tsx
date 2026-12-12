import {SectionPage} from '@/components/dashboards/section-page';
export default function Page({params}:{params:Promise<{section:string}>}){return <SectionPage role="barangay_official" params={params}/>}
