import * as React from "react";
import { format, startOfMonth, endOfMonth, eachDayOfInterval, isSameMonth, isSameDay, addMonths, subMonths } from "date-fns";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

interface CalendarWithDotsProps {
    selected?: Date;
    onSelect?: (date: Date) => void;
    onMonthChange?: (date: Date) => void;
    monthStats: Record<string, { total: number }>;
    holidays?: Record<string, string>;
    className?: string;
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function CalendarWithDots({
    selected,
    onSelect,
    onMonthChange,
    monthStats,
    holidays,
    className,
}: CalendarWithDotsProps) {
    const [currentMonth, setCurrentMonth] = React.useState(selected || new Date());

    React.useEffect(() => {
        if (selected) {
            setCurrentMonth(selected);
        }
    }, [selected]);

    const start = startOfMonth(currentMonth);
    const end = endOfMonth(currentMonth);
    const days = eachDayOfInterval({ start, end });

    const firstDayOfWeek = start.getDay();
    const leadingDays = Array(firstDayOfWeek).fill(null);

    const prevMonth = () => {
        const newMonth = subMonths(currentMonth, 1);
        setCurrentMonth(newMonth);
        onMonthChange?.(newMonth);
    };

    const hasData = (date: Date) => {
        const key = format(date, "yyyy-MM-dd");
        return monthStats[key]?.total > 0;
    };

    const getHolidayName = (date: Date) => {
        const key = format(date, "yyyy-MM-dd");
        return holidays?.[key];
    };

    const today = new Date();
    const isCurrentMonth = isSameMonth(currentMonth, today);

    const nextMonth = () => {
        if (isCurrentMonth) return;
        const newMonth = addMonths(currentMonth, 1);
        setCurrentMonth(newMonth);
        onMonthChange?.(newMonth);
    };

    return (
        <div className={cn("w-full mx-auto rounded-2xl", className)}>
            <div className="flex items-center justify-between px-2 pt-1 pb-2">
                <button
                    onClick={prevMonth}
                    className="h-8 w-8 rounded-full flex items-center justify-center border border-[#E6DFD3] bg-[#FDFCFA] text-[#8A6A3A] hover:bg-[#F5EFE4] hover:text-[#181512] transition-colors"
                    aria-label="Previous month"
                >
                    <ChevronLeft className="w-4 h-4" />
                </button>
                <h2 className="text-sm font-semibold tracking-tight text-[#181512]">
                    {format(currentMonth, "MMMM yyyy")}
                </h2>
                <button
                    onClick={nextMonth}
                    disabled={isCurrentMonth}
                    className={cn(
                        "h-8 w-8 rounded-full flex items-center justify-center border border-[#E6DFD3] bg-[#FDFCFA] text-[#8A6A3A] transition-colors",
                        !isCurrentMonth && "hover:bg-[#F5EFE4] hover:text-[#181512]",
                        isCurrentMonth && "opacity-30 cursor-not-allowed"
                    )}
                    aria-label="Next month"
                >
                    <ChevronRight className="w-4 h-4" />
                </button>
            </div>

            <div className="grid grid-cols-7 gap-1 px-2 pt-2">
                {WEEKDAYS.map((day) => (
                    <div key={day} className="text-center text-[10px] font-bold uppercase tracking-[0.14em] text-[#8A6A3A] py-1.5">
                        {day}
                    </div>
                ))}
            </div>

            <div className="grid grid-cols-7 gap-1 px-2 pb-3 pt-1">
                {leadingDays.map((_, i) => (
                    <div key={`empty-${i}`} />
                ))}

                {days.map((day) => {
                    const isSelected = selected && isSameDay(day, selected);
                    const isToday = isSameDay(day, new Date());
                    const dataExists = hasData(day);
                    const holidayName = getHolidayName(day);
                    const isWeekend = day.getDay() === 0 || day.getDay() === 6;
                    const isFutureDate = day > today;

                    return (
                        <button
                            key={day.toISOString()}
                            disabled={isFutureDate}
                            onClick={() => onSelect?.(day)}
                            className={cn(
                                "relative flex items-center justify-center w-full aspect-square max-w-9 mx-auto rounded-full text-xs font-medium tabular-nums transition-all",
                                !isFutureDate && "hover:bg-[#B08D57]/20 hover:text-[#181512]",
                                isFutureDate && "opacity-30 cursor-not-allowed",
                                isSelected && "bg-[#181512] text-[#F9F7F3] font-semibold shadow-sm hover:bg-[#181512] hover:text-[#F9F7F3]",
                                isToday && !isSelected && "font-bold text-[#181512] ring-2 ring-[#B08D57]/45 bg-[#B08D57]/10",
                                dataExists && !isSelected && "font-semibold text-[#181512]",
                                isWeekend && !isSelected && !dataExists && "text-[#8E857B]/50 bg-[#EFECE4]/50",
                                holidayName && !isSelected && "text-[#B4691E] font-semibold bg-[#FDF4E8]"
                            )}
                            title={
                                isFutureDate
                                    ? "Future date"
                                    : holidayName || (isWeekend ? "Weekend Off" : undefined)
                            }
                            aria-label={format(day, "PPP")}
                        >
                            {format(day, "d")}

                            {dataExists && (
                                <span
                                    className={cn(
                                        "absolute bottom-1 w-1 h-1 rounded-full",
                                        isSelected ? "bg-[#DFC9A6]" : "bg-[#B08D57]"
                                    )}
                                />
                            )}

                            {holidayName && !dataExists && (
                                <span
                                    className={cn(
                                        "absolute bottom-1 w-1 h-1 rounded-full",
                                        isSelected ? "bg-[#F9F7F3]" : "bg-[#B4691E]"
                                    )}
                                />
                            )}

                            {holidayName && !dataExists && !isSelected && (
                                <span className="absolute -top-1 -right-2.5 text-[7px] font-bold text-[#B4691E] bg-[#FDF4E8] px-1 py-0.2 rounded-full uppercase border border-[#B4691E]/20 shadow-xs z-10">
                                    Off
                                </span>
                            )}
                        </button>
                    );
                })}
            </div>
        </div>
    );
}
