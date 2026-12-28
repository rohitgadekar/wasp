import { useState, useMemo, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/lib/auth';
import { useUserRole } from '@/hooks/useUserRole';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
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
import { useToast } from '@/hooks/use-toast';
import { Plus, Edit, Trash2, ExternalLink, Search, Loader2, CircleUser, Diff, X, Link2, FileText, Globe } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { useTitle } from '@/hooks/use-title';
import { useQuery, useQueryClient } from '@tanstack/react-query';

interface Ticket {
  id: string;
  user_id: string;
  title: string;
  description: string | null;
  jira_link: string | null;
  created_at: string;
  updated_at: string;
  profiles?: {
    full_name: string | null;
    email: string;
    avatar?: string | null;
  };
}

const Maps = () => {
  const [searchQuery, setSearchQuery] = useState('');
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [editingTicket, setEditingTicket] = useState<Ticket | null>(null);
  const [ticketToDelete, setTicketToDelete] = useState<Ticket | null>(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    jira_link: '',
  });

  useTitle('Tickets Directory');

  const { user } = useAuth();
  const { isSuperUser } = useUserRole();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: tickets = [], isLoading: loading } = useQuery({
    queryKey: ['tickets'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('tickets')
        .select('*, profiles (full_name, email, avatar)')
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data as Ticket[];
    },
  });

  useEffect(() => {
    if (!isDialogOpen && !isDeleteDialogOpen) {
      document.body.style.pointerEvents = 'auto';
      document.body.style.overflow = 'auto';
    }
  }, [isDialogOpen, isDeleteDialogOpen]);

  useEffect(() => {
    const channel = supabase
      .channel('tickets-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'tickets' },
        () => queryClient.invalidateQueries({ queryKey: ['tickets'] }))
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [queryClient]);

  const filteredTickets = useMemo(() => {
    if (searchQuery.trim() === '') return tickets;
    const query = searchQuery.toLowerCase();
    return tickets.filter(
      (ticket) =>
        ticket.title.toLowerCase().includes(query) ||
        ticket.description?.toLowerCase().includes(query)
    );
  }, [searchQuery, tickets]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionLoading(true);

    if (editingTicket) {
      const { error } = await supabase.from('tickets').update({
        title: formData.title,
        description: formData.description,
        jira_link: formData.jira_link,
      }).eq('id', editingTicket.id);

      if (error) {
        toast({ variant: 'destructive', title: 'Error updating ticket', description: error.message });
        setActionLoading(false);
        return;
      }
      toast({ title: 'Ticket updated successfully!' });
    } else {
      const { error } = await supabase.from('tickets').insert({
        user_id: user?.id,
        title: formData.title,
        description: formData.description,
        jira_link: formData.jira_link,
      });

      if (error) {
        toast({ variant: 'destructive', title: 'Error creating ticket', description: error.message });
        setActionLoading(false);
        return;
      }
      toast({ title: 'Ticket created successfully!' });
    }

    setActionLoading(false);
    setFormData({ title: '', description: '', jira_link: '' });
    setEditingTicket(null);
    setIsDialogOpen(false);
    queryClient.invalidateQueries({ queryKey: ['tickets'] });
  };

  const handleEdit = (ticket: Ticket) => {
    setEditingTicket(ticket);
    setFormData({
      title: ticket.title,
      description: ticket.description || '',
      jira_link: ticket.jira_link || '',
    });
    setIsDialogOpen(true);
  };

  const handleDelete = async () => {
    if (!ticketToDelete) return;
    setActionLoading(true);
    const { error } = await supabase.from('tickets').delete().eq('id', ticketToDelete.id);
    if (error) {
      toast({ variant: 'destructive', title: 'Error deleting ticket', description: error.message });
      setActionLoading(false);
      return;
    }
    toast({ title: 'Ticket deleted successfully!' });
    setActionLoading(false);
    setIsDeleteDialogOpen(false);
    setTicketToDelete(null);
    queryClient.invalidateQueries({ queryKey: ['tickets'] });
  };

  const canEdit = (ticket: Ticket) => isSuperUser || ticket.user_id === user?.id;

  const inputClasses = "h-11 pl-10 pr-4 luxury-input rounded-xl text-sm";
  const labelClasses = "text-[10px] font-bold uppercase tracking-[0.18em] text-[#8A6A3A] mb-1.5 block";

  return (
    <div className="relative min-h-screen">
      <div className="relative space-y-10 mx-auto py-8 sm:py-12 max-w-[1400px] z-10">

        {/* Editorial Header */}
        <div className="text-center flex flex-col items-center justify-center space-y-3">
          <div className="luxury-eyebrow">
            <span className="h-1.5 w-1.5 rounded-full bg-[#B08D57]" />
            Jira &bull; Tickets Directory
          </div>
          <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-[#181512]">
            Reference <span className="font-serif italic font-medium text-[#8A6A3A]">Maps</span>
          </h1>
          <p className="text-sm text-[#575049] max-w-xl">
            Indexed ticket references, mapping scopes, and direct issue navigation.
          </p>
        </div>

        {/* Action Bar */}
        <div className="flex flex-col md:flex-row gap-4 items-center w-full">
          <div className="relative flex-1 w-full rounded-2xl bg-[#FDFCFA] border border-[#E6DFD3] shadow-luxury-sm transition-all duration-200 focus-within:border-[#B08D57] focus-within:shadow-luxury-md overflow-hidden">
            <Search className="absolute left-5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#8E857B] z-10" />
            <Input
              placeholder="Search ticket directory..."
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

          <Dialog
            modal={false}
            open={isDialogOpen}
            onOpenChange={(open) => {
              setIsDialogOpen(open);
              if (!open) { setEditingTicket(null); setFormData({ title: '', description: '', jira_link: '' }); }
            }}
          >
            <DialogTrigger asChild>
              <Button className="rounded-2xl px-7 h-14 luxury-btn-primary text-xs font-semibold uppercase tracking-[0.16em] shrink-0 w-full md:w-auto">
                <Plus className="mr-2 h-4 w-4 text-[#DFC9A6]" />
                Add Ticket
              </Button>
            </DialogTrigger>

            <DialogContent className="bg-[#FDFCFA] border border-[#E6DFD3] rounded-2xl p-0 max-w-2xl max-h-[90vh] flex flex-col overflow-hidden shadow-luxury-lg">
              <div className="luxury-header-band px-8 pt-7 pb-5">
                <div className="text-[10px] font-bold tracking-[0.26em] uppercase text-[#DFC9A6]/80 mb-1">
                  {editingTicket ? 'Refinement Mode' : 'Reference Mode'}
                </div>
                <DialogTitle className="text-2xl font-semibold text-[#F9F7F3] tracking-tight">
                  {editingTicket ? 'Refine Reference' : 'New Issue Reference'}
                </DialogTitle>
                <div className="absolute bottom-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-[#B08D57]/50 to-transparent" />
              </div>

              <div className="flex-1 overflow-y-auto px-8 custom-scrollbar bg-[#FDFCFA]">
                <form id="ticketForm" onSubmit={handleSubmit} className="space-y-5 mt-6 pb-6">
                  <div className="grid gap-1.5">
                    <Label htmlFor="title" className={labelClasses}>Document Identifier</Label>
                    <div className="relative">
                      <Globe className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8E857B]" />
                      <Input
                        id="title"
                        value={formData.title}
                        onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                        required
                        placeholder="e.g. AUTHENTICATION MODULE REFACTOR"
                        className={inputClasses}
                      />
                    </div>
                  </div>

                  <div className="grid gap-1.5">
                    <Label htmlFor="description" className={labelClasses}>Intellectual Summary</Label>
                    <div className="relative">
                      <FileText className="absolute left-3.5 top-3.5 w-4 h-4 text-[#8E857B]" />
                      <Textarea
                        id="description"
                        value={formData.description}
                        onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                        rows={4}
                        placeholder="Describe the operational scope of this reference..."
                        className="pl-10 pr-4 py-3 rounded-xl luxury-input text-sm leading-relaxed"
                      />
                    </div>
                  </div>

                  <div className="grid gap-1.5">
                    <Label htmlFor="jira_link" className={labelClasses}>External Logic Link (Jira)</Label>
                    <div className="relative">
                      <Link2 className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8E857B]" />
                      <Input
                        id="jira_link"
                        type="url"
                        placeholder="https://jira.example.com/browse/PROJ-123"
                        value={formData.jira_link}
                        onChange={(e) => setFormData({ ...formData, jira_link: e.target.value })}
                        className={inputClasses}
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
                    onClick={() => { setIsDialogOpen(false); setEditingTicket(null); setFormData({ title: '', description: '', jira_link: '' }); }}>
                    Discard
                  </Button>
                  <Button type="submit" form="ticketForm" disabled={actionLoading}
                    className="h-10 px-6 rounded-xl luxury-btn-primary text-xs font-semibold uppercase tracking-[0.14em]">
                    {actionLoading && <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin text-[#DFC9A6]" />}
                    {editingTicket ? 'Sync Update' : 'Establish Node'}
                  </Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>
        </div>

        {/* Tickets Grid */}
        <div className="grid gap-6">
          {loading ? (
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-64 rounded-2xl bg-[#EFECE4]/60 animate-pulse border border-[#E6DFD3]" />
              ))}
            </div>
          ) : filteredTickets.length === 0 ? (
            <Card className="bg-[#FDFCFA] border border-dashed border-[#E6DFD3] rounded-2xl shadow-none">
              <CardContent className="py-20 text-center">
                <div className="bg-[#F5EFE4] border border-[#E6DFD3] w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-5">
                  <Search className="h-7 w-7 text-[#B08D57]" />
                </div>
                <h3 className="text-xl font-semibold text-[#181512] mb-1.5">Void in the Archive</h3>
                <p className="text-[#575049] font-serif italic text-lg max-w-sm mx-auto">
                  {tickets.length === 0
                    ? 'The directory is empty. Start by adding a ticket reference.'
                    : "We couldn't find any tickets matching your search."}
                </p>
                {searchQuery && (
                  <Button variant="link" onClick={() => setSearchQuery('')} className="mt-5 text-xs font-bold uppercase tracking-widest">
                    Clear Search
                  </Button>
                )}
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {filteredTickets.map((ticket) => (
                <Card key={ticket.id} className="luxury-card-hover group flex flex-col overflow-hidden min-h-[340px] max-h-[410px] relative">
                  {canEdit(ticket) && (
                    <div className="absolute top-4 right-4 flex gap-1.5 z-20 opacity-80 group-hover:opacity-100 transition-opacity">
                      <Button size="icon" variant="outline" className="h-8 w-8 rounded-full" onClick={(e) => { e.stopPropagation(); handleEdit(ticket); }}>
                        <Edit className="h-3.5 w-3.5 text-[#8A6A3A]" />
                      </Button>
                      <Button size="icon" variant="outline"
                        className="h-8 w-8 rounded-full text-[#B53636] hover:bg-[#FDF0F0] hover:text-[#B53636] hover:border-[#B53636]/40"
                        onClick={(e) => { e.stopPropagation(); setTicketToDelete(ticket); setIsDeleteDialogOpen(true); }}>
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  )}

                  <CardHeader className="p-6 pb-3 flex-shrink-0">
                    <div className="flex items-center gap-2 mb-2.5 flex-wrap pr-16">
                      <Badge variant="brass" className="px-2.5 py-0.5 text-[10px] font-bold tracking-[0.14em] uppercase">
                        Jira Ticket
                      </Badge>
                      <div className="h-1 w-1 rounded-full bg-[#E6DFD3]" />
                      <span className="text-xs font-medium text-[#8E857B]">
                        {format(new Date(ticket.created_at), 'MMM d, yyyy')}
                      </span>
                    </div>

                    <CardTitle className="text-lg font-semibold text-[#181512] group-hover:text-[#8A6A3A] transition-colors leading-snug break-words">
                      {ticket.title}
                    </CardTitle>

                    <div className="flex items-center gap-2.5 mt-3">
                      <div className="h-7 w-7 rounded-full bg-gradient-to-br from-[#DFC9A6] to-[#8A6A3A] flex items-center justify-center p-[1px] flex-shrink-0">
                        <div className="w-full h-full bg-[#FDFCFA] rounded-full overflow-hidden flex items-center justify-center">
                          {ticket.profiles?.avatar
                            ? <img src={ticket.profiles.avatar} alt="Avatar" className="w-full h-full object-cover" />
                            : <CircleUser className="h-4 w-4 text-[#B08D57]" />}
                        </div>
                      </div>
                      <span className="text-xs font-semibold text-[#575049] truncate">
                        {ticket.profiles?.full_name || ticket.profiles?.email || 'Unknown Author'}
                      </span>
                      {ticket.updated_at !== ticket.created_at && (
                        <>
                          <div className="h-1 w-1 rounded-full bg-[#E6DFD3] flex-shrink-0" />
                          <span className="text-[10px] font-medium text-[#8E857B] flex items-center flex-shrink-0">
                            <Diff className="h-3 w-3 mr-1 text-[#B08D57]" />
                            {format(new Date(ticket.updated_at), 'MMM d')}
                          </span>
                        </>
                      )}
                    </div>
                  </CardHeader>

                  <CardContent className="p-6 pt-2 flex-1 flex flex-col justify-between overflow-hidden">
                    <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar">
                      {ticket.description && (
                        <p className="text-[#575049] font-sans text-sm leading-relaxed whitespace-pre-wrap break-words">
                          {ticket.description}
                        </p>
                      )}
                    </div>

                    {ticket.jira_link && (
                      <div className="mt-4 pt-3.5 border-t border-[#E6DFD3]/70 flex-shrink-0">
                        <a
                          href={ticket.jira_link}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#8A6A3A] hover:text-[#181512] group/link transition-colors uppercase tracking-[0.14em]"
                        >
                          <span>Open in Jira</span>
                          <ExternalLink className="h-3.5 w-3.5 group-hover/link:translate-x-0.5 group-hover/link:-translate-y-0.5 transition-transform text-[#B08D57]" />
                        </a>
                      </div>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      </div>

      <Dialog modal={false} open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <DialogContent className="bg-[#FDFCFA] border border-[#E6DFD3] rounded-2xl p-8 shadow-luxury-lg">
          <DialogHeader>
            <DialogTitle className="text-2xl font-semibold text-[#181512]">Delete Ticket?</DialogTitle>
            <DialogDescription className="text-sm text-[#575049] mt-2 leading-relaxed">
              Are you sure you want to delete <span className="text-[#181512] font-semibold">"{ticketToDelete?.title}"</span>? This action <span className="text-[#B53636] font-semibold">cannot be undone</span>.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-3 mt-6">
            <Button variant="outline" className="rounded-xl px-6 h-10 text-xs font-semibold uppercase tracking-[0.14em]"
              onClick={() => setIsDeleteDialogOpen(false)} disabled={actionLoading}>
              Cancel
            </Button>
            <Button variant="destructive" className="rounded-xl px-6 h-10 text-xs font-semibold uppercase tracking-[0.14em]"
              onClick={handleDelete} disabled={actionLoading}>
              {actionLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Delete Ticket
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Maps;