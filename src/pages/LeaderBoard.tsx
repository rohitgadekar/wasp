import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent } from '@/components/ui/card';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Trophy, Code2, BookOpen, Medal, Award, TrendingUp, Terminal, Crown } from 'lucide-react';
import { SiJira as JiraIcon } from 'react-icons/si';
import { Loader2 } from 'lucide-react';
import { useTitle } from '@/hooks/use-title';
import { useQuery } from '@tanstack/react-query';
import Loader from '@/components/Loader';

interface LeaderboardEntry {
    user_id: string;
    full_name: string;
    email: string;
    avatar?: string | null;
    code_count: number;
    wiki_count: number;
    maps_count: number;
    scripts_count: number;
    total: number;
}

// ── Palette tokens ──────────────────────────────────────────
const GOLD = { bg: 'rgba(176,141,87,0.12)', border: 'rgba(176,141,87,0.38)', text: '#8A6A3A', glow: 'rgba(176,141,87,0.18)', badge: '#B08D57', badgeText: '#FDFCFA' };
const SILVER = { bg: 'rgba(100,116,139,0.08)', border: 'rgba(100,116,139,0.28)', text: '#475569', glow: 'rgba(100,116,139,0.12)', badge: '#64748B', badgeText: '#fff' };
const BRONZE = { bg: 'rgba(164,104,54,0.09)', border: 'rgba(164,104,54,0.28)', text: '#8B5A2B', glow: 'rgba(164,104,54,0.14)', badge: '#A46836', badgeText: '#fff' };

const StatPill = ({ icon: Icon, value, label, color }: { icon: any; value: number; label: string; color: string }) => (
    <div className="flex flex-col items-center gap-1">
        <div
            className="flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-mono font-semibold tabular-nums"
            style={{ background: `${color}15`, color, border: `1px solid ${color}30` }}
        >
            <Icon className="w-3 h-3" />
            {value}
        </div>
        <span className="text-[9px] font-bold uppercase tracking-wider text-[#8E857B]">{label}</span>
    </div>
);

const Leaderboard = () => {
    useTitle('Leaderboard');

    const EXCLUDED_EMAILS = [
        'rohit@apex.com',
        'pankaj@apex.com',
        'tschellenberg@spscommerce.com',
        'amit.gilda@bristlecone.com',
        'pankaj.patil@bristlecone.com',
        'aditya.sanjay.dahe@bristlecone.com'
    ].map(e => e.toLowerCase());

    const { data: leaderboard = [], isLoading } = useQuery({
        queryKey: ['leaderboard'],
        queryFn: async () => {
            const { data: profiles } = await supabase
                .from('profiles')
                .select('id, full_name, email, avatar');
            if (!profiles) return [];

            const filteredProfiles = profiles.filter(profile =>
                !profile.email || !EXCLUDED_EMAILS.includes(profile.email.toLowerCase())
            );

            const { data: codeSnippets } = await supabase.from('code_snippets').select('author_id');
            const { data: wikiPages } = await supabase.from('wiki_pages').select('user_id');
            const { data: tickets } = await supabase.from('tickets').select('user_id');
            const { data: scripts } = await supabase.from('scripts').select('user_id');

            const leaderboardData: LeaderboardEntry[] = filteredProfiles.map(profile => {
                const codeCount = codeSnippets?.filter(s => s.author_id === profile.id).length || 0;
                const wikiCount = wikiPages?.filter(w => w.user_id === profile.id).length || 0;
                const mapsCount = tickets?.filter(t => t.user_id === profile.id).length || 0;
                const scriptsCount = scripts?.filter(s => s.user_id === profile.id).length || 0;

                return {
                    user_id: profile.id,
                    full_name: profile.full_name || 'Unknown',
                    email: profile.email || '',
                    avatar: profile.avatar,
                    code_count: codeCount,
                    wiki_count: wikiCount,
                    maps_count: mapsCount,
                    scripts_count: scriptsCount,
                    total: codeCount + wikiCount + mapsCount + scriptsCount,
                };
            });

            leaderboardData.sort((a, b) => b.total - a.total);
            return leaderboardData;
        },
    });

    const getInitials = (name: string) =>
        name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);

    if (isLoading) {
        return (
            <Loader />
        );
    }

    // ── Podium card component ────────────────────────────────
    const PodiumCard = ({
        entry, rank, palette, size = 'md'
    }: {
        entry: LeaderboardEntry;
        rank: number;
        palette: typeof GOLD;
        size?: 'sm' | 'md' | 'lg';
    }) => {
        const isLg = size === 'lg';
        const avatarSize = isLg ? 'h-24 w-24' : 'h-20 w-20';
        const nameSize = isLg ? 'text-xl' : 'text-lg';
        const scoreSize = isLg ? 'text-5xl' : 'text-4xl';
        const rankLabels = ['GOLDEN APEX', 'SILVER VANGUARD', 'BRONZE PRODIGY'];

        const RankIcon = rank === 1 ? Crown : rank === 2 ? TrendingUp : Medal;

        return (
            <div
                className="rounded-2xl border overflow-hidden transition-all duration-300 hover:-translate-y-1 hover:shadow-luxury-lg"
                style={{
                    background: `linear-gradient(160deg, #FDFCFA 0%, ${palette.bg} 100%)`,
                    borderColor: palette.border,
                    boxShadow: `0 8px 30px ${palette.glow}`,
                }}
            >
                <div className="p-6 flex flex-col items-center gap-4 text-center">
                    <div
                        className="w-9 h-9 rounded-full flex items-center justify-center shadow-xs"
                        style={{ background: palette.badge }}
                    >
                        <RankIcon className="w-4 h-4" style={{ color: palette.badgeText }} />
                    </div>

                    <div className="relative">
                        <Avatar className={`${avatarSize} border-2 shadow-luxury-md`} style={{ borderColor: palette.border }}>
                            {entry.avatar ? (
                                <img src={entry.avatar} alt="Avatar" className="w-full h-full object-cover rounded-full" />
                            ) : (
                                <AvatarFallback
                                    className="font-bold text-xl"
                                    style={{ background: `${palette.badge}22`, color: palette.text }}
                                >
                                    {getInitials(entry.full_name)}
                                </AvatarFallback>
                            )}
                        </Avatar>
                        <div
                            className="absolute inset-0 rounded-full blur-xl -z-10 scale-150"
                            style={{ background: palette.glow }}
                        />
                    </div>

                    <div className="space-y-0.5">
                        <h3 className={`font-semibold ${nameSize} leading-tight text-[#181512]`}>
                            {entry.full_name}
                        </h3>
                        <p className="text-[11px] font-medium truncate max-w-[200px] text-[#8E857B]">
                            {entry.email}
                        </p>
                    </div>

                    <div className="flex items-center gap-2 py-3 border-y w-full justify-center" style={{ borderColor: palette.border }}>
                        <StatPill icon={Code2} value={entry.code_count} label="Code" color="#8A6A3A" />
                        <StatPill icon={BookOpen} value={entry.wiki_count} label="Wiki" color="#2D5D8A" />
                        <StatPill icon={Terminal} value={entry.scripts_count} label="Scripts" color="#1F7A5A" />
                        <StatPill icon={JiraIcon} value={entry.maps_count} label="Jira" color="#6B4C9A" />
                    </div>

                    <div className="space-y-2">
                        <span className={`${scoreSize} font-mono font-semibold tabular-nums leading-none block`} style={{ color: palette.text }}>
                            {entry.total}
                        </span>
                        <span
                            className="inline-block text-[9px] font-bold uppercase tracking-[0.2em] px-3.5 py-1 rounded-full"
                            style={{ background: `${palette.badge}22`, color: palette.text, border: `1px solid ${palette.border}` }}
                        >
                            {rankLabels[rank - 1]}
                        </span>
                    </div>
                </div>
            </div>
        );
    };

    return (
        <div className="relative min-h-screen">
            <div className="relative space-y-12 mx-auto py-8 sm:py-12 max-w-5xl z-10">

                {/* Page header */}
                <div className="text-center flex flex-col items-center justify-center space-y-3">
                    <div className="luxury-eyebrow">
                        <span className="h-1.5 w-1.5 rounded-full bg-[#B08D57]" />
                        Hall of Fame
                    </div>
                    <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-[#181512]">
                        Engineering <span className="font-serif italic font-medium text-[#8A6A3A]">Vanguard</span>
                    </h1>
                    <p className="text-sm text-[#575049]">
                        Cumulative contribution rankings across snippets, wiki guides, scripts, and Jira maps.
                    </p>
                </div>

                {/* Top 3 Podium */}
                {leaderboard.length > 0 && (
                    <div className="flex flex-col md:flex-row items-end justify-center gap-6 w-full pt-4">
                        {leaderboard[1] && (
                            <div className="w-full md:w-72">
                                <PodiumCard entry={leaderboard[1]} rank={2} palette={SILVER} size="md" />
                            </div>
                        )}

                        {leaderboard[0] && (
                            <div className="w-full md:w-80 md:-mt-8 order-first md:order-none">
                                <PodiumCard entry={leaderboard[0]} rank={1} palette={GOLD} size="lg" />
                            </div>
                        )}

                        {leaderboard[2] && (
                            <div className="w-full md:w-72">
                                <PodiumCard entry={leaderboard[2]} rank={3} palette={BRONZE} size="md" />
                            </div>
                        )}
                    </div>
                )}

                {/* Elite Guard (4th+) */}
                {leaderboard.length > 3 && (
                    <div className="space-y-5 max-w-3xl mx-auto">
                        <div className="flex items-center gap-4">
                            <div className="h-px flex-1 bg-gradient-to-r from-transparent to-[#E6DFD3]" />
                            <span className="text-[10px] font-bold uppercase tracking-[0.26em] text-[#8E857B]">
                                The Elite Guard
                            </span>
                            <div className="h-px flex-1 bg-gradient-to-l from-transparent to-[#E6DFD3]" />
                        </div>

                        <div className="space-y-3">
                            {leaderboard.slice(3).map((entry, index) => {
                                const rank = index + 4;
                                return (
                                    <div
                                        key={entry.user_id}
                                        className="luxury-card-hover flex items-center gap-4 md:gap-5 p-4 md:p-5 group"
                                    >
                                        <div className="text-xl font-mono font-bold tabular-nums w-9 text-center shrink-0 text-[#B08D57]/60">
                                            {rank < 10 ? `0${rank}` : rank}
                                        </div>

                                        <div className="relative shrink-0">
                                            <Avatar className="h-11 w-11 border border-[#E6DFD3] shadow-xs">
                                                {entry.avatar ? (
                                                    <img src={entry.avatar} alt="Avatar" className="w-full h-full object-cover rounded-full" />
                                                ) : (
                                                    <AvatarFallback className="font-bold text-sm bg-[#F5EFE4] text-[#8A6A3A]">
                                                        {getInitials(entry.full_name)}
                                                    </AvatarFallback>
                                                )}
                                            </Avatar>
                                            <div className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full border border-[#E6DFD3] bg-[#FDFCFA] flex items-center justify-center">
                                                <Award className="w-2.5 h-2.5 text-[#B08D57]" />
                                            </div>
                                        </div>

                                        <div className="flex-1 min-w-0">
                                            <h3 className="font-semibold text-sm truncate text-[#181512]">{entry.full_name}</h3>
                                            <p className="text-xs truncate text-[#8E857B]">{entry.email}</p>
                                        </div>

                                        <div className="hidden lg:flex items-center gap-3 shrink-0">
                                            <StatPill icon={Code2} value={entry.code_count} label="Code" color="#8A6A3A" />
                                            <StatPill icon={BookOpen} value={entry.wiki_count} label="Wiki" color="#2D5D8A" />
                                            <StatPill icon={Terminal} value={entry.scripts_count} label="Scripts" color="#1F7A5A" />
                                            <StatPill icon={JiraIcon} value={entry.maps_count} label="Jira" color="#6B4C9A" />
                                        </div>

                                        <div className="text-right min-w-[72px] pl-4 shrink-0 border-l border-[#E6DFD3]">
                                            <div className="text-2xl font-mono font-bold tabular-nums leading-none text-[#8A6A3A]">
                                                {entry.total}
                                            </div>
                                            <p className="text-[9px] font-bold uppercase tracking-widest mt-1 text-[#8E857B]">
                                                Total XP
                                            </p>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                )}

                {leaderboard.length === 0 && (
                    <div className="py-24 text-center max-w-sm mx-auto">
                        <div className="inline-flex h-16 w-16 rounded-full bg-[#F5EFE4] border border-[#E6DFD3] items-center justify-center mb-5">
                            <Award className="w-8 h-8 text-[#B08D57]" />
                        </div>
                        <h3 className="text-xl font-semibold mb-2 text-[#181512]">The Podium Awaits</h3>
                        <p className="text-sm text-[#575049] leading-relaxed">
                            No contributions recorded yet. Be the first to claim a seat in the Hall of Fame.
                        </p>
                    </div>
                )}
            </div>
        </div>
    );
};

export default Leaderboard;