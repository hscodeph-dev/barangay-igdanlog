import '@/styles/sk.css';import {PageBanner} from '@/components/public/page-banner';import {getSKData} from '@/lib/sk';import {SKContent} from '@/components/public/sk-content';
export const revalidate=60;
export default async function Page(){return <div className="sk9-page"><PageBanner title="SK Corner" subtitle="Youth Today. A Brighter Tomorrow." description="Discover Sangguniang Kabataan activities, youth programs, projects, announcements and community events."/><SKContent data={await getSKData()}/></div>}
