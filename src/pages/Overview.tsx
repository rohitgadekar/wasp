import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  addDays,
  differenceInCalendarDays,
  eachDayOfInterval,
  format,
  isSameDay,
  isWeekend,
  parseISO,
  startOfDay,
  subDays,
} from 'date-fns';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowUpRight,
  BookOpen,
  Calendar as CalendarIcon,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Code2,
  Filter,
  HeartPulse,
  Palmtree,
  Sparkles,
  TrendingUp,
  UserCheck,
  UserX,
  Users,
} from 'lucide-react';
import { SiHostinger, SiN8N, SiResend, SiSupabase, SiVercel } from 'react-icons/si';
import { supabase } from '@/integrations/supabase/client';
import { useTheme, getChartPalette } from '@/lib/theme';
import { useTitle } from '@/hooks/use-title';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';

const EXCLUDED_EMAILS = [
  'rohit@apex.com',
  'pankaj@apex.com',
  'tschellenberg@spscommerce.com',
  'amit.gilda@bristlecone.com',
  'pankaj.patil@bristlecone.com',
  'aditya.sanjay.dahe@bristlecone.com',
  'anil.panigrahi@bristlecone.com',
  'pratyush.yadav@bristlecone.com',
].map((e) => e.toLowerCase());

interface ProfileRow {
  id: string;
  full_name: string | null;
  email: string | null;
  avatar?: string | null;
  created_at?: string | null;
}

interface LeaveRow {
  id: string;
  user_id: string;
  start_date: string;
  end_date: string;
  type: string;
  profiles?: { full_name?: string | null; email?: string | null } | null;
}

interface StatusRow {
  id?: string;
  user_id: string;
  date: string;
  new_dev: string[] | null;
  updates: string[] | null;
  profiles?: { full_name?: string | null; email?: string | null } | null;
}

interface HolidayRow {
  date: string;
  description: string;
}

const isValidCase = (link: string) => {
  const val = link.trim().toLowerCase();
  return (
    val !== '' &&
    val !== 'na' &&
    val !== 'n/a' &&
    !val.includes('leave') &&
    !val.includes('exercise') &&
    val.includes('atlassian.spscommerce.com/browse/')
  );
};

function getInitials(name?: string | null): string {
  const parts = (name || 'M').trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return (parts[0] || 'M').slice(0, 2).toUpperCase();
}

function getLeaveVisual(leaveType: string) {
  const t = (leaveType || '').toLowerCase();
  if (t.includes('sick') || t.includes('medical')) {
    return {
      icon: HeartPulse,
      barClass: 'bg-sky-500/15 border-sky-500/40 text-sky-700 dark:text-sky-200 dark:bg-sky-500/20',
      dotClass: 'bg-sky-500',
      pillLabel: 'Sick',
    };
  }
  if (t.includes('vacation') || t.includes('holiday') || t.includes('planned')) {
    return {
      icon: Palmtree,
      barClass: 'bg-emerald-500/15 border-emerald-500/40 text-emerald-700 dark:text-emerald-200 dark:bg-emerald-500/20',
      dotClass: 'bg-emerald-500',
      pillLabel: 'Vacation',
    };
  }
  if (t.includes('emergency')) {
    return {
      icon: Clock,
      barClass: 'bg-rose-500/15 border-rose-500/40 text-rose-700 dark:text-rose-200 dark:bg-rose-500/20',
      dotClass: 'bg-rose-500',
      pillLabel: 'Emergency',
    };
  }
  return {
    icon: CalendarIcon,
    barClass: 'bg-indigo-500/15 border-indigo-500/40 text-indigo-700 dark:text-indigo-200 dark:bg-indigo-500/20',
    dotClass: 'bg-indigo-500',
    pillLabel: 'Planned',
  };
}

const TIMELINE_DAYS = 16;

export default function Overview() {
  useTitle('Overview', 'Executive Dashboard & Team Pulse');
  const navigate = useNavigate();
  const { theme } = useTheme();
  const chartColors = useMemo(() => getChartPalette(theme), [theme]);

  const today = useMemo(() => startOfDay(new Date()), []);
  const todayStr = useMemo(() => format(today, 'yyyy-MM-dd'), [today]);

  const [windowOffset, setWindowOffset] = useState(0);
  const [leaveFilter, setLeaveFilter] = useState<string>('all');
  const [trendRange, setTrendRange] = useState<14 | 30>(14);

  const timelineStart = useMemo(() => addDays(today, windowOffset - 4), [today, windowOffset]);
  const timelineEnd = useMemo(() => addDays(timelineStart, TIMELINE_DAYS - 1), [timelineStart]);
  const timelineDays = useMemo(
    () => eachDayOfInterval({ start: timelineStart, end: timelineEnd }),
    [timelineStart, timelineEnd],
  );

  // 1. Fetch team profiles
  const { data: profiles = [], isLoading: loadingProfiles } = useQuery({
    queryKey: ['overview-profiles'],
    queryFn: async () => {
      const { data } = await supabase
        .from('profiles')
        .select('id, full_name, email, avatar, created_at')
        .order('full_name');
      return ((data || []) as ProfileRow[]).filter(
        (p) => !EXCLUDED_EMAILS.includes((p.email || '').toLowerCase()),
      );
    },
  });

  // 2. Fetch leaves overlapping the timeline + upcoming 45 days
  const leavesRangeStart = useMemo(
    () => format(subDays(timelineStart, 2), 'yyyy-MM-dd'),
    [timelineStart],
  );
  const leavesRangeEnd = useMemo(
    () => format(addDays(today, Math.max(45, windowOffset + 20)), 'yyyy-MM-dd'),
    [today, windowOffset],
  );

  const { data: leaves = [], isLoading: loadingLeaves } = useQuery({
    queryKey: ['overview-leaves', leavesRangeStart, leavesRangeEnd],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('team_leaves')
        .select('id, user_id, start_date, end_date, type, profiles(full_name, email)')
        .lte('start_date', leavesRangeEnd)
        .gte('end_date', leavesRangeStart)
        .order('start_date', { ascending: true });
      if (error) throw error;
      return (data || []) as LeaveRow[];
    },
  });

  // 3. Fetch daily_task_status for last 30 days
  const statusStart = useMemo(() => format(subDays(today, 29), 'yyyy-MM-dd'), [today]);
  const { data: statuses = [], isLoading: loadingStatuses } = useQuery({
    queryKey: ['overview-statuses', statusStart, todayStr],
    queryFn: async () => {
      const { data } = await supabase
        .from('daily_task_status')
        .select('user_id, date, new_dev, updates, profiles(full_name, email)')
        .gte('date', statusStart)
        .lte('date', todayStr);
      return ((data || []) as StatusRow[]).filter((s) => {
        const email = s.profiles?.email?.toLowerCase();
        return !email || !EXCLUDED_EMAILS.includes(email);
      });
    },
  });

  // 4. Fetch holidays (timeline window + next 180 days for dedicated Holidays section)
  const holidayRangeEnd = useMemo(
    () => format(addDays(today, 180), 'yyyy-MM-dd'),
    [today],
  );
  const { data: holidays = [] } = useQuery({
    queryKey: ['overview-holidays', leavesRangeStart, holidayRangeEnd],
    queryFn: async () => {
      const { data } = await supabase
        .from('holidays' as any)
        .select('date, description')
        .gte('date', leavesRangeStart)
        .lte('date', holidayRangeEnd)
        .order('date', { ascending: true });
      return (data || []) as HolidayRow[];
    },
  });

  // 5. Fetch library asset counts
  const { data: assetCounts } = useQuery({
    queryKey: ['overview-asset-counts'],
    queryFn: async () => {
      const [snippetsRes, scriptsRes, wikiRes] = await Promise.all([
        supabase.from('code_snippets').select('id', { count: 'exact', head: true }),
        supabase.from('scripts').select('id', { count: 'exact', head: true }),
        supabase.from('wiki_pages').select('id', { count: 'exact', head: true }),
      ]);
      return {
        snippets: snippetsRes.count ?? 0,
        scripts: scriptsRes.count ?? 0,
        wiki: wikiRes.count ?? 0,
      };
    },
  });

  const holidayMap = useMemo(() => {
    const map = new Map<string, string>();
    holidays.forEach((h) => map.set(h.date, h.description));
    return map;
  }, [holidays]);

  const activeProfileIds = useMemo(() => new Set(profiles.map((p) => p.id)), [profiles]);

  const activeLeaves = useMemo(
    () =>
      leaves.filter((l) => {
        const email = l.profiles?.email?.toLowerCase();
        if (email && EXCLUDED_EMAILS.includes(email)) return false;
        if (activeProfileIds.size > 0 && !activeProfileIds.has(l.user_id)) return false;
        return true;
      }),
    [leaves, activeProfileIds],
  );

  const leaveTypes = useMemo(() => {
    const set = new Set<string>();
    activeLeaves.forEach((l) => {
      if (l.type) set.add(l.type);
    });
    return Array.from(set).sort();
  }, [activeLeaves]);

  const filteredLeaves = useMemo(
    () =>
      leaveFilter === 'all'
        ? activeLeaves
        : activeLeaves.filter((l) => l.type === leaveFilter),
    [activeLeaves, leaveFilter],
  );

  // Team members currently on leave today
  const onLeaveToday = useMemo(
    () => activeLeaves.filter((l) => l.start_date <= todayStr && l.end_date >= todayStr),
    [activeLeaves, todayStr],
  );

  const onLeaveTodayUserIds = useMemo(
    () => new Set(onLeaveToday.map((l) => l.user_id)),
    [onLeaveToday],
  );

  // Upcoming leaves (starting after today)
  const upcomingLeaves = useMemo(
    () => activeLeaves.filter((l) => l.start_date > todayStr).slice(0, 6),
    [activeLeaves, todayStr],
  );

  const upcomingHolidays = useMemo(
    () => holidays.filter((h) => h.date >= todayStr).slice(0, 6),
    [holidays, todayStr],
  );

  // Status aggregations
  const { todayTotals, monthTotals, trendData, topContributors, reportedTodayIds, barData } = useMemo(() => {
    const dayMap = new Map<string, { new_dev: number; updates: number; total: number }>();
    const memberMap = new Map<
      string,
      { id: string; name: string; fullName: string; avatar?: string | null; total: number; new_dev: number; updates: number; days: number }
    >();
    const todayMemberMap = new Map<string, { name: string; new_dev: number; updates: number; total: number }>();
    const reportedToday = new Set<string>();

    const profileLookup = new Map<string, ProfileRow>();
    profiles.forEach((p) => profileLookup.set(p.id, p));

    let tNew = 0;
    let tUpd = 0;
    let mNew = 0;
    let mUpd = 0;

    statuses.forEach((row) => {
      const newCount = (row.new_dev || []).filter(isValidCase).length;
      const updCount = (row.updates || []).filter(isValidCase).length;
      const total = newCount + updCount;

      mNew += newCount;
      mUpd += updCount;

      const existingDay = dayMap.get(row.date) || { new_dev: 0, updates: 0, total: 0 };
      existingDay.new_dev += newCount;
      existingDay.updates += updCount;
      existingDay.total += total;
      dayMap.set(row.date, existingDay);

      if (row.date === todayStr) {
        tNew += newCount;
        tUpd += updCount;
        reportedToday.add(row.user_id);
        if (total > 0) {
          const prof = profileLookup.get(row.user_id);
          const fullName = prof?.full_name || row.profiles?.full_name || 'Member';
          todayMemberMap.set(row.user_id, {
            name: fullName.split(' ')[0],
            new_dev: newCount,
            updates: updCount,
            total,
          });
        }
      }

      if (total > 0) {
        const prof = profileLookup.get(row.user_id);
        const fullName = prof?.full_name || row.profiles?.full_name || 'Member';
        const prev = memberMap.get(row.user_id) || {
          id: row.user_id,
          name: fullName.split(' ')[0],
          fullName,
          avatar: prof?.avatar,
          total: 0,
          new_dev: 0,
          updates: 0,
          days: 0,
        };
        prev.total += total;
        prev.new_dev += newCount;
        prev.updates += updCount;
        prev.days += 1;
        memberMap.set(row.user_id, prev);
      }
    });

    const trend = [];
    for (let i = trendRange - 1; i >= 0; i -= 1) {
      const d = subDays(today, i);
      const key = format(d, 'yyyy-MM-dd');
      const stats = dayMap.get(key) || { new_dev: 0, updates: 0, total: 0 };
      trend.push({
        date: key,
        displayDate: format(d, trendRange === 14 ? 'MMM d' : 'd'),
        isWeekend: isWeekend(d),
        ...stats,
      });
    }

    const sortedMembers = Array.from(memberMap.values()).sort((a, b) => b.total - a.total);
    const todayBars = Array.from(todayMemberMap.values()).sort((a, b) => b.total - a.total).slice(0, 7);
    const fallbackBars =
      todayBars.length > 0
        ? todayBars
        : sortedMembers.slice(0, 7).map((m) => ({
            name: m.name,
            new_dev: m.new_dev,
            updates: m.updates,
            total: m.total,
          }));

    return {
      todayTotals: { new_dev: tNew, updates: tUpd, total: tNew + tUpd },
      monthTotals: { new_dev: mNew, updates: mUpd, total: mNew + mUpd },
      trendData: trend,
      topContributors: sortedMembers.slice(0, 6),
      reportedTodayIds: reportedToday,
      barData: { items: fallbackBars, isToday: todayBars.length > 0 },
    };
  }, [statuses, profiles, today, todayStr, trendRange]);

  // Rows shown in the Gantt Planned Absences timeline: prioritize members with leaves in window, then fill up to 6
  const timelineRows = useMemo(() => {
    const startStr = format(timelineStart, 'yyyy-MM-dd');
    const endStr = format(timelineEnd, 'yyyy-MM-dd');

    const leavesByUser = new Map<string, LeaveRow[]>();
    filteredLeaves.forEach((l) => {
      if (l.end_date < startStr || l.start_date > endStr) return;
      const list = leavesByUser.get(l.user_id) || [];
      list.push(l);
      leavesByUser.set(l.user_id, list);
    });

    const withLeaves = profiles.filter((p) => leavesByUser.has(p.id));
    const withoutLeaves = profiles.filter((p) => !leavesByUser.has(p.id));
    const ordered = [...withLeaves, ...withoutLeaves];

    return ordered.map((member) => ({
      member,
      leaves: leavesByUser.get(member.id) || [],
    }));
  }, [profiles, filteredLeaves, timelineStart, timelineEnd]);

  const totalAssets = (assetCounts?.snippets ?? 0) + (assetCounts?.scripts ?? 0) + (assetCounts?.wiki ?? 0);
  const activeTeamCount = Math.max(profiles.length - onLeaveTodayUserIds.size, 0);
  const reportedPct =
    activeTeamCount > 0 ? Math.min(100, Math.round((reportedTodayIds.size / activeTeamCount) * 100)) : 0;

  const todayColumnIndex = useMemo(
    () => timelineDays.findIndex((d) => isSameDay(d, today)),
    [timelineDays, today],
  );

  return (
    <div className="space-y-6 pb-8">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
            {format(today, 'EEEE, MMMM do, yyyy')}
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground mt-0.5">
            Team Overview
          </h1>
        </div>
        <p className="text-xs sm:text-sm text-muted-foreground">
          Live availability, planned absences, and delivery velocity.
        </p>
      </div>

      {/* Subtle Quick-Action Row (inspired by soft SaaS cards) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        {[
          {
            title: 'Log Daily Status',
            subtitle: 'Record completed cases',
            to: '/status',
            icon: CheckCircle2,
            badgeClass: 'bg-sky-500/15 text-sky-600 dark:text-sky-300',
          },
          {
            title: 'Manage Leaves',
            subtitle: 'View or assign time off',
            to: '/leaves',
            icon: CalendarIcon,
            badgeClass: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300',
          },
          {
            title: 'Code Library',
            subtitle: 'Browse saved snippets',
            to: '/library',
            icon: Code2,
            badgeClass: 'bg-amber-500/15 text-amber-600 dark:text-amber-300',
          },
          {
            title: 'Ask Lumen AI',
            subtitle: 'Start a quick AI chat',
            to: '/lumen',
            icon: Sparkles,
            badgeClass: 'bg-violet-500/15 text-violet-600 dark:text-violet-300',
          },
        ].map((action) => {
          const Icon = action.icon;
          return (
            <button
              key={action.title}
              type="button"
              onClick={() => navigate(action.to)}
              className="group flex items-center gap-3.5 rounded-2xl border border-border/65 bg-card p-3.5 text-left shadow-[0_1px_2px_rgba(0,0,0,0.02),0_6px_18px_-10px_rgba(0,0,0,0.08)] transition-all duration-200 hover:-translate-y-0.5 hover:border-accent/40 hover:shadow-[0_4px_16px_-6px_rgba(0,0,0,0.12)]"
            >
              <div
                className={cn(
                  'h-10 w-10 rounded-xl flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105',
                  action.badgeClass,
                )}
              >
                <Icon className="h-[18px] w-[18px]" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[13px] font-semibold text-foreground leading-tight truncate">
                  {action.title}
                </p>
                <p className="text-[11px] text-muted-foreground leading-tight mt-0.5 truncate">
                  {action.subtitle}
                </p>
              </div>
              <ArrowUpRight className="h-3.5 w-3.5 text-muted-foreground/40 group-hover:text-accent transition-colors shrink-0" />
            </button>
          );
        })}
      </div>

      {/* Bento Grid Wrapper */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        {/* Bento Row 1A: Featured Hero KPI Tile (5 cols) */}
        <Card className="xl:col-span-5 relative overflow-hidden bg-gradient-to-br from-card via-card to-secondary/70 border-border rounded-3xl shadow-xs hover:border-accent/50 transition-colors">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-12 -right-12 h-40 w-40 rounded-full bg-accent/15 blur-3xl"
          />
          <CardContent className="relative p-6 h-full flex flex-col justify-between gap-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-accent">
                  Today&apos;s Delivery Pulse
                </p>
                {loadingStatuses ? (
                  <Skeleton className="h-10 w-24 mt-2" />
                ) : (
                  <div className="flex items-baseline gap-2.5 mt-1.5">
                    <span className="text-4xl font-bold tabular-nums tracking-tight text-foreground">
                      {todayTotals.total}
                    </span>
                    <span className="text-xs font-medium text-muted-foreground">cases completed</span>
                  </div>
                )}
              </div>
              <div className="h-11 w-11 rounded-2xl bg-primary text-primary-foreground flex items-center justify-center shrink-0 shadow-xs">
                <TrendingUp className="h-5 w-5" />
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary border border-border px-2.5 py-1 text-[11px] font-medium text-foreground">
                  <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: chartColors.newDev }} />
                  {todayTotals.new_dev} New Dev
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary border border-border px-2.5 py-1 text-[11px] font-medium text-foreground">
                  <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: chartColors.updates }} />
                  {todayTotals.updates} Updates
                </span>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-medium text-muted-foreground">Team reporting rate</span>
                  <span className="font-mono font-semibold text-foreground">
                    {reportedPct}% ({reportedTodayIds.size}/{activeTeamCount || 0})
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-secondary border border-border/60 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-accent transition-all duration-500"
                    style={{ width: `${reportedPct}%` }}
                  />
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Bento Row 1B: 3-Tile Asymmetric Cluster (7 cols) */}
        <div className="xl:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Card className="bg-card border-border rounded-3xl shadow-xs hover:border-accent/50 transition-colors flex flex-col justify-between">
            <CardContent className="p-5 flex flex-col justify-between h-full gap-4">
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                  On Leave
                </p>
                <div className="h-9 w-9 rounded-xl bg-secondary border border-border flex items-center justify-center shrink-0">
                  {onLeaveToday.length > 0 ? (
                    <UserX className="h-4 w-4 text-accent" />
                  ) : (
                    <UserCheck className="h-4 w-4 text-emerald-500" />
                  )}
                </div>
              </div>
              <div>
                {loadingLeaves ? (
                  <Skeleton className="h-8 w-14" />
                ) : (
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-3xl font-bold tabular-nums text-foreground">
                      {onLeaveToday.length}
                    </span>
                    <span className="text-xs text-muted-foreground">/ {profiles.length || '—'}</span>
                  </div>
                )}
                <p className="text-xs text-muted-foreground mt-1.5 line-clamp-2">
                  {onLeaveToday.length === 0
                    ? 'Full team available today'
                    : onLeaveToday.map((l) => (l.profiles?.full_name || 'Member').split(' ')[0]).join(', ')}
                </p>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-card border-border rounded-3xl shadow-xs hover:border-accent/50 transition-colors flex flex-col justify-between">
            <CardContent className="p-5 flex flex-col justify-between h-full gap-4">
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                  30d Output
                </p>
                <div className="h-9 w-9 rounded-xl bg-secondary border border-border flex items-center justify-center shrink-0">
                  <Users className="h-4 w-4 text-accent" />
                </div>
              </div>
              <div>
                {loadingStatuses ? (
                  <Skeleton className="h-8 w-16" />
                ) : (
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-3xl font-bold tabular-nums text-foreground">
                      {monthTotals.total}
                    </span>
                    <span className="text-xs text-muted-foreground">cases</span>
                  </div>
                )}
                <p className="text-xs text-muted-foreground mt-1.5">
                  {monthTotals.new_dev} New · {monthTotals.updates} Updates
                </p>
              </div>
            </CardContent>
          </Card>

          <Card
            onClick={() => navigate('/library')}
            className="cursor-pointer bg-card border-border rounded-3xl shadow-xs hover:border-accent/50 transition-colors flex flex-col justify-between group"
          >
            <CardContent className="p-5 flex flex-col justify-between h-full gap-4">
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                  Knowledge
                </p>
                <div className="h-9 w-9 rounded-xl bg-secondary border border-border flex items-center justify-center shrink-0 group-hover:border-accent/40 transition-colors">
                  <BookOpen className="h-4 w-4 text-accent" />
                </div>
              </div>
              <div>
                <div className="flex items-baseline gap-1.5">
                  <span className="text-3xl font-bold tabular-nums text-foreground">
                    {totalAssets}
                  </span>
                  <span className="text-xs text-muted-foreground">assets</span>
                </div>
                <p className="text-xs text-muted-foreground mt-1.5">
                  {assetCounts?.snippets ?? 0} Code · {assetCounts?.scripts ?? 0} Scripts · {assetCounts?.wiki ?? 0} Wiki
                </p>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Bento Row 2: Full-Width Planned Absences Gantt Timeline (12 cols) */}
        <Card className="xl:col-span-12 bg-card border-border rounded-3xl shadow-xs overflow-hidden">
        <CardHeader className="px-6 py-5 border-b border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <CardTitle className="text-xl font-bold text-foreground">Planned Absences</CardTitle>
            <p className="text-xs text-muted-foreground mt-0.5">
              {format(timelineStart, 'MMM d')} – {format(timelineEnd, 'MMM d, yyyy')}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center rounded-full border border-border bg-secondary/50 p-0.5">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-7 w-7 rounded-full"
                onClick={() => setWindowOffset((prev) => prev - 7)}
                aria-label="Previous week"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </Button>
              <button
                type="button"
                onClick={() => setWindowOffset(0)}
                className="px-2.5 text-xs font-semibold text-foreground hover:text-accent transition-colors"
              >
                Today
              </button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-7 w-7 rounded-full"
                onClick={() => setWindowOffset((prev) => prev + 7)}
                aria-label="Next week"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </Button>
            </div>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-8 rounded-full border-border bg-card text-xs font-medium gap-1.5"
                >
                  <Filter className="h-3 w-3 text-muted-foreground" />
                  {leaveFilter === 'all' ? 'Filter' : leaveFilter}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="bg-popover border-border">
                <DropdownMenuItem onClick={() => setLeaveFilter('all')} className="cursor-pointer text-xs">
                  All Types
                </DropdownMenuItem>
                {leaveTypes.map((type) => (
                  <DropdownMenuItem
                    key={type}
                    onClick={() => setLeaveFilter(type)}
                    className="cursor-pointer text-xs"
                  >
                    {type}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => navigate('/leaves')}
              className="h-8 rounded-full border-border bg-card text-xs font-medium gap-1"
            >
              View all
              <ArrowUpRight className="h-3 w-3" />
            </Button>
          </div>
        </CardHeader>

        <CardContent className="p-0 overflow-x-auto">
          {loadingProfiles || loadingLeaves ? (
            <div className="p-6 space-y-3">
              <Skeleton className="h-10 w-full rounded-xl" />
              <Skeleton className="h-12 w-full rounded-xl" />
              <Skeleton className="h-12 w-full rounded-xl" />
              <Skeleton className="h-12 w-full rounded-xl" />
            </div>
          ) : (
            <div className="min-w-[860px] p-5 pt-4">
              {/* Header Day Grid */}
              <div className="grid grid-cols-[200px_1fr] gap-3 mb-3 items-center">
                <span className="text-xs font-semibold text-muted-foreground pl-2">Team Members</span>
                <div
                  className="grid gap-1.5"
                  style={{ gridTemplateColumns: `repeat(${TIMELINE_DAYS}, minmax(0, 1fr))` }}
                >
                  {timelineDays.map((day) => {
                    const isCurrent = isSameDay(day, today);
                    const weekend = isWeekend(day);
                    const dayKey = format(day, 'yyyy-MM-dd');
                    const holiday = holidayMap.get(dayKey);
                    return (
                      <div
                        key={dayKey}
                        title={holiday || format(day, 'PPPP')}
                        className={cn(
                          'flex flex-col items-center justify-center rounded-xl py-1.5 text-[11px] leading-tight transition-colors',
                          isCurrent
                            ? 'bg-primary text-primary-foreground shadow-sm font-bold'
                            : holiday
                              ? 'bg-amber-500/15 text-amber-600 dark:text-amber-300 font-semibold border border-amber-500/30'
                              : weekend
                                ? 'text-muted-foreground/60'
                                : 'text-muted-foreground font-medium',
                        )}
                      >
                        <span className="text-[10px] uppercase tracking-wider">{format(day, 'EEE')}</span>
                        <span className="font-mono text-xs mt-0.5">{format(day, 'd')}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Member Rows */}
              <div className="relative space-y-2.5">
                {timelineRows.map(({ member, leaves: memberLeaves }) => {
                  const fullName = member.full_name || member.email?.split('@')[0] || 'Member';
                  const isAbsentToday = onLeaveTodayUserIds.has(member.id);
                  return (
                    <div key={member.id} className="grid grid-cols-[200px_1fr] gap-3 items-center">
                      {/* Left Employee Cell */}
                      <div className="flex items-center gap-2.5 min-w-0 pl-1">
                        <div className="relative h-9 w-9 shrink-0">
                          <div className="h-9 w-9 rounded-full bg-secondary border border-border overflow-hidden flex items-center justify-center">
                            {member.avatar ? (
                              <img src={member.avatar} alt={fullName} className="h-full w-full object-cover" />
                            ) : (
                              <span className="text-xs font-semibold text-foreground">{getInitials(fullName)}</span>
                            )}
                          </div>
                          <span
                            aria-label={isAbsentToday ? 'On leave today' : 'Available today'}
                            className={cn(
                              'absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-card shadow-xs',
                              isAbsentToday ? 'bg-amber-500' : 'bg-emerald-500',
                            )}
                          />
                        </div>
                        <div className="min-w-0">
                          <p className="text-[13px] font-semibold text-foreground truncate leading-tight">
                            {fullName}
                          </p>
                          <p className="text-[11px] text-muted-foreground truncate leading-tight mt-0.5">
                            {isAbsentToday ? 'On Leave Today' : reportedTodayIds.has(member.id) ? 'Reported Today' : 'Available'}
                          </p>
                        </div>
                      </div>

                      {/* Right Day Cells + Aligned Leave Bars Overlay */}
                      <div className="relative h-11">
                        {/* Base Day Grid */}
                        <div
                          className="grid gap-1.5 h-full"
                          style={{ gridTemplateColumns: `repeat(${TIMELINE_DAYS}, minmax(0, 1fr))` }}
                        >
                          {timelineDays.map((day) => {
                            const weekend = isWeekend(day);
                            const dayKey = format(day, 'yyyy-MM-dd');
                            const isHoliday = holidayMap.has(dayKey);
                            return (
                              <div
                                key={dayKey}
                                className={cn(
                                  'h-full rounded-xl border border-border/60',
                                  weekend
                                    ? 'bg-secondary/60 [background-image:repeating-linear-gradient(-45deg,transparent,transparent_4px,hsl(var(--border)/0.45)_4px,hsl(var(--border)/0.45)_6px)]'
                                    : isHoliday
                                      ? 'bg-amber-500/10 border-amber-500/25'
                                      : 'bg-secondary/20',
                                )}
                              />
                            );
                          })}
                        </div>

                        {/* Today Dashed Indicator (aligned via identical CSS grid) */}
                        {todayColumnIndex >= 0 && (
                          <div
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-0 grid gap-1.5 z-10"
                            style={{ gridTemplateColumns: `repeat(${TIMELINE_DAYS}, minmax(0, 1fr))` }}
                          >
                            <div
                              className="h-full justify-self-center border-l-2 border-dashed border-accent/60"
                              style={{ gridColumn: `${todayColumnIndex + 1} / span 1` }}
                            />
                          </div>
                        )}

                        {/* Spanning Leave Bars (aligned pixel-perfect to day columns) */}
                        {memberLeaves.length > 0 && (
                          <div
                            className="pointer-events-none absolute inset-0 grid gap-1.5 z-20 items-stretch"
                            style={{ gridTemplateColumns: `repeat(${TIMELINE_DAYS}, minmax(0, 1fr))` }}
                          >
                            {memberLeaves.map((leave) => {
                              const s = parseISO(leave.start_date);
                              const e = parseISO(leave.end_date);
                              const clampedStart = s < timelineStart ? timelineStart : s;
                              const clampedEnd = e > timelineEnd ? timelineEnd : e;
                              const startCol = Math.max(0, differenceInCalendarDays(clampedStart, timelineStart));
                              const spanCols = Math.max(1, differenceInCalendarDays(clampedEnd, clampedStart) + 1);
                              const visual = getLeaveVisual(leave.type);
                              const Icon = visual.icon;

                              return (
                                <div
                                  key={leave.id}
                                  title={`${fullName} • ${leave.type} (${format(s, 'MMM d')} – ${format(e, 'MMM d')})`}
                                  className={cn(
                                    'pointer-events-auto row-start-1 h-full rounded-xl border backdrop-blur-sm flex items-center overflow-hidden shadow-xs',
                                    spanCols === 1 ? 'justify-center px-1' : 'justify-between gap-2 px-2.5',
                                    visual.barClass,
                                  )}
                                  style={{
                                    gridColumn: `${startCol + 1} / span ${spanCols}`,
                                  }}
                                >
                                  <div className={cn('flex items-center min-w-0', spanCols === 1 ? 'justify-center' : 'gap-1.5')}>
                                    <Icon className="h-3.5 w-3.5 shrink-0" />
                                    {spanCols >= 2 && (
                                      <span className="text-[11px] font-semibold truncate">
                                        {leave.type}
                                      </span>
                                    )}
                                  </div>
                                  {spanCols >= 3 && (
                                    <span className="hidden sm:inline-flex items-center gap-1 rounded-full bg-card/85 px-2 py-0.5 text-[10px] font-semibold text-foreground shrink-0">
                                      <span className={cn('h-1.5 w-1.5 rounded-full', visual.dotClass)} />
                                      {spanCols}d
                                    </span>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

        {/* Bento Row 3: Asymmetric Analytics (7 / 5 cols) */}
        <Card className="xl:col-span-7 bg-card border-border rounded-3xl shadow-xs overflow-hidden">
          <CardHeader className="px-6 py-5 border-b border-border flex flex-row items-center justify-between gap-3">
            <div>
              <CardTitle className="text-lg font-bold text-foreground">Delivery Velocity</CardTitle>
              <p className="text-xs text-muted-foreground mt-0.5">
                Completed cases across New Dev and Updates
              </p>
            </div>
            <div className="inline-flex items-center rounded-full border border-border bg-secondary/60 p-0.5">
              {([14, 30] as const).map((days) => (
                <button
                  key={days}
                  type="button"
                  onClick={() => setTrendRange(days)}
                  className={cn(
                    'px-3 py-1 rounded-full text-xs font-semibold transition-colors',
                    trendRange === days
                      ? 'bg-card text-foreground shadow-xs'
                      : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  {days}d
                </button>
              ))}
            </div>
          </CardHeader>
          <CardContent className="p-6 pt-4">
            {loadingStatuses ? (
              <Skeleton className="h-64 w-full rounded-xl" />
            ) : (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={trendData} margin={{ top: 10, right: 8, left: -24, bottom: 0 }}>
                    <defs>
                      <linearGradient id="overviewTotalGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor={chartColors.total} stopOpacity={0.2} />
                        <stop offset="95%" stopColor={chartColors.total} stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="overviewNewDevGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor={chartColors.newDev} stopOpacity={0.28} />
                        <stop offset="95%" stopColor={chartColors.newDev} stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="overviewUpdatesGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor={chartColors.updates} stopOpacity={0.22} />
                        <stop offset="95%" stopColor={chartColors.updates} stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} vertical={false} />
                    <XAxis
                      dataKey="displayDate"
                      tick={{ fontSize: 11, fill: chartColors.axisMuted }}
                      tickLine={false}
                      axisLine={false}
                    />
                    <YAxis
                      tick={{ fontSize: 11, fill: chartColors.axisMuted }}
                      tickLine={false}
                      axisLine={false}
                    />
                    <Tooltip
                      content={({ active, payload }) => {
                        if (!active || !payload?.length) return null;
                        const d = payload[0].payload;
                        return (
                          <div
                            className="rounded-xl border px-3.5 py-2.5 shadow-lg text-xs space-y-1"
                            style={{ backgroundColor: chartColors.tooltipBg, borderColor: chartColors.tooltipBorder }}
                          >
                            <p className="font-semibold" style={{ color: chartColors.tooltipText }}>
                              {format(parseISO(d.date), 'EEE, MMM d')}
                            </p>
                            <div className="flex items-center justify-between gap-4">
                              <span style={{ color: chartColors.newDev }}>New Dev</span>
                              <span className="font-mono font-semibold" style={{ color: chartColors.tooltipText }}>{d.new_dev}</span>
                            </div>
                            <div className="flex items-center justify-between gap-4">
                              <span style={{ color: chartColors.updates }}>Updates</span>
                              <span className="font-mono font-semibold" style={{ color: chartColors.tooltipText }}>{d.updates}</span>
                            </div>
                            <div className="flex items-center justify-between gap-4 border-t pt-1" style={{ borderColor: chartColors.tooltipBorder }}>
                              <span className="font-bold" style={{ color: chartColors.tooltipText }}>Total</span>
                              <span className="font-mono font-bold" style={{ color: chartColors.tooltipText }}>{d.total}</span>
                            </div>
                          </div>
                        );
                      }}
                    />
                    <Area type="monotone" dataKey="total" stroke={chartColors.total} strokeWidth={2} fill="url(#overviewTotalGrad)" />
                    <Area type="monotone" dataKey="new_dev" stroke={chartColors.newDev} strokeWidth={2} fill="url(#overviewNewDevGrad)" />
                    <Area type="monotone" dataKey="updates" stroke={chartColors.updates} strokeWidth={2} fill="url(#overviewUpdatesGrad)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="xl:col-span-5 bg-card border-border rounded-3xl shadow-xs overflow-hidden">
          <CardHeader className="px-6 py-5 border-b border-border flex flex-row items-center justify-between gap-2">
            <div>
              <CardTitle className="text-lg font-bold text-foreground">
                {barData.isToday ? "Today's Output" : '30-Day Leaders'}
              </CardTitle>
              <p className="text-xs text-muted-foreground mt-0.5">
                {barData.isToday ? 'Cases logged today per member' : 'No logs today — showing 30-day share'}
              </p>
            </div>
            <Badge variant="outline" className="rounded-full text-[11px] font-mono">
              {barData.isToday ? `${todayTotals.total} today` : `${monthTotals.total} total`}
            </Badge>
          </CardHeader>
          <CardContent className="p-6 pt-4">
            {loadingStatuses ? (
              <Skeleton className="h-64 w-full rounded-xl" />
            ) : barData.items.length === 0 ? (
              <div className="h-64 flex items-center justify-center text-sm text-muted-foreground">
                No case data recorded yet.
              </div>
            ) : (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={barData.items} margin={{ top: 10, right: 4, left: -24, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} vertical={false} />
                    <XAxis
                      dataKey="name"
                      tick={{ fontSize: 11, fill: chartColors.axisMuted }}
                      tickLine={false}
                      axisLine={false}
                    />
                    <YAxis tick={{ fontSize: 11, fill: chartColors.axisMuted }} tickLine={false} axisLine={false} />
                    <Tooltip
                      content={({ active, payload }) => {
                        if (!active || !payload?.length) return null;
                        const d = payload[0].payload;
                        return (
                          <div
                            className="rounded-xl border px-3 py-2 shadow-lg text-xs space-y-1"
                            style={{ backgroundColor: chartColors.tooltipBg, borderColor: chartColors.tooltipBorder }}
                          >
                            <p className="font-semibold" style={{ color: chartColors.tooltipText }}>{d.name}</p>
                            <p style={{ color: chartColors.newDev }}>New Dev: {d.new_dev}</p>
                            <p style={{ color: chartColors.updates }}>Updates: {d.updates}</p>
                          </div>
                        );
                      }}
                    />
                    <Bar dataKey="new_dev" stackId="a" fill={chartColors.newDev} maxBarSize={32} radius={[0, 0, 0, 0]} />
                    <Bar dataKey="updates" stackId="a" fill={chartColors.updates} maxBarSize={32} radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>
        {/* Bento Row 4: Asymmetric Operations & Team (5 / 7 cols) */}
        <Card className="xl:col-span-5 bg-card border-border rounded-3xl shadow-xs flex flex-col overflow-hidden">
          <CardHeader className="px-6 pt-6 pb-3 flex flex-row items-center justify-between gap-2">
            <CardTitle className="text-lg font-bold text-foreground">Upcoming Leaves</CardTitle>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => navigate('/leaves')}
              className="h-7 rounded-full border-border text-[11px] font-medium gap-1 px-2.5"
            >
              View all <ArrowUpRight className="h-3 w-3" />
            </Button>
          </CardHeader>
          <CardContent className="px-5 pb-5 space-y-3 flex-1">
            {onLeaveToday.length > 0 && (
              <div className="rounded-2xl bg-amber-500/15 border border-amber-500/35 p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-foreground">Out Today</span>
                  <span className="rounded-full bg-card/85 px-2 py-0.5 text-[10px] font-semibold text-foreground">
                    {onLeaveToday.length} away
                  </span>
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  {onLeaveToday
                    .map((l) => `${(l.profiles?.full_name || 'Member').split(' ')[0]} (${l.type})`)
                    .join(' · ')}
                </p>
              </div>
            )}

            {upcomingLeaves.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
                No upcoming leaves scheduled in the next 45 days.
              </div>
            ) : (
              upcomingLeaves.map((leave) => {
                const name = leave.profiles?.full_name || 'Team Member';
                const visual = getLeaveVisual(leave.type);
                return (
                  <div
                    key={leave.id}
                    className="rounded-2xl bg-secondary/45 border border-border/70 p-3.5 hover:border-accent/40 transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-foreground truncate">{name}</p>
                      <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-card border border-border text-muted-foreground shrink-0">
                        <span className={cn('h-1.5 w-1.5 rounded-full', visual.dotClass)} />
                        {leave.type}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 mt-2 text-[11px] text-muted-foreground">
                      <CalendarIcon className="h-3 w-3 shrink-0" />
                      <span>
                        {format(parseISO(leave.start_date), 'MMM d')}
                        {leave.end_date !== leave.start_date && ` – ${format(parseISO(leave.end_date), 'MMM d')}`}
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>

        {/* Column 2: Top Contributors (compact ranked leaderboard filling height cleanly) */}
        <Card className="xl:col-span-7 bg-card border-border rounded-3xl shadow-xs flex flex-col overflow-hidden">
          <CardHeader className="px-6 pt-6 pb-3 flex flex-row items-center justify-between gap-2">
            <CardTitle className="text-lg font-bold text-foreground">Top Contributors</CardTitle>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => navigate('/leaderboard')}
              className="h-7 rounded-full border-border text-[11px] font-medium gap-1 px-2.5"
            >
              View all <ArrowUpRight className="h-3 w-3" />
            </Button>
          </CardHeader>
          <CardContent className="px-5 pb-5 flex-1 flex flex-col">
            {loadingStatuses ? (
              <div className="space-y-3 flex-1">
                {[0, 1, 2, 3, 4].map((idx) => (
                  <Skeleton key={idx} className="h-16 rounded-2xl" />
                ))}
              </div>
            ) : topContributors.length === 0 ? (
              <div className="flex-1 min-h-[200px] flex items-center justify-center rounded-2xl border border-dashed border-border text-xs text-muted-foreground">
                No contributions recorded in the last 30 days.
              </div>
            ) : (
              <div className="flex flex-col gap-2.5 flex-1 justify-between">
                {topContributors.map((member, index) => {
                  const maxTotal = Math.max(topContributors[0]?.total || 1, 1);
                  const pct = Math.max(6, Math.round((member.total / maxTotal) * 100));
                  return (
                    <div
                      key={member.id}
                      className="rounded-2xl bg-secondary/45 border border-border/70 px-3.5 py-3 flex items-center gap-3 hover:border-accent/40 transition-colors"
                    >
                      <span
                        className={cn(
                          'w-6 text-center font-mono text-xs font-bold shrink-0',
                          index === 0 ? 'text-accent' : 'text-muted-foreground',
                        )}
                      >
                        #{index + 1}
                      </span>

                      <div className="h-9 w-9 rounded-full bg-primary/10 border border-border overflow-hidden flex items-center justify-center shrink-0">
                        {member.avatar ? (
                          <img src={member.avatar} alt={member.fullName} className="h-full w-full object-cover" />
                        ) : (
                          <span className="text-xs font-bold text-foreground">{getInitials(member.fullName)}</span>
                        )}
                      </div>

                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-sm font-semibold text-foreground truncate">{member.fullName}</p>
                          <span className="inline-flex items-center gap-1 rounded-full bg-card border border-border px-2 py-0.5 text-[11px] font-mono font-semibold text-foreground shrink-0">
                            <CheckCircle2 className="h-3 w-3 text-accent" />
                            {member.total}
                          </span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-border/60 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-accent transition-all duration-500"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <p className="text-[11px] text-muted-foreground">
                          {member.new_dev} New Dev · {member.updates} Updates · {member.days} active days
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Bento Row 5: Dedicated Upcoming Holidays Section (12 cols) */}
        <Card className="xl:col-span-12 bg-card border-border rounded-3xl shadow-xs overflow-hidden">
          <CardHeader className="px-6 py-4 border-b border-border flex flex-row items-center justify-between gap-2">
            <div>
              <CardTitle className="text-base font-bold text-foreground">Upcoming Holidays</CardTitle>
              <p className="text-xs text-muted-foreground mt-0.5">
                Official company holidays over the next 6 months
              </p>
            </div>
            <Badge variant="outline" className="rounded-full text-[11px] font-mono">
              {upcomingHolidays.length} scheduled
            </Badge>
          </CardHeader>
          <CardContent className="p-5">
            {upcomingHolidays.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
                No upcoming holidays scheduled in the next 6 months.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {upcomingHolidays.map((holiday) => {
                  const holidayDate = parseISO(holiday.date);
                  const daysAway = differenceInCalendarDays(holidayDate, today);
                  const relativeLabel =
                    daysAway === 0 ? 'Today' : daysAway === 1 ? 'Tomorrow' : `In ${daysAway}d`;
                  return (
                    <div
                      key={holiday.date}
                      className="rounded-2xl border border-border/80 bg-secondary/40 hover:border-emerald-500/40 p-4 flex items-center gap-3.5 transition-colors"
                    >
                      <div className="h-12 w-12 rounded-2xl bg-emerald-500/15 border border-emerald-500/25 flex flex-col items-center justify-center shrink-0">
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-300 leading-none">
                          {format(holidayDate, 'MMM')}
                        </span>
                        <span className="text-base font-bold font-mono text-foreground leading-tight mt-0.5">
                          {format(holidayDate, 'd')}
                        </span>
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-foreground truncate">{holiday.description}</p>
                        <p className="text-[11px] text-muted-foreground mt-0.5">
                          {format(holidayDate, 'EEEE, yyyy')}
                        </p>
                      </div>
                      <span className="rounded-full bg-card border border-border px-2.5 py-0.5 text-[10px] font-semibold text-emerald-600 dark:text-emerald-300 shrink-0">
                        {relativeLabel}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Bento Row 6: Ecosystem & Integrations Health (12 cols) */}
        <Card className="xl:col-span-12 bg-card border-border rounded-3xl shadow-xs overflow-hidden">
          <CardHeader className="px-6 py-4 border-b border-border flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <CardTitle className="text-base font-bold text-foreground">Ecosystem &amp; Integrations</CardTitle>
              <p className="text-xs text-muted-foreground mt-0.5">
                Core infrastructure powering hosting, database, reporting automation, and email delivery
              </p>
            </div>
            <span className="inline-flex items-center gap-2 self-start sm:self-auto rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-300">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
              </span>
              {loadingProfiles || loadingLeaves || loadingStatuses ? 'Syncing services' : 'All systems operational'}
            </span>
          </CardHeader>
          <CardContent className="p-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              {[
                {
                  name: 'Hostinger',
                  role: 'Domain & DNS Routing',
                  status: 'Connected',
                  icon: SiHostinger,
                  iconClass: 'text-violet-500',
                },
                {
                  name: 'Vercel',
                  role: 'Frontend Hosting & CDN',
                  status: 'Active',
                  icon: SiVercel,
                  iconClass: 'text-foreground',
                },
                {
                  name: 'Supabase',
                  role: 'Auth, Database & APIs',
                  status: loadingProfiles || loadingLeaves || loadingStatuses ? 'Syncing' : 'Live',
                  icon: SiSupabase,
                  iconClass: 'text-emerald-500',
                },
                {
                  name: 'n8n',
                  role: 'Reporting Automation',
                  status: 'Active',
                  icon: SiN8N,
                  iconClass: 'text-rose-500',
                },
                {
                  name: 'Resend',
                  role: 'Transactional Email',
                  status: 'Ready',
                  icon: SiResend,
                  iconClass: 'text-foreground',
                },
              ].map((service, index, arr) => {
                const Icon = service.icon;
                return (
                  <div
                    key={service.name}
                    className="relative rounded-2xl border border-border/80 bg-secondary/40 hover:bg-secondary/70 hover:border-accent/40 p-4 transition-colors flex flex-col justify-between gap-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="h-9 w-9 rounded-xl bg-card border border-border flex items-center justify-center shrink-0">
                        <Icon className={cn('h-4 w-4', service.iconClass)} />
                      </div>
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-card border border-border px-2 py-0.5 text-[10px] font-semibold text-emerald-600 dark:text-emerald-300">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                        {service.status}
                      </span>
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-foreground leading-tight">{service.name}</p>
                      <p className="text-[11px] text-muted-foreground mt-0.5 truncate">{service.role}</p>
                    </div>
                    {index < arr.length - 1 && (
                      <ChevronRight
                        aria-hidden="true"
                        className="hidden lg:block absolute -right-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground/50 bg-card rounded-full border border-border z-10"
                      />
                    )}
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
