import {SectionPage} from '@/components/dashboards/section-page';
export default function Page({params}:{params:Promise<{section:string}>}){return <SectionPage role="content_editor" params={params}/>}
