import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/lib/auth';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { Badge } from '@/components/ui/badge';
import { User, Lock, Link as LinkIcon, Plus, Trash2, ExternalLink, Bookmark, Shield, Mail, Key, Globe, LogOut, Settings, Sparkles, UserCircle, Loader2, Fingerprint } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { useTitle } from '@/hooks/use-title';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { cn } from '@/lib/utils';

interface QuickLink {
    id: string;
    title: string;
    url: string;
    icon?: string;
}

const AVATAR_OPTIONS = [
    "https://res.cloudinary.com/dlz8xu9u7/image/upload/v1779198299/24_xnx1oj.png",
    "https://res.cloudinary.com/dlz8xu9u7/image/upload/v1779198299/23_rwrt3c.png",
    "https://res.cloudinary.com/dlz8xu9u7/image/upload/v1779198299/20_yjhyci.png",
    "https://res.cloudinary.com/dlz8xu9u7/image/upload/v1779198299/19_sow4xu.png"
];

const GOLD = '#B08D57';
const GOLD_LIGHT = '#E6DFD3';
const IVORY = '#FDFCFA';
const IVORY2 = '#F5F2EB';
const BROWN = '#181512';
const BROWN_MID = '#8A6A3A';
const BROWN_LIGHT = '#8E857B';

const MyAccount = () => {
    const { user, signOut, registerPasskey } = useAuth();
    const navigate = useNavigate();
    const { toast } = useToast();
    const queryClient = useQueryClient();
    useTitle('My Account');

    const [fullName, setFullName] = useState('');
    const [selectedAvatar, setSelectedAvatar] = useState('');
    const [currentPassword, setCurrentPassword] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [newLinkTitle, setNewLinkTitle] = useState('');
    const [newLinkUrl, setNewLinkUrl] = useState('');
    const [isAddingLink, setIsAddingLink] = useState(false);
    const [loading, setLoading] = useState(false);
    const [passkeyLoading, setPasskeyLoading] = useState(false);
    const [dialogOpen, setDialogOpen] = useState(false);

    // Fetch profile with TanStack Query
    const { data: profile } = useQuery({
        queryKey: ['my_profile', user?.id],
        queryFn: async () => {
            const { data } = await supabase
                .from('profiles')
                .select('full_name, avatar')
                .eq('id', user?.id)
                .single();
            return data;
        },
        enabled: !!user,
    });

    useEffect(() => {
        if (profile?.full_name) {
            setFullName(profile.full_name);
        }
        if (profile?.avatar) {
            setSelectedAvatar(profile.avatar);
        }
    }, [profile]);

    const { data: passkeys = [] } = useQuery({
        queryKey: ['my_passkeys', user?.id],
        queryFn: async () => {
            const { data, error } = await supabase.auth.passkey.list();
            if (error) throw error;
            return data;
        },
        enabled: !!user,
    });

    // Fetch quick links with TanStack Query
    const { data: quickLinks = [] } = useQuery({
        queryKey: ['my_quick_links', user?.id],
        queryFn: async () => {
            const { data } = await supabase
                .from('quick_links')
                .select('*')
                .eq('user_id', user?.id)
                .order('created_at', { ascending: true });
            return data as QuickLink[];
        },
        enabled: !!user,
    });

    const handleUpdateProfile = async () => {
        setLoading(true);
        try {
            const { error: profileError } = await supabase
                .from('profiles')
                .update({
                    full_name: fullName,
                    avatar: selectedAvatar
                })
                .eq('id', user?.id);

            if (profileError) throw profileError;

            const { error: authError } = await supabase.auth.updateUser({
                data: {
                    full_name: fullName,
                    avatar: selectedAvatar
                }
            });

            if (authError) throw authError;

            toast({
                title: 'Profile updated',
                description: 'Your profile has been updated successfully.',
            });

            queryClient.invalidateQueries({ queryKey: ['my_profile', user?.id] });
        } catch (error: any) {
            toast({
                variant: 'destructive',
                title: 'Error',
                description: error.message,
            });
        } finally {
            setLoading(false);
        }
    };

    const handleChangePassword = async () => {
        if (newPassword !== confirmPassword) {
            toast({ variant: 'destructive', title: 'Error', description: 'Passwords do not match.' });
            return;
        }
        if (newPassword.length < 6) {
            toast({ variant: 'destructive', title: 'Error', description: 'Password must be at least 6 characters.' });
            return;
        }
        setLoading(true);
        try {
            const { error } = await supabase.auth.updateUser({ password: newPassword });
            if (error) throw error;
            toast({ title: 'Password changed', description: 'Your password has been updated successfully.' });
            setCurrentPassword('');
            setNewPassword('');
            setConfirmPassword('');
        } catch (error: any) {
            toast({ variant: 'destructive', title: 'Error', description: error.message });
        } finally {
            setLoading(false);
        }
    };

    const handleAddQuickLink = async () => {
        if (!newLinkTitle.trim() || !newLinkUrl.trim()) {
            toast({ variant: 'destructive', title: 'Error', description: 'Please fill in both title and URL.' });
            return;
        }
        let url = newLinkUrl.trim();
        if (!url.startsWith('http://') && !url.startsWith('https://')) {
            url = 'https://' + url;
        }
        setIsAddingLink(true);
        try {
            const { error } = await supabase.from('quick_links').insert({
                user_id: user?.id,
                title: newLinkTitle.trim(),
                url: url,
            });
            if (error) throw error;
            toast({ title: 'Quick link added', description: 'Your bookmark has been saved.' });
            setNewLinkTitle('');
            setNewLinkUrl('');
            setDialogOpen(false);
            queryClient.invalidateQueries({ queryKey: ['my_quick_links', user?.id] });
        } catch (error: any) {
            toast({ variant: 'destructive', title: 'Error', description: error.message });
        } finally {
            setIsAddingLink(false);
        }
    };

    const handleDeleteQuickLink = async (id: string) => {
        try {
            const { error } = await supabase.from('quick_links').delete().eq('id', id);
            if (error) throw error;
            toast({ title: 'Quick link removed', description: 'Your bookmark has been deleted.' });
            queryClient.invalidateQueries({ queryKey: ['my_quick_links', user?.id] });
        } catch (error: any) {
            toast({ variant: 'destructive', title: 'Error', description: error.message });
        }
    };

    const handleRegisterPasskey = async () => {
        setPasskeyLoading(true);
        try {
            const { error } = await registerPasskey();
            if (!error) queryClient.invalidateQueries({ queryKey: ['my_passkeys', user?.id] });
        } finally {
            setPasskeyLoading(false);
        }
    };

    const handleRemovePasskey = async (id: string) => {
        setPasskeyLoading(true);
        try {
            const { error } = await supabase.auth.passkey.delete({ passkeyId: id });
            if (error) throw error;
            toast({ title: 'Passkey removed', description: 'The passkey was removed from your account.' });
            queryClient.invalidateQueries({ queryKey: ['my_passkeys', user?.id] });
        } catch (error: any) {
            toast({ variant: 'destructive', title: 'Error', description: error.message });
        } finally {
            setPasskeyLoading(false);
        }
    };

    const handleSignOut = async () => {
        await signOut();
        navigate('/auth');
    };

    const cardStyle = {
        background: IVORY,
        borderColor: GOLD_LIGHT,
    };

    const inputCls = "h-11 pl-10 pr-4 rounded-xl luxury-input text-sm";

    return (
        <div className="relative min-h-screen">
            <div className="max-w-[1400px] mx-auto py-8 sm:py-12 space-y-8 relative z-10">

                <div className="text-center flex flex-col items-center justify-center space-y-3">
                    <div className="luxury-eyebrow">
                        <span className="h-1.5 w-1.5 rounded-full bg-[#B08D57]" />
                        My Account
                    </div>
                    <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-[#181512]">
                        Personal <span className="font-serif italic font-medium text-[#8A6A3A]">Profile</span>
                    </h1>
                    <p className="text-sm text-[#575049]">
                        Manage your identity, security credentials, passkeys, and navigation shortcuts.
                    </p>
                </div>

                <div className="grid gap-8 lg:grid-cols-2">

                    {/* Profile Identity Card */}
                    <Card className="luxury-card overflow-hidden flex flex-col">
                        <CardHeader className="px-7 pt-6 pb-4 border-b border-[#E6DFD3]">
                            <div className="flex items-center gap-4">
                                <div className="w-12 h-12 rounded-full overflow-hidden border border-[#E6DFD3] flex items-center justify-center bg-[#F5F2EB]">
                                    {selectedAvatar ? (
                                        <img src={selectedAvatar} alt="Profile" className="w-full h-full object-cover" />
                                    ) : (
                                        <UserCircle className="w-6 h-6 text-[#B08D57]" />
                                    )}
                                </div>
                                <div>
                                    <CardTitle className="text-xl font-semibold text-[#181512]">Personal Identity</CardTitle>
                                    <CardDescription className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#8E857B]">Registration Protocol</CardDescription>
                                </div>
                            </div>
                        </CardHeader>

                        <CardContent className="p-7 space-y-5">
                            <div className="space-y-1.5">
                                <Label className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#8A6A3A]">Digital Anchor</Label>
                                <div className="relative">
                                    <Mail className="absolute left-3.5 top-3.5 w-4 h-4 text-[#8E857B]" />
                                    <Input
                                        value={user?.email || ''}
                                        disabled
                                        className={inputCls + " opacity-65 cursor-not-allowed bg-[#F5F2EB]/60"}
                                    />
                                </div>
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="fullName" className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#8A6A3A]">Legal Name</Label>
                                <div className="relative">
                                    <Sparkles className="absolute left-3.5 top-3.5 w-4 h-4 text-[#8E857B]" />
                                    <Input
                                        id="fullName"
                                        value={fullName}
                                        onChange={(e) => setFullName(e.target.value)}
                                        placeholder="Identity Name"
                                        className={inputCls}
                                    />
                                </div>
                            </div>

                            <div className="space-y-2">
                                <Label className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#8A6A3A]">Profile Picture</Label>
                                <div className="flex gap-3">
                                    {AVATAR_OPTIONS.map((url, index) => (
                                        <button
                                            key={index}
                                            type="button"
                                            onClick={() => setSelectedAvatar(url)}
                                            className={cn(
                                                "w-12 h-12 rounded-full overflow-hidden border-2 transition-all",
                                                selectedAvatar === url
                                                    ? "border-[#B08D57] ring-4 ring-[#B08D57]/20 opacity-100 scale-105"
                                                    : "border-[#E6DFD3] opacity-65 hover:opacity-100"
                                            )}
                                        >
                                            <img src={url} alt={`Avatar ${index + 1}`} className="w-full h-full object-cover" />
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <Button
                                onClick={handleUpdateProfile}
                                disabled={loading}
                                className="w-full rounded-xl h-11 luxury-btn-primary text-xs font-semibold uppercase tracking-[0.16em]"
                            >
                                {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#DFC9A6]" />}
                                Sync Identity
                            </Button>
                        </CardContent>
                    </Card>

                    {/* Quick Links Card */}
                    <Card className="luxury-card overflow-hidden flex flex-col">
                        <CardHeader className="px-7 pt-6 pb-4 border-b border-[#E6DFD3]">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                                <div className="flex items-center gap-4">
                                    <div className="w-12 h-12 rounded-full bg-[#F5F2EB] border border-[#E6DFD3] flex items-center justify-center">
                                        <Bookmark className="w-5 h-5 text-[#B08D57]" />
                                    </div>
                                    <div>
                                        <CardTitle className="text-xl font-semibold text-[#181512]">Quick Links</CardTitle>
                                        <CardDescription className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#8E857B]">Quick Access Protocol</CardDescription>
                                    </div>
                                </div>

                                <Dialog modal={false} open={dialogOpen} onOpenChange={setDialogOpen}>
                                    <DialogTrigger asChild>
                                        <Button variant="outline" className="rounded-xl px-4 h-9 text-xs font-semibold uppercase tracking-[0.12em]">
                                            <Plus className="h-3.5 w-3.5 mr-1.5 text-[#B08D57]" />
                                            Anchor URL
                                        </Button>
                                    </DialogTrigger>
                                    <DialogContent className="rounded-2xl p-0 max-w-md border border-[#E6DFD3] shadow-luxury-lg overflow-hidden bg-[#FDFCFA]">
                                        <div className="luxury-header-band px-7 pt-6 pb-5">
                                            <DialogHeader>
                                                <DialogTitle className="text-xl font-semibold text-[#F9F7F3]">Anchor New URL</DialogTitle>
                                                <p className="text-xs text-[#DFC9A6]/75 mt-1">Deploy a navigation anchor to your hub</p>
                                            </DialogHeader>
                                        </div>
                                        <div className="p-7 space-y-4">
                                            <div className="space-y-1.5">
                                                <Label htmlFor="linkTitle" className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#8A6A3A]">Node Label</Label>
                                                <div className="relative">
                                                    <Settings className="absolute left-3.5 top-3.5 w-4 h-4 text-[#8E857B]" />
                                                    <Input
                                                        id="linkTitle"
                                                        value={newLinkTitle}
                                                        onChange={(e) => setNewLinkTitle(e.target.value)}
                                                        placeholder="e.g., JIRA Archive"
                                                        className={inputCls}
                                                    />
                                                </div>
                                            </div>
                                            <div className="space-y-1.5">
                                                <Label htmlFor="linkUrl" className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#8A6A3A]">System Path</Label>
                                                <div className="relative">
                                                    <Globe className="absolute left-3.5 top-3.5 w-4 h-4 text-[#8E857B]" />
                                                    <Input
                                                        id="linkUrl"
                                                        value={newLinkUrl}
                                                        onChange={(e) => setNewLinkUrl(e.target.value)}
                                                        placeholder="https://console.dev"
                                                        className={inputCls + " font-mono"}
                                                    />
                                                </div>
                                            </div>
                                            <Button
                                                onClick={handleAddQuickLink}
                                                disabled={isAddingLink}
                                                className="w-full rounded-xl h-11 luxury-btn-primary text-xs font-semibold uppercase tracking-[0.16em]"
                                            >
                                                {isAddingLink ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Connecting...</> : 'Deploy Node'}
                                            </Button>
                                        </div>
                                    </DialogContent>
                                </Dialog>
                            </div>
                        </CardHeader>

                        <CardContent className="p-7 flex-1">
                            <div className="rounded-xl border border-[#E6DFD3] bg-[#F5F2EB]/60 overflow-hidden">
                                {quickLinks.length === 0 ? (
                                    <div className="flex flex-col items-center justify-center py-12 px-8 text-center space-y-2.5">
                                        <div className="w-11 h-11 rounded-full border border-[#E6DFD3] bg-[#FDFCFA] flex items-center justify-center">
                                            <LinkIcon className="w-4 h-4 text-[#B08D57]" />
                                        </div>
                                        <p className="text-xs font-medium text-[#8E857B]">
                                            No navigation anchors deployed
                                        </p>
                                    </div>
                                ) : (
                                    <div className="divide-y divide-[#E6DFD3]">
                                        {quickLinks.map((link) => (
                                            <div
                                                key={link.id}
                                                className="group/item flex items-center justify-between px-4 py-3 hover:bg-[#FDFCFA] transition-colors"
                                            >
                                                <a
                                                    href={link.url}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="flex items-center gap-3 min-w-0 flex-1 text-[#181512]"
                                                >
                                                    <div className="w-7 h-7 rounded-lg border border-[#E6DFD3] bg-[#FDFCFA] flex items-center justify-center flex-shrink-0 group-hover/item:border-[#B08D57] transition-colors">
                                                        <ExternalLink className="h-3.5 w-3.5 text-[#B08D57]" />
                                                    </div>
                                                    <span className="font-medium text-sm truncate">{link.title}</span>
                                                </a>
                                                <Button
                                                    variant="ghost"
                                                    size="icon"
                                                    onClick={() => handleDeleteQuickLink(link.id)}
                                                    className="h-7 w-7 rounded-full text-[#B53636] hover:bg-[#FDF0F0] opacity-70 group-hover/item:opacity-100 ml-2 flex-shrink-0"
                                                >
                                                    <Trash2 className="h-3.5 w-3.5" />
                                                </Button>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </CardContent>
                    </Card>
                </div>

                {/* Change Password Section */}
                <Card className="luxury-card overflow-hidden">
                    <CardHeader className="px-7 pt-6 pb-4 border-b border-[#E6DFD3]">
                        <div className="flex items-center gap-4">
                            <div className="w-12 h-12 rounded-full bg-[#F5F2EB] border border-[#E6DFD3] flex items-center justify-center">
                                <Shield className="w-5 h-5 text-[#B08D57]" />
                            </div>
                            <div>
                                <CardTitle className="text-xl font-semibold text-[#181512]">Security Protocol</CardTitle>
                                <CardDescription className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#8E857B]">Update Password</CardDescription>
                            </div>
                        </div>
                    </CardHeader>
                    <CardContent className="p-7">
                        <div className="grid gap-5 md:grid-cols-3">
                            <div className="space-y-1.5">
                                <Label htmlFor="newPassword" className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#8A6A3A]">New Password</Label>
                                <div className="relative">
                                    <Key className="absolute left-3.5 top-3.5 w-4 h-4 text-[#8E857B]" />
                                    <Input
                                        id="newPassword"
                                        type="password"
                                        value={newPassword}
                                        onChange={(e) => setNewPassword(e.target.value)}
                                        placeholder="••••••••"
                                        className={inputCls + " font-mono"}
                                    />
                                </div>
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="confirmPassword" className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#8A6A3A]">Confirm Password</Label>
                                <div className="relative">
                                    <Lock className="absolute left-3.5 top-3.5 w-4 h-4 text-[#8E857B]" />
                                    <Input
                                        id="confirmPassword"
                                        type="password"
                                        value={confirmPassword}
                                        onChange={(e) => setConfirmPassword(e.target.value)}
                                        placeholder="••••••••"
                                        className={inputCls + " font-mono"}
                                    />
                                </div>
                            </div>
                            <div className="flex items-end">
                                <Button
                                    onClick={handleChangePassword}
                                    disabled={loading || !newPassword || !confirmPassword}
                                    variant="outline"
                                    className="w-full rounded-xl h-11 text-xs font-semibold uppercase tracking-[0.14em]"
                                >
                                    {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                                    Update Password
                                </Button>
                            </div>
                        </div>
                    </CardContent>
                </Card>

                {/* Passkeys Section */}
                <Card className="luxury-card overflow-hidden">
                    <CardHeader className="px-7 pt-6 pb-4 border-b border-[#E6DFD3]">
                        <div className="flex items-center gap-4">
                            <div className="w-12 h-12 rounded-full bg-[#F5F2EB] border border-[#E6DFD3] flex items-center justify-center">
                                <Fingerprint className="w-5 h-5 text-[#B08D57]" />
                            </div>
                            <div>
                                <CardTitle className="text-xl font-semibold text-[#181512]">Passkeys</CardTitle>
                                <CardDescription className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#8E857B]">WebAuthn Device Verification</CardDescription>
                            </div>
                        </div>
                    </CardHeader>
                    <CardContent className="p-7 space-y-5">
                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 rounded-xl border border-[#E6DFD3] bg-[#F5F2EB]/60 p-5">
                            <div>
                                <p className="font-semibold text-sm text-[#181512]">Add this device as a passkey</p>
                                <p className="text-xs mt-1 text-[#575049]">
                                    After setup, you can sign in using either your email and password or your passkey.
                                </p>
                            </div>
                            <Button
                                onClick={handleRegisterPasskey}
                                disabled={passkeyLoading}
                                className="rounded-xl px-6 h-10 luxury-btn-primary text-xs font-semibold uppercase tracking-[0.14em]"
                            >
                                {passkeyLoading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Fingerprint className="mr-2 h-4 w-4 text-[#DFC9A6]" />}
                                Add Passkey
                            </Button>
                        </div>

                        <div className="rounded-xl border border-[#E6DFD3] bg-[#F5F2EB]/60 overflow-hidden">
                            {passkeys.length === 0 ? (
                                <div className="py-8 px-5 text-center">
                                    <p className="text-xs font-medium text-[#8E857B]">No passkeys registered</p>
                                </div>
                            ) : (
                                <div className="divide-y divide-[#E6DFD3]">
                                    {passkeys.map((passkey) => (
                                        <div key={passkey.id} className="flex items-center justify-between px-5 py-3.5">
                                            <div className="min-w-0">
                                                <p className="font-medium text-sm truncate text-[#181512]">{passkey.friendly_name || 'Passkey'}</p>
                                                <p className="text-[10px] font-medium uppercase tracking-wider text-[#8E857B]">
                                                    Created {new Date(passkey.created_at).toLocaleDateString()}
                                                    {passkey.last_used_at ? ` • Last used ${new Date(passkey.last_used_at).toLocaleDateString()}` : ''}
                                                </p>
                                            </div>
                                            <Button
                                                variant="ghost"
                                                size="icon"
                                                onClick={() => handleRemovePasskey(passkey.id)}
                                                disabled={passkeyLoading}
                                                className="h-8 w-8 rounded-full text-[#B53636] hover:bg-[#FDF0F0]"
                                            >
                                                <Trash2 className="h-4 w-4" />
                                            </Button>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </CardContent>
                </Card>

                {/* Sign Out Section */}
                <Card className="luxury-card overflow-hidden">
                    <CardContent className="p-7 flex flex-col md:flex-row items-center justify-between gap-6">
                        <div className="flex items-center gap-4">
                            <div className="w-12 h-12 rounded-full bg-[#FDF0F0] border border-[#B53636]/25 flex items-center justify-center">
                                <LogOut className="w-5 h-5 text-[#B53636]" />
                            </div>
                            <div>
                                <h3 className="text-lg font-semibold text-[#181512]">Sign Out</h3>
                                <p className="text-xs font-medium text-[#8E857B]">End active session persistence on this device</p>
                            </div>
                        </div>
                        <Button
                            variant="destructive"
                            onClick={handleSignOut}
                            className="rounded-xl px-8 h-10 text-xs font-semibold uppercase tracking-[0.14em] w-full md:w-auto"
                        >
                            Terminate Connection
                        </Button>
                    </CardContent>
                </Card>

                <div className="text-center pt-2">
                    <div className="inline-flex items-center gap-2.5 px-5 py-2 rounded-full border border-[#E6DFD3] bg-[#FDFCFA] shadow-xs">
                        <span className="relative flex h-2 w-2">
                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#1F7A5A] opacity-75"></span>
                            <span className="relative inline-flex rounded-full h-2 w-2 bg-[#1F7A5A]"></span>
                        </span>
                        <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#8E857B]">Node V12 &bull; An Eagle Labs Product</span>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default MyAccount;