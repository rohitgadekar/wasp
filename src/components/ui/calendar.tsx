import * as React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { DayPicker } from "react-day-picker";
import { cn } from "@/lib/utils";

export type CalendarProps = React.ComponentProps<typeof DayPicker>;

function Calendar({
  className,
  classNames,
  showOutsideDays = true,
  ...props
}: CalendarProps) {
  return (
    <DayPicker
      showOutsideDays={showOutsideDays}
      className={cn("p-4 bg-[#FDFCFA] rounded-2xl font-sans", className)}
      classNames={{
        months: "flex flex-col sm:flex-row space-y-4 sm:space-x-4 sm:space-y-0",
        month: "space-y-4",
        caption: "flex justify-center pt-1 relative items-center",
        caption_label: "text-sm font-semibold tracking-tight text-[#181512]",
        nav: "space-x-1 flex items-center",
        nav_button: cn(
          "inline-flex items-center justify-center h-8 w-8 rounded-full border border-[#E6DFD3] bg-[#FDFCFA] p-0",
          "text-[#8A6A3A] transition-colors hover:bg-[#F5EFE4] hover:text-[#181512]",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B08D57]/30"
        ),
        nav_button_previous: "absolute left-1",
        nav_button_next: "absolute right-1",
        table: "w-full border-collapse space-y-1",
        head_row: "flex",
        head_cell:
          "text-[#8A6A3A] rounded-md w-9 font-bold text-[10px] uppercase tracking-[0.14em]",
        row: "flex w-full mt-2",
        cell: cn(
          "h-9 w-9 text-center text-sm p-0 relative",
          "[&:has(.day-range-middle)]:bg-[#B08D57]/15",
          "[&:has(.day-range-start)]:rounded-l-full [&:has(.day-range-start)]:bg-[#B08D57]/15",
          "[&:has(.day-range-end)]:rounded-r-full [&:has(.day-range-end)]:bg-[#B08D57]/15",
          "first:[&:has([aria-selected])]:rounded-l-full last:[&:has([aria-selected])]:rounded-r-full",
          "[&:has([aria-selected].day-outside)]:bg-[#B08D57]/8"
        ),
        day: cn(
          "inline-flex items-center justify-center h-9 w-9 p-0 text-sm font-medium rounded-full transition-colors relative z-10 tabular-nums",
          "text-[#181512] hover:bg-[#B08D57]/20 hover:text-[#181512]",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B08D57]/40",
          "aria-selected:opacity-100"
        ),
        day_range_start: "day-range-start",
        day_range_end: "day-range-end",
        day_selected:
          "bg-[#181512] text-[#F9F7F3] hover:bg-[#181512] hover:text-[#F9F7F3] focus:bg-[#181512] focus:text-[#F9F7F3] font-semibold rounded-full",
        day_today:
          "bg-[#B08D57]/15 text-[#181512] font-bold ring-2 ring-[#B08D57]/35 aria-selected:bg-[#181512] aria-selected:text-[#F9F7F3] aria-selected:ring-[#181512]",
        day_outside:
          "day-outside text-[#8E857B]/45 aria-selected:bg-transparent aria-selected:text-[#8A6A3A]/60 aria-selected:opacity-100",
        day_disabled: "text-[#8E857B]/30 hover:bg-transparent cursor-not-allowed",
        day_range_middle:
          "day-range-middle aria-selected:bg-transparent aria-selected:text-[#181512] aria-selected:hover:bg-[#B08D57]/20 rounded-full",
        day_hidden: "invisible",
        ...classNames,
      }}
      modifiersClassNames={{
        hasData: "has-data",
      }}
      components={{
        IconLeft: () => <ChevronLeft className="h-4 w-4" />,
        IconRight: () => <ChevronRight className="h-4 w-4" />,
      }}
      {...props}
    />
  );
}

Calendar.displayName = "Calendar";

export { Calendar };
