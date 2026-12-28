import { useState, useMemo, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/lib/auth';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { useTitle } from '@/hooks/use-title';
import { format } from 'date-fns';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
    DialogFooter,
} from '@/components/ui/dialog';
import { Plus, Edit, Trash2, Search, Loader2, Terminal, Share2, Diff, CircleUser, Globe, X } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { useUserRole } from '@/hooks/useUserRole';
import MDEditor from '@uiw/react-md-editor';
import '@uiw/react-md-editor/markdown-editor.css';
import { useQuery, useQueryClient } from '@tanstack/react-query';

interface Script {
    id: string;
    title: string;
    content: string;
    user_id: string;
    created_at: string;
    updated_at: string;
    profiles?: {
        email: string;
        full_name: string;
        avatar?: string | null;
    };
}

const Scripts = () => {
    const [searchQuery, setSearchQuery] = useState('');
    const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
    const [editingScript, setEditingScript] = useState<Script | null>(null);
    const [actionLoading, setActionLoading] = useState<string | null>(null);
    const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
    const [scriptToDeleteId, setScriptToDeleteId] = useState<string | null>(null);

    const { user } = useAuth();
    const { isSuperUser } = useUserRole();
    const { toast } = useToast();
    const queryClient = useQueryClient();

    useTitle('Script Repository');

    const [formData, setFormData] = useState({ title: '', content: '' });

    const { data: scripts = [], isLoading: loading } = useQuery({
        queryKey: ['scripts'],
        queryFn: async () => {
            const { data, error } = await supabase
                .from('scripts')
                .select('*, profiles (email, full_name, avatar)')
                .order('created_at', { ascending: false });
            if (error) throw error;
            return data as Script[];
        },
    });

    useEffect(() => {
        if (!isAddDialogOpen && !isDeleteDialogOpen) {
            document.body.style.pointerEvents = 'auto';
            document.body.style.overflow = 'auto';
        }
    }, [isAddDialogOpen, isDeleteDialogOpen]);

    useEffect(() => {
        const channel = supabase
            .channel('scripts_changes')
            .on('postgres_changes', { event: '*', schema: 'public', table: 'scripts' },
                () => queryClient.invalidateQueries({ queryKey: ['scripts'] }))
            .subscribe();
        return () => { supabase.removeChannel(channel); };
    }, [queryClient]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setActionLoading('submit');
        const scriptPayload = { title: formData.title, content: formData.content, user_id: user?.id };
        try {
            if (editingScript) {
                const { data: updatedData, error } = await supabase
                    .from('scripts').update(scriptPayload).eq('id', editingScript.id).select().single();
                if (error) throw error;
                queryClient.setQueryData<Script[]>(['scripts'], (old = []) =>
                    old.map((s) => (s.id === editingScript.id ? { ...s, ...updatedData } : s)));
                toast({ title: 'Script updated successfully!' });
            } else {
                const { data: newData, error } = await supabase
                    .from('scripts').insert([scriptPayload]).select('*, profiles (email, full_name, avatar)').single();
                if (error) throw error;
                queryClient.setQueryData<Script[]>(['scripts'], (old = []) => [newData as Script, ...old]);
                toast({ title: 'Script created successfully!' });
            }
            queryClient.invalidateQueries({ queryKey: ['scripts'] });
        } catch (error: any) {
            toast({ variant: 'destructive', title: editingScript ? 'Error updating script' : 'Error creating script', description: error.message });
        } finally {
            setActionLoading(null);
            resetForm();
            setIsAddDialogOpen(false);
            setEditingScript(null);
        }
    };

    const handleEdit = (script: Script) => {
        setEditingScript(script);
        setFormData({ title: script.title, content: script.content });
        setIsAddDialogOpen(true);
    };

    const handleDelete = (id: string) => { setScriptToDeleteId(id); setIsDeleteDialogOpen(true); };

    const confirmDelete = async () => {
        if (!scriptToDeleteId) return;
        const idToDelete = scriptToDeleteId;
        setActionLoading(idToDelete);
        setIsDeleteDialogOpen(false);
        queryClient.setQueryData<Script[]>(['scripts'], (old = []) => old.filter((s) => s.id !== idToDelete));
        const { error } = await supabase.from('scripts').delete().eq('id', idToDelete);
        if (error) {
            toast({ variant: 'destructive', title: 'Error deleting script', description: error.message });
            queryClient.invalidateQueries({ queryKey: ['scripts'] });
        } else {
            toast({ title: 'Script deleted successfully!' });
        }
        setActionLoading(null);
        setScriptToDeleteId(null);
    };

    const resetForm = () => { setFormData({ title: '', content: '' }); setEditingScript(null); };
    const canEdit = (script: Script) => isSuperUser || script.user_id === user?.id;
    const handleShare = (scriptTitle: string) => {
        navigator.clipboard.writeText(`${window.location.origin}/script/${encodeURIComponent(scriptTitle)}`);
        toast({ title: 'Share link copied to clipboard!' });
    };

    const filteredScripts = useMemo(() =>
        scripts.filter((s) =>
            s.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
            s.content.toLowerCase().includes(searchQuery.toLowerCase())
        ), [scripts, searchQuery]);

    return (
        <div className="relative min-h-screen">
            <div className="relative space-y-10 mx-auto py-8 sm:py-12 max-w-[1400px] z-10">

                {/* Editorial Header */}
                <div className="text-center flex flex-col items-center justify-center space-y-3">
                    <div className="luxury-eyebrow">
                        <span className="h-1.5 w-1.5 rounded-full bg-[#B08D57]" />
                        Script Repository
                    </div>
                    <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-[#181512]">
                        Automation <span className="font-serif italic font-medium text-[#8A6A3A]">Protocols</span>
                    </h1>
                    <p className="text-sm text-[#575049] max-w-xl">
                        Verified utility scripts, operational workflows, and CLI recipes.
                    </p>
                </div>

                {/* Action Bar */}
                <div className="flex flex-col md:flex-row gap-4 items-center w-full">
                    <div className="relative flex-1 w-full rounded-2xl bg-[#FDFCFA] border border-[#E6DFD3] shadow-luxury-sm transition-all duration-200 focus-within:border-[#B08D57] focus-within:shadow-luxury-md overflow-hidden">
                        <Search className="absolute left-5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#8E857B] z-10" />
                        <Input
                            placeholder="Search script nodes..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="bg-transparent pl-12 pr-12 h-14 text-base border-none focus-visible:ring-0 focus-visible:ring-offset-0 outline-none w-full font-sans text-[#181512] placeholder:text-[#8E857B]/70"
                        />
                        {searchQuery && (
                            <Button variant="ghost" size="icon" onClick={() => setSearchQuery('')}
                                className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full h-8 w-8 text-[#8A6A3A] hover:bg-[#EFECE4] hover:text-[#181512]">
                                <X className="h-4 w-4" />
                            </Button>
                        )}
                    </div>

                    {user && (
                        <Dialog modal={false} open={isAddDialogOpen} onOpenChange={(open) => { setIsAddDialogOpen(open); if (!open) resetForm(); }}>
                            <DialogTrigger asChild>
                                <Button className="rounded-2xl px-7 h-14 luxury-btn-primary text-xs font-semibold uppercase tracking-[0.16em] shrink-0 w-full md:w-auto">
                                    <Plus className="mr-2 h-4 w-4 text-[#DFC9A6]" />
                                    Add Script
                                </Button>
                            </DialogTrigger>

                            <DialogContent className="bg-[#FDFCFA] border border-[#E6DFD3] rounded-2xl p-0 max-w-2xl max-h-[90vh] flex flex-col overflow-hidden shadow-luxury-lg">
                                <div className="luxury-header-band px-8 pt-7 pb-5">
                                    <div className="text-[10px] font-bold tracking-[0.26em] uppercase text-[#DFC9A6]/80 mb-1">
                                        {editingScript ? 'Refinement Mode' : 'Addition Mode'}
                                    </div>
                                    <DialogTitle className="text-2xl font-semibold text-[#F9F7F3] tracking-tight">
                                        {editingScript ? 'Modify Protocol' : 'New Script Node'}
                                    </DialogTitle>
                                    <div className="absolute bottom-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-[#B08D57]/50 to-transparent" />
                                </div>

                                <div className="flex-1 overflow-y-auto px-8 custom-scrollbar bg-[#FDFCFA]">
                                    <form id="scriptForm" onSubmit={handleSubmit} className="space-y-5 mt-6 pb-6">
                                        <div className="grid gap-1.5">
                                            <Label htmlFor="title" className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#8A6A3A]">Script Identifier</Label>
                                            <div className="relative">
                                                <Globe className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8E857B]" />
                                                <Input
                                                    id="title"
                                                    value={formData.title}
                                                    onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                                                    required
                                                    className="h-11 pl-10 pr-4 luxury-input rounded-xl"
                                                    placeholder="e.g. DATABASE CLEANUP PROTOCOL"
                                                />
                                            </div>
                                        </div>

                                        <div className="grid gap-1.5">
                                            <Label htmlFor="content" className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#8A6A3A]">Execution Logic (Markdown)</Label>
                                            <div data-color-mode="light" className="rounded-xl overflow-hidden border border-[#E6DFD3] bg-white focus-within:border-[#B08D57] transition-all">
                                                <MDEditor
                                                    value={formData.content}
                                                    onChange={(val) => setFormData({ ...formData, content: val || '' })}
                                                    preview="edit"
                                                    height={320}
                                                    className="!bg-white"
                                                    textareaProps={{ placeholder: 'Define the script logic or documentation...' }}
                                                />
                                            </div>
                                        </div>
                                    </form>
                                </div>

                                <div className="flex-shrink-0 px-8 py-4 bg-[#F5F2EB] border-t border-[#E6DFD3] flex items-center justify-between">
                                    <span className="text-[10px] font-semibold tracking-[0.2em] uppercase text-[#8E857B]">Eagle Labs Infrastructure</span>
                                    <div className="flex items-center gap-3">
                                        <Button type="button" variant="ghost"
                                            className="h-10 px-5 rounded-xl text-xs font-semibold uppercase tracking-[0.14em]"
                                            onClick={() => { setIsAddDialogOpen(false); resetForm(); }}>
                                            Abort
                                        </Button>
                                        <Button type="submit" form="scriptForm" disabled={actionLoading === 'submit'}
                                            className="h-10 px-6 rounded-xl luxury-btn-primary text-xs font-semibold uppercase tracking-[0.14em]">
                                            {actionLoading === 'submit' && <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin text-[#DFC9A6]" />}
                                            {editingScript ? 'Update Logic' : 'Deploy Script'}
                                        </Button>
                                    </div>
                                </div>
                            </DialogContent>
                        </Dialog>
                    )}
                </div>

                {/* Script Grid */}
                <div className="grid gap-6">
                    {loading ? (
                        <div className="grid gap-6">
                            {[1, 2, 3].map((i) => (
                                <div key={i} className="h-56 rounded-2xl bg-[#EFECE4]/60 animate-pulse border border-[#E6DFD3]" />
                            ))}
                        </div>
                    ) : filteredScripts.length === 0 ? (
                        <Card className="bg-[#FDFCFA] border border-dashed border-[#E6DFD3] rounded-2xl shadow-none">
                            <CardContent className="py-20 text-center">
                                <div className="bg-[#F5EFE4] border border-[#E6DFD3] w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-5">
                                    <Terminal className="h-7 w-7 text-[#B08D57]" />
                                </div>
                                <h3 className="text-xl font-semibold text-[#181512] mb-1.5">Void in the Archive</h3>
                                <p className="text-[#575049] font-serif italic text-lg max-w-sm mx-auto">
                                    {scripts.length === 0
                                        ? 'No automation logic detected. Initialize your first script.'
                                        : 'No automation units match your search query.'}
                                </p>
                                {searchQuery && (
                                    <Button variant="link" onClick={() => setSearchQuery('')} className="mt-5 text-xs font-bold uppercase tracking-widest">
                                        Clear Search
                                    </Button>
                                )}
                            </CardContent>
                        </Card>
                    ) : (
                        filteredScripts.map((script) => (
                            <Card key={script.id} className="luxury-card-hover group overflow-hidden">
                                <CardHeader className="p-6 sm:p-8 pb-4">
                                    <div className="flex items-start justify-between gap-4">
                                        <div className="flex-1 min-w-0">
                                            <div className="flex items-center gap-2.5 mb-2.5 flex-wrap">
                                                <Badge variant="brass" className="px-3 py-0.5 text-[10px] font-bold tracking-[0.16em] uppercase">
                                                    Automation Node
                                                </Badge>
                                                <div className="h-1 w-1 rounded-full bg-[#E6DFD3]" />
                                                <span className="text-xs font-medium text-[#8E857B]">
                                                    {format(new Date(script.created_at), 'MMMM d, yyyy')}
                                                </span>
                                            </div>
                                            <CardTitle className="text-2xl sm:text-3xl font-semibold text-[#181512] mb-1 group-hover:text-[#8A6A3A] transition-colors">
                                                {script.title}
                                            </CardTitle>
                                        </div>

                                        <div className="flex gap-1.5 opacity-80 group-hover:opacity-100 transition-opacity">
                                            <Button size="icon" variant="outline" className="rounded-full h-9 w-9" onClick={() => handleShare(script.title)} title="Share">
                                                <Share2 className="h-4 w-4 text-[#8A6A3A]" />
                                            </Button>
                                            {canEdit(script) && (
                                                <>
                                                    <Button size="icon" variant="outline" className="rounded-full h-9 w-9" onClick={() => handleEdit(script)} title="Edit">
                                                        <Edit className="h-4 w-4 text-[#8A6A3A]" />
                                                    </Button>
                                                    <Button size="icon" variant="outline"
                                                        className="rounded-full h-9 w-9 text-[#B53636] hover:bg-[#FDF0F0] hover:text-[#B53636] hover:border-[#B53636]/40"
                                                        onClick={() => handleDelete(script.id)}
                                                        disabled={actionLoading === script.id}
                                                        title="Delete">
                                                        {actionLoading === script.id
                                                            ? <Loader2 className="h-4 w-4 animate-spin" />
                                                            : <Trash2 className="h-4 w-4" />}
                                                    </Button>
                                                </>
                                            )}
                                        </div>
                                    </div>
                                </CardHeader>

                                <CardContent className="p-6 sm:p-8 pt-2">
                                    <div className="relative rounded-xl overflow-hidden bg-white border border-[#E6DFD3] p-6">
                                        <div data-color-mode="light" className="prose prose-sm max-w-none text-[#3D352E] leading-relaxed markdown-content">
                                            <MDEditor.Markdown source={script.content || '*Script logic undefined*'} />
                                        </div>
                                    </div>

                                    <div className="mt-5 flex items-center justify-between">
                                        <div className="flex items-center gap-3">
                                            <div className="h-9 w-9 rounded-full bg-gradient-to-br from-[#DFC9A6] to-[#8A6A3A] flex items-center justify-center p-[1.5px] overflow-hidden">
                                                <div className="w-full h-full bg-[#FDFCFA] rounded-full overflow-hidden flex items-center justify-center">
                                                    {script.profiles?.avatar
                                                        ? <img src={script.profiles.avatar} alt="Avatar" className="w-full h-full object-cover" />
                                                        : <CircleUser className="h-5 w-5 text-[#B08D57]" />}
                                                </div>
                                            </div>
                                            <div className="flex flex-col">
                                                <span className="text-xs font-semibold text-[#181512]">
                                                    {script.profiles?.full_name || script.profiles?.email || 'Unknown Author'}
                                                </span>
                                                <span className="text-[10px] font-medium text-[#8E857B] uppercase tracking-[0.14em]">Contributor</span>
                                            </div>
                                        </div>
                                        {script.updated_at !== script.created_at && (
                                            <span className="text-[11px] font-medium text-[#8E857B] flex items-center">
                                                <Diff className="h-3.5 w-3.5 mr-1.5 text-[#B08D57]" />
                                                Revised {format(new Date(script.updated_at), 'MMM d')}
                                            </span>
                                        )}
                                    </div>
                                </CardContent>
                            </Card>
                        ))
                    )}
                </div>
            </div>

            <Dialog open={isDeleteDialogOpen} onOpenChange={(open) => { setIsDeleteDialogOpen(open); if (!open) setScriptToDeleteId(null); }}>
                <DialogContent className="bg-[#FDFCFA] border border-[#E6DFD3] rounded-2xl p-8 shadow-luxury-lg">
                    <DialogHeader>
                        <DialogTitle className="text-2xl font-semibold text-[#181512]">Terminate Protocol?</DialogTitle>
                        <DialogDescription className="text-sm text-[#575049] mt-2 leading-relaxed">
                            Are you sure you want to delete this automation unit? This action <span className="text-[#B53636] font-semibold">cannot be undone</span>.
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter className="gap-3 mt-6">
                        <Button variant="outline" className="rounded-xl px-6 h-10 text-xs font-semibold uppercase tracking-[0.14em]"
                            onClick={() => setIsDeleteDialogOpen(false)}>
                            Keep Protocol
                        </Button>
                        <Button variant="destructive" className="rounded-xl px-6 h-10 text-xs font-semibold uppercase tracking-[0.14em]"
                            onClick={confirmDelete} disabled={!!actionLoading}>
                            {actionLoading === scriptToDeleteId && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                            Terminate Node
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
};

export default Scripts;
