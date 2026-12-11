import '@/styles/news.css';import {PageBanner} from '@/components/public/page-banner';import {NewsList} from '@/components/public/news-list';import {getNewsData} from '@/lib/news';
export const revalidate=60;
export default async function Page(){return <div className="p6-news"><PageBanner title="News & Announcements" subtitle="Stay Informed. Stay Connected." description="Get the latest news, announcements, and advisories from Barangay Igdanlog."/><NewsList data={await getNewsData()}/></div>}
