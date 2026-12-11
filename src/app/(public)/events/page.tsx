import '@/styles/events.css';import {PageBanner} from '@/components/public/page-banner';import {EventsContent} from '@/components/public/events-content';import {getEventsData} from '@/lib/events';
export const revalidate=60;
export default async function Page(){return <div className="ev10-page"><PageBanner title="Barangay Events" subtitle="Stronger Together Through Community Activities" description="Be part of upcoming events, tournaments and community activities. Let's build a more active, united and progressive Igdanlog."/><EventsContent data={await getEventsData()}/></div>}
