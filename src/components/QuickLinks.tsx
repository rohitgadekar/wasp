import { useState, useEffect, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/lib/auth';
import { Button } from '@/components/ui/button';
import { ExternalLink, X, Bookmark } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { useQuery } from '@tanstack/react-query';

interface QuickLink {
  id: string;
  title: string;
  url: string;
}

export const QuickLinks = () => {
  const [isOpen, setIsOpen] = useState(false);
  const { user } = useAuth();
  const panelRef = useRef<HTMLDivElement>(null);

  const { data: quickLinks = [] } = useQuery({
    queryKey: ['quick_links', user?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from('quick_links')
        .select('id, title, url')
        .eq('user_id', user?.id)
        .order('created_at', { ascending: true });
      return data as QuickLink[];
    },
    enabled: !!user,
  });

  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [isOpen]);

  if (!user || quickLinks.length === 0) return null;

  return (
    <div className="fixed bottom-[5.5rem] right-6 z-50 select-none">
      {!isOpen ? (
        <div className="relative group">
          <Button
            onClick={() => setIsOpen(true)}
            variant="outline"
            className="h-12 w-12 rounded-full border-[#E6DFD3] bg-[#FDFCFA]/95 backdrop-blur-xl shadow-luxury-md relative flex items-center justify-center hover:border-[#B08D57] hover:bg-[#FDFCFA] transition-all duration-200"
            size="icon"
            title="Nexus Shortcuts"
          >
            <Bookmark className="h-5 w-5 text-[#B08D57] transition-transform duration-300 group-hover:scale-110" />
            <span className="absolute -top-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full text-[9px] font-bold text-[#F9F7F3] bg-[#181512] border-2 border-[#FDFCFA]">
              {quickLinks.length}
            </span>
          </Button>
        </div>
      ) : (
        <div ref={panelRef} className="animate-in slide-in-from-bottom-6 fade-in duration-300">
          <Card className="w-80 overflow-hidden rounded-2xl border border-[#E6DFD3] bg-[#FDFCFA]/95 backdrop-blur-2xl shadow-luxury-lg">
            <div className="flex items-center justify-between border-b border-[#E6DFD3] px-5 py-4 bg-[#F5F2EB]/80">
              <div className="flex items-center gap-2.5">
                <div className="h-8 w-8 rounded-xl bg-[#181512] flex items-center justify-center">
                  <Bookmark className="h-4 w-4 text-[#DFC9A6]" />
                </div>
                <div className="flex flex-col">
                  <h1 className="font-sans font-semibold text-xs tracking-[0.12em] uppercase text-[#181512]">
                    Nexus Shortcuts
                  </h1>
                  <span className="text-[10px] font-medium text-[#8A6A3A]">
                    Rapid Navigation Hub
                  </span>
                </div>
              </div>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setIsOpen(false)}
                className="h-7 w-7 rounded-full text-[#8E857B] hover:text-[#181512] hover:bg-[#E6DFD3]/50"
              >
                <X className="h-3.5 w-3.5" />
              </Button>
            </div>

            <div className="max-h-72 overflow-y-auto p-2.5 custom-scrollbar">
              <div className="space-y-1">
                {quickLinks.map((link) => (
                  <a
                    key={link.id}
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group flex items-center justify-between rounded-xl px-3.5 py-2.5 hover:bg-[#F5F2EB] border border-transparent hover:border-[#E6DFD3] transition-all duration-150 cursor-pointer"
                    onClick={() => setIsOpen(false)}
                  >
                    <span className="text-xs font-semibold text-[#181512] truncate capitalize">
                      {link.title.toLowerCase()}
                    </span>
                    <ExternalLink className="h-3.5 w-3.5 text-[#8E857B] group-hover:text-[#B08D57] transition-colors flex-shrink-0" />
                  </a>
                ))}
              </div>
            </div>

            <div className="px-4 py-3 border-t border-[#E6DFD3] bg-[#F5F2EB]/60">
              <div className="flex items-center justify-center gap-2">
                <div className="h-1.5 w-1.5 rounded-full bg-[#B08D57] animate-pulse" />
                <span className="text-[10px] font-semibold tracking-[0.14em] uppercase text-[#8A6A3A]">
                  {quickLinks.length} Operational Pathways
                </span>
              </div>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
};
