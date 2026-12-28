// src/pages/DailyStatus.tsx → FINAL PRODUCTION VERSION (Optional Submission)
import { useState, useEffect, useRef, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { renderToStaticMarkup } from "react-dom/server";
import { Skeleton } from '@/components/ui/skeleton';
import { CalendarWithDots } from '@/components/ui/custom-calendar';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell, PieChart, Pie, Legend, LineChart, Line, AreaChart, Area, RadialBarChart, RadialBar } from 'recharts';
import { Download, FileSpreadsheet, Image, Share2, Plus, Trash2, Mail, TrendingUp, FileDown, Sparkles, TentTree } from 'lucide-react';
import { SiChinaeasternairlines } from "react-icons/si";
import { useUserRole } from '@/hooks/useUserRole';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/lib/auth';
import { useTheme, getChartPalette } from '@/lib/theme';
import { GiAvoidance } from "react-icons/gi";

import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog"
import { Loader2 } from 'lucide-react';
import { format, parseISO, isValid, addDays, isSameDay, startOfDay, isBefore, isAfter, eachDayOfInterval } from 'date-fns';
import { useSearchParams } from 'react-router-dom';
import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';
import * as XLSX from 'xlsx';
import { useToast } from '@/hooks/use-toast';
import { useTitle } from '@/hooks/use-title';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { cn } from '@/lib/utils';

interface TaskStatus {
    id: string;
    user_id: string;
    date: string;
    new_dev: string[];
    updates: string[];
    profiles?: { full_name: string };
}

interface DayStats {
    total: number;
    new_dev: number;
    updates: number;
}

interface Leave {
    id: string;
    user_id: string;
    start_date: string;
    end_date: string;
    type: string;
    profiles?: { full_name: string };
}

interface UpcomingHoliday {
    date: string;
    description: string;
}

const UPCOMING_HORIZON_DAYS = 30;

const svg = renderToStaticMarkup(
    <SiChinaeasternairlines
        style={{
            width: 224,
            height: 224,
            color: "#C5A880",
            opacity: 0.09,
        }}
    />
);


const formatScheduleDay = (dateStr: string) => format(parseISO(dateStr), 'EEE');

const formatScheduleDayNumber = (dateStr: string) => format(parseISO(dateStr), 'd');

const formatScheduleMonth = (dateStr: string) => format(parseISO(dateStr), 'MMM');

type ScheduleTimelineEvent =
    | { kind: 'holiday'; id: string; description: string }
    | { kind: 'leave'; id: string; leave: Leave; isActive: boolean };

interface ScheduleTimelineGroup {
    date: string;
    events: ScheduleTimelineEvent[];
}

const getRelativeScheduleLabel = (dateStr: string) => {
    const date = startOfDay(parseISO(dateStr));
    const today = startOfDay(new Date());
    if (isSameDay(date, today)) return 'Today';
    if (isSameDay(date, addDays(today, 1))) return 'Tomorrow';
    return null;
};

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

const isMemberActiveOnDate = (
    member: { id: string; created_at?: string | null },
    targetDateStr: string,
    reportedUserIds?: Set<string>
): boolean => {
    if (reportedUserIds && reportedUserIds.has(member.id)) return true;
    if (!member.created_at) return true;
    try {
        const parsed = parseISO(member.created_at);
        if (!isValid(parsed)) return true;
        const memberJoinDateStr = format(parsed, 'yyyy-MM-dd');
        return memberJoinDateStr <= targetDateStr;
    } catch {
        return true;
    }
};

const DailyStatus = () => {
    const [searchParams] = useSearchParams();
    const { user } = useAuth();
    const { theme } = useTheme();
    const chartColors = useMemo(() => getChartPalette(theme), [theme]);
    const { isSuperUser, role, isOwner, isManager } = useUserRole();
    const exportRef = useRef<HTMLDivElement>(null);
    const queryClient = useQueryClient();

    const [selectedDate, setSelectedDate] = useState<Date>(new Date());
    const [viewDate, setViewDate] = useState<Date>(new Date());

    // Form state — always present
    const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
    const [newDevText, setNewDevText] = useState<string>('');
    const [updateText, setUpdateText] = useState<string>('');
    const [saving, setSaving] = useState(false);
    const [trendRange, setTrendRange] = useState<'week' | 'month'>('week');
    const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
    const [statusToDelete, setStatusToDelete] = useState<string | null>(null);
    const [actionLoading, setActionLoading] = useState(false);
    const { toast } = useToast();

    useTitle(`Logs - ${format(selectedDate, 'EEEE do, yyyy')}`);

    useEffect(() => {
        const dateParam = searchParams.get('date');
        if (dateParam) {
            const parsed = parseISO(dateParam);
            if (isValid(parsed)) {
                setSelectedDate(parsed);
                setViewDate(parsed);
            }
        }
    }, [searchParams]);

    useEffect(() => {
        if (user && !selectedUserId) {
            setSelectedUserId(user.id);
        }
    }, [user, selectedUserId]);

    const dateStr = format(selectedDate, 'yyyy-MM-dd');
    const todayStr = format(new Date(), 'yyyy-MM-dd');
    const upcomingHorizonStr = format(addDays(new Date(), UPCOMING_HORIZON_DAYS), 'yyyy-MM-dd');

    const EXCLUDED_EMAILS = useMemo(() => [
        'rohit@apex.com',
        'pankaj@apex.com',
        'tschellenberg@spscommerce.com',
        'amit.gilda@bristlecone.com',
        'pankaj.patil@bristlecone.com',
        'aditya.sanjay.dahe@bristlecone.com',
        'anil.panigrahi@bristlecone.com',
        'pratyush.yadav@bristlecone.com'
    ].map(e => e.toLowerCase()), []);

    // Fetch task statuses with TanStack Query
    const { data: taskStatuses = [], isLoading: loadingTable } = useQuery({
        queryKey: ['daily_task_status', dateStr],
        queryFn: async () => {
            const { data } = await supabase
                .from('daily_task_status')
                .select('*, profiles(full_name)')
                .eq('date', dateStr)
                .order('created_at', { ascending: false });
            return data as TaskStatus[];
        },
    });

    // Fetch month stats with TanStack Query
    const { data: monthStats = {}, isLoading: loadingChart } = useQuery({
        queryKey: ['month_stats', viewDate.getFullYear(), viewDate.getMonth()],
        queryFn: async () => {
            // Fetch data from 30 days before the current month to ensure trend charts have previous month's data
            const start = new Date(viewDate.getFullYear(), viewDate.getMonth(), 1);
            start.setDate(start.getDate() - 30);
            const end = new Date(viewDate.getFullYear(), viewDate.getMonth() + 1, 0);

            const { data } = await supabase
                .from('daily_task_status')
                .select('date, user_id, new_dev, updates, profiles(email)')
                .gte('date', format(start, 'yyyy-MM-dd'))
                .lte('date', format(end, 'yyyy-MM-dd'));

            const stats: Record<string, DayStats> = {};
            data?.forEach(item => {
                // Skip if the user is in the excluded list
                const email = (item.profiles as any)?.email?.toLowerCase();
                if (email && EXCLUDED_EMAILS.includes(email)) return;

                if (!stats[item.date]) stats[item.date] = { total: 0, new_dev: 0, updates: 0 };
                const newDev = item.new_dev?.filter(isValidCase).length || 0;
                const updates = item.updates?.filter(isValidCase).length || 0;
                stats[item.date].new_dev += newDev;
                stats[item.date].updates += updates;
                stats[item.date].total += newDev + updates;
            });
            return stats;
        },
    });

    // Fetch profiles
    const { data: allProfiles = [], isLoading: loadingProfiles } = useQuery({
        queryKey: ['profiles'],
        queryFn: async () => {
            const { data } = await supabase.from('profiles').select('id, full_name, email, created_at').order('full_name');
            return data || [];
        }
    });

    // Memoized filtered task statuses to use everywhere instead of raw taskStatuses
    const filteredTaskStatuses = useMemo(() => {
        const excludedIds = new Set(
            allProfiles
                .filter(p => EXCLUDED_EMAILS.includes(p.email?.toLowerCase() || ''))
                .map(p => p.id)
        );
        return taskStatuses.filter(status => !excludedIds.has(status.user_id));
    }, [taskStatuses, allProfiles, EXCLUDED_EMAILS]);

    // Fetch leaves for selected date
    const { data: leavesForDate = [] } = useQuery({
        queryKey: ['team_leaves', dateStr],
        queryFn: async () => {
            const { data, error } = await supabase
                .from('team_leaves')
                .select('id, user_id, start_date, end_date, type')
                .lte('start_date', dateStr)
                .gte('end_date', dateStr);

            if (error) throw error;
            return data as Leave[];
        },
    });

    // Fetch upcoming leaves and holidays for quick overview
    const { data: upcomingLeaves = [], isLoading: loadingUpcomingLeaves } = useQuery({
        queryKey: ['team_leaves_upcoming', todayStr],
        queryFn: async () => {
            const { data, error } = await supabase
                .from('team_leaves')
                .select('id, user_id, start_date, end_date, type, profiles(full_name)')
                .gte('end_date', todayStr)
                .lte('start_date', upcomingHorizonStr)
                .order('start_date', { ascending: true });

            if (error) throw error;
            return data as any[];
        },
    });

    const { data: upcomingHolidays = [], isLoading: loadingUpcomingHolidays } = useQuery({
        queryKey: ['holidays_upcoming', todayStr],
        queryFn: async () => {
            const { data, error } = await supabase
                .from('holidays' as any)
                .select('date, description')
                .gte('date', todayStr)
                .lte('date', upcomingHorizonStr)
                .order('date', { ascending: true });

            if (error) throw error;
            return (data || []) as unknown as UpcomingHoliday[];
        },
    });

    const filteredUpcomingLeaves = useMemo(() => {
        const excludedIds = new Set(
            allProfiles
                .filter(p => EXCLUDED_EMAILS.includes(p.email?.toLowerCase() || ''))
                .map(p => p.id)
        );
        return upcomingLeaves.filter(leave => !excludedIds.has(leave.user_id));
    }, [upcomingLeaves, allProfiles, EXCLUDED_EMAILS]);

    const hasUpcomingSchedule = filteredUpcomingLeaves.length > 0 || upcomingHolidays.length > 0;

    const scheduleTimeline = useMemo((): ScheduleTimelineGroup[] => {
        const groups = new Map<string, ScheduleTimelineEvent[]>();
        const today = startOfDay(new Date());
        const horizonEnd = startOfDay(parseISO(upcomingHorizonStr));

        const addEvent = (date: string, event: ScheduleTimelineEvent) => {
            if (!groups.has(date)) groups.set(date, []);
            groups.get(date)!.push(event);
        };

        upcomingHolidays.forEach((holiday) => {
            addEvent(holiday.date, {
                kind: 'holiday',
                id: `holiday-${holiday.date}`,
                description: holiday.description,
            });
        });

        filteredUpcomingLeaves.forEach((leave) => {
            const leaveStart = startOfDay(parseISO(leave.start_date));
            const leaveEnd = startOfDay(parseISO(leave.end_date));
            const isActive = !isBefore(today, leaveStart) && !isAfter(today, leaveEnd);

            const effectiveStart = isBefore(leaveStart, today) ? today : leaveStart;
            const effectiveEnd = isAfter(leaveEnd, horizonEnd) ? horizonEnd : leaveEnd;

            if (isAfter(effectiveStart, effectiveEnd)) return;

            eachDayOfInterval({ start: effectiveStart, end: effectiveEnd }).forEach((day) => {
                const dateKey = format(day, 'yyyy-MM-dd');
                addEvent(dateKey, {
                    kind: 'leave',
                    id: `${leave.id}-${dateKey}`,
                    leave,
                    isActive,
                });
            });
        });

        return Array.from(groups.entries())
            .sort(([a], [b]) => a.localeCompare(b))
            .map(([date, events]) => ({ date, events }));
    }, [upcomingHolidays, filteredUpcomingLeaves, upcomingHorizonStr]);

    const leaveTypeByUserId = useMemo(() => {
        const map: Record<string, string> = {};
        leavesForDate.forEach(leave => {
            map[leave.user_id] = leave.type;
        });
        return map;
    }, [leavesForDate]);

    // Fetch holidays
    const { data: holidays = {} } = useQuery({
        queryKey: ['holidays', viewDate.getFullYear(), viewDate.getMonth()],
        queryFn: async () => {
            const start = new Date(viewDate.getFullYear(), viewDate.getMonth(), 1);
            const end = new Date(viewDate.getFullYear(), viewDate.getMonth() + 1, 0);
            const { data } = await supabase
                .from('holidays' as any)
                .select('date, description')
                .gte('date', format(start, 'yyyy-MM-dd'))
                .lte('date', format(end, 'yyyy-MM-dd'));

            const map: Record<string, string> = {};
            data?.forEach((h: any) => map[h.date] = h.description);
            return map;
        }
    });

    const isWeekend = selectedDate.getDay() === 0 || selectedDate.getDay() === 6;
    const isHoliday = !!holidays[dateStr];
    const isOffDay = isHoliday || isWeekend;

    const toggleHoliday = async () => {
        const dStr = format(selectedDate, 'yyyy-MM-dd');
        const isHoliday = !!holidays[dStr];

        if (isHoliday) {
            const { error } = await supabase.from('holidays' as any).delete().eq('date', dStr);
            if (!error) toast({ title: "Holiday removed" });
        } else {
            const { error } = await supabase.from('holidays' as any).insert({ date: dStr, description: 'Holiday' });
            if (!error) toast({ title: "Marked as Holiday" });
        }
        queryClient.invalidateQueries({ queryKey: ['holidays'] });
    };

    const dayStats = useMemo(() => {
        if (filteredTaskStatuses.length > 0) {
            let newDevCount = 0;
            let updatesCount = 0;
            filteredTaskStatuses.forEach(s => {
                newDevCount += (s.new_dev || []).filter(isValidCase).length;
                updatesCount += (s.updates || []).filter(isValidCase).length;
            });
            return {
                total: newDevCount + updatesCount,
                new_dev: newDevCount,
                updates: updatesCount
            };
        }
        return monthStats[dateStr] || { total: 0, new_dev: 0, updates: 0 };
    }, [filteredTaskStatuses, monthStats, dateStr]);
    const chartData = [{ name: format(selectedDate, 'MMM do, yyyy'), new_dev: dayStats.new_dev, updates: dayStats.updates, total: dayStats.total }];

    const individualData = useMemo(() => {
        return filteredTaskStatuses
            .map(status => {
                const newDev = (status.new_dev || []).filter(isValidCase).length;
                const updates = (status.updates || []).filter(isValidCase).length;
                const total = newDev + updates;
                const isLeave = [...(status.new_dev || []), ...(status.updates || [])]
                    .some(l => l.toLowerCase().includes('leave'));

                return {
                    name: (status.profiles?.full_name || 'Anonymous').split(' ')[0], // Use first name for chart
                    fullName: status.profiles?.full_name || 'Anonymous',
                    new_dev: newDev,
                    updates: updates,
                    total: total,
                    isLeave
                };
            })
            .filter(d => !d.isLeave) // Do not show members who are on leave
            .sort((a, b) => b.total - a.total);
    }, [filteredTaskStatuses]);

    const distributionData = useMemo(() => [
        { name: 'NEW DEV', value: dayStats.new_dev, color: chartColors.newDev },
        { name: 'UPDATES', value: dayStats.updates, color: chartColors.updates }
    ].filter(d => d.value > 0), [dayStats, chartColors]);

    const memberContributionData = useMemo(() => {
        return filteredTaskStatuses
            .map(status => {
                const newDev = (status.new_dev || []).filter(isValidCase).length;
                const updates = (status.updates || []).filter(isValidCase).length;
                const isLeave = [...(status.new_dev || []), ...(status.updates || [])]
                    .some(l => l.toLowerCase().includes('leave'));

                return {
                    name: (status.profiles?.full_name || 'Anonymous').split(' ')[0],
                    fullName: status.profiles?.full_name || 'Anonymous',
                    value: newDev + updates,
                    isLeave
                };
            })
            .filter(d => !d.isLeave && d.value > 0)
            .sort((a, b) => b.value - a.value);
    }, [filteredTaskStatuses]);

    const CHART_COLORS = chartColors.series;

    const trendChartData = useMemo(() => {
        const dataArr = [];
        const numDays = trendRange === 'week' ? 7 : 30;

        for (let i = numDays - 1; i >= 0; i--) {
            const d = new Date(selectedDate);
            d.setDate(d.getDate() - i);
            const dStr = format(d, 'yyyy-MM-dd');
            const stats = monthStats[dStr] || { total: 0, new_dev: 0, updates: 0 };
            const isWeekend = d.getDay() === 0 || d.getDay() === 6;
            dataArr.push({
                date: dStr,
                displayDate: format(d, trendRange === 'week' ? 'EEE' : 'MMM dd'),
                new_dev: stats.new_dev,
                updates: stats.updates,
                total: stats.total,
                isWeekend
            });
        }
        return dataArr;
    }, [monthStats, selectedDate, trendRange]);

    const presenceStats = useMemo(() => {
        const reportedUserIds = new Set(filteredTaskStatuses.map(s => s.user_id));
        const filteredTeam = allProfiles
            .filter(p => !EXCLUDED_EMAILS.includes(p.email?.toLowerCase() || ''))
            .filter(p => isMemberActiveOnDate(p, dateStr, reportedUserIds));

        const onLeave = filteredTaskStatuses.filter(status =>
            [...(status.new_dev || []), ...(status.updates || [])]
                .some(l => l.toLowerCase().includes('leave'))
        ).length;

        const totalReported = filteredTaskStatuses.length;
        const working = totalReported - onLeave;

        return {
            totalTeam: filteredTeam.length,
            totalReported,
            working,
            onLeave
        };
    }, [filteredTaskStatuses, allProfiles, EXCLUDED_EMAILS, dateStr]);

    const userEntry = taskStatuses.find(s => s.user_id === (selectedUserId || user?.id));

    const separatedStatuses = useMemo(() => {
        const active = [];
        const onLeave = [];

        filteredTaskStatuses.forEach(status => {
            const isLeave = [...(status.new_dev || []), ...(status.updates || [])]
                .some(l => l.toLowerCase().includes('leave'));
            if (isLeave) onLeave.push(status);
            else active.push(status);
        });

        return { active, onLeave };
    }, [filteredTaskStatuses]);

    const unreportedUsers = useMemo(() => {
        const reportedUserIds = new Set(filteredTaskStatuses.map(s => s.user_id));
        return allProfiles
            .filter(p => !EXCLUDED_EMAILS.includes(p.email?.toLowerCase() || ''))
            .filter(p => !reportedUserIds.has(p.id))
            .filter(p => isMemberActiveOnDate(p, dateStr))
            .sort((a, b) => (a.full_name || '').localeCompare(b.full_name || ''));
    }, [allProfiles, filteredTaskStatuses, EXCLUDED_EMAILS, dateStr]);


    // Sync form with user's current entry
    useEffect(() => {
        const extractCasesFromLinks = (links: string[]) => {
            return links.map(link => {
                if (link.includes('atlassian.spscommerce.com/browse/FIBQ-')) {
                    return link.split('FIBQ-')[1];
                }
                return link;
            }).join(', ');
        };

        if (userEntry) {
            setNewDevText(extractCasesFromLinks(userEntry.new_dev || []));
            setUpdateText(extractCasesFromLinks(userEntry.updates || []));
        } else {
            setNewDevText('');
            setUpdateText('');
        }
    }, [userEntry, selectedUserId]);

    const handleSave = async () => {
        const targetUserId = selectedUserId || user?.id;
        if (!targetUserId) return;

        const processInputToLinks = (text: string) => {
            return text.split(/[,\n\r]+/).map(item => item.trim()).filter(Boolean).map(item => {
                const lowerItem = item.toLowerCase();
                if (lowerItem === 'leave' || lowerItem === 'na' || lowerItem === 'n/a' || lowerItem.includes('exercise')) {
                    return item;
                }
                if (item.includes('atlassian.spscommerce.com/browse/')) {
                    return item;
                }
                const caseNumber = item.replace(/^FIBQ-/i, '');
                return `https://atlassian.spscommerce.com/browse/FIBQ-${caseNumber}`;
            });
        };

        const filteredNew = processInputToLinks(newDevText);
        const filteredUpd = processInputToLinks(updateText);

        setSaving(true);
        const formatted = format(selectedDate, 'yyyy-MM-dd');

        if (userEntry) {
            // Update existing
            const { error } = await supabase
                .from('daily_task_status')
                .update({ new_dev: filteredNew, updates: filteredUpd })
                .eq('id', userEntry.id);

            if (error) toast({ title: 'Update failed' });
            else toast({ title: 'Updated successfully!' });
        } else {
            // Insert new (even if both arrays are empty)
            const { error } = await supabase.from('daily_task_status').insert({
                user_id: targetUserId,
                date: formatted,
                new_dev: filteredNew,
                updates: filteredUpd,
            });

            if (error) toast({ title: 'Save failed' });
            else toast({ title: 'Saved successfully!' });
        }

        // Invalidate queries to refresh data
        queryClient.invalidateQueries({ queryKey: ['daily_task_status', dateStr] });
        queryClient.invalidateQueries({ queryKey: ['daily_task_status', dateStr] });
        queryClient.invalidateQueries({ queryKey: ['month_stats', viewDate.getFullYear(), viewDate.getMonth()] });
        setSaving(false);
    };

    const handleDeleteStatus = (statusId: string) => {
        setStatusToDelete(statusId);
        setIsDeleteDialogOpen(true);
    };

    const confirmDelete = async () => {
        if (!statusToDelete) return;

        setActionLoading(true);
        const { error } = await supabase
            .from('daily_task_status')
            .delete()
            .eq('id', statusToDelete);

        if (error) {
            toast({ title: 'Delete failed', variant: 'destructive' });
        } else {
            toast({ title: 'Status deleted' });
            queryClient.invalidateQueries({ queryKey: ['daily_task_status', dateStr] });
            queryClient.invalidateQueries({ queryKey: ['month_stats', viewDate.getFullYear(), viewDate.getMonth()] });
        }
        setActionLoading(false);
        setIsDeleteDialogOpen(false);
        setStatusToDelete(null);
    };

    // Export functions — hide form completely
    const exportToPDF = async () => {
        if (!exportRef.current) return;
        const canvas = await html2canvas(exportRef.current, {
            scale: 2,
            useCORS: true,
            backgroundColor: '#f1f4f9', // Matches HSL(220 33% 96%)
            onclone: (doc) => {
                const element = doc.querySelector('[ref="exportRef"]') as HTMLElement;
                if (element) {
                    element.style.padding = '40px';
                    element.style.background = '#f1f4f9';
                }

                // Remove everything with data-export-hide
                doc.querySelectorAll('[data-export-hide]').forEach(el => el.remove());

                // Fix header visibility (remove gradients/transparency)
                const header = doc.querySelector('h1');
                if (header) {
                    header.style.color = '#000000';
                    header.style.webkitTextFillColor = '#000000';
                    header.style.background = 'none';
                    header.style.backgroundImage = 'none';
                }

                // Fix glass cards for export (remove blur/transparency)
                doc.querySelectorAll('.glass-card').forEach((card: any) => {
                    card.style.background = '#ffffff';
                    card.style.backdropFilter = 'none';
                    card.style.border = '1px solid #e2e8f0';
                });

                // Ensure table visibility
                doc.querySelectorAll('table').forEach((table: any) => {
                    table.style.background = '#ffffff';
                });

                // Add WASP branding
                // const brandingEl = doc.createElement('div');
                // brandingEl.innerHTML = `
                //     <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 30px; border-bottom: 2px solid #e2e8f0; padding-bottom: 10px;">
                //         <p style="font-size: 12px; color: #1e293b; font-weight: 800; letter-spacing: 0.1em; margin: 0;">GENERATED ON WASP</p>
                //         <p style="font-size: 12px; color: #1e293b; font-weight: 800; margin: 0;">${format(new Date(), 'PPPP, p')}</p>
                //     </div>
                // `;
                // doc.querySelector('.space-y-12')?.prepend(brandingEl);
            }
        });
        const imgData = canvas.toDataURL('image/png');
        const pdf = new jsPDF('p', 'mm', 'a4');
        const pageWidth = pdf.internal.pageSize.getWidth();
        const pageHeight = pdf.internal.pageSize.getHeight();

        // Background - Matching app theme
        pdf.setFillColor(241, 244, 249);
        pdf.rect(0, 0, pageWidth, pageHeight, 'F');

        // Content calculation (full width)
        const pdfWidth = pageWidth;
        const pdfHeight = (canvas.height * pdfWidth) / canvas.width;
        let heightLeft = pdfHeight;
        let position = 0;
        let pageNum = 1;

        // Add first page
        pdf.addImage(imgData, 'PNG', 0, position, pdfWidth, pdfHeight);
        heightLeft -= pageHeight;

        // Add more pages if needed
        while (heightLeft > 0) {
            position = heightLeft - pdfHeight;
            pdf.addPage();
            // Fill background for new page
            pdf.setFillColor(241, 244, 249);
            pdf.rect(0, 0, pageWidth, pageHeight, 'F');

            pdf.addImage(imgData, 'PNG', 0, position, pdfWidth, pdfHeight);
            heightLeft -= pageHeight;
            pageNum++;
        }

        // FOOTER: WASP Branding
        const brandText = 'WASP';
        const brandSub = 'INTELLIGENCE';

        // Capture logo specifically for footer
        const logoEl = exportRef.current.querySelector('#wasp-logo-export') as HTMLElement;
        let logoDataUrl = null;
        if (logoEl) {
            const logoCanvas = await html2canvas(logoEl, { scale: 3, backgroundColor: null });
            logoDataUrl = logoCanvas.toDataURL('image/png');
        }

        const totalPages = pdf.getNumberOfPages();
        for (let i = 1; i <= totalPages; i++) {
            pdf.setPage(i);
            const footerY = pageHeight - 10;

            // Draw Logo if available
            if (logoDataUrl) {
                const logoSize = 6;
                pdf.addImage(logoDataUrl, 'PNG', (pageWidth / 2) - 14, footerY - 5, logoSize, logoSize);
            }

            // Draw Brand Text
            pdf.setFontSize(8);
            pdf.setFont('helvetica', 'bold');
            pdf.setTextColor(30, 41, 59); // Slate-800
            pdf.text(brandText, (pageWidth / 2) - 6, footerY);

            pdf.setFont('helvetica', 'normal');
            pdf.setTextColor(148, 163, 184); // Slate-400
            pdf.text(brandSub, (pageWidth / 2) + 6, footerY);
        }

        pdf.save(`Logs-${format(selectedDate, 'yyyy-MM-dd')}.pdf`);
    };

    const exportToPNG = async () => {
        if (!exportRef.current) return;
        const canvas = await html2canvas(exportRef.current, {
            scale: 3,
            useCORS: true,
            backgroundColor: '#ffffff',
            onclone: (doc) => {
                doc.querySelectorAll('[data-export-hide]').forEach(el => el.remove());


                // Fix header visibility
                const header = doc.querySelector('h1');
                if (header) {
                    header.style.color = '#000000';
                    header.style.webkitTextFillColor = '#000000';
                    header.style.background = 'none';
                }

                // Fix glass cards
                doc.querySelectorAll('.glass-card').forEach((card: any) => {
                    card.style.background = '#ffffff';
                    card.style.backdropFilter = 'none';
                    card.style.border = '1px solid #e2e8f0';
                });

                // const brandingEl = doc.createElement('div');
                // brandingEl.innerHTML = `
                //     <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 30px; border-bottom: 2px solid #e2e8f0; padding-bottom: 10px; font-family: sans-serif;">
                //         <p style="font-size: 12px; color: #1e293b; font-weight: 800; letter-spacing: 0.1em; margin: 0;">GENERATED ON WASP</p>
                //         <p style="font-size: 12px; color: #1e293b; font-weight: 800; margin: 0;">${format(new Date(), 'PPPP, p')}</p>
                //     </div>
                // `;
                // doc.querySelector('.space-y-12')?.prepend(brandingEl);
            }
        });
        const link = document.createElement('a');
        link.download = `Logs-${dateStr}.png`;
        link.href = canvas.toDataURL();
        link.click();
    };

    const exportToExcel = () => {
        const rows = filteredTaskStatuses.map(s => {
            const newDev = (s.new_dev || []).filter(isValidCase);
            const updates = (s.updates || []).filter(isValidCase);
            return {
                User: s.profiles?.full_name || 'Unknown',
                'New Development': newDev.length ? newDev.join('\n') : '-',
                Updates: updates.length ? updates.join('\n') : '-',
                Count: `${newDev.length + updates.length} ${newDev.length + updates.length === 1 ? 'case' : 'cases'}`,
            };
        });
        const ws = XLSX.utils.json_to_sheet(rows);
        ws['!cols'] = [{ wch: 20 }, { wch: 60 }, { wch: 60 }, { wch: 22 }];
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'Daily Status');
        XLSX.writeFile(wb, `Logs-${dateStr}.xlsx`);
    };

    const sendEmailStatus = async () => {
        // Trigger PNG download so user can attach it
        await exportToPNG();

        const subject = `Daily Activity Report - ${format(selectedDate, 'PPPP')}`;
        const cc = "aakanksha.jain@bristlecone.com,Rohit.Gadekar@bristlecone.com,Divyansh.Singh@bristlecone.com,mouli.maiti@bristlecone.com,ayush.tyagi@bristlecone.com,anil.panigrahi@bristlecone.com,vitthal.dhakane@bristlecone.com,shubham.chakraborty@bristlecone.com,namrata.singh1@bristlecone.com,prabhavati.jadhav@bristlecone.com"; // Add default CC if needed

        let body = `Hello Pankaj,\n\nPlease find logs for ${format(selectedDate, 'PPPP')}. A snapshot has been attached for quick reference.\n\n`;


        body += `Logs can also be viewed at https://wasp.rohitgadekar.dev/p/status?date=${dateStr}\n\nThis link is protected by authentication and encrypted in transit. Access is restricted to authorized personnel only. If you are unable to access the report, please contact your system administrator.\n\nThis email was generated automatically for reporting purposes.\n\n\n-\nWASP\nBuilt to Keep Team in Sync.`;

        const mailtoUri = `mailto:pankaj.patil@bristlecone.com?cc=${cc}&subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
        window.location.href = mailtoUri;

        toast({
            title: "Email Client Opened",
            description: "A summary PNG has also been downloaded for you to attach.",
        });
    };

    const inputClasses = "h-11 pl-4 pr-4 luxury-input rounded-xl text-sm w-full";
    const labelClasses = "text-[10px] font-bold uppercase tracking-[0.18em] text-[#8A6A3A] mb-1.5 block";

    return (
        <div className="relative min-h-screen">

            {/* Floating Actions Hub */}
            {isOwner && !isOffDay && (
                <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 flex flex-wrap items-center gap-1 bg-[#FDFCFA]/95 backdrop-blur-2xl border border-[#E6DFD3] px-2.5 py-1.5 rounded-full shadow-luxury-lg animate-in slide-in-from-bottom-6 duration-500">
                    <Button variant="ghost" className="rounded-full px-3.5 h-9 text-[10px] font-semibold uppercase tracking-[0.14em]" onClick={exportToPDF}>
                        <FileDown className="w-3.5 h-3.5 mr-1.5 text-[#B08D57]" /> PDF
                    </Button>
                    <div className="w-px h-4 bg-[#E6DFD3]" />
                    <Button variant="ghost" className="rounded-full px-3.5 h-9 text-[10px] font-semibold uppercase tracking-[0.14em]" onClick={exportToPNG}>
                        <Image className="w-3.5 h-3.5 mr-1.5 text-[#B08D57]" /> PNG
                    </Button>
                    <div className="w-px h-4 bg-[#E6DFD3]" />
                    <Button variant="ghost" className="rounded-full px-3.5 h-9 text-[10px] font-semibold uppercase tracking-[0.14em]" onClick={exportToExcel}>
                        <FileSpreadsheet className="w-3.5 h-3.5 mr-1.5 text-[#B08D57]" /> Excel
                    </Button>
                    <div className="w-px h-4 bg-[#E6DFD3]" />
                    <Button className="rounded-full px-4 h-9 text-[10px] font-semibold uppercase tracking-[0.14em] luxury-btn-primary" onClick={sendEmailStatus}>
                        <Mail className="w-3.5 h-3.5 mr-1.5 text-[#DFC9A6]" /> Mail
                    </Button>
                    <Button variant="outline" className="rounded-full px-4 h-9 text-[10px] font-semibold uppercase tracking-[0.14em]" onClick={() => {
                        const url = `${window.location.origin}/p${window.location.pathname}?date=${dateStr}`;
                        navigator.clipboard.writeText(url);
                        toast({ title: 'Share link copied to clipboard!' });
                    }}>
                        <Share2 className="w-3.5 h-3.5 mr-1.5 text-[#B08D57]" /> Share
                    </Button>
                </div>
            )}

            <div ref={exportRef} className="relative z-10 transition-all duration-300">
                <div className="space-y-8 mx-auto py-8 sm:py-10 max-w-[1400px]">
                    {/* Branding Header */}
                    <div className="flex items-center justify-between border-b border-[#E6DFD3] pb-6">
                        <div className="flex items-center gap-4">
                            <div id="wasp-logo-export" className="w-12 h-12 bg-gradient-to-br from-[#DFC9A6] via-[#B08D57] to-[#8A6A3A] rounded-full flex items-center justify-center shadow-luxury-brass border border-[#F3E9D7]">
                                <SiChinaeasternairlines className="w-6 h-6 text-white" />
                            </div>
                            <div>
                                <h2 className="text-xl font-cinzel font-semibold tracking-[0.1em] text-[#181512] flex items-center gap-2">
                                    WASP <span className="w-1.5 h-1.5 rounded-full bg-[#B08D57]" /> <span className="text-[#8E857B] font-sans font-medium uppercase text-sm tracking-[0.18em]">Analytics</span>
                                </h2>
                                <p className="text-[10px] font-semibold tracking-[0.26em] text-[#8A6A3A] uppercase mt-0.5">Powered by Eagle Labs</p>
                            </div>
                        </div>
                        <div className="text-right hidden md:block">
                            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#8E857B] mb-0.5">System Status Report</p>
                            <p className="text-xs font-mono font-semibold text-[#8A6A3A] tracking-wider uppercase whitespace-nowrap">
                                {format(selectedDate, 'yyyyMMdd')}-{(Math.random() * 1000).toFixed(0)}
                            </p>
                        </div>
                    </div>

                    {/* Header */}
                    <div className="space-y-1.5">
                        <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-[#181512]">
                            {format(selectedDate, 'EEEE, MMMM do, yyyy')}
                        </h1>
                        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#8A6A3A] flex items-center gap-2.5">
                            <span className="w-6 h-[2px] bg-[#B08D57] rounded-full" />
                            SE MAPPERS &bull; {format(selectedDate, 'yyyy')}
                        </p>
                    </div>

                    {/* Attendance / Presence Metrics */}
                    {!isOffDay && (
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-5">
                            {['Total Team', unreportedUsers.length > 0 ? 'Reported / Unreported' : 'Reported', 'Working', 'On Leave'].map((label, index) => {
                                const isLoad = index === 0 ? loadingProfiles : (loadingTable || loadingProfiles);
                                return (
                                    <Card key={label} className="luxury-card-hover p-5 sm:p-6 flex flex-col items-center justify-center text-center">
                                        <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#8A6A3A] mb-2">{label}</span>
                                        {isLoad ? (
                                            <Skeleton className="h-9 w-12 rounded-lg" />
                                        ) : index === 1 ? (
                                            <div className="flex items-baseline justify-center gap-1.5">
                                                <span className="text-3xl font-mono font-semibold tabular-nums text-[#181512]">{presenceStats.totalReported}</span>
                                                {unreportedUsers.length > 0 && (
                                                    <><span className="text-xl text-[#8E857B]/60 font-light">/</span>
                                                        <span className={cn("text-3xl font-mono font-semibold tabular-nums", unreportedUsers.length > 0 ? "text-[#B53636]" : "text-[#8A6A3A]")}>
                                                            {unreportedUsers.length}
                                                        </span></>
                                                )}
                                            </div>
                                        ) : (
                                            <span className="text-3xl font-mono font-semibold tabular-nums text-[#181512]">
                                                {index === 0 ? presenceStats.totalTeam : index === 2 ? presenceStats.working : presenceStats.onLeave}
                                            </span>
                                        )}
                                    </Card>
                                );
                            })}
                        </div>
                    )}

                    {/* Calendar + Chart Grid */}
                    <div className="grid gap-6 lg:grid-cols-2">
                        <Card className="luxury-card-hover overflow-hidden">
                            <CardHeader className="px-6 sm:px-8 pt-6 pb-3 border-b border-[#E6DFD3]">
                                <div className="flex items-center justify-between">
                                    <CardTitle className="text-xl font-semibold text-[#181512]">Calendar</CardTitle>
                                    {isSuperUser && (
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            onClick={toggleHoliday}
                                            data-export-hide
                                            className={cn(
                                                "rounded-xl text-[10px] font-bold uppercase tracking-[0.14em]",
                                                holidays[format(selectedDate, 'yyyy-MM-dd')]
                                                    ? "text-[#B53636] border-[#B53636]/30 bg-[#FDF0F0] hover:bg-[#FDF0F0]"
                                                    : ""
                                            )}
                                        >
                                            {holidays[format(selectedDate, 'yyyy-MM-dd')] ? "Unmark Holiday" : "Mark Holiday"}
                                        </Button>
                                    )}
                                </div>
                            </CardHeader>
                            <CardContent className="p-6 flex justify-center">
                                <CalendarWithDots
                                    selected={selectedDate}
                                    onSelect={d => {
                                        if (d) {
                                            setSelectedDate(d);
                                            setViewDate(d);
                                        }
                                    }}
                                    onMonthChange={setViewDate}
                                    monthStats={monthStats}
                                    holidays={holidays}
                                />
                            </CardContent>
                        </Card>

                        {isOffDay ? (
                            <Card className="luxury-card-hover overflow-hidden flex flex-col justify-between">
                                <CardHeader className="px-6 sm:px-8 pt-6 pb-3 border-b border-[#E6DFD3]">
                                    <div className="flex items-center justify-between">
                                        <CardTitle className="text-xl font-semibold text-[#181512]">
                                            {isHoliday ? 'Declared Holiday' : 'Weekend Break'}
                                        </CardTitle>
                                        <Badge variant="brass" className="px-3 py-1 text-[10px] uppercase tracking-widest">
                                            {isHoliday ? 'Company Holiday' : 'Weekend Break'}
                                        </Badge>
                                    </div>
                                    <p className="text-xs text-[#8E857B] mt-1">{format(selectedDate, 'EEEE, MMMM do, yyyy')}</p>
                                </CardHeader>
                                <CardContent className="p-8 flex-1 flex flex-col items-center justify-center text-center min-h-[300px]">
                                    <div className="w-16 h-16 rounded-full bg-[#F5EFE4] border border-[#E6DFD3] flex items-center justify-center mb-5 shadow-xs">
                                        <TentTree className="w-7 h-7 text-[#B08D57]" />
                                    </div>
                                    <h3 className="text-2xl font-semibold text-[#181512]">
                                        {holidays[dateStr] || (isWeekend ? `${format(selectedDate, 'EEEE')} Break` : 'Company Holiday')}
                                    </h3>
                                    <p className="text-sm font-serif italic text-[#575049] mt-2 max-w-sm">
                                        {isHoliday
                                            ? 'Engineering operations are paused for today. Enjoy the celebration!'
                                            : 'Engineering operations are paused for the weekend. Enjoy the break!'}
                                    </p>
                                    <div className="mt-5 flex items-center gap-2">
                                        <div className="h-1.5 w-1.5 rounded-full bg-[#B08D57] animate-pulse" />
                                        <span className="text-[10px] font-bold tracking-[0.18em] uppercase text-[#8E857B]">
                                            Operations Suspended
                                        </span>
                                    </div>
                                </CardContent>
                            </Card>
                        ) : (
                            <Card className="luxury-card-hover overflow-hidden">
                                <CardHeader className="px-6 sm:px-8 pt-6 pb-3 border-b border-[#E6DFD3]">
                                    <CardTitle className="text-xl font-semibold text-[#181512]">Team Velocity</CardTitle>
                                    <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-2">
                                        <span className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider" style={{ color: chartColors.newDev }}>
                                            <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: chartColors.newDev }} />
                                            {dayStats.new_dev} New Dev
                                        </span>
                                        <span className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider" style={{ color: chartColors.updates }}>
                                            <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: chartColors.updates }} />
                                            {dayStats.updates} Updates
                                        </span>
                                        <span className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider" style={{ color: chartColors.total }}>
                                            <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: chartColors.total }} />
                                            {dayStats.total} Total Cases
                                        </span>
                                    </div>
                                </CardHeader>
                                <CardContent className="pb-2">
                                    {loadingChart ? (
                                        <Skeleton className="h-80 w-full rounded-xl" />
                                    ) : dayStats.total === 0 ? (
                                        <div className="h-80 flex flex-col items-center justify-center text-[#8E857B] font-serif italic text-lg">
                                            <div className="text-3xl mb-3">🍂</div>
                                            {selectedDate.getDay() === 0 || selectedDate.getDay() === 6 ? 'Weekend Break' : 'No activity reported'}
                                        </div>
                                    ) : (
                                        <div className="w-full h-80 relative">
                                            <ResponsiveContainer width="100%" height="100%">
                                                <RadialBarChart
                                                    cx="50%"
                                                    cy="50%"
                                                    innerRadius="30%"
                                                    outerRadius="100%"
                                                    barSize={28}
                                                    data={[
                                                        { name: 'TOTAL', value: dayStats.total, fill: chartColors.total },
                                                        { name: 'UPDATES', value: dayStats.updates, fill: chartColors.updates },
                                                        { name: 'NEW DEV', value: dayStats.new_dev, fill: chartColors.newDev }
                                                    ]}
                                                >
                                                    <RadialBar
                                                        label={{ position: 'insideStart', fill: chartColors.radialLabel, fontWeight: 'bold' }}
                                                        background={{ fill: chartColors.trackBg }}
                                                        dataKey="value"
                                                        cornerRadius={30}
                                                    />
                                                    <Legend
                                                        iconType="circle"
                                                        iconSize={8}
                                                        layout="vertical"
                                                        verticalAlign="middle"
                                                        align="right"
                                                        wrapperStyle={{
                                                            fontSize: '11px',
                                                            fontWeight: '600',
                                                            textTransform: 'uppercase',
                                                            letterSpacing: '0.1em',
                                                            color: chartColors.tooltipText
                                                        }}
                                                    />
                                                    <Tooltip content={({ active, payload }) => {
                                                        if (active && payload && payload.length) {
                                                            const data = payload[0].payload;
                                                            return (
                                                                <div className="rounded-xl px-4 py-3 shadow-luxury-md border" style={{ backgroundColor: chartColors.tooltipBg, borderColor: chartColors.tooltipBorder }}>
                                                                    <div className="flex items-center gap-2.5">
                                                                        <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: data.fill }} />
                                                                        <span className="font-bold text-xs uppercase tracking-widest" style={{ color: chartColors.tooltipMuted }}>{data.name}:</span>
                                                                        <span className="font-mono font-semibold text-base" style={{ color: data.fill }}>{data.value}</span>
                                                                    </div>
                                                                </div>
                                                            );
                                                        }
                                                        return null;
                                                    }} />
                                                </RadialBarChart>
                                            </ResponsiveContainer>
                                        </div>
                                    )}
                                </CardContent>
                            </Card>
                        )}

                        {!isOffDay && (
                            <Card className="lg:col-span-2 luxury-card-hover overflow-hidden">
                                <CardHeader className="px-6 sm:px-8 pt-6 pb-3 border-b border-[#E6DFD3]">
                                    <div className="flex items-center justify-between">
                                        <div>
                                            <CardTitle className="text-xl font-semibold text-[#181512]">Trend Analysis</CardTitle>
                                            <p className="text-xs text-[#8E857B] mt-0.5">Historical velocity overview</p>
                                        </div>
                                        <DropdownMenu modal={false}>
                                            <DropdownMenuTrigger asChild>
                                                <Button variant="outline" className="w-[155px] h-9 rounded-xl px-4 text-xs font-semibold flex items-center justify-between">
                                                    <span>{trendRange === 'week' ? 'Last 7 Days' : 'Last 30 Days'}</span>
                                                    <span className="w-1.5 h-1.5 rounded-full bg-[#B08D57] ml-2 shrink-0" />
                                                </Button>
                                            </DropdownMenuTrigger>
                                            <DropdownMenuContent className="rounded-xl p-1 w-[155px]">
                                                <DropdownMenuItem onClick={() => setTrendRange('week')} className="cursor-pointer rounded-lg text-xs font-semibold flex items-center justify-between">
                                                    <span>Last 7 Days</span>
                                                    {trendRange === 'week' && <span className="w-1.5 h-1.5 rounded-full bg-[#B08D57]" />}
                                                </DropdownMenuItem>
                                                <DropdownMenuItem onClick={() => setTrendRange('month')} className="cursor-pointer rounded-lg text-xs font-semibold flex items-center justify-between">
                                                    <span>Last 30 Days</span>
                                                    {trendRange === 'month' && <span className="w-1.5 h-1.5 rounded-full bg-[#B08D57]" />}
                                                </DropdownMenuItem>
                                            </DropdownMenuContent>
                                        </DropdownMenu>
                                    </div>
                                </CardHeader>
                                <CardContent className="p-6 sm:p-8 pt-4">
                                    {loadingChart ? (
                                        <Skeleton className="h-80 w-full rounded-xl" />
                                    ) : (
                                        <div className="w-full h-80 mt-2">
                                            <ResponsiveContainer width="100%" height="100%">
                                                <AreaChart data={trendChartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                                                    <defs>
                                                        <linearGradient id="colorTotal" x1="0" y1="0" x2="0" y2="1">
                                                            <stop offset="5%" stopColor={chartColors.total} stopOpacity={0.18} />
                                                            <stop offset="95%" stopColor={chartColors.total} stopOpacity={0} />
                                                        </linearGradient>
                                                        <linearGradient id="colorNewDev" x1="0" y1="0" x2="0" y2="1">
                                                            <stop offset="5%" stopColor={chartColors.newDev} stopOpacity={0.28} />
                                                            <stop offset="95%" stopColor={chartColors.newDev} stopOpacity={0} />
                                                        </linearGradient>
                                                        <linearGradient id="colorUpdates" x1="0" y1="0" x2="0" y2="1">
                                                            <stop offset="5%" stopColor={chartColors.updates} stopOpacity={0.22} />
                                                            <stop offset="95%" stopColor={chartColors.updates} stopOpacity={0} />
                                                        </linearGradient>
                                                    </defs>
                                                    <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} vertical={true} />
                                                    <XAxis
                                                        dataKey="displayDate"
                                                        tick={{ fontSize: 11, fontWeight: 600, fill: chartColors.axis }}
                                                        tickLine={false}
                                                        axisLine={false}
                                                    />
                                                    <YAxis tick={{ fontSize: 10, fill: chartColors.axisMuted }} tickLine={false} axisLine={false} />
                                                    <Tooltip content={({ active, payload }) => {
                                                        if (active && payload && payload.length) {
                                                            const data = payload[0].payload;
                                                            return (
                                                                <div className="rounded-xl p-3.5 shadow-luxury-md border" style={{ backgroundColor: chartColors.tooltipBg, borderColor: chartColors.tooltipBorder }}>
                                                                    <div className="flex items-center justify-between mb-2 border-b pb-1.5" style={{ borderColor: chartColors.tooltipBorder }}>
                                                                        <p className="font-semibold text-xs" style={{ color: chartColors.tooltipText }}>{format(parseISO(data.date), 'PPPP')}</p>
                                                                        {data.isWeekend && (
                                                                            <Badge variant="brass" className="ml-3 text-[9px] uppercase px-2 py-0.5">
                                                                                WEEK OFF
                                                                            </Badge>
                                                                        )}
                                                                    </div>
                                                                    {!data.isWeekend && data.total > 0 && (
                                                                        <div className="space-y-1 text-xs">
                                                                            <div className="flex items-center justify-between gap-4">
                                                                                <span className="font-semibold uppercase" style={{ color: chartColors.newDev }}>New Dev</span>
                                                                                <span className="font-mono font-semibold" style={{ color: chartColors.tooltipText }}>{data.new_dev}</span>
                                                                            </div>
                                                                            <div className="flex items-center justify-between gap-4">
                                                                                <span className="font-semibold uppercase" style={{ color: chartColors.updates }}>Updates</span>
                                                                                <span className="font-mono font-semibold" style={{ color: chartColors.tooltipText }}>{data.updates}</span>
                                                                            </div>
                                                                            <div className="pt-1.5 mt-1.5 border-t flex items-center justify-between gap-4" style={{ borderColor: chartColors.tooltipBorder }}>
                                                                                <span className="font-bold uppercase" style={{ color: chartColors.tooltipText }}>Total</span>
                                                                                <span className="font-mono font-bold" style={{ color: chartColors.tooltipText }}>{data.total}</span>
                                                                            </div>
                                                                        </div>
                                                                    )}
                                                                </div>
                                                            );
                                                        }
                                                        return null;
                                                    }} />
                                                    <Area name="TOTAL" type="monotone" dataKey="total" stroke={chartColors.total} strokeWidth={2} dot={trendRange === 'week'} fillOpacity={1} fill="url(#colorTotal)" />
                                                    <Area name="NEW DEV" type="monotone" dataKey="new_dev" stroke={chartColors.newDev} strokeWidth={2} dot={trendRange === 'week'} fillOpacity={1} fill="url(#colorNewDev)" />
                                                    <Area name="UPDATES" type="monotone" dataKey="updates" stroke={chartColors.updates} strokeWidth={2} dot={trendRange === 'week'} fillOpacity={1} fill="url(#colorUpdates)" />
                                                    <Legend
                                                        iconType="circle"
                                                        verticalAlign="top"
                                                        align="right"
                                                        height={36}
                                                        wrapperStyle={{
                                                            fontSize: '11px',
                                                            fontWeight: '600',
                                                            textTransform: 'uppercase',
                                                            letterSpacing: '0.06em',
                                                            color: chartColors.axis
                                                        }}
                                                    />
                                                </AreaChart>
                                            </ResponsiveContainer>
                                        </div>
                                    )}
                                </CardContent>
                            </Card>
                        )}
                    </div>

                    {!isOffDay && (
                        <>
                            {dayStats.total > 0 && (
                                <div className="space-y-6">
                                    <Card className="luxury-card-hover overflow-hidden">
                                        <CardHeader className="px-6 sm:px-8 pt-6 pb-3 border-b border-[#E6DFD3]">
                                            <CardTitle className="text-xl font-semibold text-[#181512]">Individual Performance</CardTitle>
                                            <p className="text-xs text-[#8E857B] mt-0.5 mb-2">Cases delivered by team members as of {format(selectedDate, 'EEEE, MMMM do, yyyy')}</p>
                                            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1">
                                                <span className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider" style={{ color: chartColors.updates }}>
                                                    <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: chartColors.updates }} />
                                                    {individualData.reduce((acc, curr) => acc + curr.updates, 0)} Updates
                                                </span>
                                                <span className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider" style={{ color: chartColors.newDev }}>
                                                    <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: chartColors.newDev }} />
                                                    {individualData.reduce((acc, curr) => acc + curr.new_dev, 0)} New Dev
                                                </span>
                                            </div>
                                        </CardHeader>
                                        <CardContent className="p-6 sm:p-8 pt-4">
                                            {loadingTable ? (
                                                <Skeleton className="h-80 w-full rounded-xl" />
                                            ) : individualData.length === 0 ? (
                                                <div className="h-80 flex items-center justify-center text-[#8E857B] font-serif italic text-lg">No individual data</div>
                                            ) : (
                                                <div className="w-full h-80">
                                                    <ResponsiveContainer width="100%" height="100%">
                                                        <BarChart data={individualData} margin={{ top: 20, right: 20, left: -20, bottom: 20 }}>
                                                            <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} vertical={true} />
                                                            <XAxis
                                                                dataKey="name"
                                                                tick={{ fontSize: 11, fontWeight: 600, fill: chartColors.axis }}
                                                                tickLine={false}
                                                                axisLine={{ stroke: chartColors.grid }}
                                                            />
                                                            <YAxis tick={{ fontSize: 10, fill: chartColors.axisMuted }} tickLine={{ stroke: chartColors.grid }} axisLine={{ stroke: chartColors.grid }} />
                                                            <Tooltip content={({ active, payload }) => {
                                                                if (active && payload && payload.length) {
                                                                    const data = payload[0].payload;
                                                                    return (
                                                                        <div className="rounded-xl p-3.5 shadow-luxury-md border" style={{ backgroundColor: chartColors.tooltipBg, borderColor: chartColors.tooltipBorder }}>
                                                                            <p className="font-semibold text-xs mb-2" style={{ color: chartColors.tooltipText }}>{data.fullName}</p>
                                                                            <div className="space-y-1 text-xs">
                                                                                {data.new_dev > 0 && (
                                                                                    <div className="flex items-center justify-between gap-4">
                                                                                        <span className="font-semibold uppercase" style={{ color: chartColors.newDev }}>New Dev</span>
                                                                                        <span className="font-mono font-semibold" style={{ color: chartColors.tooltipText }}>{data.new_dev}</span>
                                                                                    </div>)}
                                                                                {data.updates > 0 && (
                                                                                    <div className="flex items-center justify-between gap-4">
                                                                                        <span className="font-semibold uppercase" style={{ color: chartColors.updates }}>Updates</span>
                                                                                        <span className="font-mono font-semibold" style={{ color: chartColors.tooltipText }}>{data.updates}</span>
                                                                                    </div>
                                                                                )}
                                                                                <div className="pt-1.5 mt-1.5 border-t flex items-center justify-between gap-4" style={{ borderColor: chartColors.tooltipBorder }}>
                                                                                    <span className="font-bold uppercase" style={{ color: chartColors.tooltipText }}>Total Cases</span>
                                                                                    <span className="font-mono font-bold" style={{ color: chartColors.tooltipText }}>{data.total}</span>
                                                                                </div>
                                                                            </div>
                                                                        </div>
                                                                    );
                                                                }
                                                                return null;
                                                            }} />
                                                            {(() => {
                                                                const renderRoundedBar = (props: any) => {
                                                                    const { fill, x, y, width, height, payload, dataKey } = props;
                                                                    if (height <= 0) return null;
                                                                    const radius = (dataKey === 'updates' || (dataKey === 'new_dev' && (!payload.updates || payload.updates === 0))) ? 6 : 0;
                                                                    return (
                                                                        <path
                                                                            d={`M${x},${y + height} L${x},${y + radius} Q${x},${y} ${x + radius},${y} L${x + width - radius},${y} Q${x + width},${y} ${x + width},${y + radius} L${x + width},${y + height} Z`}
                                                                            fill={fill}
                                                                        />
                                                                    );
                                                                };
                                                                return (
                                                                    <>
                                                                        <Bar name="NEW DEV" dataKey="new_dev" stackId="a" fill={chartColors.newDev} shape={renderRoundedBar} maxBarSize={44} />
                                                                        <Bar name="UPDATES" dataKey="updates" stackId="a" fill={chartColors.updates} shape={renderRoundedBar} maxBarSize={44} />
                                                                    </>
                                                                );
                                                            })()}
                                                        </BarChart>
                                                    </ResponsiveContainer>
                                                </div>
                                            )}
                                        </CardContent>
                                    </Card>

                                    <div className="grid gap-6 lg:grid-cols-2">
                                        <Card className="luxury-card-hover overflow-hidden">
                                            <CardHeader className="px-6 sm:px-8 pt-6 pb-3 text-center border-b border-[#E6DFD3]">
                                                <CardTitle className="text-xl font-semibold text-[#181512]">Team Status Mix</CardTitle>
                                                <p className="text-xs text-[#8E857B] mt-0.5">Ratio of New Dev vs Updates</p>
                                            </CardHeader>
                                            <CardContent className="flex flex-col items-center justify-center p-6 pt-4">
                                                {dayStats.total === 0 ? (
                                                    <div className="h-64 flex items-center justify-center text-[#8E857B] font-serif italic text-sm">No distribution data</div>
                                                ) : (
                                                    <>
                                                        <div className="w-full h-64">
                                                            <ResponsiveContainer width="100%" height="100%">
                                                                <PieChart>
                                                                    <Pie
                                                                        data={distributionData}
                                                                        cx="50%"
                                                                        cy="50%"
                                                                        innerRadius={64}
                                                                        outerRadius={90}
                                                                        paddingAngle={2}
                                                                        dataKey="value"
                                                                    >
                                                                        {distributionData.map((entry, index) => (
                                                                            <Cell key={`cell-${index}`} fill={entry.color} stroke="none" />
                                                                        ))}
                                                                    </Pie>
                                                                    <Tooltip content={({ active, payload }) => {
                                                                        if (active && payload && payload.length) {
                                                                            const data = payload[0].payload;
                                                                            return (
                                                                                <div className="rounded-xl px-3.5 py-2.5 shadow-luxury-md border" style={{ backgroundColor: chartColors.tooltipBg, borderColor: chartColors.tooltipBorder }}>
                                                                                    <div className="flex items-center gap-2.5 text-xs">
                                                                                        <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: data.color }} />
                                                                                        <span className="font-bold uppercase tracking-wider" style={{ color: data.color }}>{data.name}</span>
                                                                                        <span className="font-mono font-semibold" style={{ color: chartColors.tooltipText }}>{data.value}</span>
                                                                                    </div>
                                                                                </div>
                                                                            );
                                                                        }
                                                                        return null;
                                                                    }} />
                                                                </PieChart>
                                                            </ResponsiveContainer>
                                                        </div>
                                                        <div className="flex flex-wrap justify-center gap-4 mt-4">
                                                            {distributionData.map((item, i) => (
                                                                <div key={i} className="flex flex-col items-center px-6 py-3 rounded-2xl border border-[#E6DFD3] bg-[#F5F2EB]/60 min-w-[130px]">
                                                                    <div className="flex items-center gap-2 mb-1">
                                                                        <div className="w-2 h-2 rounded-full" style={{ backgroundColor: item.color }} />
                                                                        <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: item.color }}>{item.name}</span>
                                                                    </div>
                                                                    <span className="text-2xl font-mono font-semibold" style={{ color: item.color }}>{Math.round((item.value / dayStats.total) * 100)}%</span>
                                                                    <span className="text-[11px] font-medium text-[#575049]">{item.value} {item.value === 1 ? 'case' : 'cases'}</span>
                                                                </div>
                                                            ))}
                                                        </div>
                                                    </>
                                                )}
                                            </CardContent>
                                        </Card>

                                        <Card className="luxury-card-hover overflow-hidden">
                                            <CardHeader className="px-6 sm:px-8 pt-6 pb-3 text-center border-b border-[#E6DFD3]">
                                                <CardTitle className="text-xl font-semibold text-[#181512]">Contribution Share</CardTitle>
                                                <p className="text-xs text-[#8E857B] mt-0.5">Output share per team member</p>
                                            </CardHeader>
                                            <CardContent className="flex flex-col items-center justify-center p-6 pt-4">
                                                {memberContributionData.length === 0 ? (
                                                    <div className="h-64 flex items-center justify-center text-[#8E857B] font-serif italic text-sm">No contribution data</div>
                                                ) : (
                                                    <>
                                                        <div className="w-full h-64">
                                                            <ResponsiveContainer width="100%" height="100%">
                                                                <PieChart>
                                                                    <Pie
                                                                        data={memberContributionData}
                                                                        cx="50%"
                                                                        cy="50%"
                                                                        innerRadius={64}
                                                                        outerRadius={90}
                                                                        paddingAngle={2}
                                                                        dataKey="value"
                                                                    >
                                                                        {memberContributionData.map((entry, index) => (
                                                                            <Cell key={`cell-${index}`} fill={CHART_COLORS[index % CHART_COLORS.length]} stroke="none" />
                                                                        ))}
                                                                    </Pie>
                                                                    <Tooltip content={({ active, payload }) => {
                                                                        if (active && payload && payload.length) {
                                                                            const data = payload[0].payload;
                                                                            const color = payload[0].color || payload[0].payload.fill;
                                                                            return (
                                                                                <div className="rounded-xl px-3.5 py-2.5 shadow-luxury-md border" style={{ backgroundColor: chartColors.tooltipBg, borderColor: chartColors.tooltipBorder }}>
                                                                                    <div className="flex items-center gap-2 text-xs">
                                                                                        <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: color }} />
                                                                                        <span className="font-semibold" style={{ color: chartColors.tooltipText }}>{data.fullName}</span>
                                                                                        <span className="font-mono font-semibold ml-1" style={{ color }}>{data.value}</span>
                                                                                    </div>
                                                                                </div>
                                                                            );
                                                                        }
                                                                        return null;
                                                                    }} />
                                                                </PieChart>
                                                            </ResponsiveContainer>
                                                        </div>
                                                        <div className="flex flex-wrap justify-center gap-2.5 mt-4 max-w-xl mx-auto">
                                                            {memberContributionData.map((item, i) => (
                                                                <div key={i} className="flex items-center gap-1.5 px-3 py-1 rounded-full border border-[#E6DFD3] bg-[#F5F2EB]/60">
                                                                    <div className="w-2 h-2 rounded-full" style={{ backgroundColor: CHART_COLORS[i % CHART_COLORS.length] }} />
                                                                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#181512]">{item.name}</span>
                                                                    <span className="text-[11px] font-mono font-semibold" style={{ color: CHART_COLORS[i % CHART_COLORS.length] }}>{Math.round((item.value / dayStats.total) * 100)}%</span>
                                                                </div>
                                                            ))}
                                                        </div>
                                                    </>
                                                )}
                                            </CardContent>
                                        </Card>
                                    </div>
                                </div>
                            )}

                            {/* Report Input Form */}
                            <Card data-export-hide className="luxury-card overflow-hidden">
                                <CardHeader className="px-6 sm:px-8 pt-7 pb-5 border-b border-[#E6DFD3]">
                                    <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
                                        <div className="space-y-2">
                                            <Badge variant="brass" className="px-3 py-0.5 uppercase tracking-[0.18em] text-[10px]">
                                                Log Cases
                                            </Badge>
                                            <CardTitle className="text-2xl font-semibold text-[#181512]">
                                                {selectedUserId === user?.id ? (userEntry ? 'Refine Your Day' : 'Report Activities') : `Syncing for ${allProfiles.find(p => p.id === selectedUserId)?.full_name || 'Team member'}`}
                                            </CardTitle>
                                            <p className="text-xs text-[#8E857B]">Capture your metrics for {format(selectedDate, 'PPP')}</p>
                                        </div>
                                        {(isOwner || isManager) && (
                                            <div className="w-full md:w-72">
                                                <Label className={labelClasses}>Switch User Identity</Label>
                                                <DropdownMenu modal={false}>
                                                    <DropdownMenuTrigger asChild>
                                                        <Button variant="outline" className="w-full h-11 rounded-xl px-4 text-sm font-medium flex items-center justify-between">
                                                            <span className="truncate">
                                                                {allProfiles.find(p => p.id === selectedUserId)?.full_name || 'Select user'}
                                                            </span>
                                                            <span className="w-1.5 h-1.5 rounded-full bg-[#B08D57] ml-2 shrink-0" />
                                                        </Button>
                                                    </DropdownMenuTrigger>
                                                    <DropdownMenuContent className="rounded-2xl p-1.5 max-h-[280px] overflow-y-auto custom-scrollbar w-72">
                                                        {allProfiles
                                                            .filter((p) => !EXCLUDED_EMAILS.includes(p.email?.toLowerCase() || ''))
                                                            .map((p) => (
                                                                <DropdownMenuItem
                                                                    key={p.id}
                                                                    onClick={() => setSelectedUserId(p.id)}
                                                                    className="cursor-pointer rounded-xl text-xs font-semibold flex items-center justify-between"
                                                                >
                                                                    <span>{p.full_name || 'Unnamed User'} {p.id === user?.id ? '(You)' : ''}</span>
                                                                    {selectedUserId === p.id && <span className="w-1.5 h-1.5 rounded-full bg-[#B08D57]" />}
                                                                </DropdownMenuItem>
                                                            ))}
                                                    </DropdownMenuContent>
                                                </DropdownMenu>
                                            </div>
                                        )}
                                    </div>
                                </CardHeader>
                                <CardContent className="p-6 sm:p-8 space-y-6">
                                    <div className="grid md:grid-cols-2 gap-6">
                                        <div>
                                            <Label className={labelClasses}>New Development References</Label>
                                            <Textarea
                                                placeholder="e.g. 121004, 121005"
                                                value={newDevText}
                                                onChange={e => setNewDevText(e.target.value)}
                                                className="luxury-input rounded-xl p-4 min-h-[120px] font-mono text-sm"
                                            />
                                        </div>

                                        <div>
                                            <Label className={labelClasses}>Update &amp; Maintenance References</Label>
                                            <Textarea
                                                placeholder="e.g. 121004, 121005"
                                                value={updateText}
                                                onChange={e => setUpdateText(e.target.value)}
                                                className="luxury-input rounded-xl p-4 min-h-[120px] font-mono text-sm"
                                            />
                                        </div>
                                    </div>

                                    <div className="pt-4 border-t border-[#E6DFD3]">
                                        <Button
                                            onClick={handleSave}
                                            disabled={saving}
                                            className="rounded-xl px-8 h-11 text-xs font-semibold uppercase tracking-[0.16em] luxury-btn-primary"
                                        >
                                            {saving ? 'Syncing...' : userEntry ? 'Sync Changes' : 'Publish Report'}
                                        </Button>
                                    </div>
                                </CardContent>
                            </Card>

                            {/* Report Summary Table */}
                            <Card className="luxury-card overflow-hidden">
                                <CardHeader className="px-6 sm:px-8 pt-6 pb-4 border-b border-[#E6DFD3]">
                                    <div className="flex items-center justify-between gap-4">
                                        <div>
                                            <CardTitle className="text-2xl font-semibold text-[#181512]">Performance Summary</CardTitle>
                                            <p className="text-xs text-[#8E857B] mt-0.5">{format(selectedDate, 'EEEE, MMMM do, yyyy')}</p>
                                        </div>
                                        {dayStats.total > 0 && (
                                            <Badge variant="brass" className="px-4 py-1.5 text-xs font-mono font-semibold">
                                                {dayStats.total} {dayStats.total === 1 ? 'CASE' : 'CASES'}
                                            </Badge>
                                        )}
                                    </div>
                                </CardHeader>
                                <CardContent className="p-6 sm:p-8">
                                    {loadingTable || loadingProfiles ? (
                                        <div className="space-y-4">
                                            {[...Array(3)].map((_, i) => <Skeleton key={i} className="h-24 w-full rounded-xl" />)}
                                        </div>
                                    ) : (separatedStatuses.active.length === 0 && unreportedUsers.length === 0) ? (
                                        <div className="text-center py-20 bg-[#F5F2EB]/60 border border-dashed border-[#E6DFD3] rounded-2xl">
                                            <GiAvoidance className="w-12 h-12 mx-auto mb-4 text-[#8E857B]/50" />
                                            <h3 className="text-lg font-semibold text-[#181512]">No data synchronized yet</h3>
                                            <p className="text-xs text-[#8E857B] mt-1">Be the first to report your cases for today!</p>
                                        </div>
                                    ) : (
                                        <div className="overflow-x-auto rounded-xl border border-[#E6DFD3]">
                                            <Table>
                                                <TableHeader>
                                                    <TableRow>
                                                        <TableHead className="pl-6">Reporter</TableHead>
                                                        <TableHead>New Development</TableHead>
                                                        <TableHead>Updates &amp; Maintenance</TableHead>
                                                        <TableHead className={cn("text-right", !isSuperUser && "pr-6")}>Metrics</TableHead>
                                                        {isSuperUser && <TableHead className="w-14 pr-6"></TableHead>}
                                                    </TableRow>
                                                </TableHeader>
                                                <TableBody>
                                                    {separatedStatuses.active.map((status) => {
                                                        const newDev = (status.new_dev || []).filter(l => l.trim());
                                                        const updates = (status.updates || []).filter(l => l.trim());
                                                        const total = newDev.filter(isValidCase).length + updates.filter(isValidCase).length;
                                                        return (
                                                            <TableRow key={status.id} className="group/row">
                                                                <TableCell className="py-5 align-top pl-6">
                                                                    <div className="flex flex-col gap-1">
                                                                        <span className="font-semibold text-[#181512] text-sm">
                                                                            {status.profiles?.full_name || 'Anonymous User'}
                                                                        </span>
                                                                        <span className="text-[10px] font-mono text-[#8E857B] uppercase">
                                                                            X{status.user_id.split("-")[0]}
                                                                        </span>
                                                                        {status.user_id === user?.id && (
                                                                            <Badge variant="brass" className="w-fit px-2 py-0 text-[9px] uppercase">
                                                                                YOU
                                                                            </Badge>
                                                                        )}
                                                                    </div>
                                                                </TableCell>
                                                                <TableCell className="py-5 align-top">
                                                                    <div className="space-y-1.5">
                                                                        {newDev.length > 0 ? newDev.map((l, i) => (
                                                                            l.toLowerCase().startsWith('http') ? (
                                                                                <a key={i} href={l} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 group/link w-fit">
                                                                                    <div className="w-1.5 h-1.5 rounded-full bg-[#B08D57]" />
                                                                                    <span className="text-xs font-mono font-medium text-[#8A6A3A] hover:underline underline-offset-2">
                                                                                        {l.split('/browse/').pop()}
                                                                                    </span>
                                                                                </a>
                                                                            ) : (
                                                                                <div key={i} className="flex items-center gap-2">
                                                                                    <div className="w-1.5 h-1.5 rounded-full bg-[#8E857B]/50" />
                                                                                    <span className="text-xs text-[#575049] italic">{l}</span>
                                                                                </div>
                                                                            )
                                                                        )) : <span className="text-xs text-[#8E857B]/50">— No cases</span>}
                                                                    </div>
                                                                </TableCell>
                                                                <TableCell className="py-5 align-top">
                                                                    <div className="space-y-1.5">
                                                                        {updates.length > 0 ? updates.map((l, i) => (
                                                                            l.toLowerCase().startsWith('http') ? (
                                                                                <a key={i} href={l} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 group/link w-fit">
                                                                                    <div className="w-1.5 h-1.5 rounded-full bg-[#8A6A3A]" />
                                                                                    <span className="text-xs font-mono font-medium text-[#575049] hover:text-[#181512] hover:underline underline-offset-2">
                                                                                        {l.split('/browse/').pop()}
                                                                                    </span>
                                                                                </a>
                                                                            ) : (
                                                                                <div key={i} className="flex items-center gap-2">
                                                                                    <div className="w-1.5 h-1.5 rounded-full bg-[#8E857B]/50" />
                                                                                    <span className="text-xs text-[#575049] italic">{l}</span>
                                                                                </div>
                                                                            )
                                                                        )) : <span className="text-xs text-[#8E857B]/50">— No cases</span>}
                                                                    </div>
                                                                </TableCell>
                                                                <TableCell className="py-5 text-right align-top pr-6">
                                                                    <div className="flex flex-col items-end gap-1">
                                                                        <Badge variant="brass" className="px-2.5 py-0.5 font-mono text-xs font-semibold">
                                                                            {total}
                                                                        </Badge>
                                                                        {total > 0 && (
                                                                            <div className="text-[10px] font-mono text-[#8E857B] uppercase mt-0.5">
                                                                                {newDev.filter(isValidCase).length}N &bull; {updates.filter(isValidCase).length}U
                                                                            </div>
                                                                        )}
                                                                    </div>
                                                                </TableCell>
                                                                {isSuperUser && (
                                                                    <TableCell className="py-5 align-top pr-6">
                                                                        <Button
                                                                            variant="ghost"
                                                                            size="icon"
                                                                            className="rounded-full h-8 w-8 text-[#B53636] hover:bg-[#FDF0F0] opacity-0 group-hover/row:opacity-100 transition-all"
                                                                            onClick={() => handleDeleteStatus(status.id)}
                                                                        >
                                                                            <Trash2 className="w-3.5 h-3.5" />
                                                                        </Button>
                                                                    </TableCell>
                                                                )}
                                                            </TableRow>
                                                        );
                                                    })}

                                                    {unreportedUsers.map((unreportedUser) => (
                                                        <TableRow key={`unreported-${unreportedUser.id}`} className="group/row">
                                                            <TableCell className="py-5 align-top pl-6">
                                                                <div className="flex flex-col gap-1">
                                                                    <span className="font-semibold text-[#181512] text-sm">
                                                                        {unreportedUser.full_name || 'Anonymous User'}
                                                                    </span>
                                                                    <span className="text-[10px] font-mono text-[#8E857B] uppercase">
                                                                        X{unreportedUser.id.split("-")[0]}
                                                                    </span>
                                                                    {unreportedUser.id === user?.id && (
                                                                        <Badge variant="brass" className="w-fit px-2 py-0 text-[9px] uppercase">
                                                                            YOU
                                                                        </Badge>
                                                                    )}
                                                                </div>
                                                            </TableCell>
                                                            <TableCell className="py-5 align-top">
                                                                <div className="flex items-center gap-2">
                                                                    <div className="w-1.5 h-1.5 rounded-full bg-[#B53636]/60" />
                                                                    <span className="text-xs font-semibold text-[#B53636] uppercase">Unreported</span>
                                                                </div>
                                                            </TableCell>
                                                            <TableCell className="py-5 align-top">
                                                                <div className="flex items-center gap-2">
                                                                    <div className="w-1.5 h-1.5 rounded-full bg-[#B53636]/60" />
                                                                    <span className="text-xs font-semibold text-[#B53636] uppercase">Unreported</span>
                                                                </div>
                                                            </TableCell>
                                                            <TableCell className="py-5 text-right align-top pr-6">
                                                                <Badge variant="outline" className="px-2.5 py-0.5 text-xs font-mono">
                                                                    NA
                                                                </Badge>
                                                            </TableCell>
                                                            {isSuperUser && <TableCell className="py-5 align-top pr-6" />}
                                                        </TableRow>
                                                    ))}
                                                </TableBody>
                                            </Table>
                                        </div>
                                    )}
                                </CardContent>
                            </Card>

                            {/* Personnel Absence Protocol Section */}
                            {separatedStatuses.onLeave.length > 0 && (
                                <Card className="luxury-card overflow-hidden">
                                    <CardHeader className="px-6 sm:px-8 pt-6 pb-4 border-b border-[#E6DFD3] flex flex-row items-center justify-between">
                                        <div>
                                            <CardTitle className="text-xl font-semibold text-[#181512]">Personnel Absence Protocol</CardTitle>
                                            <p className="text-xs text-[#8E857B] mt-0.5">Team members on leave as of {format(selectedDate, 'EEEE, MMMM do, yyyy')}</p>
                                        </div>
                                        <Badge variant="brass" className="px-3.5 py-1 text-[10px] uppercase tracking-widest">
                                            {separatedStatuses.onLeave.length} PERSONNEL
                                        </Badge>
                                    </CardHeader>
                                    <CardContent className="p-6 sm:p-8">
                                        <div className="flex flex-wrap gap-4">
                                            {separatedStatuses.onLeave.map((status) => (
                                                <div
                                                    key={status.id}
                                                    className="bg-[#F5F2EB]/80 rounded-2xl p-5 border border-[#E6DFD3] hover:border-[#B08D57]/50 transition-all"
                                                >
                                                    <div className="flex flex-col">
                                                        <span className="font-semibold text-[#181512] text-sm">
                                                            {status.profiles?.full_name || 'Anonymous User'}
                                                        </span>
                                                        <div className="flex items-center gap-2 mt-2">
                                                            <Badge variant="outline" className="font-mono text-[10px] uppercase">
                                                                X{status.user_id.split("-")[0]}
                                                            </Badge>
                                                            <Badge variant="brass" className="text-[10px] uppercase">
                                                                {leaveTypeByUserId[status.user_id] || 'Leave'}
                                                            </Badge>
                                                        </div>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    </CardContent>
                                </Card>
                            )}

                            {/* Upcoming Schedule Overview */}
                            <Card className="luxury-card overflow-hidden">
                                <CardHeader className="px-6 sm:px-8 pt-6 pb-4 border-b border-[#E6DFD3] flex flex-row items-center justify-between gap-4">
                                    <div>
                                        <CardTitle className="text-xl font-semibold text-[#181512]">Upcoming Leaves &amp; Holidays</CardTitle>
                                        <p className="text-xs text-[#8E857B] mt-0.5">
                                            Timeline for the next {UPCOMING_HORIZON_DAYS} days
                                        </p>
                                    </div>
                                    {(loadingUpcomingLeaves || loadingUpcomingHolidays) ? (
                                        <Skeleton className="h-7 w-24 rounded-full" />
                                    ) : (
                                        <Badge variant="brass" className="px-3.5 py-1 text-[10px] uppercase tracking-widest">
                                            {scheduleTimeline.length} EVENTS
                                        </Badge>
                                    )}
                                </CardHeader>
                                <CardContent className="p-6 sm:p-8">
                                    {(loadingUpcomingLeaves || loadingUpcomingHolidays) ? (
                                        <div className="space-y-5">
                                            {[0, 1, 2].map((row) => (
                                                <div key={row} className="flex gap-4">
                                                    <Skeleton className="h-12 w-12 rounded-xl flex-shrink-0" />
                                                    <Skeleton className="h-10 w-48 rounded-xl" />
                                                </div>
                                            ))}
                                        </div>
                                    ) : !hasUpcomingSchedule ? (
                                        <div className="rounded-2xl border border-dashed border-[#E6DFD3] bg-[#F5F2EB]/60 px-6 py-10 text-center">
                                            <p className="text-sm text-[#8E857B]">No upcoming leaves or holidays in the next {UPCOMING_HORIZON_DAYS} days.</p>
                                        </div>
                                    ) : (
                                        <div className="relative py-4">
                                            {scheduleTimeline.length > 1 && (
                                                <div
                                                    className="absolute left-1/2 top-7 bottom-7 w-0.5 -translate-x-1/2 bg-[#E6DFD3]"
                                                    aria-hidden
                                                />
                                            )}

                                            <div className="space-y-7">
                                                {scheduleTimeline.map((group, groupIdx) => {
                                                    const isEven = groupIdx % 2 === 0;

                                                    const renderEventContent = (event: ScheduleTimelineEvent) => {
                                                        if (event.kind === 'holiday') {
                                                            return (
                                                                <div
                                                                    key={event.id}
                                                                    className="inline-flex max-w-full items-center gap-2.5 rounded-xl border border-[#E6DFD3] bg-[#FDFCFA] px-3.5 py-2 shadow-luxury-sm"
                                                                >
                                                                    <p className="text-xs font-semibold text-[#181512]">
                                                                        Holiday
                                                                    </p>
                                                                    <Badge variant="brass" className="text-[9px] uppercase">
                                                                        {event.description}
                                                                    </Badge>
                                                                </div>
                                                            );
                                                        }

                                                        return (
                                                            <div
                                                                key={event.id}
                                                                className="inline-flex max-w-full items-center gap-2.5 rounded-xl border border-[#E6DFD3] bg-[#FDFCFA] px-3.5 py-2 shadow-luxury-sm"
                                                            >
                                                                <p className="truncate text-xs font-semibold text-[#181512]">
                                                                    {event.leave.profiles?.full_name || 'Team member'}
                                                                </p>

                                                                <div className="flex flex-shrink-0 items-center gap-1.5">
                                                                    <Badge variant="brass" className="text-[9px] uppercase">
                                                                        {event.leave.type || 'Leave'}
                                                                    </Badge>
                                                                    {format(group.date, 'yyyy-MM-dd') === format(new Date(), 'yyyy-MM-dd') && (
                                                                        <span className="text-[9px] font-bold uppercase tracking-wider text-[#8A6A3A]">
                                                                            &bull; TODAY
                                                                        </span>
                                                                    )}
                                                                </div>
                                                            </div>
                                                        );
                                                    };

                                                    return (
                                                        <div key={group.date} className="grid grid-cols-[1fr,auto,1fr] items-center gap-3 sm:gap-6">
                                                            <div className="flex flex-wrap items-center justify-end gap-2">
                                                                {isEven && group.events.map(renderEventContent)}
                                                            </div>

                                                            <div className="relative z-10 flex flex-shrink-0 flex-col items-center">
                                                                <div className="flex h-14 w-12 flex-col items-center justify-center rounded-xl border border-[#E6DFD3] bg-[#FDFCFA] shadow-luxury-sm">
                                                                    <span className="text-[9px] font-bold uppercase tracking-wider text-[#B08D57]">
                                                                        {formatScheduleDay(group.date)}
                                                                    </span>
                                                                    <span className="text-sm font-mono font-bold leading-none text-[#181512]">
                                                                        {formatScheduleDayNumber(group.date)}
                                                                    </span>
                                                                    <span className="mt-0.5 text-[9px] font-bold uppercase tracking-wider text-[#8E857B]">
                                                                        {formatScheduleMonth(group.date)}
                                                                    </span>
                                                                </div>
                                                            </div>

                                                            <div className="flex flex-wrap items-center justify-start gap-2">
                                                                {!isEven && group.events.map(renderEventContent)}
                                                            </div>
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        </div>
                                    )}
                                </CardContent>
                            </Card>
                        </>
                    )}
                </div>
            </div>

            {/* Delete Confirmation Dialog */}
            <Dialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
                <DialogContent className="bg-[#FDFCFA] border border-[#E6DFD3] rounded-2xl p-8 shadow-luxury-lg">
                    <DialogHeader>
                        <DialogTitle className="text-2xl font-semibold text-[#181512]">Delete status entry?</DialogTitle>
                        <DialogDescription className="text-sm text-[#575049] mt-2 leading-relaxed">
                            This will permanently remove this reporter&apos;s metrics from the daily logs. This action <span className="text-[#B53636] font-semibold">cannot be undone</span>.
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter className="gap-3 mt-6">
                        <Button
                            variant="outline"
                            className="rounded-xl px-6 h-10 text-xs font-semibold uppercase tracking-[0.14em]"
                            onClick={() => setIsDeleteDialogOpen(false)}
                            disabled={actionLoading}
                        >
                            Cancel
                        </Button>
                        <Button
                            variant="destructive"
                            className="rounded-xl px-6 h-10 text-xs font-semibold uppercase tracking-[0.14em]"
                            onClick={confirmDelete}
                            disabled={actionLoading}
                        >
                            {actionLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                            Confirm Delete
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
};

export default DailyStatus;
