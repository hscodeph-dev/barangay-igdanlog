import '@/styles/tournaments.css';import {notFound} from 'next/navigation';import {getTournamentData} from '@/lib/tournaments';import {TournamentDetails} from '@/components/public/tournament-board';
export const revalidate=60;
export default async function Page({params}:{params:Promise<{slug:string}>}){const {slug}=await params;const data=await getTournamentData();const t=data.tournaments.find(x=>x.slug===slug);if(!t)notFound();return <TournamentDetails data={data} t={t}/>}
