// src/pages/UserManagement.tsx
import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/lib/auth';
import { useTitle } from '@/hooks/use-title';
import { format } from 'date-fns';
import {
  Card,
  CardContent,
  CardHeader,
} from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Switch } from '@/components/ui/switch';
import { useToast } from '@/hooks/use-toast';
import { UserPlus, Shield, Trash2, Loader2, UserCircle, Mail, Key, ShieldCheck, AlertCircle, ChevronDown, Hexagon } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { cn } from '@/lib/utils';

interface UserProfile {
  id: string;
  email: string;
  full_name: string;
  created_at: string;
  is_banned: boolean;
  user_roles?: Array<{ role: string }>;
}

interface HiveAccessMap {
  [userId: string]: boolean;
}

const UserManagement = () => {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [userToDelete, setUserToDelete] = useState<UserProfile | null>(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  useTitle('User Management', 'Manage users and their roles');

  const [newUser, setNewUser] = useState({
    email: '',
    password: '',
    fullName: '',
    role: 'member' as 'member' | 'moderator' | 'owner' | 'manager',
  });

  const { user } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  // Fetch current user role with TanStack Query
  const { data: userRole = null } = useQuery({
    queryKey: ['current_user_role', user?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from('user_roles')
        .select('role')
        .eq('user_id', user?.id)
        .single();
      return data?.role as 'member' | 'moderator' | 'owner' | 'manager' | null;
    },
    enabled: !!user,
  });

  // Check access and redirect if needed
  useEffect(() => {
    if (userRole !== null && userRole !== 'moderator' && userRole !== 'owner' && userRole !== 'manager') {
      toast({
        variant: 'destructive',
        title: 'Access denied',
        description: 'You need manager, moderator or owner permissions to access this page',
      });
      navigate('/');
    }
  }, [userRole, toast, navigate]);

  // Fetch users with TanStack Query
  const { data: users = [], isLoading: loading } = useQuery({
    queryKey: ['users_list'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('profiles')
        .select(`*, user_roles (role)`)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data as UserProfile[];
    },
    enabled: !!userRole && (userRole === 'moderator' || userRole === 'owner' || userRole === 'manager'),
  });

  // Fetch hive access map for all users (all authenticated users can read via RLS)
  const { data: hiveAccessMap = {} } = useQuery<HiveAccessMap>({
    queryKey: ['hive_access_all'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('hive_access')
        .select('user_id, enabled');
      if (error) throw error;
      return Object.fromEntries((data ?? []).map(r => [r.user_id, r.enabled]));
    },
    enabled: !!userRole && (userRole === 'moderator' || userRole === 'owner' || userRole === 'manager'),
  });

  const [hiveToggleLoading, setHiveToggleLoading] = useState<string | null>(null);
  const [banToggleLoading, setBanToggleLoading] = useState<string | null>(null);

  const handleHiveToggle = async (targetUserId: string, currentEnabled: boolean) => {
    if (userRole !== 'owner') return;
    setHiveToggleLoading(targetUserId);

    // Upsert — handles both first-time and subsequent toggles
    const { error } = await supabase
      .from('hive_access')
      .upsert(
        {
          user_id: targetUserId,
          enabled: !currentEnabled,
          granted_by: user?.id,
          granted_at: !currentEnabled ? new Date().toISOString() : null,
        },
        { onConflict: 'user_id' }
      );

    if (error) {
      toast({ variant: 'destructive', title: 'Failed to update Hive access', description: error.message });
    } else {
      toast({
        title: !currentEnabled ? 'Hive access granted' : 'Hive access revoked',
        description: !currentEnabled
          ? 'User can now use the Hive extension.'
          : 'User no longer has Hive extension access.',
      });
      queryClient.invalidateQueries({ queryKey: ['hive_access_all'] });
    }

    setHiveToggleLoading(null);
  };
  const handleBanToggle = async (targetUser: UserProfile) => {
    if (userRole !== 'owner' || targetUser.id === user?.id) return;

    setBanToggleLoading(targetUser.id);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const response = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/manage-user-ban`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session?.access_token}`,
        },
        body: JSON.stringify({ user_id: targetUser.id, banned: !targetUser.is_banned }),
      });
      const result = await response.json();

      if (!response.ok) {
        toast({ variant: 'destructive', title: 'Unable to update account status', description: result.error || 'Please try again.' });
        return;
      }

      toast({
        title: targetUser.is_banned ? 'User unbanned' : 'User banned',
        description: targetUser.is_banned
          ? `${targetUser.full_name || targetUser.email} can sign in again.`
          : `${targetUser.full_name || targetUser.email} can no longer sign in.`,
      });
      queryClient.invalidateQueries({ queryKey: ['users_list'] });
    } catch {
      toast({ variant: 'destructive', title: 'Unable to update account status', description: 'Please try again.' });
    } finally {
      setBanToggleLoading(null);
    }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionLoading(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/create-user`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${session?.access_token}`,
          },
          body: JSON.stringify({
            email: newUser.email,
            password: newUser.password,
            fullName: newUser.fullName,
            role: newUser.role,
          }),
        }
      );

      const result = await response.json();
      if (!response.ok) {
        toast({
          variant: 'destructive',
          title: 'Error creating user',
          description: result.error,
        });
        setActionLoading(false);
        return;
      }

      toast({ title: 'User created successfully!' });
      setNewUser({ email: '', password: '', fullName: '', role: 'member' });
      setIsDialogOpen(false);
      setActionLoading(false);
      queryClient.invalidateQueries({ queryKey: ['users_list'] });
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'Error creating user',
        description: 'Failed to create user',
      });
    }
  };

  const handleRoleChange = async (userId: string, newRole: 'member' | 'moderator' | 'owner' | 'manager') => {
    // Only owners can change roles
    if (userRole !== 'owner') {
      toast({
        variant: 'destructive',
        title: 'Insufficient permissions',
        description: 'Only owners can change user roles',
      });
      return;
    }

    // Prevent users from changing their own role
    if (userId === user?.id) {
      toast({
        variant: 'destructive',
        title: 'Cannot modify your own role',
      });
      return;
    }

    const { error } = await supabase
      .from('user_roles')
      .update({ role: newRole })
      .eq('user_id', userId);

    if (error) {
      toast({
        variant: 'destructive',
        title: 'Error updating role',
        description: error.message,
      });
      return;
    }
    toast({ title: 'User role updated successfully!' });
    queryClient.invalidateQueries({ queryKey: ['users_list'] });
  };

  // Delete User
  const handleDeleteUser = async () => {
    if (!userToDelete) return;
    setActionLoading(true);

    // Prevent users from deleting themselves
    if (userToDelete.id === user?.id) {
      toast({
        variant: 'destructive',
        title: 'Cannot delete yourself',
      });
      setIsDeleteDialogOpen(false);
      setUserToDelete(null);
      setActionLoading(false);
      return;
    }

    try {
      const { data: { session } } = await supabase.auth.getSession();
      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/delete-user`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${session?.access_token}`,
          },
          body: JSON.stringify({ user_id: userToDelete.id }),
        }
      );

      if (!response.ok) {
        const result = await response.json();
        toast({
          variant: 'destructive',
          title: 'Error',
          description: result.error || 'Failed to delete user',
        });
        setActionLoading(false);
        return;
      }

      toast({ title: 'User deleted successfully!' });
      setIsDeleteDialogOpen(false);
      setUserToDelete(null);
      setActionLoading(false);
      queryClient.invalidateQueries({ queryKey: ['users_list'] });
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Failed to delete user',
      });
      setActionLoading(false);
    }
  };

  const generateStrongPassword = () => {
    const lowercase = 'abcdefghijklmnopqrstuvwxyz';
    const uppercase = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    const numbers = '0123456789';
    const symbols = '!@#$%^&*()_+-=[]{}|;:,.<>?';

    const all = lowercase + uppercase + numbers + symbols;
    let password = '';

    // Ensure at least one of each
    password += lowercase[Math.floor(Math.random() * lowercase.length)];
    password += uppercase[Math.floor(Math.random() * uppercase.length)];
    password += numbers[Math.floor(Math.random() * numbers.length)];
    password += symbols[Math.floor(Math.random() * symbols.length)];

    // Fill the rest to make it 16 chars
    for (let i = password.length; i < 16; i++) {
      password += all[Math.floor(Math.random() * all.length)];
    }

    // Shuffle
    return password.split('').sort(() => Math.random() - 0.5).join('');
  };

  if (!userRole || (userRole !== 'moderator' && userRole !== 'owner' && userRole !== 'manager')) return null;

  const getUserRole = (user: UserProfile): string => {
    return user.user_roles?.[0]?.role || 'member';
  };

  const getRoleBadgeLabel = (role: string) => {
    switch (role) {
      case 'owner':
        return 'Owner';
      case 'moderator':
        return 'Moderator';
      case 'manager':
        return 'Manager';
      case 'member':
      default:
        return 'Member';
    }
  };

  const canDeleteUser = (targetUser: UserProfile) => {
    const targetRole = getUserRole(targetUser);

    // Owners can delete anyone (except themselves, checked elsewhere)
    if (userRole === 'owner') return true;

    // Moderators can only delete members
    if (userRole === 'moderator' && targetRole === 'member') return true;

    return false;
  };

  return (
    <div className="relative min-h-screen">
      <div className="relative space-y-8 mx-auto py-8 sm:py-12 max-w-6xl z-10">

        {/* Page Header */}
        <div className="text-center flex flex-col items-center justify-center space-y-3">
          <div className="luxury-eyebrow">
            <span className="h-1.5 w-1.5 rounded-full bg-[#B08D57]" />
            User Management
          </div>
          <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-[#181512]">
            Access &amp; <span className="font-serif italic font-medium text-[#8A6A3A]">Governance</span>
          </h1>
          <p className="text-sm text-[#575049]">
            Provision accounts, manage authorization tiers, and control extension permissions.
          </p>
        </div>

        {/* User Table Card */}
        <Card className="luxury-card overflow-hidden">
          <CardHeader className="px-6 sm:px-8 pt-6 pb-4 border-b border-[#E6DFD3]">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="text-xl font-semibold text-[#181512]">System Users</h2>
                <p className="text-xs font-medium mt-0.5 text-[#8E857B]">
                  Managing <span className="font-semibold text-[#8A6A3A]">{users.length}</span> team members
                </p>
              </div>
              <Dialog modal={false} open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                <DialogTrigger asChild>
                  <Button className="h-10 px-5 rounded-xl luxury-btn-primary text-xs font-semibold uppercase tracking-[0.14em]">
                    <UserPlus className="w-3.5 h-3.5 mr-2 text-[#DFC9A6]" />
                    Provision User
                  </Button>
                </DialogTrigger>
                <DialogContent className="border border-[#E6DFD3] rounded-2xl p-0 max-w-lg overflow-hidden shadow-luxury-lg bg-[#FDFCFA]">
                  <div className="luxury-header-band px-8 pt-7 pb-5">
                    <DialogHeader>
                      <div className="text-[10px] font-bold tracking-[0.26em] uppercase text-[#DFC9A6]/80 mb-1">
                        Provisioning
                      </div>
                      <DialogTitle className="text-xl font-semibold text-[#F9F7F3]">New Protocol</DialogTitle>
                      <DialogDescription className="text-xs text-[#DFC9A6]/70 mt-1">
                        Add a new operational entity to the system network.
                      </DialogDescription>
                    </DialogHeader>
                    <div className="absolute bottom-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-[#B08D57]/50 to-transparent" />
                  </div>
                  <form onSubmit={handleCreateUser} className="p-7 space-y-4">
                    <div className="grid gap-4">
                      <div className="space-y-1.5">
                        <label htmlFor="fullName" className="text-[10px] font-bold uppercase tracking-[0.18em] block text-[#8A6A3A]">Legal Identity</label>
                        <div className="relative">
                          <UserCircle className="absolute left-3.5 top-3 w-4 h-4 text-[#8E857B]" />
                          <Input
                            id="fullName"
                            value={newUser.fullName}
                            onChange={(e) => setNewUser({ ...newUser, fullName: e.target.value })}
                            required
                            placeholder="Full Name"
                            className="pl-10 pr-4 h-11 rounded-xl luxury-input"
                          />
                        </div>
                      </div>
                      <div className="space-y-1.5">
                        <label htmlFor="email" className="text-[10px] font-bold uppercase tracking-[0.18em] block text-[#8A6A3A]">Email Address</label>
                        <div className="relative">
                          <Mail className="absolute left-3.5 top-3 w-4 h-4 text-[#8E857B]" />
                          <Input
                            id="email"
                            type="email"
                            value={newUser.email}
                            onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
                            required
                            placeholder="Email Address"
                            className="pl-10 pr-4 h-11 rounded-xl luxury-input"
                          />
                        </div>
                      </div>
                      <div className="space-y-1.5">
                        <label htmlFor="password" className="text-[10px] font-bold uppercase tracking-[0.18em] block text-[#8A6A3A]">Access Sequence</label>
                        <div className="relative">
                          <Key className="absolute left-3.5 top-3 w-4 h-4 text-[#8E857B]" />
                          <Input
                            id="password"
                            type={showPassword ? "text" : "password"}
                            value={newUser.password}
                            onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
                            placeholder="Secure Sequence"
                            className="pl-10 pr-28 h-11 rounded-xl luxury-input font-mono text-sm"
                            required
                          />
                          <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
                            <Button type="button" variant="ghost" size="sm"
                              className="h-7 rounded-lg px-2.5 text-[10px] font-bold uppercase tracking-wider text-[#8A6A3A]"
                              onClick={async () => {
                                const generated = generateStrongPassword();
                                setNewUser({ ...newUser, password: generated });
                                await navigator.clipboard.writeText(generated);
                                toast({ title: "Sequence Anchored", description: "Secure string moved to system clipboard" });
                              }}
                            >
                              Generate
                            </Button>
                            <Button type="button" variant="ghost" size="sm"
                              className="h-7 w-7 rounded-lg p-0 flex items-center justify-center"
                              onClick={() => setShowPassword(!showPassword)}
                            >
                              {showPassword ? <ShieldCheck className="h-3.5 w-3.5 text-[#8A6A3A]" /> : <Shield className="h-3.5 w-3.5 text-[#8E857B]" />}
                            </Button>
                          </div>
                        </div>
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold uppercase tracking-[0.18em] block text-[#8A6A3A]">Authorization Level</label>
                        <DropdownMenu modal={false}>
                          <DropdownMenuTrigger asChild>
                            <Button
                              type="button"
                              variant="outline"
                              disabled={userRole !== 'owner'}
                              className="w-full h-11 px-4 flex justify-between items-center rounded-xl text-sm font-medium"
                            >
                              <span className="capitalize">{newUser.role}</span>
                              <ChevronDown className="h-4 w-4 opacity-50" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent className="w-[var(--radix-dropdown-menu-trigger-width)] max-h-64 overflow-y-auto rounded-2xl p-1.5 z-50">
                            <DropdownMenuItem onClick={() => setNewUser({ ...newUser, role: 'member' })} className="rounded-xl cursor-pointer">
                              <span className={newUser.role === 'member' ? "font-semibold text-[#8A6A3A]" : ""}>Member</span>
                              {newUser.role === 'member' && <span className="ml-auto w-1.5 h-1.5 rounded-full bg-[#B08D57]" />}
                            </DropdownMenuItem>
                            {userRole === 'owner' && (
                              <>
                                <DropdownMenuItem onClick={() => setNewUser({ ...newUser, role: 'manager' })} className="rounded-xl cursor-pointer">
                                  <span className={newUser.role === 'manager' ? "font-semibold text-[#8A6A3A]" : ""}>Manager</span>
                                  {newUser.role === 'manager' && <span className="ml-auto w-1.5 h-1.5 rounded-full bg-[#B08D57]" />}
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={() => setNewUser({ ...newUser, role: 'moderator' })} className="rounded-xl cursor-pointer">
                                  <span className={newUser.role === 'moderator' ? "font-semibold text-[#8A6A3A]" : ""}>Moderator</span>
                                  {newUser.role === 'moderator' && <span className="ml-auto w-1.5 h-1.5 rounded-full bg-[#B08D57]" />}
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={() => setNewUser({ ...newUser, role: 'owner' })} className="rounded-xl cursor-pointer">
                                  <span className={newUser.role === 'owner' ? "font-semibold text-[#8A6A3A]" : ""}>Owner</span>
                                  {newUser.role === 'owner' && <span className="ml-auto w-1.5 h-1.5 rounded-full bg-[#B08D57]" />}
                                </DropdownMenuItem>
                              </>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </div>
                    <DialogFooter className="gap-2 pt-2">
                      <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)} disabled={actionLoading}
                        className="rounded-xl px-5 h-10 text-xs font-semibold uppercase tracking-[0.14em]"
                      >
                        Cancel
                      </Button>
                      <Button type="submit" disabled={actionLoading}
                        className="rounded-xl px-6 h-10 luxury-btn-primary text-xs font-semibold uppercase tracking-[0.14em]"
                      >
                        {actionLoading && <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin text-[#DFC9A6]" />}
                        Confirm Provision
                      </Button>
                    </DialogFooter>
                  </form>
                </DialogContent>
              </Dialog>
            </div>
          </CardHeader>

          <CardContent className="p-6 sm:p-8">
            {loading ? (
              <div className="py-20 flex flex-col items-center justify-center space-y-3">
                <Loader2 className="h-8 w-8 animate-spin text-[#B08D57]" />
                <p className="text-[10px] font-bold uppercase tracking-[0.28em] text-[#8E857B]">
                  Syncing Database
                </p>
              </div>
            ) : (
              <div className="border border-[#E6DFD3] overflow-hidden rounded-xl">
                <Table className="border-collapse">
                  <TableHeader className="bg-[#F5F2EB]">
                    <TableRow className="border-b border-[#E6DFD3] h-11">
                      <TableHead className="px-6 border-r border-[#E6DFD3]">Identity</TableHead>
                      <TableHead className="px-6 border-r border-[#E6DFD3]">Authorization</TableHead>
                      <TableHead className="px-6 border-r border-[#E6DFD3]">Hive EXT</TableHead>
                      <TableHead className="px-6 border-r border-[#E6DFD3] text-center">Role</TableHead>
                      <TableHead className="px-6 border-r border-[#E6DFD3] text-center">Status</TableHead>
                      <TableHead className="px-6 text-right">Purge</TableHead>
                    </TableRow>
                  </TableHeader>

                  <TableBody>
                    {users.map((mappedUser) => {
                      const mappedUserRole = getUserRole(mappedUser);
                      return (
                        <TableRow
                          key={mappedUser.id}
                          className="border-b border-[#E6DFD3]/60 hover:bg-[#F5F2EB]/40"
                        >
                          <TableCell className="px-6 py-4 border-r border-[#E6DFD3]/60">
                            <div className="min-w-0 space-y-1">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-semibold text-sm text-[#181512]">
                                  {mappedUser.full_name || 'Anonymous'}
                                </span>
                                {userRole === 'owner' && (
                                  <Badge
                                    variant={mappedUser.is_banned ? 'destructive' : 'success'}
                                    className="h-5 px-2 text-[9px] uppercase tracking-wider"
                                  >
                                    <span
                                      className={`mr-1 h-1.5 w-1.5 rounded-full ${mappedUser.is_banned ? 'bg-[#B53636]' : 'bg-[#1F7A5A]'}`}
                                    />
                                    {mappedUser.is_banned ? 'Banned' : 'Active'}
                                  </Badge>
                                )}
                              </div>
                              <p className="text-xs truncate text-[#575049]">
                                {mappedUser.email}
                              </p>
                              <p className="text-[10px] font-medium text-[#8E857B]">
                                Deployed {format(new Date(mappedUser.created_at), 'MMM do, yyyy')}
                              </p>
                            </div>
                          </TableCell>

                          <TableCell className="px-6 h-16 border-r border-[#E6DFD3]/60">
                            <span
                              className={cn(
                                "text-[10px] font-bold uppercase tracking-wider px-3 py-1 rounded-full border",
                                mappedUserRole === 'owner'
                                  ? 'bg-[#F5EFE4] text-[#8A6A3A] border-[#DFC9A6]'
                                  : mappedUserRole === 'moderator'
                                    ? 'bg-[#FDF4E8] text-[#B4691E] border-[#B4691E]/30'
                                    : mappedUserRole === 'manager'
                                      ? 'bg-[#EFF5FA] text-[#2D5D8A] border-[#2D5D8A]/30'
                                      : 'bg-[#EFECE4] text-[#575049] border-[#E6DFD3]'
                              )}
                            >
                              {getRoleBadgeLabel(mappedUserRole)}
                            </span>
                          </TableCell>

                          <TableCell className="px-6 h-16 border-r border-[#E6DFD3]/60">
                            <div className="flex items-center gap-2.5">
                              {hiveToggleLoading === mappedUser.id ? (
                                <Loader2 className="w-4 h-4 animate-spin text-[#B08D57]" />
                              ) : (
                                <Switch
                                  checked={hiveAccessMap[mappedUser.id] ?? false}
                                  onCheckedChange={() =>
                                    handleHiveToggle(mappedUser.id, hiveAccessMap[mappedUser.id] ?? false)
                                  }
                                  disabled={userRole !== 'owner'}
                                  className={cn(
                                    'data-[state=checked]:bg-[#1F7A5A]',
                                    userRole !== 'owner' && 'opacity-40 cursor-not-allowed'
                                  )}
                                />
                              )}
                              <span
                                className={cn(
                                  'text-[10px] font-bold uppercase tracking-wider',
                                  hiveAccessMap[mappedUser.id] ? 'text-[#1F7A5A]' : 'text-[#8E857B]/60'
                                )}
                              >
                                {hiveAccessMap[mappedUser.id] ? 'On' : 'Off'}
                              </span>
                            </div>
                          </TableCell>

                          <TableCell className="px-6 h-16 border-r border-[#E6DFD3]/60 text-center">
                            <DropdownMenu modal={false}>
                              <DropdownMenuTrigger asChild>
                                <Button
                                  variant="outline"
                                  disabled={userRole !== 'owner' || mappedUser.id === user?.id}
                                  className="w-32 h-9 px-3 flex justify-between items-center rounded-xl text-[10px] font-bold uppercase tracking-wider mx-auto"
                                >
                                  <span>{mappedUserRole}</span>
                                  <ChevronDown className="h-3.5 w-3.5 opacity-60 ml-2" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent className="w-32 rounded-2xl p-1 z-50">
                                {(['member', 'manager', 'moderator', 'owner'] as const).map((roleOption) => (
                                  <DropdownMenuItem
                                    key={roleOption}
                                    onClick={() => handleRoleChange(mappedUser.id, roleOption)}
                                    className="rounded-xl cursor-pointer py-1.5"
                                  >
                                    <span
                                      className={`text-[10px] font-bold uppercase tracking-wider ${mappedUserRole === roleOption ? 'text-[#8A6A3A]' : 'text-[#181512]'}`}
                                    >
                                      {roleOption}
                                    </span>
                                    {mappedUserRole === roleOption && (
                                      <span className="ml-auto w-1.5 h-1.5 rounded-full bg-[#B08D57]" />
                                    )}
                                  </DropdownMenuItem>
                                ))}
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </TableCell>

                          <TableCell className="px-6 h-16 border-r border-[#E6DFD3]/60 text-center">
                            {userRole === 'owner' && mappedUser.id !== user?.id ? (
                              <Button
                                variant="outline"
                                onClick={() => handleBanToggle(mappedUser)}
                                disabled={banToggleLoading === mappedUser.id}
                                className={cn(
                                  "h-9 rounded-xl px-3.5 text-[10px] font-bold uppercase tracking-wider",
                                  mappedUser.is_banned
                                    ? 'border-[#1F7A5A]/30 text-[#1F7A5A] hover:bg-[#ECF7F2]'
                                    : 'border-[#B53636]/30 text-[#B53636] hover:bg-[#FDF0F0]'
                                )}
                              >
                                {banToggleLoading === mappedUser.id && (
                                  <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                                )}
                                {mappedUser.is_banned ? 'Unban' : 'Ban'}
                              </Button>
                            ) : (
                              <Badge
                                variant={mappedUser.is_banned ? 'destructive' : 'success'}
                                className="h-5 px-2 text-[9px] uppercase tracking-wider"
                              >
                                {mappedUser.is_banned ? 'Banned' : 'Active'}
                              </Badge>
                            )}
                          </TableCell>

                          <TableCell className="px-6 h-16 text-right">
                            <Button
                              size="icon"
                              variant="outline"
                              onClick={() => {
                                setUserToDelete(mappedUser);
                                setIsDeleteDialogOpen(true);
                              }}
                              disabled={!canDeleteUser(mappedUser)}
                              className="w-9 h-9 rounded-xl border-[#B53636]/30 text-[#B53636] hover:bg-[#FDF0F0] hover:text-[#B53636]"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Delete Confirmation Dialog */}
      <Dialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <DialogContent className="border border-[#E6DFD3] rounded-2xl p-0 max-w-md overflow-hidden shadow-luxury-lg bg-[#FDFCFA]">
          <div className="luxury-header-band px-8 pt-7 pb-5">
            <DialogHeader>
              <div className="w-11 h-11 rounded-xl flex items-center justify-center mb-3 bg-[#B53636]/20 border border-[#B53636]/40">
                <AlertCircle className="w-5 h-5 text-[#F29C9C]" />
              </div>
              <DialogTitle className="text-xl font-semibold text-[#F9F7F3]">Terminate Entity?</DialogTitle>
              <DialogDescription className="text-xs mt-1 text-[#DFC9A6]/75">
                Delete <strong className="text-white">{userToDelete?.full_name || userToDelete?.email}</strong>?
                This action is irreversible.
              </DialogDescription>
            </DialogHeader>
          </div>
          <div className="px-8 py-5 flex justify-end gap-3 bg-[#FDFCFA]">
            <Button variant="outline" onClick={() => setIsDeleteDialogOpen(false)} disabled={actionLoading}
              className="rounded-xl px-5 h-10 text-xs font-semibold uppercase tracking-[0.14em]"
            >
              Keep It
            </Button>
            <Button variant="destructive" onClick={handleDeleteUser} disabled={actionLoading}
              className="rounded-xl px-6 h-10 text-xs font-semibold uppercase tracking-[0.14em]"
            >
              {actionLoading && <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />}
              Terminate Access
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default UserManagement;