import '@/styles/homepage.css';
import {getHomepageData} from '@/lib/homepage';
import {Homepage} from '@/components/public/homepage';
export const revalidate=60;
export default async function Home(){return <Homepage data={await getHomepageData()}/>}
