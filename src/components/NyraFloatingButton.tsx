import { useNavigate, useLocation } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/lib/auth';
import { Sparkles } from 'lucide-react';

export const NyraFloatingButton = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();

  if (!user || location.pathname === '/lumen') return null;

  return (
    <div className="fixed bottom-6 right-6 z-50 select-none">
      <div className="relative group">
        <div className="absolute inset-0 rounded-full bg-[#B08D57]/25 blur-lg group-hover:bg-[#B08D57]/40 transition-all duration-300" />
        <Button
          onClick={() => navigate('/lumen')}
          className="h-12 px-4 rounded-full bg-[#181512] hover:bg-[#2A241E] text-[#F9F7F3] border border-[#B08D57]/40 shadow-luxury-lg relative flex items-center justify-center gap-2 transition-all duration-200 hover:-translate-y-0.5"
          title="Ask Lumen AI"
        >
          <span className="text-[11px] font-semibold uppercase tracking-[0.16em]">Lumen</span>
        </Button>
      </div>
    </div>
  );
};
