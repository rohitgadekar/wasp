import { useState, useEffect, useMemo, useRef } from 'react';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useUserRole } from '@/hooks/useUserRole';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/lib/auth';
import { useToast } from '@/hooks/use-toast';
import { useTitle } from '@/hooks/use-title';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { format, isSameDay, startOfMonth, endOfMonth, eachDayOfInterval, addMonths, subMonths, parseISO, isValid, differenceInCalendarDays, isAfter, isBefore, startOfDay, isWeekend as isWeekendFn, compareAsc } from 'date-fns';
import { ChevronLeft, ChevronRight, Calendar as CalendarIcon, UserPlus, Trash2, Pencil, Loader2, Plane, Palmtree, Clock, Info, TrendingUp, ChevronDown, Check, TentTree, Hospital, Siren } from 'lucide-react';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
interface Leave {
    id: string;
    user_id: string;
    start_date: string;
    end_date: string;
    type: string;
    assigned_by: string;
    profiles?: { full_name: string };
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const LEAVE_TYPES = ['Vacation', 'Sick Leave', 'Personal Leave', 'Emergency Leave', 'Maternity/Paternity', 'Public Holiday', 'Other'];

/** Groups an array of dates into contiguous calendar-day blocks. */
const groupIntoContinuousRanges = (days: Date[]): { start: Date; end: Date }[] => {
    if (days.length === 0) return [];
    const sorted = [...days].sort(compareAsc);
    const ranges: { start: Date; end: Date }[] = [];
    let rangeStart = sorted[0];
    let rangeEnd = sorted[0];
    for (let i = 1; i < sorted.length; i++) {
        if (differenceInCalendarDays(sorted[i], rangeEnd) === 1) {
            rangeEnd = sorted[i];
        } else {
            ranges.push({ start: rangeStart, end: rangeEnd });
            rangeStart = sorted[i];
            rangeEnd = sorted[i];
        }
    }
    ranges.push({ start: rangeStart, end: rangeEnd });
    return ranges;
};

/** Extracts and sorts unique working days from an array of leave records. */
const extractWorkingDays = (leaveList: { start_date: string; end_date: string }[]) => {
    const daysMap = new Map<string, Date>();
    leaveList.forEach(l => {
        const s = parseISO(l.start_date);
        const e = parseISO(l.end_date);
        const days = eachDayOfInterval({ start: s, end: e }).filter(d => !isWeekendFn(d));
        days.forEach(d => {
            daysMap.set(format(d, 'yyyy-MM-dd'), d);
        });
    });
    return Array.from(daysMap.values()).sort(compareAsc);
};

/** Returns uppercase initials (e.g. "RG") for a member full name. */
const getInitials = (name?: string | null) => {
    if (!name) return 'U';
    const parts = name.trim().split(/\s+/);
    if (parts.length >= 2) {
        return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    }
    return name.slice(0, 2).toUpperCase();
};

const labelClasses = "text-[10px] font-bold uppercase tracking-[0.18em] text-[#8A6A3A] block mb-1.5";

const Leaves = () => {
    const { user } = useAuth();
    const { role, isSuperUser, canManageLeaves } = useUserRole();
    const { toast } = useToast();
    const queryClient = useQueryClient();
    const [selectedDate, setSelectedDate] = useState<Date>(new Date());
    const [currentMonth, setCurrentMonth] = useState<Date>(new Date());
    const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
    const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
    const [deletingLeaveRecords, setDeletingLeaveRecords] = useState<Leave[]>([]);
    const [datesToDelete, setDatesToDelete] = useState<Date[]>([]);
    const [allUserLeaveDays, setAllUserLeaveDays] = useState<Date[]>([]);
    const [deleteDialogMonth, setDeleteDialogMonth] = useState<Date>(new Date());
    const [editingLeaveIds, setEditingLeaveIds] = useState<string[]>([]);
    const [actionLoading, setActionLoading] = useState(false);
    const [dialogCalendarMonth, setDialogCalendarMonth] = useState(new Date());

    const [newLeave, setNewLeave] = useState({
        userId: '',
        selectedDays: [] as Date[],
        type: 'Vacation'
    });

    useTitle('Leave Calendar');

    const EXCLUDED_EMAILS = useMemo(() => [
        'rohit@apex.com',
        'pankaj@apex.com',
        'tschellenberg@spscommerce.com',
        'amit.gilda@bristlecone.com',
        'pankaj.patil@bristlecone.com',
        'aditya.sanjay.dahe@bristlecone.com'
    ].map(e => e.toLowerCase()), []);

    // Fetch all profiles for moderator to assign leaves
    const { data: profiles = [] } = useQuery({
        queryKey: ['profiles-list'],
        queryFn: async () => {
            const { data } = await supabase.from('profiles').select('id, full_name, email').order('full_name');
            if (!data) return [];
            return data.filter(p => !EXCLUDED_EMAILS.includes(p.email?.toLowerCase() || ''));
        },
        enabled: canManageLeaves
    });

    // Fetch leaves for the current month
    const { data: leaves = [], isLoading: loadingLeaves } = useQuery({
        queryKey: ['team_leaves', format(currentMonth, 'yyyy-MM')],
        queryFn: async () => {
            const start = format(startOfMonth(currentMonth), 'yyyy-MM-dd');
            const end = format(endOfMonth(currentMonth), 'yyyy-MM-dd');

            const { data, error } = await supabase
                .from('team_leaves')
                .select('*, profiles(full_name)')
                .lte('start_date', end)
                .gte('end_date', start);

            if (error) throw error;
            return data as Leave[];
        }
    });

    // Fetch holidays for the current month (main calendar)
    const { data: holidays = {} } = useQuery({
        queryKey: ['holidays', format(currentMonth, 'yyyy-MM')],
        queryFn: async () => {
            const start = startOfMonth(currentMonth);
            const end = endOfMonth(currentMonth);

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

    // Fetch holidays for the dialog calendars (assign/edit and delete) — covers both visible months in the 2-month view
    const activeDialogMonth = isDeleteDialogOpen ? deleteDialogMonth : dialogCalendarMonth;
    const { data: dialogHolidays = {} } = useQuery({
        queryKey: ['holidays-dialog', format(activeDialogMonth, 'yyyy-MM')],
        queryFn: async () => {
            const start = startOfMonth(activeDialogMonth);
            const end = endOfMonth(addMonths(activeDialogMonth, 1)); // +1 for right-side month
            const { data } = await supabase
                .from('holidays' as any)
                .select('date, description')
                .gte('date', format(start, 'yyyy-MM-dd'))
                .lte('date', format(end, 'yyyy-MM-dd'));
            const map: Record<string, string> = {};
            data?.forEach((h: any) => map[h.date] = h.description);
            return map;
        },
        enabled: isAddDialogOpen || isDeleteDialogOpen
    });

    const dialogHolidayDates = useMemo(() =>
        Object.keys(dialogHolidays).map(d => parseISO(d)),
        [dialogHolidays]
    );

    // Setup Realtime subscription
    useEffect(() => {
        const channel = supabase
            .channel('team_leaves_changes')
            .on('postgres_changes', { event: '*', schema: 'public', table: 'team_leaves' }, () => {
                queryClient.invalidateQueries({ queryKey: ['team_leaves'] });
            })
            .subscribe();

        return () => {
            supabase.removeChannel(channel);
        };
    }, [queryClient]);

    const userSummaries = useMemo(() => {
        const summary: Record<string, { name: string, totalDays: number, leaveTypes: Set<string>, dateRanges: string[] }> = {};

        leaves.forEach(leave => {
            const uid = leave.user_id;
            const start = parseISO(leave.start_date);
            const end = parseISO(leave.end_date);

            const monthStart = startOfMonth(currentMonth);
            const monthEnd = endOfMonth(currentMonth);

            const effectiveStart = start < monthStart ? monthStart : start;
            const effectiveEnd = end > monthEnd ? monthEnd : end;

            const days = differenceInCalendarDays(effectiveEnd, effectiveStart) + 1;

            if (days <= 0) return;

            if (!summary[uid]) {
                summary[uid] = {
                    name: leave.profiles?.full_name || 'Unknown User',
                    totalDays: 0,
                    leaveTypes: new Set(),
                    dateRanges: []
                };
            }
            summary[uid].totalDays += days;
            summary[uid].leaveTypes.add(leave.type);

            const rangeStr = isSameDay(start, end)
                ? format(start, 'MMM dd')
                : `${format(start, 'MMM dd')} – ${format(end, 'MMM dd')}`;
            summary[uid].dateRanges.push(rangeStr);
        });

        return Object.values(summary).sort((a, b) => b.totalDays - a.totalDays);
    }, [leaves, currentMonth]);

    const leavesOnSelectedDate = useMemo(() => {
        return leaves.filter(leave => {
            const start = parseISO(leave.start_date);
            const end = parseISO(leave.end_date);
            const selected = new Date(selectedDate.setHours(0, 0, 0, 0));
            return selected >= start && selected <= end;
        });
    }, [leaves, selectedDate]);

    const handleSaveLeave = async () => {
        if (!newLeave.userId || newLeave.selectedDays.length === 0) {
            toast({ title: "Please fill all fields", description: "Select a member and at least one working day.", variant: "destructive" });
            return;
        }

        setActionLoading(true);

        try {
            // If editing, remove the old leave records and their log entries first
            if (editingLeaveIds.length > 0) {
                const { data: oldLeaves } = await supabase
                    .from('team_leaves')
                    .select('*')
                    .in('id', editingLeaveIds);

                await supabase
                    .from('team_leaves')
                    .delete()
                    .in('id', editingLeaveIds);

                if (oldLeaves && oldLeaves.length > 0) {
                    for (const oldLeave of oldLeaves) {
                        await supabase
                            .from('daily_task_status')
                            .delete()
                            .eq('user_id', oldLeave.user_id)
                            .gte('date', oldLeave.start_date)
                            .lte('date', oldLeave.end_date)
                            .contains('new_dev', ['ON LEAVE']);
                    }
                }
            }

            // Group selected days into contiguous blocks → one leave row per block
            const ranges = groupIntoContinuousRanges(newLeave.selectedDays);
            const leaveInserts = ranges.map(range => ({
                user_id: newLeave.userId,
                start_date: format(range.start, 'yyyy-MM-dd'),
                end_date: format(range.end, 'yyyy-MM-dd'),
                type: newLeave.type,
                assigned_by: user?.id
            }));

            const { error } = await supabase.from('team_leaves').insert(leaveInserts);

            if (error) {
                toast({ title: editingLeaveIds.length > 0 ? "Failed to update leave" : "Failed to assign leave", description: error.message, variant: "destructive" });
            } else {
                // Upsert daily_task_status for each individually selected day
                const statusEntries = newLeave.selectedDays.map(date => ({
                    user_id: newLeave.userId,
                    date: format(startOfDay(date), 'yyyy-MM-dd'),
                    new_dev: ['ON LEAVE'],
                    updates: ['ON LEAVE']
                }));

                const { error: statusError } = await supabase
                    .from('daily_task_status')
                    .upsert(statusEntries, { onConflict: 'user_id,date' });

                if (statusError) {
                    console.error("Failed to sync logs:", statusError);
                    toast({
                        title: "Leave saved, but log sync failed",
                        description: "Manual log entry may be required.",
                        variant: "destructive"
                    });
                } else {
                    toast({ title: editingLeaveIds.length > 0 ? "Leave & Logs updated successfully!" : "Leave & Logs synchronized successfully!" });
                }

                setIsAddDialogOpen(false);
                setEditingLeaveIds([]);
                setNewLeave({ userId: '', selectedDays: [], type: 'Vacation' });
            }
        } finally {
            setActionLoading(false);
        }
    };

    const handleEditLeave = async (leave: Leave) => {
        const start = parseISO(leave.start_date);

        // Immediate local match from current month's leaves so UI opens instantly
        const localMatches = leaves.filter(
            l => l.user_id === leave.user_id && l.type === leave.type
        );
        const initialLeaves = localMatches.length > 0 ? localMatches : [leave];

        setEditingLeaveIds(initialLeaves.map(l => l.id));
        setNewLeave({
            userId: leave.user_id,
            selectedDays: extractWorkingDays(initialLeaves),
            type: leave.type
        });
        setDialogCalendarMonth(start);
        lastClickedDayRef.current = null;
        setIsAddDialogOpen(true);

        // Also query DB for all leaves in the visible 2-month window for this user & type
        try {
            const windowStart = format(startOfMonth(start), 'yyyy-MM-dd');
            const windowEnd = format(endOfMonth(addMonths(start, 1)), 'yyyy-MM-dd');
            const { data: dbLeaves } = await supabase
                .from('team_leaves')
                .select('*')
                .eq('user_id', leave.user_id)
                .eq('type', leave.type)
                .lte('start_date', windowEnd)
                .gte('end_date', windowStart);

            if (dbLeaves && dbLeaves.length > 0) {
                setEditingLeaveIds(dbLeaves.map(l => l.id));
                setNewLeave(prev => ({
                    ...prev,
                    selectedDays: extractWorkingDays(dbLeaves)
                }));
            }
        } catch (e) {
            console.error("Failed to fetch all related leaves for editing:", e);
        }
    };

    // Anchor for Ctrl/Cmd+click range fill
    const lastClickedDayRef = useRef<Date | null>(null);

    // Centralised disabled-day predicate — used by Calendar and by the handler guard
    const isDisabledDay = (date: Date) =>
        isWeekendFn(date) || dialogHolidayDates.some(h => isSameDay(h, date));

    const handleLeaveSelect = (
        days: Date[] | undefined,
        clickedDay: Date,
        _modifiers: Record<string, boolean>,
        e: React.MouseEvent | React.KeyboardEvent
    ) => {
        // Hard guard — never allow disabled days through (weekends / holidays)
        if (isDisabledDay(clickedDay)) return;

        const isRangeFill = (e as React.MouseEvent).ctrlKey || (e as React.MouseEvent).metaKey;

        if (isRangeFill && lastClickedDayRef.current) {
            // Fill every working, non-holiday day between anchor and clicked day
            const anchor = lastClickedDayRef.current;
            const start = compareAsc(anchor, clickedDay) <= 0 ? anchor : clickedDay;
            const end = compareAsc(anchor, clickedDay) <= 0 ? clickedDay : anchor;
            const rangeDays = eachDayOfInterval({ start, end }).filter(d => !isDisabledDay(d));
            setNewLeave(prev => {
                const merged = [...prev.selectedDays];
                rangeDays.forEach(d => {
                    if (!merged.some(s => isSameDay(s, d))) merged.push(d);
                });
                return { ...prev, selectedDays: merged };
            });
            // Keep the same anchor so repeated Ctrl+clicks extend from the same point
        } else {
            // Normal toggle — use what react-day-picker computed
            setNewLeave(prev => ({ ...prev, selectedDays: days ?? [] }));
            lastClickedDayRef.current = clickedDay;
        }
    };

    const lastClickedDeleteDayRef = useRef<Date | null>(null);

    const handleDeleteDateSelect = (
        days: Date[] | undefined,
        clickedDay: Date,
        _modifiers: Record<string, boolean>,
        e: React.MouseEvent | React.KeyboardEvent
    ) => {
        // Only allow toggling dates that are part of this user's leave
        if (!allUserLeaveDays.some(d => isSameDay(d, clickedDay))) return;

        const isRangeFill = (e as React.MouseEvent).ctrlKey || (e as React.MouseEvent).metaKey;

        if (isRangeFill && lastClickedDeleteDayRef.current) {
            const anchor = lastClickedDeleteDayRef.current;
            const start = compareAsc(anchor, clickedDay) <= 0 ? anchor : clickedDay;
            const end = compareAsc(anchor, clickedDay) <= 0 ? clickedDay : anchor;
            const rangeDays = eachDayOfInterval({ start, end }).filter(d =>
                allUserLeaveDays.some(ald => isSameDay(ald, d))
            );
            setDatesToDelete(prev => {
                const merged = [...prev];
                rangeDays.forEach(d => {
                    if (!merged.some(s => isSameDay(s, d))) merged.push(d);
                });
                return merged;
            });
        } else {
            const validSelected = (days ?? []).filter(d =>
                allUserLeaveDays.some(ald => isSameDay(ald, d))
            );
            setDatesToDelete(validSelected);
            lastClickedDeleteDayRef.current = clickedDay;
        }
    };

    const confirmDeleteLeave = async (leave: Leave) => {
        const start = parseISO(leave.start_date);

        // Immediate local match from current month's leaves so UI opens instantly
        const localMatches = leaves.filter(
            l => l.user_id === leave.user_id && l.type === leave.type
        );
        const initialLeaves = localMatches.length > 0 ? localMatches : [leave];
        const allWorkingDays = extractWorkingDays(initialLeaves);

        setDeletingLeaveRecords(initialLeaves);
        setDatesToDelete(allWorkingDays);
        setAllUserLeaveDays(allWorkingDays);
        setDeleteDialogMonth(start);
        lastClickedDeleteDayRef.current = null;
        setIsDeleteDialogOpen(true);

        // Also query DB for all leaves in the visible 2-month window for this user & type
        try {
            const windowStart = format(startOfMonth(start), 'yyyy-MM-dd');
            const windowEnd = format(endOfMonth(addMonths(start, 1)), 'yyyy-MM-dd');
            const { data: dbLeaves } = await supabase
                .from('team_leaves')
                .select('*')
                .eq('user_id', leave.user_id)
                .eq('type', leave.type)
                .lte('start_date', windowEnd)
                .gte('end_date', windowStart);

            if (dbLeaves && dbLeaves.length > 0) {
                const dbWorkingDays = extractWorkingDays(dbLeaves);
                setDeletingLeaveRecords(dbLeaves);
                setDatesToDelete(dbWorkingDays);
                setAllUserLeaveDays(dbWorkingDays);
            }
        } catch (e) {
            console.error("Failed to fetch all related leaves for deletion:", e);
        }
    };

    const handleDeleteLeave = async () => {
        if (deletingLeaveRecords.length === 0 || datesToDelete.length === 0) return;

        setActionLoading(true);

        try {
            const recordIds = deletingLeaveRecords.map(r => r.id);
            const userId = deletingLeaveRecords[0].user_id;
            const leaveType = deletingLeaveRecords[0].type;

            // 1. Delete the old leave records for this user/period
            const { error: deleteError } = await supabase
                .from('team_leaves')
                .delete()
                .in('id', recordIds);

            if (deleteError) {
                toast({ title: "Failed to delete leave", description: deleteError.message, variant: "destructive" });
                return;
            }

            // 2. Delete task status logs for all datesToDelete
            for (const d of datesToDelete) {
                await supabase
                    .from('daily_task_status')
                    .delete()
                    .eq('user_id', userId)
                    .eq('date', format(startOfDay(d), 'yyyy-MM-dd'))
                    .contains('new_dev', ['ON LEAVE']);
            }

            // 3. Compute remaining leave days (allUserLeaveDays minus datesToDelete)
            const remainingDays = allUserLeaveDays.filter(
                d => !datesToDelete.some(dtd => isSameDay(dtd, d))
            );

            // 4. If there are remaining leave days, insert new contiguous ranges for them
            if (remainingDays.length > 0) {
                const newRanges = groupIntoContinuousRanges(remainingDays);
                const newInserts = newRanges.map(range => ({
                    user_id: userId,
                    start_date: format(range.start, 'yyyy-MM-dd'),
                    end_date: format(range.end, 'yyyy-MM-dd'),
                    type: leaveType,
                    assigned_by: user?.id
                }));

                await supabase.from('team_leaves').insert(newInserts);
            }

            toast({
                title: remainingDays.length > 0
                    ? "Selected leave dates removed successfully!"
                    : "Leave completely removed successfully!"
            });

            setIsDeleteDialogOpen(false);
            setDeletingLeaveRecords([]);
            setDatesToDelete([]);
            setAllUserLeaveDays([]);
        } catch (e: any) {
            console.error("Delete leave error:", e);
            toast({ title: "Error deleting leave", description: e.message, variant: "destructive" });
        } finally {
            setActionLoading(false);
        }
    };

    const prevMonth = () => setCurrentMonth(subMonths(currentMonth, 1));
    const nextMonth = () => setCurrentMonth(addMonths(currentMonth, 1));

    const days = eachDayOfInterval({
        start: startOfMonth(currentMonth),
        end: endOfMonth(currentMonth)
    });

    const leadingDays = Array(startOfMonth(currentMonth).getDay()).fill(null);

    const getDayStatus = (day: Date) => {
        const dayStr = format(day, 'yyyy-MM-dd');
        const dayLeaves = leaves.filter(l => {
            const start = l.start_date;
            const end = l.end_date;
            return dayStr >= start && dayStr <= end;
        });
        return dayLeaves;
    };

    const selectedMemberName = profiles.find(p => p.id === newLeave.userId)?.full_name;

    // Compute range-start / range-middle / range-end sets from the selected days so
    // the calendar cell CSS can draw the pill band between contiguous groups.
    const leaveRangeModifiers = useMemo(() => {
        const groups = groupIntoContinuousRanges(newLeave.selectedDays);
        // Only multi-day groups get the band treatment; single days stay as plain circles
        const multiGroups = groups.filter(g => !isSameDay(g.start, g.end));
        const rangeStart = multiGroups.map(g => g.start);
        const rangeEnd = multiGroups.map(g => g.end);
        const rangeMiddle = newLeave.selectedDays.filter(d =>
            !rangeStart.some(s => isSameDay(s, d)) &&
            !rangeEnd.some(e => isSameDay(e, d)) &&
            multiGroups.some(g => d > g.start && d < g.end)
        );
        return { rangeStart, rangeEnd, rangeMiddle };
    }, [newLeave.selectedDays]);

    const deleteRangeModifiers = useMemo(() => {
        const groups = groupIntoContinuousRanges(datesToDelete);
        const multiGroups = groups.filter(g => !isSameDay(g.start, g.end));
        const rangeStart = multiGroups.map(g => g.start);
        const rangeEnd = multiGroups.map(g => g.end);
        const rangeMiddle = datesToDelete.filter(d =>
            !rangeStart.some(s => isSameDay(s, d)) &&
            !rangeEnd.some(e => isSameDay(e, d)) &&
            multiGroups.some(g => d > g.start && d < g.end)
        );
        return { rangeStart, rangeEnd, rangeMiddle };
    }, [datesToDelete]);

    return (
        <div className="relative min-h-screen">
            <div className="relative space-y-8 mx-auto py-8 sm:py-12 max-w-[1400px] z-10">

                {/* Page Header */}
                <div className="text-center flex flex-col items-center justify-center space-y-3">
                    <div className="luxury-eyebrow">
                        <span className="h-1.5 w-1.5 rounded-full bg-[#B08D57]" />
                        Leave Calendar
                    </div>
                    <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-[#181512]">
                        Availability &amp; <span className="font-serif italic font-medium text-[#8A6A3A]">Schedule</span>
                    </h1>
                    <p className="text-sm text-[#575049]">
                        Team time-off orchestration, public holidays, and capacity visibility.
                    </p>
                </div>

                {/* Top Section: Selected Day Details & Quick Stat */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">

                    {/* Selected Day Details Card */}
                    <Card className="lg:col-span-8 luxury-card overflow-hidden">
                        <CardHeader className="px-6 sm:px-7 pt-6 pb-4 border-b border-[#E6DFD3]">
                            <div className="flex flex-wrap items-center justify-between gap-4">
                                <div>
                                    <div className="flex items-center gap-2.5 flex-wrap">
                                        <h3 className="text-xl md:text-2xl font-semibold text-[#181512]">
                                            {format(selectedDate, "do MMMM yyyy")}
                                        </h3>
                                        {holidays[format(selectedDate, 'yyyy-MM-dd')] && (
                                            <Badge className="bg-[#F3EFFA] text-[#5B3D99] border border-[#5B3D99]/25 text-[10px] font-bold uppercase tracking-wider">
                                                {holidays[format(selectedDate, 'yyyy-MM-dd')]}
                                            </Badge>
                                        )}
                                    </div>
                                    <p className="text-[11px] font-semibold tracking-[0.16em] uppercase mt-1 text-[#8E857B]">
                                        {format(selectedDate, "EEEE")} &bull; {leavesOnSelectedDate.length} Member{leavesOnSelectedDate.length !== 1 ? 's' : ''} on Leave
                                    </p>
                                </div>

                                {canManageLeaves && (
                                    <Button
                                        onClick={() => {
                                            setEditingLeaveIds([]);
                                            setNewLeave({
                                                userId: '',
                                                selectedDays: [],
                                                type: 'Vacation'
                                            });
                                            setDialogCalendarMonth(selectedDate);
                                            lastClickedDayRef.current = null;
                                            setIsAddDialogOpen(true);
                                        }}
                                        className="rounded-xl px-5 h-10 luxury-btn-primary text-xs font-semibold uppercase tracking-[0.14em] gap-2"
                                    >
                                        <UserPlus className="w-3.5 h-3.5 text-[#DFC9A6]" />
                                        <span>Assign Leave</span>
                                    </Button>
                                )}
                            </div>
                        </CardHeader>

                        <CardContent className="px-6 sm:px-7 py-5">
                            {loadingLeaves ? (
                                <div className="flex items-center justify-center py-6">
                                    <Loader2 className="w-6 h-6 animate-spin text-[#B08D57]" />
                                </div>
                            ) : leavesOnSelectedDate.length > 0 ? (
                                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                                    {leavesOnSelectedDate.map(leave => (
                                        <div
                                            key={leave.id}
                                            className="flex items-center justify-between p-3 rounded-xl border border-[#E6DFD3] bg-[#F5F2EB]/60 group transition-all hover:border-[#B08D57]/50"
                                        >
                                            <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                                <div className="w-9 h-9 text-[11px] rounded-xl bg-[#F5EFE4] border border-[#E6DFD3] text-[#8A6A3A] flex items-center justify-center font-bold uppercase flex-shrink-0">
                                                    {getInitials(leave.profiles?.full_name)}
                                                </div>
                                                <div className="min-w-0 flex-1">
                                                    <p className="font-semibold text-xs truncate text-[#181512]">
                                                        {leave.profiles?.full_name}
                                                    </p>
                                                    <p className="text-[11px] font-medium flex items-center gap-1 mt-0.5 text-[#8E857B]">
                                                        {leave.type.toLowerCase() === 'personal leave' || leave.type.toLowerCase() === 'vacation' ? <TentTree className="w-3 h-3 text-[#B08D57]" /> : leave.type.toLowerCase() === "sick leave" ? <Hospital className="w-3 h-3 text-[#2D5D8A]" /> : <Siren className="w-3 h-3 text-[#B53636]" />}
                                                        <span className="truncate">{leave.type}</span>
                                                    </p>
                                                </div>
                                            </div>
                                            {canManageLeaves && (
                                                <div className="flex items-center gap-1 ml-2">
                                                    <button
                                                        type="button"
                                                        className="border border-[#E6DFD3] bg-[#FDFCFA] hover:bg-[#EFECE4] text-[#575049] rounded-full p-1.5 transition-colors"
                                                        onClick={() => handleEditLeave(leave)}
                                                        title="Edit Leave"
                                                    >
                                                        <Pencil className="w-3 h-3" />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className="border border-[#B53636]/25 bg-[#FDF0F0] hover:bg-[#B53636]/15 text-[#B53636] rounded-full p-1.5 transition-colors"
                                                        onClick={() => confirmDeleteLeave(leave)}
                                                        title="Delete Leave"
                                                    >
                                                        <Trash2 className="w-3 h-3" />
                                                    </button>
                                                </div>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <div className="text-center py-6 px-4 rounded-xl border border-dashed border-[#E6DFD3]">
                                    <p className="text-xs font-medium text-[#8E857B]">
                                        No absence records for {format(selectedDate, "do MMMM")}. Click any day below or click &ldquo;Assign Leave&rdquo; to add.
                                    </p>
                                </div>
                            )}
                        </CardContent>
                    </Card>

                    {/* Quick Stat Card */}
                    <Card className="lg:col-span-4 luxury-header-band rounded-2xl border border-[#B08D57]/30 overflow-hidden shadow-luxury-md flex flex-col justify-between">
                        <CardHeader className="px-7 pt-6 pb-2">
                            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#DFC9A6]/80">Monthly Personnel</p>
                        </CardHeader>
                        <CardContent className="px-7 pb-6 pt-0 space-y-4">
                            {loadingLeaves ? (
                                <Loader2 className="w-5 h-5 animate-spin mt-1 text-[#DFC9A6]" />
                            ) : (
                                <div>
                                    <p className="text-4xl font-mono font-semibold tabular-nums text-[#F9F7F3]">
                                        {userSummaries.length}{' '}
                                        <span className="text-sm font-sans font-medium text-[#DFC9A6]">Members on leave</span>
                                    </p>
                                    <p className="text-xs font-medium mt-1 text-[#DFC9A6]/70">
                                        in {format(currentMonth, "MMMM yyyy")}
                                    </p>
                                </div>
                            )}
                            <div className="pt-3 border-t border-[#B08D57]/25 flex items-center justify-between text-xs">
                                <span className="text-[#DFC9A6]/75">Total days off</span>
                                <span className="font-mono font-semibold text-[#F9F7F3]">
                                    {userSummaries.reduce((sum, u) => sum + u.totalDays, 0)} days
                                </span>
                            </div>
                        </CardContent>
                    </Card>
                </div>

                {/* Full Width Calendar Section */}
                <Card className="w-full luxury-card overflow-hidden">
                    <CardHeader className="px-6 sm:px-8 pt-6 pb-4 border-b border-[#E6DFD3]">
                        <div className="flex items-center justify-between">
                            <div>
                                <h2 className="text-2xl font-semibold text-[#181512]">
                                    {format(currentMonth, "MMMM yyyy")}
                                </h2>
                                <p className="text-[10px] font-semibold tracking-[0.2em] uppercase mt-0.5 text-[#8E857B]">
                                    Schedules &amp; Availability
                                </p>
                            </div>
                            <div className="flex items-center gap-2">
                                <Button
                                    variant="outline"
                                    size="icon"
                                    onClick={prevMonth}
                                    className="w-9 h-9 rounded-full"
                                >
                                    <ChevronLeft className="w-4 h-4 text-[#8A6A3A]" />
                                </Button>
                                <Button
                                    variant="outline"
                                    size="icon"
                                    onClick={nextMonth}
                                    className="w-9 h-9 rounded-full"
                                >
                                    <ChevronRight className="w-4 h-4 text-[#8A6A3A]" />
                                </Button>
                            </div>
                        </div>
                    </CardHeader>

                    <CardContent className="px-4 sm:px-6 md:px-8 pb-8 pt-4">
                        <div className="grid grid-cols-7 gap-1 md:gap-2 mb-2">
                            {WEEKDAYS.map(day => (
                                <div key={day} className="text-center py-2 text-[10px] font-bold uppercase tracking-[0.2em] text-[#8A6A3A]">
                                    {day}
                                </div>
                            ))}
                        </div>

                        <div className="grid grid-cols-7 gap-1.5 md:gap-2.5">
                            {leadingDays.map((_, i) => (
                                <div key={`empty-${i}`} className="min-h-[110px] md:min-h-[124px] rounded-2xl opacity-30 border border-dashed border-[#E6DFD3]" />
                            ))}
                            {days.map(day => {
                                const dayLeaves = getDayStatus(day);
                                const dayStr = format(day, 'yyyy-MM-dd');
                                const holiday = holidays[dayStr];
                                const isSelected = isSameDay(day, selectedDate);
                                const isToday = isSameDay(day, new Date());
                                const isWeekend = day.getDay() === 0 || day.getDay() === 6;

                                return (
                                    <div
                                        key={day.toISOString()}
                                        role="button"
                                        tabIndex={0}
                                        onClick={() => setSelectedDate(day)}
                                        onDoubleClick={() => {
                                            if (canManageLeaves) {
                                                const isHoliday = holidays[dayStr];
                                                setSelectedDate(day);
                                                setEditingLeaveIds([]);
                                                const isWorkday = !isWeekendFn(day);
                                                setNewLeave({
                                                    userId: '',
                                                    selectedDays: isWorkday && !isHoliday ? [day] : [],
                                                    type: 'Vacation'
                                                });
                                                setDialogCalendarMonth(day);
                                                lastClickedDayRef.current = isWorkday ? day : null;
                                                setIsAddDialogOpen(true);
                                            }
                                        }}
                                        onKeyDown={(e) => {
                                            if (e.key === 'Enter' || e.key === ' ') {
                                                e.preventDefault();
                                                setSelectedDate(day);
                                            }
                                        }}
                                        className={cn(
                                            "relative flex flex-col p-2 md:p-2.5 rounded-2xl transition-all group text-left cursor-pointer select-none border",
                                            "min-h-[112px] md:min-h-[126px]",
                                            isSelected
                                                ? "z-10 bg-[#181512] text-[#F9F7F3] border-[#B08D57] ring-2 ring-[#B08D57]/40 shadow-luxury-lg"
                                                : holiday
                                                    ? "bg-[#F3EFFA]/70 text-[#5B3D99] border-[#5B3D99]/25 hover:border-[#5B3D99]/50"
                                                    : isToday
                                                        ? "bg-[#F5EFE4] text-[#181512] border-[#B08D57]/60 shadow-luxury-sm"
                                                        : isWeekend
                                                            ? "bg-[#F2EFE8]/60 text-[#8E857B] border-[#E6DFD3]/70"
                                                            : "bg-[#FDFCFA] text-[#181512] border-[#E6DFD3] hover:border-[#B08D57]/60 hover:shadow-luxury-sm"
                                        )}
                                    >
                                        <div className="flex items-center justify-between w-full mb-1.5">
                                            <span
                                                className={cn(
                                                    "font-mono font-semibold text-xs w-6 h-6 flex items-center justify-center rounded-full transition-all",
                                                    isToday && !isSelected && "bg-[#B08D57] text-white font-bold",
                                                    isSelected && "bg-[#DFC9A6] text-[#181512] font-bold"
                                                )}
                                            >
                                                {format(day, "d")}
                                            </span>

                                            {holiday && (
                                                <span
                                                    className={cn(
                                                        "text-[8px] md:text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-md truncate max-w-[70px] md:max-w-[95px]",
                                                        isSelected
                                                            ? "bg-white/15 text-[#F9F7F3]"
                                                            : "bg-[#5B3D99]/10 text-[#5B3D99]"
                                                    )}
                                                    title={holiday}
                                                >
                                                    {holiday}
                                                </span>
                                            )}
                                        </div>

                                        <div className="w-full space-y-1 flex-1 overflow-hidden">
                                            {dayLeaves.slice(0, 2).map((l) => {
                                                const isSick = l.type.toLowerCase().includes('sick');
                                                return (
                                                    <div
                                                        key={l.id}
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            setSelectedDate(day);
                                                        }}
                                                        onDoubleClick={(e) => {
                                                            e.stopPropagation();
                                                            if (canManageLeaves) {
                                                                handleEditLeave(l);
                                                            }
                                                        }}
                                                        className={cn(
                                                            "w-full flex items-center gap-1.5 px-1.5 py-1 rounded-lg text-left overflow-hidden transition-all cursor-pointer border",
                                                            isSelected
                                                                ? "bg-white/10 text-[#F9F7F3] border-white/15 hover:bg-white/15"
                                                                : isSick
                                                                    ? "bg-[#EFF5FA] text-[#2D5D8A] border-[#2D5D8A]/25 hover:brightness-95"
                                                                    : "bg-[#F5EFE4] text-[#575049] border-[#DFC9A6]/70 hover:brightness-95"
                                                        )}
                                                        title={`${l.profiles?.full_name || 'Member'} (${l.type}) • Double-click to edit`}
                                                    >
                                                        <div
                                                            className={cn(
                                                                "w-4 h-4 rounded-full flex items-center justify-center flex-shrink-0 text-[7px] font-bold uppercase",
                                                                isSelected
                                                                    ? "bg-white/20 text-white"
                                                                    : isSick
                                                                        ? "bg-[#2D5D8A]/20 text-[#2D5D8A]"
                                                                        : "bg-[#B08D57]/25 text-[#8A6A3A]"
                                                            )}
                                                        >
                                                            {getInitials(l.profiles?.full_name)}
                                                        </div>
                                                        <span className="truncate text-[10px] font-semibold leading-tight">
                                                            {l.profiles?.full_name || 'Member'}
                                                        </span>
                                                    </div>
                                                );
                                            })}

                                            {dayLeaves.length > 2 && (
                                                <Popover>
                                                    <PopoverTrigger asChild>
                                                        <button
                                                            type="button"
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                setSelectedDate(day);
                                                            }}
                                                            className={cn(
                                                                "inline-flex items-center gap-1 text-[9px] font-bold px-2 py-0.5 rounded-md transition-all cursor-pointer",
                                                                isSelected
                                                                    ? "bg-white/15 text-[#F9F7F3] hover:bg-white/25"
                                                                    : "bg-[#F5EFE4] text-[#8A6A3A] hover:bg-[#DFC9A6]/40 border border-[#DFC9A6]/60"
                                                            )}
                                                            title="Click to view all personnel on leave"
                                                        >
                                                            <span>+{dayLeaves.length - 2} more</span>
                                                        </button>
                                                    </PopoverTrigger>
                                                    <PopoverContent
                                                        align="start"
                                                        side="bottom"
                                                        className="w-64 p-3 rounded-2xl space-y-2 z-50"
                                                        onClick={(e) => e.stopPropagation()}
                                                    >
                                                        <div className="flex items-center justify-between border-b border-[#E6DFD3] pb-1.5">
                                                            <p className="text-[10px] font-bold uppercase tracking-wider text-[#8A6A3A]">
                                                                {format(day, "MMM do, yyyy")} &bull; {dayLeaves.length} on Leave
                                                            </p>
                                                        </div>
                                                        <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                                                            {dayLeaves.map((l) => {
                                                                const isSick = l.type.toLowerCase().includes('sick');
                                                                return (
                                                                    <div
                                                                        key={l.id}
                                                                        onClick={() => setSelectedDate(day)}
                                                                        onDoubleClick={(e) => {
                                                                            e.stopPropagation();
                                                                            if (canManageLeaves) handleEditLeave(l);
                                                                        }}
                                                                        className={cn(
                                                                            "flex items-center justify-between p-2 rounded-xl border transition-all cursor-pointer group",
                                                                            isSick
                                                                                ? "bg-[#EFF5FA] border-[#2D5D8A]/25"
                                                                                : "bg-[#F5EFE4]/70 border-[#DFC9A6]/60"
                                                                        )}
                                                                        title="Double-click to edit leave"
                                                                    >
                                                                        <div className="flex items-center gap-2 min-w-0 flex-1">
                                                                            <div
                                                                                className={cn(
                                                                                    "w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0 text-[8px] font-bold uppercase",
                                                                                    isSick ? "bg-[#2D5D8A]/20 text-[#2D5D8A]" : "bg-[#B08D57]/25 text-[#8A6A3A]"
                                                                                )}
                                                                            >
                                                                                {getInitials(l.profiles?.full_name)}
                                                                            </div>
                                                                            <div className="min-w-0 flex-1">
                                                                                <p className="font-semibold text-xs truncate text-[#181512]">
                                                                                    {l.profiles?.full_name}
                                                                                </p>
                                                                                <p className="text-[10px] font-medium text-[#8A6A3A]">
                                                                                    {l.type}
                                                                                </p>
                                                                            </div>
                                                                        </div>
                                                                        {canManageLeaves && (
                                                                            <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                                                                <span
                                                                                    className="p-1 hover:bg-[#EFECE4] rounded-full"
                                                                                    onClick={(e) => {
                                                                                        e.stopPropagation();
                                                                                        handleEditLeave(l);
                                                                                    }}
                                                                                    title="Edit"
                                                                                >
                                                                                    <Pencil className="w-3 h-3 text-[#8A6A3A]" />
                                                                                </span>
                                                                                <span
                                                                                    className="p-1 hover:bg-[#FDF0F0] rounded-full"
                                                                                    onClick={(e) => {
                                                                                        e.stopPropagation();
                                                                                        confirmDeleteLeave(l);
                                                                                    }}
                                                                                    title="Delete"
                                                                                >
                                                                                    <Trash2 className="w-3 h-3 text-[#B53636]" />
                                                                                </span>
                                                                            </div>
                                                                        )}
                                                                    </div>
                                                                );
                                                            })}
                                                        </div>
                                                        <p className="text-[10px] text-[#8E857B] italic text-center pt-0.5">
                                                            Tip: Double-click any member to edit
                                                        </p>
                                                    </PopoverContent>
                                                </Popover>
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </CardContent>
                </Card>

                {/* Leaves Overview Section */}
                <div className="space-y-5">
                    <div>
                        <h2 className="text-2xl font-semibold text-[#181512]">
                            Leaves Overview
                        </h2>
                        <p className="text-sm font-medium mt-0.5 text-[#8E857B]">
                            Aggregated availability metrics for {format(currentMonth, "MMMM yyyy")}
                        </p>
                    </div>

                    <div className="h-px w-full bg-gradient-to-r from-[#B08D57]/60 via-[#E6DFD3] to-transparent" />

                    {userSummaries.length > 0 ? (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
                            {userSummaries.map((summary, idx) => (
                                <Card key={idx} className="luxury-card-hover overflow-hidden">
                                    <div className="p-5 space-y-4">
                                        <div className="flex items-center justify-between">
                                            <div className="w-10 h-10 text-xs rounded-xl bg-[#F5EFE4] border border-[#E6DFD3] text-[#8A6A3A] flex items-center justify-center font-bold uppercase">
                                                {getInitials(summary.name)}
                                            </div>
                                            <div className="text-right">
                                                <p className="text-[9px] font-bold uppercase tracking-[0.15em] text-[#8E857B]">Days Off</p>
                                                <p className="text-2xl font-mono font-semibold tabular-nums text-[#8A6A3A]">
                                                    {summary.totalDays}<span className="text-xs ml-0.5 text-[#8E857B]">d</span>
                                                </p>
                                            </div>
                                        </div>

                                        <div>
                                            <h4 className="font-semibold text-sm mb-2 truncate text-[#181512]">{summary.name}</h4>
                                            <div className="flex flex-wrap gap-1.5">
                                                {Array.from(summary.leaveTypes).map(type => (
                                                    <Badge key={type} variant="brass" className="text-[9px] uppercase px-2 py-0.5">
                                                        {type}
                                                    </Badge>
                                                ))}
                                            </div>
                                        </div>

                                        <div className="pt-3 border-t border-[#E6DFD3]/70 space-y-1.5">
                                            <p className="text-[9px] font-bold uppercase tracking-[0.15em] text-[#8E857B]">Schedule</p>
                                            {summary.dateRanges.map((range, i) => (
                                                <div key={i} className="flex items-center gap-2 text-[11px] font-medium text-[#575049]">
                                                    <div className="w-1.5 h-1.5 rounded-full flex-shrink-0 bg-[#B08D57]" />
                                                    {range}
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                </Card>
                            ))}
                        </div>
                    ) : (
                        <div className="text-center py-16 rounded-2xl border border-dashed border-[#E6DFD3] bg-[#FDFCFA]">
                            <Palmtree className="w-9 h-9 mx-auto mb-3 text-[#B08D57]/60" />
                            <p className="text-sm font-serif italic text-[#8E857B]">
                                No absence records available for this month.
                            </p>
                        </div>
                    )}
                </div>
            </div>

            {/* Add / Edit Leave Dialog */}
            <Dialog modal={false} open={isAddDialogOpen} onOpenChange={(open) => {
                setIsAddDialogOpen(open);
                if (!open) {
                    setEditingLeaveIds([]);
                    setNewLeave({ userId: '', selectedDays: [], type: 'Vacation' });
                }
            }}>
                <DialogContent className="p-0 gap-0 overflow-hidden border border-[#E6DFD3] shadow-luxury-lg max-w-lg rounded-2xl bg-[#FDFCFA]">
                    <div className="luxury-header-band px-7 pt-7 pb-5">
                        <div className="text-[10px] font-bold tracking-[0.24em] uppercase text-[#DFC9A6]/80 mb-1">
                            Schedule Management
                        </div>
                        <DialogHeader>
                            <DialogTitle className="text-2xl font-semibold text-[#F9F7F3]">
                                {editingLeaveIds.length > 0 ? 'Update Leave' : 'Assign Leave'}
                            </DialogTitle>
                        </DialogHeader>
                        <div className="absolute bottom-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-[#B08D57]/50 to-transparent" />
                    </div>

                    <div className="px-7 py-6 space-y-5">
                        <div className="space-y-1.5">
                            <div className="flex items-center justify-between">
                                <Label className={labelClasses}>Team Member</Label>
                                {editingLeaveIds.length > 0 && (
                                    <span className="text-[10px] font-semibold text-[#8A6A3A]">
                                        Locked for update
                                    </span>
                                )}
                            </div>
                            {editingLeaveIds.length > 0 ? (
                                <div className="w-full flex items-center justify-between pl-4 pr-3 h-11 rounded-xl border border-[#E6DFD3] bg-[#F5F2EB]/60 text-sm font-medium text-[#181512] cursor-not-allowed select-none">
                                    <span>{selectedMemberName || 'Team Member'}</span>
                                    <Badge variant="brass" className="text-[9px] uppercase tracking-wider">
                                        Fixed
                                    </Badge>
                                </div>
                            ) : (
                                <DropdownMenu modal={false}>
                                    <DropdownMenuTrigger asChild>
                                        <button
                                            className={cn(
                                                "w-full flex items-center justify-between pl-4 pr-3 h-11 rounded-xl border border-[#E6DFD3] bg-[#FDFCFA] text-sm font-medium transition-all focus:outline-none focus:border-[#B08D57]",
                                                newLeave.userId ? "text-[#181512]" : "text-[#8E857B]"
                                            )}
                                        >
                                            <span>{selectedMemberName || 'Select member…'}</span>
                                            <ChevronDown className="w-4 h-4 ml-2 flex-shrink-0 text-[#8E857B]" />
                                        </button>
                                    </DropdownMenuTrigger>
                                    <DropdownMenuContent className="w-[var(--radix-dropdown-menu-trigger-width)] max-h-56 overflow-y-auto rounded-2xl p-1.5">
                                        {profiles.map(p => (
                                            <DropdownMenuItem
                                                key={p.id}
                                                onClick={() => setNewLeave({ ...newLeave, userId: p.id })}
                                                className="flex items-center justify-between px-3 py-2 rounded-xl cursor-pointer text-sm font-medium"
                                            >
                                                {p.full_name}
                                                {newLeave.userId === p.id && <Check className="w-3.5 h-3.5 ml-2 text-[#B08D57]" />}
                                            </DropdownMenuItem>
                                        ))}
                                    </DropdownMenuContent>
                                </DropdownMenu>
                            )}
                        </div>

                        <div className="space-y-2">
                            <Label className={labelClasses}>Leave Days</Label>
                            <Popover>
                                <PopoverTrigger asChild>
                                    <Button
                                        variant="outline"
                                        className={cn(
                                            "w-full h-11 px-4 justify-start text-left font-medium rounded-xl",
                                            newLeave.selectedDays.length ? "text-[#181512]" : "text-[#8E857B]"
                                        )}
                                    >
                                        <CalendarIcon className="mr-2 h-4 w-4 shrink-0 text-[#B08D57]" />
                                        <span className="truncate">
                                            {newLeave.selectedDays.length === 0
                                                ? 'Select leave days…'
                                                : `${newLeave.selectedDays.length} day${newLeave.selectedDays.length !== 1 ? 's' : ''} selected`}
                                        </span>
                                    </Button>
                                </PopoverTrigger>
                                <PopoverContent align="start" className="w-auto p-0 rounded-2xl">
                                    <Calendar
                                        mode="multiple"
                                        selected={newLeave.selectedDays}
                                        onSelect={handleLeaveSelect as any}
                                        month={dialogCalendarMonth}
                                        onMonthChange={setDialogCalendarMonth}
                                        disabled={isDisabledDay}
                                        modifiers={{
                                            holiday: dialogHolidayDates,
                                            rangeStart: leaveRangeModifiers.rangeStart,
                                            rangeEnd: leaveRangeModifiers.rangeEnd,
                                            rangeMiddle: leaveRangeModifiers.rangeMiddle,
                                        }}
                                        modifiersClassNames={{
                                            rangeStart: 'day-range-start',
                                            rangeEnd: 'day-range-end',
                                            rangeMiddle: 'day-range-middle',
                                        }}
                                        modifiersStyles={{
                                            holiday: {
                                                color: '#5B3D99',
                                                backgroundColor: 'rgba(91,61,153,0.1)',
                                                fontWeight: '600',
                                            },
                                            rangeMiddle: {
                                                backgroundColor: 'transparent',
                                                color: '#181512',
                                            },
                                        }}
                                        showOutsideDays={false}
                                        numberOfMonths={2}
                                    />
                                    <div className="flex items-center gap-4 px-4 pb-3 pt-2 border-t border-[#E6DFD3]">
                                        <div className="flex items-center gap-1.5">
                                            <div className="w-2 h-2 rounded-full bg-[#5B3D99]" />
                                            <span className="text-[10px] font-bold uppercase tracking-wider text-[#8E857B]">Holiday</span>
                                        </div>
                                        <div className="flex items-center gap-1.5">
                                            <div className="w-2 h-2 rounded-full bg-[#8E857B]/40" />
                                            <span className="text-[10px] font-bold uppercase tracking-wider text-[#8E857B]">Weekend</span>
                                        </div>
                                        <div className="flex items-center gap-1.5">
                                            <div className="w-2 h-2 rounded-full bg-[#181512]" />
                                            <span className="text-[10px] font-bold uppercase tracking-wider text-[#8E857B]">Selected</span>
                                        </div>
                                    </div>
                                </PopoverContent>
                            </Popover>

                            {newLeave.selectedDays.length > 0 && (
                                <div className="flex flex-wrap gap-1.5">
                                    {groupIntoContinuousRanges(newLeave.selectedDays).map((range, i) => (
                                        <Badge key={i} variant="brass" className="text-[10px] font-semibold px-2.5 py-0.5">
                                            {isSameDay(range.start, range.end)
                                                ? format(range.start, 'MMM d, EEE')
                                                : `${format(range.start, 'MMM d')} – ${format(range.end, 'MMM d')}`}
                                        </Badge>
                                    ))}
                                </div>
                            )}
                        </div>

                        <div className="space-y-1.5">
                            <Label className={labelClasses}>Leave Type</Label>
                            <DropdownMenu modal={false}>
                                <DropdownMenuTrigger asChild>
                                    <button className="w-full flex items-center justify-between pl-4 pr-3 h-11 rounded-xl border border-[#E6DFD3] bg-[#FDFCFA] text-sm font-medium text-[#181512] transition-all focus:outline-none focus:border-[#B08D57]">
                                        <span>{newLeave.type}</span>
                                        <ChevronDown className="w-4 h-4 ml-2 flex-shrink-0 text-[#8E857B]" />
                                    </button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent className="w-[var(--radix-dropdown-menu-trigger-width)] rounded-2xl p-1.5">
                                    {LEAVE_TYPES.map(t => (
                                        <DropdownMenuItem
                                            key={t}
                                            onClick={() => setNewLeave({ ...newLeave, type: t })}
                                            className="flex items-center justify-between px-3 py-2 rounded-xl cursor-pointer text-sm font-medium"
                                        >
                                            {t}
                                            {newLeave.type === t && <Check className="w-3.5 h-3.5 ml-2 text-[#B08D57]" />}
                                        </DropdownMenuItem>
                                    ))}
                                </DropdownMenuContent>
                            </DropdownMenu>
                        </div>
                    </div>

                    <DialogFooter className="px-7 py-4 bg-[#F5F2EB] border-t border-[#E6DFD3] gap-3">
                        <Button
                            variant="outline"
                            onClick={() => setIsAddDialogOpen(false)}
                            disabled={actionLoading}
                            className="rounded-xl px-6 h-10 text-xs font-semibold uppercase tracking-[0.14em]"
                        >
                            Cancel
                        </Button>
                        <Button
                            onClick={handleSaveLeave}
                            disabled={actionLoading}
                            className="rounded-xl px-7 h-10 luxury-btn-primary text-xs font-semibold uppercase tracking-[0.14em]"
                        >
                            {actionLoading && <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin text-[#DFC9A6]" />}
                            {editingLeaveIds.length > 0 ? 'Update' : 'Assign'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Delete Confirmation Dialog */}
            <AlertDialog open={isDeleteDialogOpen} onOpenChange={(open) => {
                setIsDeleteDialogOpen(open);
                if (!open) {
                    setDeletingLeaveRecords([]);
                    setDatesToDelete([]);
                    setAllUserLeaveDays([]);
                }
            }}>
                <AlertDialogContent className="p-0 gap-0 overflow-hidden border border-[#E6DFD3] shadow-luxury-lg max-w-lg rounded-2xl bg-[#FDFCFA]">
                    <div className="relative px-7 pt-7 pb-5 overflow-hidden bg-gradient-to-br from-[#6B1D1D] via-[#842525] to-[#5C1919]">
                        <AlertDialogHeader>
                            <AlertDialogTitle className="text-2xl font-semibold text-[#F9F7F3]">
                                Delete Leave
                            </AlertDialogTitle>
                            <AlertDialogDescription className="text-xs font-medium mt-1 text-white/75">
                                Select the date(s) you want to remove for this team member.
                            </AlertDialogDescription>
                        </AlertDialogHeader>
                    </div>

                    {deletingLeaveRecords.length > 0 && (() => {
                        const memberName = deletingLeaveRecords[0]?.profiles?.full_name || profiles.find(p => p.id === deletingLeaveRecords[0]?.user_id)?.full_name || 'Team Member';
                        const leaveType = deletingLeaveRecords[0]?.type || 'Vacation';

                        return (
                            <div className="px-7 py-6 space-y-5">
                                <div className="p-3.5 rounded-xl border border-[#E6DFD3] bg-[#F5F2EB]/60 flex items-center gap-3">
                                    <div className="w-10 h-10 text-xs rounded-xl bg-[#F5EFE4] border border-[#E6DFD3] text-[#8A6A3A] flex items-center justify-center font-bold uppercase flex-shrink-0">
                                        {getInitials(memberName)}
                                    </div>
                                    <div className="min-w-0 flex-1">
                                        <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-[#8E857B]">
                                            Team Member
                                        </p>
                                        <p className="font-semibold text-sm truncate text-[#181512]">
                                            {memberName}
                                        </p>
                                    </div>
                                    <Badge variant="brass" className="text-[10px] uppercase">
                                        {leaveType}
                                    </Badge>
                                </div>

                                <div className="space-y-2">
                                    <div className="flex items-center justify-between">
                                        <Label className={labelClasses}>Select Dates to Delete</Label>
                                        <div className="flex items-center gap-2">
                                            {datesToDelete.length !== allUserLeaveDays.length && (
                                                <button
                                                    type="button"
                                                    onClick={() => setDatesToDelete(allUserLeaveDays)}
                                                    className="text-[10px] font-bold uppercase tracking-wider text-[#8A6A3A] hover:underline"
                                                >
                                                    Select All
                                                </button>
                                            )}
                                            {datesToDelete.length > 0 && (
                                                <Badge variant="destructive" className="text-[10px] font-semibold px-2.5 py-0.5">
                                                    {datesToDelete.length} of {allUserLeaveDays.length} day{allUserLeaveDays.length !== 1 ? 's' : ''}
                                                </Badge>
                                            )}
                                        </div>
                                    </div>

                                    <Popover>
                                        <PopoverTrigger asChild>
                                            <Button
                                                variant="outline"
                                                className={cn(
                                                    "w-full h-11 px-4 justify-start text-left font-medium rounded-xl",
                                                    datesToDelete.length ? "text-[#181512]" : "text-[#8E857B]"
                                                )}
                                            >
                                                <CalendarIcon className="mr-2 h-4 w-4 shrink-0 text-[#B53636]" />
                                                <span className="truncate">
                                                    {datesToDelete.length === 0
                                                        ? 'No dates selected to delete…'
                                                        : `${datesToDelete.length} day${datesToDelete.length !== 1 ? 's' : ''} selected to delete`}
                                                </span>
                                            </Button>
                                        </PopoverTrigger>
                                        <PopoverContent align="start" className="w-auto p-0 rounded-2xl">
                                            <Calendar
                                                mode="multiple"
                                                selected={datesToDelete}
                                                onSelect={handleDeleteDateSelect as any}
                                                month={deleteDialogMonth}
                                                onMonthChange={setDeleteDialogMonth}
                                                disabled={(date) => !allUserLeaveDays.some(d => isSameDay(d, date))}
                                                modifiers={{
                                                    holiday: dialogHolidayDates,
                                                    rangeStart: deleteRangeModifiers.rangeStart,
                                                    rangeEnd: deleteRangeModifiers.rangeEnd,
                                                    rangeMiddle: deleteRangeModifiers.rangeMiddle,
                                                    leaveDay: allUserLeaveDays,
                                                }}
                                                modifiersClassNames={{
                                                    rangeStart: 'day-range-start',
                                                    rangeEnd: 'day-range-end',
                                                    rangeMiddle: 'day-range-middle',
                                                }}
                                                modifiersStyles={{
                                                    holiday: {
                                                        color: '#5B3D99',
                                                        backgroundColor: 'rgba(91,61,153,0.1)',
                                                        fontWeight: '600',
                                                    },
                                                    rangeMiddle: {
                                                        backgroundColor: 'transparent',
                                                        color: '#181512',
                                                    },
                                                }}
                                                showOutsideDays={false}
                                                numberOfMonths={2}
                                            />
                                            <div className="flex items-center gap-4 px-4 pb-3 pt-2 border-t border-[#E6DFD3]">
                                                <div className="flex items-center gap-1.5">
                                                    <div className="w-2 h-2 rounded-full bg-[#181512]" />
                                                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#8E857B]">To Delete</span>
                                                </div>
                                                <div className="flex items-center gap-1.5">
                                                    <div className="w-2 h-2 rounded-full bg-[#B08D57]" />
                                                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#8E857B]">Leave Days</span>
                                                </div>
                                                <div className="flex items-center gap-1.5">
                                                    <div className="w-2 h-2 rounded-full bg-[#8E857B]/30" />
                                                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#8E857B]">Other</span>
                                                </div>
                                            </div>
                                        </PopoverContent>
                                    </Popover>

                                    {datesToDelete.length > 0 ? (
                                        <div className="flex flex-wrap gap-1.5 pt-1">
                                            {groupIntoContinuousRanges(datesToDelete).map((range, i) => (
                                                <Badge key={i} variant="destructive" className="text-[10px] font-semibold px-2.5 py-0.5 flex items-center gap-1">
                                                    <Trash2 className="w-2.5 h-2.5" />
                                                    {isSameDay(range.start, range.end)
                                                        ? format(range.start, 'MMM d, EEE')
                                                        : `${format(range.start, 'MMM d')} – ${format(range.end, 'MMM d')}`}
                                                </Badge>
                                            ))}
                                        </div>
                                    ) : (
                                        <p className="text-xs italic text-[#B53636] pt-1">
                                            Please select at least one date to delete.
                                        </p>
                                    )}
                                </div>
                            </div>
                        );
                    })()}

                    <AlertDialogFooter className="px-7 py-4 bg-[#F5F2EB] border-t border-[#E6DFD3] gap-3">
                        <AlertDialogCancel className="rounded-xl px-6 h-10 text-xs font-semibold uppercase tracking-[0.14em]">
                            Keep It
                        </AlertDialogCancel>
                        <AlertDialogAction
                            onClick={handleDeleteLeave}
                            disabled={actionLoading || datesToDelete.length === 0}
                            className="rounded-xl px-7 h-10 bg-[#B53636] hover:bg-[#9C2B2B] text-white text-xs font-semibold uppercase tracking-[0.14em] disabled:opacity-50 disabled:pointer-events-none"
                        >
                            {actionLoading && <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />}
                            Delete {datesToDelete.length > 0 ? `${datesToDelete.length} Day${datesToDelete.length !== 1 ? 's' : ''}` : 'Leave'}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </div>
    );
};

export default Leaves;
