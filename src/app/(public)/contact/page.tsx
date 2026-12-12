import '@/styles/contact.css';
import {PageBanner} from '@/components/public/page-banner';
import {ContactContent} from '@/components/public/contact-content';
import {getContactData} from '@/lib/contact';
export const revalidate=60;
export default async function Page(){return <div className="c13-page"><PageBanner title="Contact Us" subtitle="We're Here to Serve You" description="Get in touch with us for inquiries, feedback, or assistance. Your concerns are important to us."/><ContactContent data={await getContactData()}/></div>}
