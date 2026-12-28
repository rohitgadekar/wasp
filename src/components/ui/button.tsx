import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-semibold tracking-tight ring-offset-background transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B08D57]/40 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 active:scale-[0.98] [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default:
          "bg-[#181512] text-[#F9F7F3] border border-[#B08D57]/25 shadow-luxury-sm hover:bg-[#2A241E] hover:border-[#B08D57]/55 hover:text-white",
        brass:
          "bg-gradient-to-br from-[#C5A472] via-[#B08D57] to-[#8A6A3A] text-white border border-[#DFC9A6]/40 shadow-luxury-brass hover:brightness-105",
        destructive:
          "bg-[#B53636] text-white border border-[#B53636] shadow-sm hover:bg-[#9C2B2B]",
        outline:
          "border border-[#E6DFD3] bg-[#FDFCFA] text-[#181512] shadow-xs hover:bg-[#F5F1E9] hover:border-[#B08D57]/50 hover:text-[#181512]",
        secondary:
          "bg-[#EFECE4] text-[#181512] border border-[#E6DFD3]/70 hover:bg-[#E6E1D6]",
        ghost:
          "bg-transparent text-[#575049] hover:bg-[#EFECE4]/80 hover:text-[#181512]",
        link: "text-[#8A6A3A] underline-offset-4 hover:underline hover:text-[#181512]",
      },
      size: {
        default: "h-10 px-4 py-2",
        sm: "h-9 rounded-lg px-3 text-xs",
        lg: "h-11 rounded-xl px-7 text-sm",
        icon: "h-10 w-10",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return <Comp className={cn(buttonVariants({ variant, size, className }))} ref={ref} {...props} />;
  },
);
Button.displayName = "Button";

export { Button, buttonVariants };
