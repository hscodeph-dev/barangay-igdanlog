import '@/styles/tournaments.css';import {PageBanner} from '@/components/public/page-banner';import {getTournamentData} from '@/lib/tournaments';import {TournamentBoard} from '@/components/public/tournament-board';
export const revalidate=60;
export default async function Page(){return <div className="t11-page"><PageBanner title="Barangay Tournaments" subtitle="Play Stronger. Grow Together." description="Explore community sports and esports tournaments, schedules and standings."/><TournamentBoard data={await getTournamentData()}/></div>}
