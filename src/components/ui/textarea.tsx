import * as React from "react";

import { cn } from "@/lib/utils";

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {}

const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(({ className, ...props }, ref) => {
  return (
    <textarea
      className={cn(
        "flex min-h-[88px] w-full rounded-xl border border-[#E6DFD3] bg-[#FDFCFA] px-3.5 py-2.5 text-sm text-[#181512] shadow-xs transition-all duration-200 placeholder:text-[#8E857B]/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B08D57]/25 focus-visible:border-[#B08D57] disabled:cursor-not-allowed disabled:opacity-50",
        className,
      )}
      ref={ref}
      {...props}
    />
  );
});
Textarea.displayName = "Textarea";

export { Textarea };
