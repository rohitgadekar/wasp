import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center select-none rounded-full border px-2.5 py-0.5 text-xs font-semibold tracking-wide transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2",
  {
    variants: {
      variant: {
        default: "border-transparent bg-[#181512] text-[#F9F7F3]",
        brass: "border-[#DFC9A6]/70 bg-[#F5EFE4] text-[#8A6A3A]",
        secondary: "border-[#E6DFD3] bg-[#EFECE4] text-[#575049]",
        destructive: "border-[#B53636]/25 bg-[#FDF0F0] text-[#B53636]",
        success: "border-[#1F7A5A]/25 bg-[#ECF7F2] text-[#1F7A5A]",
        outline: "border-[#E6DFD3] bg-transparent text-[#575049]",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

export interface BadgeProps extends React.HTMLAttributes<HTMLDivElement>, VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return <div className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { Badge, badgeVariants };
