import '@/styles/gallery.css';
import {PageBanner} from '@/components/public/page-banner';
import {GalleryContent} from '@/components/public/gallery-content';
import {getGalleryData} from '@/lib/gallery';
export const revalidate=60;
export default async function Page(){return <div className="g12-page"><PageBanner title="Barangay Gallery" subtitle="Moments that Build a Stronger Community" description="A collection of photos and videos showcasing our activities, projects, programs, and the vibrant life of Barangay Igdanlog."/><GalleryContent data={await getGalleryData()}/></div>}
