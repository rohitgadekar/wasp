import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams, useLocation, Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth } from '@/lib/auth';
import { SiChinaeasternairlines } from 'react-icons/si';
import { Mail, Lock, Loader2, Fingerprint, ShieldCheck, Activity } from 'lucide-react';

const Auth = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const { signIn, signInWithPasskey, user } = useAuth();

  const redirectParam = searchParams.get('redirect');
  const stateFrom = (location.state as any)?.from;
  const rawTarget =
    redirectParam ||
    (stateFrom
      ? `${stateFrom.pathname || ''}${stateFrom.search || ''}${stateFrom.hash || ''}`
      : '/');

  const destination =
    rawTarget && rawTarget.startsWith('/') && !rawTarget.startsWith('//')
      ? rawTarget
      : '/';

  useEffect(() => {
    if (user) {
      navigate(destination, { replace: true });
    }
  }, [user, navigate, destination]);

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    const { error } = await signIn(email, password);
    if (!error) {
      navigate(destination, { replace: true });
    }
    setIsLoading(false);
  };

  const handlePasskeySignIn = async () => {
    setIsLoading(true);
    const { error } = await signInWithPasskey();
    if (!error) {
      navigate(destination, { replace: true });
    }
    setIsLoading(false);
  };

  return (
    <div className="relative min-h-screen flex flex-col items-center justify-center p-6 sm:p-10 bg-[#F7F5F0] overflow-hidden select-none">
      {/* Warm Editorial Ambient Lighting */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <div className="absolute top-[-18%] left-[-12%] w-[55%] h-[55%] bg-[#DFC9A6]/30 rounded-full blur-[150px]" />
        <div className="absolute bottom-[-18%] right-[-12%] w-[55%] h-[55%] bg-[#B08D57]/15 rounded-full blur-[160px]" />
        <div
          className="absolute inset-0 opacity-[0.045]"
          style={{
            backgroundImage: `url("data:image/svg+xml,%3Csvg width='28' height='28' viewBox='0 0 28 28' xmlns='http://www.w3.org/2000/svg'%3E%3Ccircle cx='1.5' cy='1.5' r='1' fill='%23B08D57'/%3E%3C/svg%3E")`,
          }}
        />
      </div>

      <div className="relative z-10 w-full max-w-6xl grid grid-cols-1 lg:grid-cols-[1.1fr_auto_0.95fr] items-center gap-10 lg:gap-16 animate-in fade-in slide-in-from-bottom-6 duration-700">
        {/* Left Column: Editorial Brand Identity */}
        <div className="flex flex-col items-center lg:items-start text-center lg:text-left space-y-8">
          <div className="relative inline-flex group">
            <div className="absolute inset-0 bg-[#B08D57]/20 rounded-full blur-xl group-hover:scale-125 transition-transform duration-700" />
            <div className="relative w-16 h-16 rounded-full bg-gradient-to-br from-[#DFC9A6] via-[#B08D57] to-[#8A6A3A] flex items-center justify-center border border-[#F3E9D7] shadow-luxury-brass transition-transform duration-500 group-hover:rotate-6">
              <div className="absolute inset-1 rounded-full border border-white/30" />
              <SiChinaeasternairlines className="text-white relative z-10" size={26} />
            </div>
          </div>

          <div className="space-y-4">
            <div className="luxury-eyebrow mx-auto lg:mx-0">
              <span className="h-1.5 w-1.5 rounded-full bg-[#B08D57]" />
              Intelligence, Engineered
            </div>
            <h1 className="text-7xl sm:text-8xl font-cinzel font-semibold tracking-[0.1em] bg-clip-text text-transparent bg-gradient-to-r from-[#181512] via-[#8A6A3A] to-[#181512] leading-none">
              WASP
            </h1>
            <div className="space-y-1.5">
              <p className="text-2xl sm:text-3xl font-serif italic text-[#575049]">
                Architectural Intelligence Suite
              </p>
              <p className="text-[10px] font-mono tracking-[0.28em] font-semibold text-[#8E857B] uppercase">
                Proprietary Eagle Labs Infrastructure
              </p>
            </div>
          </div>

          <div className="hidden lg:grid grid-cols-2 gap-4 pt-6 border-t border-[#E6DFD3] w-full max-w-lg">
            <div className="luxury-card p-4 space-y-1.5">
              <div className="flex items-center gap-2 text-[#8A6A3A]">
                <ShieldCheck className="w-4 h-4" />
                <span className="text-[10px] font-bold tracking-[0.18em] uppercase">Encrypted</span>
              </div>
              <p className="text-xs text-[#575049] leading-relaxed">
                Zero-trust session verification and hardware passkey support.
              </p>
            </div>
            <div className="luxury-card p-4 space-y-1.5">
              <div className="flex items-center gap-2 text-[#8A6A3A]">
                <Activity className="w-4 h-4" />
                <span className="text-[10px] font-bold tracking-[0.18em] uppercase">Telemetry</span>
              </div>
              <p className="text-xs text-[#575049] leading-relaxed">
                Unified engineering knowledge, status logging, and AI synthesis.
              </p>
            </div>
          </div>
        </div>

        {/* Center Architectural Divider */}
        <div className="hidden lg:flex items-center justify-center h-[420px]">
          <div className="w-px h-full bg-gradient-to-b from-transparent via-[#B08D57]/35 to-transparent relative">
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-[#FDFCFA] border border-[#E6DFD3] shadow-luxury-md flex items-center justify-center">
              <div className="w-2.5 h-2.5 rounded-full bg-gradient-to-br from-[#DFC9A6] to-[#8A6A3A]" />
            </div>
          </div>
        </div>

        {/* Right Column: Authentication Card */}
        <div className="w-full max-w-md mx-auto">
          <div className="luxury-card overflow-hidden rounded-3xl border border-[#E6DFD3] shadow-luxury-lg">
            {/* Dark Obsidian Header Band */}
            <div className="luxury-header-band px-8 py-7 border-b border-[#B08D57]/25">
              <p className="text-[9px] font-bold tracking-[0.28em] uppercase text-[#DFC9A6]/80 mb-1.5">
                Authorized Personnel Only
              </p>
              <h2 className="text-2xl font-semibold tracking-tight text-[#F9F7F3]">
                Identity Verification
              </h2>
              <p className="text-xs text-[#DFC9A6]/70 mt-1">
                Encrypted node entry for Eagle Labs members
              </p>
            </div>

            <div className="p-8 bg-[#FDFCFA]">
              <form onSubmit={handleSignIn} className="space-y-5">
                <div className="space-y-2">
                  <Label
                    htmlFor="signin-email"
                    className="text-[10px] font-bold tracking-[0.18em] text-[#8A6A3A] uppercase"
                  >
                    Node Identifier
                  </Label>
                  <div className="relative group">
                    <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8E857B] group-focus-within:text-[#B08D57] transition-colors" />
                    <Input
                      id="signin-email"
                      type="email"
                      placeholder="name@company.com"
                      className="h-11 pl-10 pr-4 luxury-input"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label
                    htmlFor="signin-password"
                    className="text-[10px] font-bold tracking-[0.18em] text-[#8A6A3A] uppercase"
                  >
                    Security Cipher
                  </Label>
                  <div className="relative group">
                    <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8E857B] group-focus-within:text-[#B08D57] transition-colors" />
                    <Input
                      id="signin-password"
                      type="password"
                      placeholder="••••••••••••"
                      className="h-11 pl-10 pr-4 luxury-input"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                    />
                  </div>
                </div>

                <div className="space-y-3 pt-2">
                  <Button
                    type="submit"
                    className="w-full h-12 rounded-xl luxury-btn-primary text-xs font-semibold uppercase tracking-[0.2em]"
                    disabled={isLoading}
                  >
                    {isLoading ? (
                      <Loader2 className="w-4 h-4 animate-spin text-[#DFC9A6]" />
                    ) : (
                      'Initialize Session'
                    )}
                  </Button>

                  <Button
                    type="button"
                    variant="outline"
                    onClick={handlePasskeySignIn}
                    className="w-full h-11 rounded-xl text-xs font-semibold uppercase tracking-[0.16em]"
                    disabled={isLoading}
                  >
                    <Fingerprint className="w-4 h-4 text-[#B08D57]" />
                    Sign in with Passkey
                  </Button>
                </div>

                <div className="flex items-center justify-center gap-2 pt-1">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#1F7A5A] animate-pulse" />
                  <span className="text-[10px] font-semibold tracking-[0.14em] uppercase text-[#8E857B]">
                    Secure Handshake Active
                  </span>
                </div>
              </form>
            </div>

            <div className="px-8 py-4 bg-[#F5F2EB]/80 border-t border-[#E6DFD3] text-center space-y-1.5">
              <p className="text-[9px] font-bold uppercase tracking-[0.24em] text-[#8E857B]">
                Proprietary Technology • Eagle Labs
              </p>
              <div className="flex items-center justify-center gap-3 text-[11px] font-medium text-[#8A6A3A]">
                <Link to="/privacy" className="hover:text-[#181512] transition-colors underline underline-offset-4">
                  Privacy Policy
                </Link>
                <span className="text-[#B08D57]">•</span>
                <Link to="/terms" className="hover:text-[#181512] transition-colors underline underline-offset-4">
                  Terms of Service
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Auth;
