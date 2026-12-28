// src/pages/SnippetViewer.tsx
import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Copy, Loader2, AlertCircle, CircleUser, Plus, Diff, Code, Calendar } from 'lucide-react';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { useTitle } from '@/hooks/use-title';
import { oneLight, oneDark } from 'react-syntax-highlighter/dist/esm/styles/prism';
import { useTheme } from '@/lib/theme';
import { useToast } from '@/hooks/use-toast';
import { format } from 'date-fns';
import Loader from './Loader';

interface CodeSnippet {
  id: string;
  title: string;
  description: string;
  code: string;
  language: string;
  created_at: string;
  updated_at: string;
  tags: string[];
  profiles?: {
    full_name: string;
    email: string;
    avatar?: string | null;
  };
}

const decodeSafe = (str?: string) => {
  if (!str) return '';
  try {
    return decodeURIComponent(str);
  } catch {
    return str;
  }
};

const SnippetViewer = () => {
  const { id } = useParams<{ id: string }>();
  const [snippet, setSnippet] = useState<CodeSnippet | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const { toast } = useToast();
  const { activeTheme } = useTheme();
  const isDarkTheme = activeTheme.mode === 'dark';

  const decodedId = decodeSafe(id);
  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(decodedId);
  const currentTitle = snippet?.title || (!isUuid && decodedId ? decodedId : undefined);

  useTitle(currentTitle, snippet?.description || 'Code Snippet');

  useEffect(() => {
    if (!id) return;

    const fetchSnippet = async () => {
      setLoading(true);
      setError(false);

      try {
        let query = supabase
          .from('code_snippets')
          .select(`
            *,
            profiles (full_name, email, avatar)
          `);

        if (isUuid) {
          query = query.eq('id', decodedId);
        } else {
          query = query.eq('title', decodedId);
        }

        let { data, error: fetchError } = await query.limit(1).maybeSingle();

        if ((fetchError || !data) && !isUuid) {
          const retry = await supabase
            .from('code_snippets')
            .select(`
              *,
              profiles (full_name, email, avatar)
            `)
            .ilike('title', decodedId)
            .limit(1)
            .maybeSingle();

          if (retry.data) {
            data = retry.data;
            fetchError = null;
          }
        }

        if (fetchError || !data) {
          setError(true);
        } else {
          setSnippet(data);
        }
      } catch (err) {
        console.error('Error fetching snippet:', err);
        setError(true);
      } finally {
        setLoading(false);
      }
    };

    fetchSnippet();
  }, [id, decodedId, isUuid]);

  const handleCopy = async () => {
    if (!snippet) return;
    await navigator.clipboard.writeText(snippet.code);
    toast({ title: 'Code successfully synchronized to clipboard.' });
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="relative flex h-16 w-16 items-center justify-center">

          {/* Recessed circular track */}
          <div
            className="
        absolute inset-0 rounded-full
        shadow-[
          inset_0_2px_3px_rgba(0,0,0,0.10),
          inset_0_-2px_3px_rgba(255,255,255,0.75),
          0_1px_2px_rgba(255,255,255,0.6)
        ]
      "
          />

          {/* Soft gold depth */}
          <div
            className="
        absolute inset-[5px] rounded-full
        bg-[#C9A66B]/10
        blur-[4px]
      "
          />

          {/* Main embossed loader */}
          <Loader2
            className="relative z-10 h-10 w-10 animate-spin"
            style={{
              color: '#C9A66B',
              strokeWidth: 2.5,
              filter: `
          drop-shadow(0 1px 1px rgba(120,90,45,0.28))
          drop-shadow(0 -1px 0 rgba(255,255,255,0.65))
        `,
            }}
          />

          {/* Metallic highlight */}
          <div
            className="
        pointer-events-none absolute inset-[11px]
        rounded-full
        bg-gradient-to-br
        from-white/35
        via-transparent
        to-[#9D7845]/10
      "
          />
        </div>
      </div>
    );
  }

  if (error || !snippet) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F7F5F0] p-6">
        <Card className="luxury-card max-w-md rounded-3xl overflow-hidden shadow-luxury-lg">
          <CardHeader className="p-10 text-center">
            <div className="w-16 h-16 rounded-full bg-[#FDF0F0] flex items-center justify-center mx-auto mb-5 border border-[#B53636]/25">
              <AlertCircle className="h-8 w-8 text-[#B53636]" />
            </div>
            <CardTitle className="text-2xl font-semibold text-[#181512]">Asset Not Found</CardTitle>
            <CardDescription className="text-[11px] font-bold text-[#8A6A3A] mt-3 leading-relaxed uppercase tracking-widest">
              The Requested Intellectual Asset May Have Been De-indexed Or The Access Protocol Is Invalid.
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen relative bg-[#F7F5F0] overflow-x-hidden select-none">
      <div className="mx-auto max-w-6xl relative space-y-12 px-6 py-16">
        <div className="flex flex-col items-center text-center space-y-5">
          <div className="luxury-eyebrow">
            <span className="h-1.5 w-1.5 rounded-full bg-[#B08D57]" />
            Node Authenticated
          </div>
          <div className="space-y-4 flex flex-col items-center justify-center">
            <h1 className="text-4xl sm:text-6xl font-semibold tracking-tight text-[#181512] leading-tight">
              {snippet.title}
            </h1>
            {snippet.description && (
              <p className="text-base text-[#575049] max-w-2xl leading-relaxed">
                {snippet.description}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <div className="flex items-center gap-2 bg-[#FDFCFA] px-4 py-2 rounded-full border border-[#E6DFD3] shadow-xs">
                {snippet.profiles?.avatar ? (
                  <img src={snippet.profiles.avatar} alt="Avatar" className="h-5 w-5 rounded-full object-cover border border-[#E6DFD3]" />
                ) : (
                  <CircleUser className="h-4 w-4 text-[#B08D57]" />
                )}
                <span className="text-xs font-semibold text-[#181512]">
                  {snippet.profiles?.full_name || 'Anonymous User'}
                </span>
              </div>
              <div className="flex items-center gap-2 bg-[#FDFCFA] px-4 py-2 rounded-full border border-[#E6DFD3] shadow-xs">
                <Calendar className="h-4 w-4 text-[#B08D57]" />
                <span className="text-xs font-semibold text-[#181512]">
                  {format(snippet.created_at, 'MMMM do, yyyy')}
                </span>
              </div>
            </div>
          </div>
        </div>

        <Card className="luxury-card overflow-hidden">
          <div className="bg-[#F5F2EB] px-6 sm:px-8 py-4 border-b border-[#E6DFD3] flex items-center justify-between">
            <div className="flex gap-1.5">
              <div className="w-2.5 h-2.5 rounded-full bg-[#B53636]/40" />
              <div className="w-2.5 h-2.5 rounded-full bg-[#B08D57]/50" />
              <div className="w-2.5 h-2.5 rounded-full bg-[#1F7A5A]/40" />
            </div>
            <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#8A6A3A]">Secure Code Viewer</span>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#8A6A3A] hover:text-[#181512] transition-colors uppercase tracking-[0.14em]"
            >
              <Copy className="h-3.5 w-3.5" />
              <span>Copy Snippet</span>
            </button>
          </div>
          <CardContent className="p-0">
            <SyntaxHighlighter
              language={snippet.language}
              style={isDarkTheme ? oneDark : oneLight}
              showLineNumbers
              wrapLines={true}
              wrapLongLines={true}
              customStyle={{
                margin: 0,
                padding: '1.5rem',
                fontSize: '0.875rem',
                fontFamily: "'JetBrains Mono', monospace",
                background: 'transparent',
                overflowY: 'auto',
                overflowX: 'hidden',
              }}
            >
              {snippet.code}
            </SyntaxHighlighter>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default SnippetViewer;