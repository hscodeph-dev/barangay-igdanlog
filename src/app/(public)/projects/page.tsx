import '@/styles/projects.css';import {PageBanner} from '@/components/public/page-banner';import {ProjectsContent} from '@/components/public/projects-content';import {getProjectsData} from '@/lib/projects';
export const revalidate=60;
export default async function Page(){return <div className="p8-page"><PageBanner title="Projects & Programs" subtitle="Building a Better Igdanlog, Together." description="Explore our ongoing projects and community programs designed for a safer, healthier, and more progressive barangay."/><ProjectsContent data={await getProjectsData()}/></div>}
