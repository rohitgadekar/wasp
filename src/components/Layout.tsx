import { ReactNode, useState, useMemo, useRef, useEffect, ComponentType } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { useAuth } from '@/lib/auth';
import {
  Code2,
  LayoutDashboard,
  Users,
  BookOpen,
  ChevronRight,
  Calendar,
  Trophy,
  User,
  FolderPen,
  LogOut,
  Terminal,
  Table2,
  Search,
  Puzzle,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  ChevronsUpDown,
  Sparkles,
} from 'lucide-react';
import { NavLink } from './NavLink';
import { useUserRole } from '@/hooks/useUserRole';
import { useHiveAccess } from '@/hooks/useHiveAccess';
import { QuickLinks } from './QuickLinks';
import { NyraFloatingButton } from './NyraFloatingButton';
import { ThemeSwitcher } from './ThemeSwitcher';
import { SiChinaeasternairlines, SiJira } from 'react-icons/si';
import { MdOutlineInsights } from 'react-icons/md';
import { TbLogs } from 'react-icons/tb';
import { FarewellBanner } from './FarewellBanner';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';

interface LayoutProps {
  children: ReactNode;
}

interface NavItem {
  to: string;
  icon: ComponentType<{ className?: string }>;
  label: string;
  description: string;
  badge?: string;
}

interface NavGroup {
  id: string;
  label: string;
  items: NavItem[];
}

const SIDEBAR_STORAGE_KEY = 'wasp_sidebar_collapsed';

const ROUTE_TITLES: Record<string, { section: string; label: string; description: string }> = {
  '/': { section: 'Workspace', label: 'Overview', description: 'Team Pulse & Absences' },
  '/library': { section: 'Ecosystem', label: 'Library', description: 'Code Asset Repository' },
  '/wiki': { section: 'Ecosystem', label: 'Wiki', description: 'Documentation & Guides' },
  '/scripts': { section: 'Ecosystem', label: 'Scripts', description: 'Automated Utilities' },
  '/maps': { section: 'Ecosystem', label: 'Maps', description: 'Reference Maps Library' },
  '/status': { section: 'Operations', label: 'Logs', description: 'Daily Activity Tracking' },
  '/leaderboard': { section: 'Operations', label: 'Ranks', description: 'Team Contribution Metrics' },
  '/leaves': { section: 'Operations', label: 'Leaves', description: 'Time-off Management' },
  '/insight-studio': { section: 'Operations', label: 'Insight Studio', description: 'Executive Telemetry & BI' },
  '/csv-visualizer': { section: 'Tools', label: 'CSV Visualizer', description: 'Data Table Inspection' },
  '/map-generator': { section: 'Tools', label: 'Map Generator', description: 'Generate Map Name' },
  '/document-finder': { section: 'Tools', label: 'Document Finder', description: 'Search EDI Documents' },
  '/hive': { section: 'Tools', label: 'Hive', description: 'Chrome Extension' },
  '/lumen': { section: 'Intelligence', label: 'Lumen AI', description: 'AI Engineering Assistant' },
  '/users': { section: 'Administration', label: 'People', description: 'Team & Role Management' },
  '/account': { section: 'Account', label: 'Account Settings', description: 'Profile & Security' },
};

function getInitials(name?: string | null, email?: string | null): string {
  const source = (name || email || 'W').trim();
  const parts = source.split(/[\s.@_-]+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

export function Layout({ children }: LayoutProps) {
  const { user, signOut } = useAuth();
  const { isSuperUser, role } = useUserRole();
  const { hasAccess: hasHiveAccess } = useHiveAccess();
  const navigate = useNavigate();
  const location = useLocation();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showBanner, setShowBanner] = useState(false);
  const mainRef = useRef<HTMLElement>(null);

  useEffect(() => {
    mainRef.current?.scrollTo({ top: 0 });
  }, [location.pathname]);
  const [isCollapsed, setIsCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(SIDEBAR_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });
  // On /lumen, default the main sidebar to an icon rail so Lumen's internal history drawer has space,
  // while still letting the user explicitly expand or collapse it for the current visit.
  const [lumenCollapsedOverride, setLumenCollapsedOverride] = useState<boolean | null>(null);

  const isAiAgent = location.pathname === '/lumen';
  const effectiveCollapsed = isAiAgent
    ? (lumenCollapsedOverride ?? true)
    : isCollapsed;

  const toggleSidebar = () => {
    if (isAiAgent) {
      setLumenCollapsedOverride((prev) => !(prev ?? true));
      return;
    }
    setIsCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next));
      } catch {
        // Ignore storage write failures in restricted environments
      }
      return next;
    });
  };

  const navGroups: NavGroup[] = useMemo(() => {
    const groups: NavGroup[] = [
      {
        id: 'ecosystem',
        label: 'Ecosystem',
        items: [
          { to: '/', icon: LayoutDashboard, label: 'Overview', description: 'Team Pulse & Absences' },
          { to: '/library', icon: Code2, label: 'Library', description: 'Code Asset Repository' },
          { to: '/wiki', icon: BookOpen, label: 'Wiki', description: 'Documentation & Guides' },
          { to: '/scripts', icon: Terminal, label: 'Scripts', description: 'Automated Utilities' },
          { to: '/maps', icon: SiJira, label: 'Maps', description: 'Reference Maps Library' },
        ],
      },
      {
        id: 'operations',
        label: 'Operations',
        items: [
          { to: '/status', icon: TbLogs, label: 'Logs', description: 'Daily Activity Tracking' },
          { to: '/leaderboard', icon: Trophy, label: 'Ranks', description: 'Team Contribution Metrics' },
          { to: '/leaves', icon: Calendar, label: 'Leaves', description: 'Time-off Management' },
          ...(role === 'owner' || role === 'manager'
            ? [{ to: '/insight-studio', icon: MdOutlineInsights, label: 'Insight Studio', description: 'Executive Telemetry & BI' }]
            : []),
        ],
      },
      {
        id: 'tools',
        label: 'Tools',
        items: [
          { to: '/csv-visualizer', icon: Table2, label: 'CSV Visualizer', description: 'Data Table Inspection' },
          { to: '/map-generator', icon: FolderPen, label: 'Map Name Generator', description: 'Generate Map Name' },
          { to: '/document-finder', icon: Search, label: 'Document Finder', description: 'Search EDI Documents' },
          ...(hasHiveAccess
            ? [{ to: '/hive', icon: Puzzle, label: 'Hive', description: 'Chrome Extension' }]
            : []),
        ],
      },
      {
        id: 'intelligence',
        label: 'Intelligence',
        items: [
          {
            to: '/lumen',
            icon: SiChinaeasternairlines,
            label: 'Lumen AI',
            description: 'AI Engineering Assistant',
            badge: 'AI',
          },
        ],
      },
    ];

    if (isSuperUser) {
      groups.push({
        id: 'admin',
        label: 'Administration',
        items: [
          { to: '/users', icon: Users, label: 'People', description: 'Team & Role Management' },
        ],
      });
    }

    return groups;
  }, [role, hasHiveAccess, isSuperUser]);

  const currentMeta = ROUTE_TITLES[location.pathname] ?? {
    section: 'Workspace',
    label: 'Overview',
    description: 'WASP Engineering Platform',
  };

  const displayName =
    (user?.user_metadata?.full_name as string | undefined) ||
    user?.email?.split('@')[0] ||
    'Member';
  const initials = getInitials(user?.user_metadata?.full_name as string | undefined, user?.email);

  const renderNavLink = (item: NavItem, collapsed: boolean, onSelect?: () => void) => {
    const Icon = item.icon;
    const isActive =
      item.to === '/'
        ? location.pathname === '/'
        : location.pathname === item.to || location.pathname.startsWith(`${item.to}/`);

    const linkEl = (
      <NavLink
        key={item.to}
        to={item.to}
        end={item.to === '/'}
        onClick={onSelect}
        className={cn(
          'group relative flex items-center rounded-xl text-[13px] transition-all duration-150 select-none',
          collapsed ? 'h-10 w-10 mx-auto justify-center px-0' : 'h-9 px-3 gap-2.5 w-full',
          isActive
            ? 'bg-secondary text-foreground font-semibold border border-border shadow-xs'
            : 'text-muted-foreground font-medium border border-transparent hover:bg-secondary/60 hover:text-foreground',
        )}
      >
        {isActive && !collapsed && (
          <span
            aria-hidden="true"
            className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r-full bg-accent"
          />
        )}
        <Icon
          className={cn(
            'h-4 w-4 shrink-0 transition-colors',
            isActive ? 'text-accent' : 'text-muted-foreground group-hover:text-foreground',
          )}
        />
        {!collapsed && (
          <>
            <span className="truncate flex-1">{item.label}</span>
            {item.badge && (
              <span className="text-[10px] font-mono uppercase tracking-wider px-1.5 py-0.5 rounded-md bg-primary text-primary-foreground">
                {item.badge}
              </span>
            )}
          </>
        )}
      </NavLink>
    );

    if (!collapsed) {
      return linkEl;
    }

    return (
      <Tooltip key={item.to} delayDuration={120}>
        <TooltipTrigger asChild>{linkEl}</TooltipTrigger>
        <TooltipContent
          side="right"
          sideOffset={10}
          className="bg-popover text-popover-foreground border-border shadow-luxury-md px-3 py-1.5"
        >
          <p className="text-xs font-semibold leading-tight">{item.label}</p>
          <p className="text-[11px] text-muted-foreground leading-tight mt-0.5">{item.description}</p>
        </TooltipContent>
      </Tooltip>
    );
  };

  const renderNavGroups = (collapsed: boolean, onSelect?: () => void) => (
    <nav aria-label="Primary navigation" className="flex-1 min-h-0 overflow-y-auto hide-scrollbar px-2.5 py-4 space-y-5">
      {navGroups.map((group, idx) => (
        <div key={group.id} className="space-y-1">
          {!collapsed ? (
            <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground/80">
              {group.label}
            </p>
          ) : (
            idx > 0 && <div className="mx-3 my-2 border-t border-border" />
          )}
          <div className="space-y-0.5">
            {group.items.map((item) => renderNavLink(item, collapsed, onSelect))}
          </div>
        </div>
      ))}
    </nav>
  );

  const renderAccountMenu = (collapsed: boolean) => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className={cn(
            'w-full flex items-center rounded-xl transition-colors text-left border border-transparent hover:bg-[#F7F5F0] hover:border-[#E6DFD3]/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B08D57]/40',
            collapsed ? 'justify-center p-1.5' : 'gap-2.5 px-2.5 py-2',
          )}
          aria-label="Open account menu"
        >
          <div className="h-8 w-8 rounded-lg bg-primary text-primary-foreground flex items-center justify-center text-xs font-semibold tracking-wide shrink-0 shadow-xs">
            {initials}
          </div>
          {!collapsed && (
            <>
              <div className="min-w-0 flex-1">
                <p className="text-[13px] font-semibold text-[#181512] truncate leading-tight">
                  {displayName}
                </p>
                <p className="text-[11px] text-[#787065] truncate leading-tight mt-0.5 capitalize">
                  {role ? `${role} · ` : ''}
                  {user?.email || 'Authenticated'}
                </p>
              </div>
              <ChevronsUpDown className="h-3.5 w-3.5 text-[#9A9185] shrink-0" />
            </>
          )}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        side={collapsed ? 'right' : 'top'}
        align="end"
        sideOffset={8}
        className="w-56 bg-[#FDFCFA] border-[#E6DFD3] shadow-luxury-lg p-1.5"
      >
        <div className="px-2.5 py-2 border-b border-[#EFECE4] mb-1">
          <p className="text-xs font-semibold text-[#181512] truncate">{displayName}</p>
          <p className="text-[11px] text-[#787065] truncate">{user?.email}</p>
        </div>
        <DropdownMenuItem
          onClick={() => navigate('/account')}
          className="cursor-pointer rounded-lg text-[13px] text-[#181512] focus:bg-[#F4EFE6]"
        >
          <User className="mr-2 h-4 w-4 text-[#8A6A3A]" />
          Account Settings
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={() => navigate('/lumen')}
          className="cursor-pointer rounded-lg text-[13px] text-[#181512] focus:bg-[#F4EFE6]"
        >
          <Sparkles className="mr-2 h-4 w-4 text-[#8A6A3A]" />
          Lumen AI
        </DropdownMenuItem>
        <DropdownMenuSeparator className="bg-[#EFECE4]" />
        <DropdownMenuItem
          onClick={() => signOut()}
          className="cursor-pointer rounded-lg text-[13px] text-[#9E2A2B] focus:bg-[#9E2A2B]/10 focus:text-[#9E2A2B]"
        >
          <LogOut className="mr-2 h-4 w-4" />
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );

  return (
    <div className="flex h-screen h-[100dvh] w-full overflow-hidden bg-background text-foreground">
      {/* Desktop Left Sidebar */}
      <aside
        className={cn(
          'hidden lg:flex flex-col shrink-0 h-full overflow-hidden bg-[hsl(var(--sidebar-background))] border-r border-[hsl(var(--sidebar-border))] transition-[width] duration-200 ease-out z-30',
          effectiveCollapsed ? 'w-[68px]' : 'w-64',
        )}
      >
        {/* Brand Header */}
        <div
          className={cn(
            'h-14 shrink-0 border-b border-[hsl(var(--sidebar-border))] flex items-center',
            effectiveCollapsed ? 'justify-center px-2' : 'justify-between px-4',
          )}
        >
          <button
            type="button"
            onClick={() => navigate('/')}
            className="flex items-center gap-2.5 min-w-0 focus-visible:outline-none"
            title="WASP Workspace"
          >
            <div className="h-8 w-8 rounded-lg bg-primary border border-border flex items-center justify-center shadow-xs shrink-0">
              <span className="font-cinzel text-xs font-bold tracking-wider text-primary-foreground">
                W
              </span>
            </div>
            {!effectiveCollapsed && (
              <div className="text-left min-w-0">
                <p className="font-cinzel text-sm font-bold tracking-[0.16em] text-foreground leading-none">
                  WASP
                </p>
                <p className="text-[10px] font-medium uppercase tracking-[0.14em] text-accent mt-1 leading-none">
                  SUITE
                </p>
              </div>
            )}
          </button>

          {!effectiveCollapsed && (
            <Tooltip delayDuration={150}>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={toggleSidebar}
                  className="h-8 w-8 rounded-lg text-[#787065] hover:text-[#181512] hover:bg-[#F4EFE6]"
                  aria-label="Collapse sidebar"
                >
                  <PanelLeftClose className="h-4 w-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="right" className="bg-popover text-popover-foreground border-border">
                Collapse sidebar
              </TooltipContent>
            </Tooltip>
          )}
        </div>

        {/* Grouped Navigation */}
        {renderNavGroups(effectiveCollapsed)}

        {/* Expand Toggle (when collapsed) */}
        {effectiveCollapsed && (
          <div className="px-2.5 pb-2 flex justify-center">
            <Tooltip delayDuration={120}>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={toggleSidebar}
                  className="h-9 w-10 rounded-xl text-[#787065] hover:text-[#181512] hover:bg-[#F4EFE6]"
                  aria-label="Expand sidebar"
                >
                  <PanelLeftOpen className="h-4 w-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="right" className="bg-popover text-popover-foreground border-border">
                Expand sidebar
              </TooltipContent>
            </Tooltip>
          </div>
        )}

        {/* Account Footer */}
        <div className="shrink-0 p-2.5 border-t border-[hsl(var(--sidebar-border))] bg-secondary/40">
          {renderAccountMenu(effectiveCollapsed)}
        </div>
      </aside>

      {/* Main Content Column */}
      <div className="flex-1 min-w-0 min-h-0 h-full flex flex-col overflow-hidden">
        {/* Locked Top Utility Bar (shown on all pages; mobile-only on /lumen so Lumen keeps full desktop height) */}
        <header
          className={cn(
            'z-20 h-14 shrink-0 border-b border-border bg-card/90 backdrop-blur-xl px-4 sm:px-6 flex items-center justify-between gap-4',
            isAiAgent && 'lg:hidden h-12',
          )}
        >
          <div className="flex items-center gap-3 min-w-0">
            {/* Mobile Drawer Trigger */}
            <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
              <SheetTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="lg:hidden h-9 w-9 rounded-lg text-[#5C5449] hover:text-[#181512] hover:bg-[#F4EFE6]"
                  aria-label="Open navigation menu"
                >
                  <Menu className="h-5 w-5" />
                </Button>
              </SheetTrigger>
              <SheetContent
                side="left"
                className="w-72 p-0 bg-[hsl(var(--sidebar-background))] border-r border-[hsl(var(--sidebar-border))] flex flex-col"
              >
                <SheetHeader className="h-14 px-4 border-b border-[hsl(var(--sidebar-border))] flex flex-row items-center gap-2.5 space-y-0">
                  <div className="h-8 w-8 rounded-lg bg-primary flex items-center justify-center shrink-0">
                    <span className="font-cinzel text-xs font-bold tracking-wider text-primary-foreground">
                      W
                    </span>
                  </div>
                  <SheetTitle className="font-cinzel text-sm font-bold tracking-[0.16em] text-foreground">
                    WASP SUITE
                  </SheetTitle>
                </SheetHeader>
                {renderNavGroups(false, () => setMobileMenuOpen(false))}
                <div className="p-3 border-t border-[hsl(var(--sidebar-border))] bg-secondary/40">
                  {renderAccountMenu(false)}
                </div>
              </SheetContent>
            </Sheet>

            {/* Breadcrumb */}
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden sm:inline text-muted-foreground font-medium">
                {currentMeta.section}
              </span>
              <ChevronRight className="hidden sm:inline h-3.5 w-3.5 text-muted-foreground/60 shrink-0" />
              <span className="font-semibold text-foreground truncate">
                {currentMeta.label}
              </span>
              <span className="hidden md:inline-flex items-center px-2 py-0.5 rounded-full text-[11px] text-muted-foreground bg-secondary border border-border truncate">
                {currentMeta.description}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <ThemeSwitcher />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => navigate('/account')}
              className="lg:hidden h-8 w-8 rounded-lg bg-primary text-primary-foreground hover:opacity-90 text-xs font-semibold"
              aria-label="Account Settings"
            >
              {initials}
            </Button>
          </div>
        </header>

        {showBanner && !isAiAgent && (
          <div className="shrink-0">
            <FarewellBanner onClose={() => setShowBanner(false)} />
          </div>
        )}

        <main
          ref={mainRef}
          className={cn(
            'flex-1 min-w-0 min-h-0 select-none',
            isAiAgent
              ? 'flex flex-col overflow-hidden p-0'
              : 'overflow-y-auto overflow-x-hidden',
          )}
        >
          {isAiAgent ? (
            children
          ) : (
            <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-8 py-6 sm:py-8 animate-in fade-in duration-300">
              {children}
            </div>
          )}
        </main>
      </div>

      {!isAiAgent && <QuickLinks />}
      {/* {!isAiAgent && <NyraFloatingButton />} */}
    </div>
  );
}

export default Layout;
