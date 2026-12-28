import { useState, useEffect, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/lib/auth';
import { Card } from '@/components/ui/card';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Users, X } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface OnlineUser {
  user_id: string;
  email: string;
  full_name: string;
}

export const OnlineUsers = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [onlineUsers, setOnlineUsers] = useState<OnlineUser[]>([]);
  const { user } = useAuth();
  const panelRef = useRef<HTMLDivElement>(null);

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

  useEffect(() => {
    if (!user) return;

    const channel = supabase.channel('online-users', {
      config: { presence: { key: user.id } },
    });

    channel
      .on('presence', { event: 'sync' }, () => {
        const state = channel.presenceState();

        const users = Object.values(state)
          .map((presences: any) => presences[0])
          .filter(Boolean)
          .map((presence: any) => ({
            user_id: presence.user_id,
            email: presence.email,
            full_name: presence.full_name,
          })) as OnlineUser[];

        setOnlineUsers(users);
      })
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          const { data: profile } = await supabase
            .from('profiles')
            .select('email, full_name')
            .eq('id', user.id)
            .single();

          await channel.track({
            user_id: user.id,
            email: profile?.email || user.email || 'unknown@example.com',
            full_name: profile?.full_name || 'Unknown User',
            online_at: new Date().toISOString(),
          });
        }
      });

    return () => {
      channel.unsubscribe();
    };
  }, [user]);

  const getInitials = (name: string) => {
    return name
      .split(' ')
      .map((n) => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);
  };

  if (!user) return null;

  return (
    <div className="fixed bottom-[10rem] right-6 z-50 select-none">
      {!isOpen ? (
        <div className="relative group">
          <Button
            onClick={() => setIsOpen(true)}
            variant="outline"
            className="h-12 w-12 rounded-full border-[#E6DFD3] bg-[#FDFCFA]/95 backdrop-blur-xl shadow-luxury-md relative flex items-center justify-center hover:border-[#B08D57]"
            size="icon"
          >
            <Users className="h-5 w-5 text-[#B08D57]" />
            {onlineUsers.length > 0 && (
              <span className="absolute -top-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-[#181512] text-[9px] font-bold text-[#F9F7F3] border-2 border-[#FDFCFA]">
                {onlineUsers.length}
              </span>
            )}
          </Button>
        </div>
      ) : (
        <div ref={panelRef} className="animate-in slide-in-from-bottom-6 fade-in duration-300">
          <Card className="w-80 border border-[#E6DFD3] bg-[#FDFCFA]/95 backdrop-blur-2xl overflow-hidden rounded-2xl shadow-luxury-lg">
            <div className="flex items-center justify-between border-b border-[#E6DFD3] px-5 py-4 bg-[#F5F2EB]/80">
              <div className="flex items-center gap-2.5">
                <div className="h-8 w-8 rounded-xl bg-[#181512] flex items-center justify-center">
                  <Users className="h-4 w-4 text-[#DFC9A6]" />
                </div>
                <div className="flex flex-col">
                  <h1 className="font-semibold text-xs tracking-[0.12em] uppercase text-[#181512]">
                    Operational Nodes
                  </h1>
                  <span className="text-[10px] font-medium text-[#8A6A3A]">
                    Network Status: Verified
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

            <div className="max-h-[24rem] overflow-y-auto p-3 custom-scrollbar">
              {onlineUsers.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-10 space-y-2 opacity-60">
                  <Users className="h-8 w-8 text-[#8E857B]" />
                  <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#8E857B]">
                    No Active Nodes
                  </p>
                </div>
              ) : (
                <div className="space-y-1.5">
                  {onlineUsers.map((onlineUser) => (
                    <div
                      key={onlineUser.user_id}
                      className="group flex items-center gap-3 rounded-xl p-2.5 hover:bg-[#F5F2EB] transition-colors"
                    >
                      <div className="relative">
                        <Avatar className="h-10 w-10 border border-[#E6DFD3]">
                          <AvatarFallback className="bg-[#F5EFE4] text-[#8A6A3A] text-xs font-bold">
                            {getInitials(onlineUser.full_name)}
                          </AvatarFallback>
                        </Avatar>
                        <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full bg-[#1F7A5A] ring-2 ring-[#FDFCFA]" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="text-xs font-semibold text-[#181512] truncate">
                            {onlineUser.full_name}
                          </p>
                          {onlineUser.user_id === user?.id && (
                            <span className="text-[9px] font-bold bg-[#F5EFE4] text-[#8A6A3A] px-1.5 py-0.5 rounded-full uppercase">
                              Self
                            </span>
                          )}
                        </div>
                        <p className="text-[10px] text-[#8E857B] truncate">
                          {onlineUser.email.toLowerCase()}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="px-4 py-3 bg-[#F5F2EB]/60 border-t border-[#E6DFD3]">
              <div className="flex items-center justify-center gap-2">
                <div className="h-1.5 w-1.5 rounded-full bg-[#1F7A5A] animate-pulse" />
                <span className="text-[10px] font-semibold tracking-[0.14em] uppercase text-[#8A6A3A]">
                  {onlineUsers.length} Active {onlineUsers.length === 1 ? 'Node' : 'Nodes'}
                </span>
              </div>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
};
