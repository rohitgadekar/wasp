import { useState, useEffect, useMemo } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/lib/auth';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { useTitle } from '@/hooks/use-title';
import { format } from 'date-fns';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Plus, Copy, Share2, Edit, Trash2, Search, Loader2, CircleUser, Diff, Code2, Library, Terminal, Sparkles, Wand2, X, Cpu, Tag, FilePlusIcon } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { oneLight, oneDark } from 'react-syntax-highlighter/dist/esm/styles/prism';
import { useTheme } from '@/lib/theme';
import { GiFire } from "react-icons/gi";

import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from '@/components/ui/pagination';
import { cn } from '@/lib/utils';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Filter, Users } from 'lucide-react';

interface CodeSnippet {
  id: string;
  title: string;
  description: string;
  code: string;
  language: string;
  author_id: string;
  created_at: string;
  updated_at: string;
  tags: string[];
  profiles?: {
    email: string;
    full_name: string;
    avatar?: string | null;
  };
}

const PAGE_SIZE = 10;

// Separate form component — this is the key fix for lag when typing
const SnippetFormDialogContent = ({
  editingSnippet,
  onSubmit,
  onCancel,
  isLoading,
}: {
  editingSnippet: CodeSnippet | null;
  onSubmit: (data: any) => void;
  onCancel: () => void;
  isLoading: boolean;
}) => {
  const { activeTheme } = useTheme();
  const isDarkTheme = activeTheme.mode === 'dark';
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    code: '',
    language: 'java',
    tags: '',
  });

  useEffect(() => {
    if (editingSnippet) {
      setFormData({
        title: editingSnippet.title,
        description: editingSnippet.description || '',
        code: editingSnippet.code,
        language: editingSnippet.language,
        tags: editingSnippet.tags.join(', '),
      });
    } else {
      setFormData({
        title: '',
        description: '',
        code: '',
        language: 'java',
        tags: '',
      });
    }
  }, [editingSnippet]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const tagsArray = formData.tags
      .split(',')
      .map((tag) => tag.trim())
      .filter(Boolean);

    onSubmit({
      title: formData.title,
      description: formData.description,
      code: formData.code,
      language: formData.language,
      tags: tagsArray,
    });
  };

  const inputClasses = "h-11 pl-10 pr-4 luxury-input rounded-xl text-sm";
  const labelClasses = "text-[10px] font-bold uppercase tracking-[0.18em] text-[#8A6A3A] mb-1.5 block";

  return (
    <form onSubmit={handleSubmit} className="space-y-6 mt-6 pb-6">
      <div className="grid gap-2">
        <Label htmlFor="title" className={labelClasses}>Snippet Identifier</Label>
        <div className="relative group/field">
          <Library className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-[#A59582] group-focus-within/field:text-[#8C7654] transition-colors" />
          <Input
            id="title"
            placeholder="e.g. ROBUST JAVA FORMATTER"
            value={formData.title}
            onChange={(e) => setFormData({ ...formData, title: e.target.value })}
            className={cn(inputClasses, "")}
            required
          />
        </div>
      </div>

      <div className="grid gap-2">
        <Label htmlFor="description" className={labelClasses}>Operational Scope</Label>
        <div className="relative group/field">
          <Terminal className="absolute left-4 top-3.5 w-4 h-4 text-[#A59582] group-focus-within/field:text-[#8C7654] transition-colors" />
          <Textarea
            id="description"
            placeholder="Describe the logic unit's functionality..."
            rows={3}
            value={formData.description}
            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
            className="pl-11 pr-4 py-3 rounded-md border border-[#E3DAC9] bg-white/40 focus-visible:ring-0 focus-visible:ring-[#C5A880] focus-visible:border-2 focus-visible:border-[#C5A880] font-sans text-sm text-[#2C241B] placeholder:text-[#A59582]/30 leading-relaxed resize-none transition-all"
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-6">
        <div className="grid gap-2">
          <Label htmlFor="language" className={labelClasses}>Engine Syntax</Label>
          <div className="relative group/field">
            <Cpu className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-[#A59582] group-focus-within/field:text-[#8C7654] transition-colors" />
            <Input
              id="language"
              value={formData.language}
              onChange={(e) => setFormData({ ...formData, language: e.target.value })}
              placeholder="java, typescript"
              className={cn(inputClasses, "")}
              required
            />
          </div>
        </div>
        <div className="grid gap-2">
          <Label htmlFor="tags" className={labelClasses}>Categorization Tags</Label>
          <div className="relative group/field">
            <Tag className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-[#A59582] group-focus-within/field:text-[#8C7654] transition-colors" />
            <Input
              id="tags"
              value={formData.tags}
              onChange={(e) => setFormData({ ...formData, tags: e.target.value })}
              placeholder="utility, helper"
              className={cn(inputClasses, "")}
            />
          </div>
        </div>
      </div>

      <div className="grid gap-2">
        <div className="flex items-center justify-between">
          <Label htmlFor="code" className={labelClasses}>Core Logic Node</Label>
          {formData.language && (
            <span className="text-[9px] font-sans font-bold tracking-[0.2em] uppercase text-[#C5A880]/80 mr-1">
              {formData.language}
            </span>
          )}
        </div>

        {/* Editor Panel */}
        <div className="rounded-md border border-[#E3DAC9] overflow-hidden bg-white/40 focus-within:border-[#C5A880] transition-all">
          {/* Textarea Input */}
          <div className="relative group/field">
            <Code2 className="absolute left-4 top-3.5 w-4 h-4 text-[#A59582] group-focus-within/field:text-[#8C7654] transition-colors z-10" />
            <Textarea
              id="code"
              rows={8}
              className="pl-11 pr-4 py-3 w-full bg-transparent border-none focus-visible:ring-0 focus-visible:outline-none font-mono text-sm text-[#2C241B] placeholder:text-[#A59582]/30 leading-relaxed resize-none transition-all"
              value={formData.code}
              onChange={(e) => setFormData({ ...formData, code: e.target.value })}
              required
              placeholder="Paste raw block logic here..."
            />
          </div>

          {/* Divider with Live Preview label */}
          {formData.code && (
            <>
              <div className="relative flex items-center px-4 py-1.5 bg-[#FAF9F5] border-t border-[#E3DAC9]">
                <div className="h-px flex-1 bg-gradient-to-r from-transparent via-[#E3DAC9] to-transparent" />
                <span className="mx-3 text-[8px] font-sans font-bold tracking-[0.3em] uppercase text-[#C5A880] flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#C5A880] animate-pulse inline-block" />
                  Live Preview
                </span>
                <div className="h-px flex-1 bg-gradient-to-r from-[#E3DAC9] via-transparent to-transparent" />
              </div>

              {/* Syntax Highlighted Preview */}
              <div className="border-t border-[#E3DAC9]/0">
                <SyntaxHighlighter
                  language={formData.language || 'text'}
                  style={isDarkTheme ? oneDark : oneLight}
                  showLineNumbers
                  wrapLines={true}

                  wrapLongLines={true}
                  customStyle={{
                    margin: 0,
                    padding: '0.75rem 1rem',
                    fontSize: '0.8125rem',
                    background: 'transparent',
                    maxHeight: '200px',
                    overflowY: 'auto',
                    overflowX: 'hidden',
                    borderRadius: 0,
                  }}
                  lineNumberStyle={{
                    color: '#C5A880',
                    opacity: 0.6,
                    fontSize: '0.75rem',
                    minWidth: '2.5em',
                  }}
                >
                  {formData.code}
                </SyntaxHighlighter>
              </div>
            </>
          )}
        </div>
      </div>
    </form>
  );
};

const DebouncedSearchBar = ({ value, onChange, onClear }: { value: string, onChange: (val: string) => void, onClear?: () => void }) => {
  const [localValue, setLocalValue] = useState(value);

  useEffect(() => {
    if (value === '') {
      setLocalValue('');
    }
  }, [value]);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (localValue !== value) {
        onChange(localValue);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [localValue, onChange, value]);

  return (
    <div className="relative rounded-2xl bg-[#FDFCFA] border border-[#E6DFD3] shadow-luxury-sm transition-all duration-200 focus-within:border-[#B08D57] focus-within:shadow-luxury-md overflow-hidden">
      <Search className="absolute left-5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#8E857B] transition-colors z-10" />
      <Input
        placeholder="Search entire codebase, tags, or logic..."
        value={localValue}
        onChange={(e) => setLocalValue(e.target.value)}
        className="bg-transparent pl-12 pr-12 h-14 text-base border-none focus-visible:ring-0 focus-visible:ring-offset-0 outline-none w-full font-sans text-[#181512] placeholder:text-[#8E857B]/70"
      />
      {(localValue) && (
        <Button
          variant="ghost"
          size="icon"
          onClick={() => {
            setLocalValue('');
            onChange('');
            if (onClear) onClear();
          }}
          className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full h-8 w-8 text-[#8A6A3A] hover:bg-[#EFECE4] hover:text-[#181512]"
        >
          <X className="h-4 w-4" />
        </Button>
      )}
    </div>
  );
};

const CodeLibrary = () => {
  const { activeTheme } = useTheme();
  const isDarkTheme = activeTheme.mode === 'dark';
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [editingSnippet, setEditingSnippet] = useState<CodeSnippet | null>(null);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [snippetToDeleteId, setSnippetToDeleteId] = useState<string | null>(null);
  const [selectedAuthor, setSelectedAuthor] = useState<string>('all');

  useTitle('Code Library', 'Browse and manage reusable code snippets');

  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery]);

  const { data: snippetsData = { data: [], count: 0 }, isLoading: loading } = useQuery({
    queryKey: ['code_snippets', searchQuery, currentPage, selectedAuthor],
    queryFn: async () => {
      let q = supabase
        .from('code_snippets')
        .select(`*, profiles (email, full_name, avatar)`, { count: 'exact' });

      if (selectedAuthor !== 'all') {
        q = q.eq('author_id', selectedAuthor);
      }

      if (searchQuery) {
        // Query to match any of the words or contiguous string in title, description, or code content
        q = q.or(`title.ilike.%${searchQuery}%,description.ilike.%${searchQuery}%,code.ilike.%${searchQuery}%`);

        const { data, error } = await q;
        if (error) throw error;

        let processedData = data as CodeSnippet[];

        const queryLower = searchQuery.toLowerCase();
        const queryWords = queryLower.split(/\s+/).filter(Boolean);

        processedData.sort((a, b) => {
          const aTitle = a.title.toLowerCase();
          const bTitle = b.title.toLowerCase();
          const aDesc = (a.description || '').toLowerCase();
          const bDesc = (b.description || '').toLowerCase();
          const aCode = (a.code || '').toLowerCase();
          const bCode = (b.code || '').toLowerCase();

          const getRelevance = (title: string, desc: string, code: string, tags: string[]) => {
            let score = 0;

            // 1. Check exact/prefix match on the full query
            if (title === queryLower) {
              score += 200;
            } else if (title.startsWith(queryLower)) {
              score += 150;
            } else if (title.includes(queryLower)) {
              score += 100 - title.indexOf(queryLower);
            }

            if (desc.includes(queryLower)) {
              score += 50 - desc.indexOf(queryLower);
            }

            if (code.includes(queryLower)) {
              score += 30 - code.indexOf(queryLower) / 100;
            }

            // 2. Check individual word matches
            let matchedWordsCount = 0;
            for (const word of queryWords) {
              let matched = false;
              if (title.includes(word)) {
                matched = true;
                score += 30;
                if (title.startsWith(word)) score += 10;
              }
              if (desc.includes(word)) {
                matched = true;
                score += 10;
              }
              if (code.includes(word)) {
                matched = true;
                score += 5;
              }
              if (tags.some(tag => tag.toLowerCase().includes(word))) {
                matched = true;
                score += 15;
              }
              if (matched) {
                matchedWordsCount++;
              }
            }

            // All words matched bonus
            if (matchedWordsCount === queryWords.length) {
              score += 50;
            }

            return score;
          };

          const scoreA = getRelevance(aTitle, aDesc, aCode, a.tags || []);
          const scoreB = getRelevance(bTitle, bDesc, bCode, b.tags || []);

          if (scoreA !== scoreB) {
            return scoreB - scoreA;
          }

          return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
        });

        const totalCount = processedData.length;
        const paginatedData = processedData.slice(
          (currentPage - 1) * PAGE_SIZE,
          currentPage * PAGE_SIZE
        );

        return { data: paginatedData, count: totalCount };
      } else {
        q = q.order('created_at', { ascending: false })
          .range((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE - 1);

        const { data, count, error } = await q;
        if (error) throw error;

        return { data: data as CodeSnippet[], count: count || 0 };
      }
    },
  });

  const snippets = snippetsData.data;
  const totalCount = snippetsData.count;
  const totalPages = Math.ceil(totalCount / PAGE_SIZE);

  const { data: isSuperUser = false } = useQuery({
    queryKey: ['user_role', user?.id],
    queryFn: async () => {
      const { data } = await supabase.from('user_roles').select('role').eq('user_id', user?.id).single();
      return data?.role === 'owner' || data?.role === 'moderator';
    },
    enabled: !!user,
  });

  // Fetch all unique contributors (not limited by pagination)
  const { data: contributorsData = [] } = useQuery({
    queryKey: ['code_contributors'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('code_snippets')
        .select('author_id, profiles(full_name, email)');
      if (error) throw error;

      // Get unique contributors
      const uniqueContributors = Array.from(
        new Map(data.map((item: any) => [item.author_id, item])).values()
      );
      return uniqueContributors;
    },
    enabled: !searchQuery && selectedAuthor === 'all',
  });

  useEffect(() => {
    if (!user) return;
    const channel = supabase.channel('code_snippets_changes').on('postgres_changes', { event: '*', schema: 'public', table: 'code_snippets' }, () => queryClient.invalidateQueries({ queryKey: ['code_snippets'] })).subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [user, queryClient]);

  const handleSubmit = async (formData: any) => {
    setActionLoading('submit');
    try {
      if (editingSnippet) {
        await supabase.from('code_snippets').update(formData).eq('id', editingSnippet.id);
        toast({ title: 'Snippet updated successfully!' });
      } else {
        await supabase.from('code_snippets').insert([{ ...formData, author_id: user?.id }]);
        toast({ title: 'Snippet created successfully!' });
      }
      queryClient.invalidateQueries({ queryKey: ['code_snippets'] });
      setIsAddDialogOpen(false);
      setEditingSnippet(null);
    } catch (error: any) {
      toast({ variant: 'destructive', title: 'Error', description: error.message });
    } finally {
      setActionLoading(null);
    }
  };

  const handleEdit = (snippet: CodeSnippet) => {
    setEditingSnippet(snippet);
    setIsAddDialogOpen(true);
  };

  const handleDelete = (id: string) => {
    setSnippetToDeleteId(id);
    setIsDeleteDialogOpen(true);
  };

  const confirmDelete = async () => {
    if (!snippetToDeleteId) return;
    setActionLoading(snippetToDeleteId);
    await supabase.from('code_snippets').delete().eq('id', snippetToDeleteId);
    toast({ title: 'Snippet deleted successfully!' });
    queryClient.invalidateQueries({ queryKey: ['code_snippets'] });
    setActionLoading(null);
    setSnippetToDeleteId(null);
    setIsDeleteDialogOpen(false);
  };

  const handleCopy = async (code: string) => {
    await navigator.clipboard.writeText(code);
    toast({ title: 'Code copied to clipboard!' });
  };

  const handleShare = async (snippet: CodeSnippet) => {
    await navigator.clipboard.writeText(`${window.location.origin}/s/${encodeURIComponent(snippet.title)}`);
    toast({ title: 'Share link copied!' });
  };

  const canEdit = (snippet: CodeSnippet) => isSuperUser || snippet.author_id === user?.id;

  return (
    <div className="relative min-h-screen">
      <div className="relative space-y-10 mx-auto py-8 sm:py-12 max-w-[1400px] z-10">
        {/* Editorial Page Header */}
        <div className="text-center flex flex-col items-center justify-center space-y-3">
          <div className="luxury-eyebrow">
            <span className="h-1.5 w-1.5 rounded-full bg-[#B08D57]" />
            Code Repository &bull; Deep Search
          </div>
          <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-[#181512]">
            The Architect&apos;s <span className="font-serif italic font-medium text-[#8A6A3A]">Sanctuary</span>
          </h1>
          <p className="text-sm text-[#575049] max-w-xl">
            Curated logic blocks, reusable utilities, and production blueprints across the team.
          </p>
        </div>

        <div className="flex flex-col md:flex-row gap-4 items-center w-full">
          <div className="group relative flex-1 w-full">
            <DebouncedSearchBar value={searchQuery} onChange={setSearchQuery} onClear={() => setSelectedAuthor('all')} />
          </div>

          <Dialog modal={false} open={isAddDialogOpen} onOpenChange={(open) => { setIsAddDialogOpen(open); if (!open) setEditingSnippet(null); }}>
            <DialogTrigger asChild>
              <Button className="rounded-2xl px-7 h-14 luxury-btn-primary text-xs font-semibold uppercase tracking-[0.16em] shrink-0 w-full md:w-auto">
                <Plus className="mr-2 h-4 w-4 text-[#DFC9A6]" />
                Add Snippet
              </Button>
            </DialogTrigger>
            <DialogContent className="bg-[#FDFCFA] border border-[#E6DFD3] rounded-2xl p-0 max-w-2xl max-h-[90vh] flex flex-col overflow-hidden shadow-luxury-lg">
              <div className="luxury-header-band px-8 pt-7 pb-5">
                <div className="text-[10px] font-bold tracking-[0.26em] uppercase text-[#DFC9A6]/80 mb-1">
                  {editingSnippet ? 'Refining Blueprint' : 'New Entry'}
                </div>
                <DialogTitle className="text-2xl font-semibold text-[#F9F7F3] tracking-tight">
                  {editingSnippet ? 'Edit Code Snippet' : 'New Code Snippet'}
                </DialogTitle>
                <div className="absolute bottom-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-[#B08D57]/50 to-transparent" />
              </div>

              <div className="flex-1 overflow-y-auto px-8 custom-scrollbar bg-[#FDFCFA]">
                <SnippetFormDialogContent editingSnippet={editingSnippet} onSubmit={handleSubmit} onCancel={() => { setIsAddDialogOpen(false); setEditingSnippet(null); }} isLoading={actionLoading === 'submit'} />
              </div>

              <div className="flex-shrink-0 px-8 py-4 bg-[#F5F2EB] border-t border-[#E6DFD3] flex items-center justify-between">
                <span className="text-[10px] font-semibold tracking-[0.2em] uppercase text-[#8E857B]">
                  Eagle Labs Infrastructure
                </span>
                <div className="flex items-center gap-3">
                  <Button
                    type="button"
                    variant="ghost"
                    className="h-10 px-5 rounded-xl text-xs font-semibold uppercase tracking-[0.14em]"
                    onClick={() => { setIsAddDialogOpen(false); setEditingSnippet(null); }}
                  >
                    Discard
                  </Button>
                  <Button
                    type="submit"
                    className="h-10 px-6 rounded-xl luxury-btn-primary text-xs font-semibold uppercase tracking-[0.14em]"
                    disabled={actionLoading === 'submit'}
                    onClick={() => document.querySelector('form')?.requestSubmit()}
                  >
                    {actionLoading === 'submit' && <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin text-[#DFC9A6]" />}
                    {editingSnippet ? 'Sync Update' : 'Establish Node'}
                  </Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>
        </div>

        <div className="grid gap-6 w-full min-w-0">
          {loading ? (
            <div className="grid gap-6">
              {[1, 2, 3].map((i) => <div key={i} className="h-56 rounded-2xl bg-[#EFECE4]/60 animate-pulse border border-[#E6DFD3]" />)}
            </div>
          ) : !searchQuery && selectedAuthor === 'all' ? (
            <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
              <div className="flex items-center gap-4">
                <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#8A6A3A]">Library Overview</p>
                <div className="h-px flex-1 bg-gradient-to-r from-[#E6DFD3] to-transparent" />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-5">
                <Card className="luxury-header-band rounded-2xl border border-[#B08D57]/30 overflow-hidden shadow-luxury-md">
                  <div className="p-6">
                    <div className="flex items-center gap-3 mb-4">
                      <div className="w-10 h-10 rounded-xl bg-[#B08D57]/20 border border-[#B08D57]/30 flex items-center justify-center">
                        <Code2 className="w-5 h-5 text-[#DFC9A6]" />
                      </div>
                      <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#DFC9A6]/80">Total Snippets</span>
                    </div>
                    <div className="text-4xl font-semibold tabular-nums text-[#F9F7F3]">{totalCount}</div>
                  </div>
                </Card>

                <Card className="luxury-card-hover p-6">
                  <div className="flex items-center gap-3 mb-4">
                    <div className="w-10 h-10 rounded-xl bg-[#F5EFE4] border border-[#E6DFD3] flex items-center justify-center">
                      <Users className="w-5 h-5 text-[#8A6A3A]" />
                    </div>
                    <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#8E857B]">Contributors</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {contributorsData.slice(0, 6).map((contributor: any) => {
                      const name = contributor?.profiles?.full_name || contributor?.profiles?.email?.split('@')[0] || 'Unknown';
                      return (
                        <Badge
                          key={contributor.author_id}
                          variant="brass"
                          className="px-2.5 py-0.5 text-[10px] font-semibold"
                        >
                          {name}
                        </Badge>
                      );
                    })}
                    {contributorsData.length > 6 && (
                      <Badge variant="outline" className="px-2.5 py-0.5 text-[10px]">
                        +{contributorsData.length - 6} more
                      </Badge>
                    )}
                  </div>
                </Card>

                <Card className="luxury-card-hover p-6 sm:col-span-2 md:col-span-1">
                  <div className="flex items-center gap-3 mb-4">
                    <div className="w-10 h-10 rounded-xl bg-[#F5EFE4] border border-[#DFC9A6]/70 flex items-center justify-center">
                      <GiFire className="w-5 h-5 text-[#8A6A3A]" />
                    </div>
                    <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#8E857B]">Quick Actions</span>
                  </div>
                  <div className="flex gap-2.5">
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-9 px-4 rounded-xl text-xs font-semibold"
                      onClick={() => setIsAddDialogOpen(true)}
                    >
                      <Plus className="w-3.5 h-3.5 mr-1 text-[#B08D57]" />
                      New Snippet
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-9 px-4 rounded-xl text-xs font-semibold"
                      onClick={() => document.querySelector('input')?.focus()}
                    >
                      <Search className="w-3.5 h-3.5 mr-1 text-[#B08D57]" />
                      Search
                    </Button>
                  </div>
                </Card>
              </div>
            </div>
          ) : snippets.length === 0 ? (
            <Card className="bg-[#FDFCFA] border border-dashed border-[#E6DFD3] rounded-2xl shadow-none">
              <CardContent className="py-20 text-center">
                <div className="bg-[#F5EFE4] border border-[#E6DFD3] w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-5">
                  <Search className="h-7 w-7 text-[#B08D57]" />
                </div>
                <h3 className="text-xl font-semibold text-[#181512] mb-1.5">Void in the Archive</h3>
                <p className="text-[#575049] font-serif italic text-lg max-w-sm mx-auto">
                  {totalCount === 0
                    ? "We couldn't find any logic units matching your current parameters."
                    : "There are no architectural blueprints on this page."}
                </p>
                {(searchQuery || selectedAuthor !== 'all') && (
                  <Button variant="link" onClick={() => { setSearchQuery(''); setSelectedAuthor('all'); }} className="mt-5 text-xs font-bold uppercase tracking-widest">
                    Clear Search Parameters
                  </Button>
                )}
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-6 w-full min-w-0">
              {searchQuery && (
                <div className="flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-[#F5EFE4]/80 border border-[#DFC9A6]/60 w-fit">
                  <div className="h-2 w-2 rounded-full bg-[#B08D57] animate-pulse" />
                  <span className="text-xs font-semibold uppercase tracking-[0.14em] text-[#8A6A3A]">
                    {totalCount} matching snippets found
                  </span>
                </div>
              )}
              {snippets.map((snippet) => (
                <Card key={snippet.id} className="w-full min-w-0 luxury-card-hover group overflow-hidden">
                  <CardHeader className="p-6 sm:p-8 pb-4">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2.5 mb-2.5">
                          <Badge variant="brass" className="px-3 py-0.5 text-[10px] font-bold tracking-[0.16em] uppercase">
                            {snippet.language}
                          </Badge>
                          <div className="h-1 w-1 rounded-full bg-[#E6DFD3]" />
                          <span className="text-xs font-medium text-[#8E857B]">
                            {format(snippet.created_at, 'MMMM d, yyyy')}
                          </span>
                        </div>
                        <CardTitle className="text-2xl sm:text-3xl font-semibold text-[#181512] mb-2 group-hover:text-[#8A6A3A] transition-colors">
                          {snippet.title}
                        </CardTitle>
                        {snippet.description && (
                          <CardDescription className="text-sm sm:text-base text-[#575049] leading-relaxed line-clamp-2">
                            {snippet.description}
                          </CardDescription>
                        )}
                      </div>
                      <div className="flex gap-1.5 opacity-80 group-hover:opacity-100 transition-opacity">
                        <Button size="icon" variant="outline" className="rounded-full h-9 w-9" onClick={() => handleCopy(snippet.code)} title="Copy Code">
                          <Copy className="h-4 w-4 text-[#8A6A3A]" />
                        </Button>
                        <Button size="icon" variant="outline" className="rounded-full h-9 w-9" onClick={() => handleShare(snippet)} title="Share Link">
                          <Share2 className="h-4 w-4 text-[#8A6A3A]" />
                        </Button>
                        {canEdit(snippet) && (
                          <>
                            <Button size="icon" variant="outline" className="rounded-full h-9 w-9" onClick={() => handleEdit(snippet)} title="Edit">
                              <Edit className="h-4 w-4 text-[#8A6A3A]" />
                            </Button>
                            <Button
                              size="icon"
                              variant="outline"
                              className="rounded-full h-9 w-9 text-[#B53636] hover:bg-[#FDF0F0] hover:text-[#B53636] hover:border-[#B53636]/40"
                              onClick={() => handleDelete(snippet.id)}
                              disabled={actionLoading === snippet.id}
                              title="Delete"
                            >
                              {actionLoading === snippet.id ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                              ) : (
                                <Trash2 className="h-4 w-4" />
                              )}
                            </Button>
                          </>
                        )}
                      </div>
                    </div>
                    {snippet.tags.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 mt-4">
                        {snippet.tags.map((tag) => (
                          <Badge key={tag} variant="outline" className="px-3 py-0.5 text-[10px] font-medium bg-[#F5F2EB]/60 text-[#575049]">
                            #{tag}
                          </Badge>
                        ))}
                      </div>
                    )}
                  </CardHeader>
                  <CardContent className="p-6 sm:p-8 pt-2">
                    <div className="relative rounded-xl overflow-hidden bg-card border border-border">
                      <SyntaxHighlighter
                        language={snippet.language}
                        style={isDarkTheme ? oneDark : oneLight}
                        showLineNumbers
                        wrapLines={true}
                        wrapLongLines={true}
                        customStyle={{
                          margin: 0,
                          padding: '1.25rem',
                          fontSize: '0.84rem',
                          fontFamily: "'JetBrains Mono', monospace",
                          background: 'transparent',
                          maxHeight: '400px',
                          overflowY: 'auto',
                          overflowX: 'hidden',
                        }}
                      >
                        {snippet.code}
                      </SyntaxHighlighter>
                    </div>
                    <div className="mt-5 flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="h-9 w-9 rounded-full bg-gradient-to-br from-[#DFC9A6] to-[#8A6A3A] flex items-center justify-center p-[1.5px] overflow-hidden">
                          <div className="w-full h-full bg-[#FDFCFA] rounded-full overflow-hidden flex items-center justify-center">
                            {snippet.profiles?.avatar ? (
                              <img src={snippet.profiles.avatar} alt="Avatar" className="w-full h-full object-cover" />
                            ) : (
                              <CircleUser className="h-5 w-5 text-[#B08D57]" />
                            )}
                          </div>
                        </div>
                        <div className="flex flex-col">
                          <span className="text-xs font-semibold text-[#181512]">
                            {snippet.profiles?.full_name || snippet.profiles?.email || 'Unknown Architect'}
                          </span>
                          <span className="text-[10px] font-medium text-[#8E857B] uppercase tracking-[0.14em]">
                            Contributor
                          </span>
                        </div>
                      </div>
                      {snippet.updated_at !== snippet.created_at && (
                        <span className="text-[11px] font-medium text-[#8E857B] flex items-center">
                          <Diff className="h-3.5 w-3.5 mr-1.5 text-[#B08D57]" />
                          Refined {format(snippet.updated_at, 'MMM d')}
                        </span>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>

        <Dialog modal={false} open={isDeleteDialogOpen} onOpenChange={(open) => { setIsDeleteDialogOpen(open); if (!open) setSnippetToDeleteId(null); }}>
          <DialogContent className="bg-[#FDFCFA] border border-[#E6DFD3] rounded-2xl p-8 shadow-luxury-lg">
            <DialogHeader>
              <DialogTitle className="text-2xl font-semibold text-[#181512]">Erase Blueprint</DialogTitle>
              <DialogDescription className="text-sm text-[#575049] mt-2 leading-relaxed">
                Are you sure you want to delete this snippet? This action <span className="text-[#B53636] font-semibold">cannot be undone</span> and will permanently remove the logic unit from the sanctuary.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter className="gap-3 mt-6">
              <Button variant="outline" className="rounded-xl px-6 h-10 text-xs font-semibold uppercase tracking-[0.14em]" onClick={() => setIsDeleteDialogOpen(false)}>
                Cancel
              </Button>
              <Button variant="destructive" className="rounded-xl px-6 h-10 text-xs font-semibold uppercase tracking-[0.14em]" onClick={confirmDelete} disabled={!!actionLoading}>
                {actionLoading === snippetToDeleteId && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Confirm Deletion
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
};

export default CodeLibrary;