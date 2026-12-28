import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Loader2, AlertCircle, BookOpen, UserIcon, Diff, Plus, CircleUser } from 'lucide-react';
import MDEditor from '@uiw/react-md-editor';
import '@uiw/react-md-editor/markdown-editor.css';
import { useTitle } from '@/hooks/use-title';
import { format } from 'date-fns';

interface WikiPage {
    id: string;
    title: string;
    content: string;
    category: string | null;
    tags: string[];
    created_at: string;
    updated_at: string;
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

const WikiPageViewer = () => {
    const { id } = useParams<{ id: string }>();
    const [page, setPage] = useState<WikiPage | any>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(false);

    const decodedId = decodeSafe(id);
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(decodedId);
    const currentTitle = page?.title || (!isUuid && decodedId ? decodedId : 'Wiki & Documentation');

    useTitle(currentTitle, page?.category || "Wikipedia");

    useEffect(() => {
        if (!id) return;

        const fetchPage = async () => {
            setLoading(true);
            setError(false);

            try {
                let query = supabase
                    .from('wiki_pages')
                    .select(`
                        *,
                        profiles (email, full_name, avatar)
                    `);

                if (isUuid) {
                    query = query.eq('id', decodedId);
                } else {
                    query = query.eq('title', decodedId);
                }

                let { data, error: fetchError } = await query.limit(1).maybeSingle();

                if ((fetchError || !data) && !isUuid) {
                    const retry = await supabase
                        .from('wiki_pages')
                        .select(`
                            *,
                            profiles (email, full_name, avatar)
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
                    setPage(data);
                }
            } catch (err) {
                console.error('Error fetching wiki page:', err);
                setError(true);
            } finally {
                setLoading(false);
            }
        };

        fetchPage();
    }, [id, decodedId, isUuid]);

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

    if (error || !page) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-[#F7F5F0] p-6">
                <Card className="luxury-card max-w-md rounded-3xl overflow-hidden shadow-luxury-lg">
                    <CardHeader className="p-10 text-center">
                        <div className="w-16 h-16 rounded-full bg-[#FDF0F0] flex items-center justify-center mx-auto mb-5 border border-[#B53636]/25">
                            <AlertCircle className="h-8 w-8 text-[#B53636]" />
                        </div>
                        <CardTitle className="text-2xl font-semibold text-[#181512]">Archive Inaccessible</CardTitle>
                        <CardDescription className="text-[11px] font-bold text-[#8A6A3A] mt-3 leading-relaxed uppercase tracking-widest">
                            The Requested Knowledge Node May Have Been De-indexed Or The Access Protocol Is Invalid.
                        </CardDescription>
                    </CardHeader>
                </Card>
            </div>
        );
    }

    return (
        <div className="min-h-screen relative bg-[#F7F5F0] overflow-x-hidden">
            <div className="mx-auto max-w-6xl relative space-y-12 px-6 py-16">
                <div className="flex flex-col items-center text-center space-y-5">
                    <div className="luxury-eyebrow">
                        <span className="h-1.5 w-1.5 rounded-full bg-[#B08D57]" />
                        Node Authenticated
                    </div>
                    <div className="space-y-4">
                        <h1 className="text-4xl sm:text-6xl font-semibold tracking-tight text-[#181512] leading-tight">
                            {page.title}
                        </h1>
                        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                            <div className="flex items-center gap-2 bg-[#FDFCFA] px-4 py-2 rounded-full border border-[#E6DFD3] shadow-xs">
                                {page.profiles?.avatar ? (
                                    <img src={page.profiles.avatar} alt="Avatar" className="h-5 w-5 rounded-full object-cover border border-[#E6DFD3]" />
                                ) : (
                                    <CircleUser className="h-4 w-4 text-[#B08D57]" />
                                )}
                                <span className="text-xs font-semibold text-[#181512]">
                                    {page.profiles?.full_name || 'Anonymous Contributor'}
                                </span>
                            </div>
                            <div className="flex items-center gap-2 bg-[#FDFCFA] px-4 py-2 rounded-full border border-[#E6DFD3] shadow-xs">
                                <Plus className="h-4 w-4 text-[#B08D57]" />
                                <span className="text-xs font-semibold text-[#181512]">
                                    {format(page.created_at, 'MMMM do, yyyy')}
                                </span>
                            </div>
                            {page.updated_at !== page.created_at && (
                                <div className="flex items-center gap-2 bg-[#F5EFE4] px-4 py-2 rounded-full border border-[#DFC9A6] shadow-xs">
                                    <Diff className="h-4 w-4 text-[#8A6A3A]" />
                                    <span className="text-xs font-semibold text-[#8A6A3A]">
                                        REV {format(page.updated_at, 'MMMM do, yyyy')}
                                    </span>
                                </div>
                            )}
                        </div>
                    </div>

                    <div className="flex flex-wrap justify-center gap-2 pt-2">
                        {page.category && (
                            <Badge className="px-4 py-1 uppercase font-bold text-[10px] tracking-widest">
                                {page.category}
                            </Badge>
                        )}
                        {page.tags.map((tag) => (
                            <Badge key={tag} variant="brass" className="px-3.5 py-1 uppercase font-semibold text-[10px] tracking-wider">
                                #{tag}
                            </Badge>
                        ))}
                    </div>
                </div>

                <Card className="luxury-card overflow-hidden">
                    <div className="bg-[#F5F2EB] px-6 sm:px-8 py-4 border-b border-[#E6DFD3] flex items-center justify-between">
                        <div className="flex items-center gap-2.5">
                            <BookOpen className="h-4 w-4 text-[#B08D57]" />
                            <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#8A6A3A]">Knowledge Payload</span>
                        </div>
                        <div className="flex gap-1.5">
                            <div className="w-2 h-2 rounded-full bg-[#B53636]/40" />
                            <div className="w-2 h-2 rounded-full bg-[#B08D57]/50" />
                            <div className="w-2 h-2 rounded-full bg-[#1F7A5A]/40" />
                        </div>
                    </div>
                    <CardContent className="p-8 sm:p-10">
                        <div data-color-mode="light" className="markdown-container">
                            <MDEditor.Markdown
                                source={page.content}
                                className="!bg-transparent !text-[#181512] font-medium leading-relaxed"
                            />
                        </div>
                    </CardContent>
                </Card>
            </div>
        </div>
    );
};

export default WikiPageViewer;
