import '@/styles/about.css';import {getAboutData} from '@/lib/about';import {AboutContent} from '@/components/public/about-content';
export const revalidate=60;
export default async function Page(){return <AboutContent data={await getAboutData()}/>}
