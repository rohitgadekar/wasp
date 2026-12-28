import * as React from "react";

import { cn } from "@/lib/utils";

const Input = React.forwardRef<HTMLInputElement, React.ComponentProps<"input">>(
  ({ className, type, ...props }, ref) => {
    return (
      <input
        type={type}
        className={cn(
          "flex h-10 w-full rounded-xl border border-[#E6DFD3] bg-[#FDFCFA] px-3.5 py-2 text-sm text-[#181512] shadow-xs transition-all duration-200 placeholder:text-[#8E857B]/70 focus:outline-none focus:ring-2 focus:ring-[#B08D57]/25 focus:border-[#B08D57] disabled:cursor-not-allowed disabled:opacity-50",
          className
        )}
        ref={ref}
        {...props}
      />
    );
  }
);

Input.displayName = "Input";

export { Input };
