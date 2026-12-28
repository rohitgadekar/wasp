import { X, Sparkles, Crown } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';

interface FarewellBannerProps {
  onClose: () => void;
  className?: string;
}

export const FarewellBanner = ({ onClose, className }: FarewellBannerProps) => {
  return (
    <div className="w-full flex justify-center px-4 pt-4 animate-in slide-in-from-top-4 duration-500 ease-out">
      <div
        className={cn(
          'relative group flex items-center gap-3.5 px-5 py-2 rounded-full',
          'bg-[#181512]/95 backdrop-blur-xl text-[#F9F7F3]',
          'border border-[#B08D57]/40 shadow-luxury-lg',
          className,
        )}
      >
        <div className="h-7 w-7 bg-gradient-to-br from-[#DFC9A6] to-[#8A6A3A] rounded-full flex items-center justify-center shadow-xs shrink-0">
          <Crown className="w-3.5 h-3.5 text-[#181512]" />
        </div>

        <div className="flex flex-col sm:flex-row items-center gap-1 sm:gap-2">
          <span className="font-serif italic text-[#DFC9A6] text-base whitespace-nowrap">
            Welcome back, Akanksha!
          </span>
          <div className="hidden sm:block w-1 h-1 rounded-full bg-[#B08D57]/60" />
          <span className="text-xs font-medium text-[#EFECE4]/85 tracking-wide flex items-center gap-1.5">
            And a warm welcome to Namrata.
            <Sparkles className="w-3 h-3 text-[#DFC9A6]" />
          </span>
        </div>

        <div className="pl-2 border-l border-white/15">
          <Button
            variant="ghost"
            size="icon"
            onClick={onClose}
            className="h-6 w-6 rounded-full hover:bg-white/10 hover:text-white text-[#DFC9A6]/70"
          >
            <X className="w-3.5 h-3.5" />
          </Button>
        </div>
      </div>
    </div>
  );
};
