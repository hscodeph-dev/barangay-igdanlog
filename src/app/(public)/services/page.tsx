import '@/styles/services.css';import {PageBanner} from '@/components/public/page-banner';import {ServicesContent} from '@/components/public/services-content';import {getServicesData} from '@/lib/services';
export const revalidate=60;
export default async function Page(){return <div className="p7-services"><PageBanner title="Barangay Services" subtitle="Fast. Transparent. People-Centered." description="Access information about our barangay services, requirements, and procedures here to serve you."/><ServicesContent data={await getServicesData()}/></div>}
