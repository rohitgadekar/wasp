import { Check, ChevronDown, Moon, Sun } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';
import { useTheme, ThemeOption } from '@/lib/theme';

function ThemeSwatches({ swatches }: { swatches: ThemeOption['swatches'] }) {
  return (
    <span className="flex items-center -space-x-1 shrink-0" aria-hidden="true">
      {swatches.map((hex, index) => (
        <span
          key={`${hex}-${index}`}
          className="h-3.5 w-3.5 rounded-full border border-black/15 dark:border-white/20 shadow-xs"
          style={{ backgroundColor: hex }}
        />
      ))}
    </span>
  );
}

export function ThemeSwitcher() {
  const { theme, activeTheme, themes, setTheme } = useTheme();
  const lightThemes = themes.filter((t) => t.mode === 'light');
  const darkThemes = themes.filter((t) => t.mode === 'dark');

  const renderOption = (option: ThemeOption) => {
    const isActive = theme === option.id;
    return (
      <DropdownMenuItem
        key={option.id}
        onClick={() => setTheme(option.id)}
        className={cn(
          'cursor-pointer rounded-lg px-2.5 py-2 flex items-center justify-between gap-3 transition-colors',
          isActive
            ? 'bg-secondary text-foreground'
            : 'text-foreground/90 focus:bg-secondary/80',
        )}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <ThemeSwatches swatches={option.swatches} />
          <div className="min-w-0">
            <p className="text-[13px] font-medium leading-tight truncate">{option.name}</p>
            <p className="text-[11px] text-muted-foreground leading-tight truncate mt-0.5">
              {option.description}
            </p>
          </div>
        </div>
        {isActive && <Check className="h-3.5 w-3.5 text-accent shrink-0" />}
      </DropdownMenuItem>
    );
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-8 rounded-full border-border bg-secondary/60 hover:bg-secondary text-foreground text-xs font-medium gap-2 px-3 shadow-xs transition-colors"
          aria-label="Select theme"
        >
          <ThemeSwatches swatches={activeTheme.swatches} />
          <span className="hidden sm:inline">{activeTheme.name}</span>
          <ChevronDown className="h-3 w-3 text-muted-foreground" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        sideOffset={8}
        className="w-60 bg-popover text-popover-foreground border-border shadow-luxury-lg p-1.5"
      >
        <DropdownMenuLabel className="px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground flex items-center gap-1.5">
          <Sun className="h-3 w-3" />
          Light Themes
        </DropdownMenuLabel>
        <div className="space-y-0.5">{lightThemes.map(renderOption)}</div>

        <DropdownMenuSeparator className="my-1.5 bg-border" />

        <DropdownMenuLabel className="px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground flex items-center gap-1.5">
          <Moon className="h-3 w-3" />
          Dark Themes
        </DropdownMenuLabel>
        <div className="space-y-0.5">{darkThemes.map(renderOption)}</div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
