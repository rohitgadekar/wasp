import { Loader2 } from "lucide-react";

export default function Loader() {
  return (
    <div className="flex h-[calc(100dvh-10rem)] items-center justify-center">
      <div className="relative flex flex-col items-center gap-4">
        <div className="relative flex h-14 w-14 items-center justify-center">
          <div className="absolute inset-0 rounded-full border border-[#E6DFD3] bg-[#FDFCFA] shadow-luxury-sm" />
          <div className="absolute inset-1.5 rounded-full bg-[#B08D57]/10 blur-[2px]" />
          <Loader2
            className="relative z-10 h-7 w-7 animate-spin text-[#B08D57]"
            strokeWidth={2.2}
          />
        </div>
        <span className="text-[10px] font-semibold uppercase tracking-[0.24em] text-[#8E857B]">
          Synchronizing
        </span>
      </div>
    </div>
  );
}
