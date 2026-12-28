import React, { useEffect, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { getSharedChat, SharedChatData } from '@/services/aiChatShareService';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { useTitle } from '@/hooks/use-title';
import { useAuth } from '@/lib/auth';
import { useUserRole } from '@/hooks/useUserRole';
import {
  Share2,
  Copy,
  Check,
  ArrowLeft,
  Sparkles,
  Calendar,
  User,
  MessageSquare,
  Loader2,
  Bot,
} from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { oneLight, oneDark } from 'react-syntax-highlighter/dist/esm/styles/prism';
import { useTheme } from '@/lib/theme';
import { cn } from '@/lib/utils';
import { RiChatAiFill } from 'react-icons/ri';
import { supabase } from '@/integrations/supabase/client';

export const SharedAiChat: React.FC = () => {
  const { shareId } = useParams<{ shareId: string }>();
  const [chat, setChat] = useState<SharedChatData | null>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const [copiedCodeId, setCopiedCodeId] = useState<string | null>(null);
  const [isImporting, setIsImporting] = useState(false);

  const { toast } = useToast();
  const { user } = useAuth();
  const { activeTheme } = useTheme();
  const isDarkTheme = activeTheme.mode === 'dark';
  const { isSuperUser } = useUserRole();
  const navigate = useNavigate();

  useTitle(chat?.title ? `${chat.title} - Lumen AI` : 'Shared Chat - Lumen AI');

  useEffect(() => {
    const fetchChat = async () => {
      if (!shareId) {
        setLoading(false);
        return;
      }
      try {
        const data = await getSharedChat(shareId);
        setChat(data);
      } catch (e) {
        console.error('Failed to load shared chat:', e);
      } finally {
        setLoading(false);
      }
    };

    fetchChat();
  }, [shareId]);

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
      toast({
        title: 'Copied link to clipboard',
        description: 'You can now share this URL with anyone.',
      });
    } catch (e) {
      toast({
        variant: 'destructive',
        title: 'Failed to copy',
      });
    }
  };

  const handleCopyCode = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedCodeId(id);
    setTimeout(() => setCopiedCodeId(null), 2000);
    toast({ title: 'Code copied to clipboard!' });
  };

  const handleContinueInNyra = async () => {
    if (!user) {
      toast({
        title: 'Sign in required',
        description: 'Please sign in to continue this conversation in Lumen AI.',
      });
      navigate('/auth', { state: { returnTo: window.location.pathname } });
      return;
    }

    if (!isSuperUser) {
      toast({
        variant: 'destructive',
        title: 'Access Restricted',
        description: 'Lumen AI is reserved for workspace owners and managers.',
      });
      return;
    }

    if (!chat || !chat.messages || chat.messages.length === 0) {
      navigate('/lumen');
      return;
    }

    setIsImporting(true);
    const baseTime = Date.now();
    try {
      // Copy conversation into the user's ai_chat_messages history
      const rows = chat.messages.map((m, idx) => ({
        user_id: user.id,
        role: m.role,
        content: m.content,
        created_at: new Date(baseTime + idx * 1000).toISOString(),
      }));

      const { error } = await supabase.from('ai_chat_messages').insert(rows);
      if (error) {
        console.warn('Could not insert to Supabase, continuing with navigation state:', error);
      }

      toast({
        title: 'Conversation copied!',
        description: 'Opened in your Lumen AI workspace.',
      });

      navigate('/lumen', {
        state: {
          importedMessages: chat.messages,
          importedTitle: chat.title,
          importedDate: new Date(baseTime).toDateString(),
        },
      });
    } catch (err: any) {
      console.error('Failed to import chat:', err);
      navigate('/lumen', {
        state: {
          importedMessages: chat.messages,
          importedTitle: chat.title,
        },
      });
    } finally {
      setIsImporting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FAF8F5] dark:bg-[#12110F] flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="w-8 h-8 animate-spin text-[#C5A880]" />
          <p className="text-xs uppercase tracking-widest font-bold text-muted-foreground">
            Loading shared conversation...
          </p>
        </div>
      </div>
    );
  }

  if (!chat) {
    return (
      <div className="min-h-screen bg-[#F7F5F0] flex items-center justify-center p-6">
        <div className="luxury-card max-w-md w-full text-center space-y-5 p-8 md:p-10 rounded-3xl">
          <div className="w-14 h-14 rounded-2xl mx-auto flex items-center justify-center bg-[#F5EFE4] border border-[#E6DFD3] text-[#8A6A3A]">
            <MessageSquare className="w-7 h-7" />
          </div>
          <div className="space-y-2">
            <h1 className="text-2xl font-semibold text-[#181512]">
              Conversation Not Found
            </h1>
            <p className="text-xs text-[#575049] leading-relaxed">
              This shared chat link does not exist, has expired, or the author has revoked access.
            </p>
          </div>
          <Button
            onClick={() => navigate('/')}
            className="w-full h-11 rounded-xl luxury-btn-primary font-semibold text-xs uppercase tracking-wider"
          >
            <ArrowLeft className="w-4 h-4 mr-2 text-[#DFC9A6]" />
            Back to Home
          </Button>
        </div>
      </div>
    );
  }

  const formattedDate = new Date(chat.created_at).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  return (
    <div className="min-h-screen bg-[#F7F5F0] text-[#181512] flex flex-col">
      <header className="sticky top-0 z-40 bg-[#FDFCFA]/90 border-b border-[#E6DFD3] backdrop-blur-xl">
        <div className="max-w-5xl mx-auto px-4 h-16 flex items-center justify-between gap-4">
          <Link
            to="/"
            className="flex items-center gap-2.5 group"
          >
            <div className="w-9 h-9 rounded-full luxury-header-band border border-[#B08D57]/40 flex items-center justify-center shadow-xs">
              <RiChatAiFill className="w-4 h-4 text-[#DFC9A6]" />
            </div>
            <div className="flex flex-col">
              <span className="font-semibold text-sm tracking-tight text-[#181512]">Lumen AI</span>
              <span className="text-[9px] uppercase tracking-[0.2em] text-[#8A6A3A] font-bold">
                Shared Chat
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handleCopyLink}
              className="h-9 rounded-xl text-xs font-semibold px-4 flex items-center gap-1.5"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-[#1F7A5A]" /> : <Copy className="w-3.5 h-3.5 text-[#8A6A3A]" />}
              <span>{copied ? 'Copied' : 'Share'}</span>
            </Button>

            {isSuperUser ? (
              <Button
                size="sm"
                onClick={handleContinueInNyra}
                disabled={isImporting}
                className="h-9 rounded-xl luxury-btn-primary text-xs font-semibold px-4 flex items-center gap-1.5"
              >
                {isImporting ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Bot className="w-3.5 h-3.5 text-[#DFC9A6]" />
                )}
                <span>{isImporting ? 'Copying...' : 'Continue in Lumen'}</span>
              </Button>
            ) : (
              <Button
                size="sm"
                onClick={handleContinueInNyra}
                className="h-9 rounded-xl luxury-btn-primary text-xs font-semibold px-4 flex items-center gap-1.5"
              >
                <Bot className="w-3.5 h-3.5 text-[#DFC9A6]" />
                <span>Try Lumen AI</span>
              </Button>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 md:px-8 py-8 md:py-12">
        <div className="mb-10 pb-6 border-b border-[#E6DFD3] space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="brass" className="text-[10px] tracking-wider uppercase font-bold px-3 py-0.5">
              Read-Only
            </Badge>
            <span className="text-xs text-[#8E857B]">&bull;</span>
            <div className="flex items-center gap-1.5 text-xs text-[#575049]">
              <Calendar className="w-3.5 h-3.5 text-[#B08D57]" />
              <span>{formattedDate}</span>
            </div>
            {chat.shared_by_name && (
              <>
                <span className="text-xs text-[#8E857B]">&bull;</span>
                <div className="flex items-center gap-1.5 text-xs text-[#575049]">
                  <User className="w-3.5 h-3.5 text-[#B08D57]" />
                  <span>Shared by {chat.shared_by_name}</span>
                </div>
              </>
            )}
          </div>

          <h1 className="text-2xl md:text-4xl font-semibold text-[#181512] tracking-tight">
            {chat.title}
          </h1>
        </div>

        <div className="space-y-7">
          {chat.messages.map((message) => (
            <div
              key={message.id}
              className={cn(
                'flex w-full animate-in fade-in slide-in-from-bottom-2 duration-300',
                message.role === 'user' ? 'justify-end' : 'justify-start'
              )}
            >
              <div
                className={cn(
                  'flex max-w-[95%] md:max-w-[85%] gap-4 group',
                  message.role === 'user' ? 'flex-row-reverse' : 'flex-row'
                )}
              >
                <div
                  className={cn(
                    'flex flex-col gap-1.5 min-w-0',
                    message.role === 'user' ? 'items-end' : 'items-start'
                  )}
                >
                  <div className="flex items-center gap-2 px-2">
                    <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#8E857B]">
                      {message.role === 'user' ? (chat.shared_by_name || 'User') : 'Lumen'}
                    </span>
                  </div>

                  <div
                    className={cn(
                      'relative px-5 py-3.5 rounded-2xl text-[15px] leading-relaxed break-words w-full select-text cursor-auto',
                      message.role === 'user'
                        ? 'bg-[#181512] text-[#F9F7F3] border border-[#B08D57]/30 shadow-luxury-md'
                        : 'bg-[#FDFCFA] border border-[#E6DFD3] text-[#181512] shadow-luxury-sm'
                    )}
                  >
                    <div className="prose prose-sm max-w-none break-words select-text cursor-text">
                      <ReactMarkdown
                        remarkPlugins={[remarkGfm]}
                        components={{
                          code({ inline, className, children, style: _codeStyle, ...props }: React.ComponentPropsWithoutRef<'code'> & { inline?: boolean; node?: unknown }) {
                            const match = /language-(\w+)/.exec(className || '');
                            const codeString = String(children).replace(/\n$/, '');
                            const codeId = `${message.id}-${Math.random()}`;

                            return !inline && match ? (
                              <div className="relative my-4 rounded-xl overflow-hidden border border-[#E6DFD3] shadow-xs">
                                <div className="flex items-center justify-between px-4 py-1.5 bg-[#F5F2EB] border-b border-[#E6DFD3] text-[11px] font-mono text-[#575049]">
                                  <span>{match[1]}</span>
                                  <button
                                    onClick={() => handleCopyCode(codeString, codeId)}
                                    className="flex items-center gap-1 hover:text-[#181512] transition-colors"
                                  >
                                    {copiedCodeId === codeId ? (
                                      <>
                                        <Check className="h-3 w-3 text-[#1F7A5A]" />
                                        <span>Copied</span>
                                      </>
                                    ) : (
                                      <>
                                        <Copy className="h-3 w-3" />
                                        <span>Copy</span>
                                      </>
                                    )}
                                  </button>
                                </div>
                                <SyntaxHighlighter
                                  {...props}
                                  style={(isDarkTheme ? oneDark : oneLight) as Record<string, React.CSSProperties>}
                                  language={match[1]}
                                  PreTag="div"
                                  className="!m-0 !p-4 !bg-card text-[13px] font-mono"
                                >
                                  {codeString}
                                </SyntaxHighlighter>
                              </div>
                            ) : (
                              <code
                                className={cn(
                                  'bg-secondary px-1.5 py-0.5 rounded text-[13px] font-mono',
                                  className
                                )}
                                {...props}
                              >
                                {children}
                              </code>
                            );
                          },
                        }}
                      >
                        {message.content}
                      </ReactMarkdown>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-14 p-6 rounded-2xl border border-[#E6DFD3] bg-[#FDFCFA] shadow-luxury-sm flex flex-col sm:flex-row items-center justify-between gap-4 text-center sm:text-left">
          <div className="space-y-1">
            <h4 className="font-semibold text-sm text-[#181512]">
              Continue this conversation in Lumen
            </h4>
            <p className="text-xs text-[#575049]">
              Clone this conversation into your Lumen AI history and continue asking questions.
            </p>
          </div>
          <Button
            onClick={handleContinueInNyra}
            disabled={isImporting}
            className="rounded-xl luxury-btn-primary text-xs font-semibold uppercase tracking-wider px-6 h-10 shrink-0 flex items-center gap-2"
          >
            {isImporting ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Bot className="w-3.5 h-3.5 text-[#DFC9A6]" />
            )}
            <span>{isImporting ? 'Cloning to your account...' : 'Continue This Chat'}</span>
          </Button>
        </div>
      </main>
    </div>
  );
};

export default SharedAiChat;
