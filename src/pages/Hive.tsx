import { Button } from "@/components/ui/button";
import {
  Download,
  ExternalLink,
  Puzzle,
  Settings,
  FolderArchive,
  CheckCircle2,
  Hexagon,
  Sparkles,
  Shield,
  Zap,
  Lock,
  ArrowRight,
  Play,
  Clock,
  Target,
  TrendingUp,
  Workflow,
  Bug,
  Layers,
  RefreshCw,
  ChevronRight,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useTitle } from "@/hooks/use-title";
import { useHiveAccess } from "@/hooks/useHiveAccess";
import { useAuth } from "@/lib/auth";
import { Loader2 } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useState, useEffect } from "react";
import { SiChinaeasternairlines } from "react-icons/si";

const Hive = () => {
  useTitle("Hive Extension");

  const { hasAccess, loading } = useHiveAccess();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    setIsVisible(true);
  }, []);

  // Extension download URL
  const downloadUrl =
    "https://nslyikktilelnqigidvk.supabase.co/storage/v1/object/public/extension/hive%20v1.4.0.zip";

  const steps = [
    {
      title: "Download Extension",
      description:
        "Click the download button to get the Hive ZIP archive.",
      icon: FolderArchive,
    },
    {
      title: "Extract the File",
      description:
        "Extract the contents of the ZIP file to a secure directory on your local computer.",
      icon: FolderArchive,
    },
    {
      title: "Open Extensions",
      description:
        "Launch Google Chrome and navigate to chrome://extensions in the address bar.",
      icon: ExternalLink,
    },
    {
      title: "Developer Mode",
      description:
        "Enable the 'Developer mode' toggle in the top right corner of the extension interface.",
      icon: Settings,
    },
    {
      title: "Load Unpacked",
      description:
        "Click 'Load unpacked' and select the directory where you extracted the Hive files.",
      icon: Puzzle,
    },
    {
      title: "Ready to Sync",
      description:
        "Hive is installed! Pin it to your browser toolbar for quick navigation and mapping.",
      icon: CheckCircle2,
    },
  ];

  const problems = [
    {
      icon: Clock,
      title: "Manual Tracker Navigation",
      description:
        "Every transformation test requires manually copying execution IDs and navigating to the Transaction Tracker repetitive and time consuming.",
      stat: "One click",
      statLabel: "instead of five",
    },
    {
      icon: Bug,
      title: "Scattered Task Management",
      description:
        "Jira tickets live separately from your Wasp workspace. Logging tasks requires context switching between multiple tools.",
      stat: "Direct",
      statLabel: "Jira → Wasp sync",
    },
    {
      icon: Layers,
      title: "Legacy Map Limitations",
      description:
        "Legacy Map Viewer and Creator lack modern tooling. No quick access to xrefs, helpers, or formatting utilities.",
      stat: "Built-in",
      statLabel: "toolbar & tools",
    },
  ];

  const features = [
    {
      icon: Zap,
      title: "Quick Tracker Access",
      desc: "Extract execution IDs from Transformation Tester and open Transaction Tracker with a single click no manual copying.",
      highlight: "One Click",
    },
    {
      icon: Sparkles,
      title: "Jira Task Logging",
      desc: "Log Jira tasks directly to Wasp without leaving your ticket page. Seamless integration for better task tracking.",
      highlight: "Direct Sync",
    },
    {
      icon: Shield,
      title: "Access Control",
      desc: "Owner-gated permissions via Wasp User Management. Your team's access is always under your control.",
      highlight: "Secure",
    },
  ];

  const supportedPages = [
    {
      icon: "🧪",
      title: "Transformation Tester",
      description: "Extracts execution ID → opens Transaction Tracker",
    },
    {
      icon: "🗺️",
      title: "Legacy Map Viewer / Creator",
      description: "Toolbar, floating actions, format button",
    },
    {
      icon: "🎫",
      title: "Jira Tickets",
      description: "Log tasks directly to Wasp from Jira",
    },
  ];

  const extensionFeatures = [
    {
      icon: "⚡",
      title: "Quick Tracker",
      desc: "One click to Transaction Tracker",
    },
    {
      icon: "📋",
      title: "Task Logging",
      desc: "Log Jira tasks straight to Wasp",
    },
    {
      icon: "🛠️",
      title: "Map Toolbar",
      desc: "Xrefs, helpers & format tools",
    },
    {
      icon: "🔐",
      title: "Access Gated",
      desc: "Owner-controlled via Wasp",
    },
  ];

  const testimonials = [
    {
      quote:
        "The one-click Transaction Tracker saves me dozens of clicks every day. It's the small things that add up.",
      author: "EDI Developer",
      company: "Supply Chain Solutions",
    },
    {
      quote:
        "Logging Jira tasks directly to Wasp without leaving the ticket page? Game changer for my workflow.",
      author: "Integration Specialist",
      company: "Enterprise Tech Team",
    },
  ];

  if (loading) {
    return (
      <div className="relative min-h-[calc(100vh-8rem)] flex items-center justify-center bg-[#F7F5F0]">
        <div className="relative">
          <div className="absolute inset-0 animate-ping opacity-20">
            <Hexagon className="w-16 h-16 text-[#B08D57]" />
          </div>
          <Loader2 className="w-8 h-8 animate-spin text-[#B08D57] relative z-10" />
        </div>
      </div>
    );
  }

  if (!hasAccess) {
    return (
      <div className="relative min-h-[calc(100vh-8rem)] flex flex-col items-center justify-center px-6 text-center overflow-hidden bg-[#F7F5F0]">
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-[#B08D57]/12 rounded-full blur-[120px] animate-pulse pointer-events-none" />
        <div
          className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-[#DFC9A6]/20 rounded-full blur-[120px] animate-pulse pointer-events-none"
          style={{ animationDelay: "1.5s" }}
        />

        <div className="relative z-10 max-w-lg w-full flex flex-col items-center">
          <div className="relative mb-9">
            <div className="w-24 h-24 rounded-3xl luxury-header-band border border-[#B08D57]/30 flex items-center justify-center shadow-luxury-lg">
              <Hexagon className="h-11 w-11 text-[#DFC9A6]" />
            </div>
            <div className="absolute -bottom-2 -right-2 w-9 h-9 rounded-full bg-gradient-to-br from-[#DFC9A6] to-[#8A6A3A] flex items-center justify-center shadow-luxury-md border border-[#FDFCFA]">
              <Lock className="w-4 h-4 text-[#181512]" />
            </div>
          </div>

          <h1 className="text-4xl md:text-5xl font-semibold tracking-tight mb-4 leading-tight text-[#181512]">
            Hey, {user?.user_metadata?.full_name?.split(" ")[0] || "there"}
            <br />
            <span className="font-serif italic font-medium text-[#8A6A3A]">
              Hive isn&apos;t yours yet.
            </span>
          </h1>

          <p className="text-sm font-medium leading-relaxed mb-9 max-w-sm text-[#575049]">
            The Hive extension is access-controlled. Ask your owner to enable access
            for your account in User Management.
          </p>

          <Button
            onClick={() => navigate("/")}
            className="rounded-xl px-8 h-12 luxury-btn-primary text-xs font-semibold uppercase tracking-[0.18em]"
          >
            Back to Dashboard
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="relative min-h-screen overflow-hidden">
      <div className="relative z-10">
        {/* Hero Section */}
        <section className="relative pt-12 pb-16 md:pt-16 md:pb-24 px-4 sm:px-6">
          <div className="max-w-5xl mx-auto">
            <div className="flex flex-col items-center text-center max-w-3xl mx-auto">
              <div
                className={`mb-7 transition-all duration-700 ${isVisible ? "opacity-100 scale-100" : "opacity-0 scale-95"}`}
              >
                <div className="relative">
                  <div className="absolute inset-0 bg-[#B08D57]/25 rounded-3xl blur-2xl scale-150" />
                  <div className="relative w-18 h-18 p-4 rounded-2xl luxury-header-band border border-[#B08D57]/35 flex items-center justify-center shadow-luxury-lg">
                    <Hexagon className="h-9 w-9 text-[#DFC9A6]" />
                  </div>
                </div>
              </div>

              <div className="luxury-eyebrow mb-5">
                <span className="h-1.5 w-1.5 rounded-full bg-[#B08D57]" />
                Chrome Companion v1.4.0
              </div>

              <h1
                className={`text-4xl md:text-6xl font-semibold tracking-tight mb-5 leading-[1.08] text-[#181512] transition-all duration-700 delay-100 ${isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-3"}`}
              >
                Browser Extension
                <br />
                <span className="font-serif italic font-medium text-[#8A6A3A]">
                  for SPS Commerce
                </span>
              </h1>

              <p
                className={`text-base md:text-lg text-[#575049] leading-relaxed mb-9 max-w-2xl transition-all duration-700 delay-200 ${isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-3"}`}
              >
                Quick Transaction Tracker access, Jira task logging, and map tooling
                integrated directly into your browser workflow.
              </p>

              <div
                className={`flex flex-col sm:flex-row gap-3.5 transition-all duration-700 delay-300 ${isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-3"}`}
              >
                <Button
                  size="lg"
                  className="rounded-xl px-8 h-13 py-3.5 text-xs font-semibold tracking-[0.16em] uppercase luxury-btn-primary group"
                  asChild
                >
                  <a href={downloadUrl} download>
                    <Download className="mr-2.5 h-4 w-4 text-[#DFC9A6]" />
                    Download Hive
                    <ArrowRight className="ml-2.5 h-4 w-4 opacity-70 group-hover:translate-x-1 transition-transform" />
                  </a>
                </Button>
                <Button
                  size="lg"
                  variant="outline"
                  className="rounded-xl px-7 h-13 py-3.5 text-xs font-semibold tracking-[0.16em] uppercase"
                  onClick={() => {
                    document.getElementById("how-it-works")?.scrollIntoView({ behavior: "smooth" });
                  }}
                >
                  <Play className="mr-2 h-3.5 w-3.5 text-[#B08D57]" />
                  See How It Works
                </Button>
              </div>

              <div
                className={`mt-10 flex flex-wrap justify-center gap-6 sm:gap-8 transition-all duration-700 delay-300 ${isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-3"}`}
              >
                <div className="flex items-center gap-2 text-xs font-medium text-[#575049]">
                  <Shield className="w-4 h-4 text-[#B08D57]" />
                  <span>Owner-Gated Access</span>
                </div>
                <div className="flex items-center gap-2 text-xs font-medium text-[#575049]">
                  <RefreshCw className="w-4 h-4 text-[#B08D57]" />
                  <span>Auto Session Sync</span>
                </div>
                <div className="flex items-center gap-2 text-xs font-medium text-[#575049]">
                  <Target className="w-4 h-4 text-[#B08D57]" />
                  <span>One-Click Actions</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Problems Section */}
        <section className="relative py-16 px-4 sm:px-6">
          <div className="max-w-6xl mx-auto">
            <div className="text-center mb-12">
              <Badge variant="destructive" className="px-4 py-1 text-[10px] font-bold uppercase tracking-[0.2em] mb-4">
                The Bottleneck
              </Badge>
              <h2 className="text-3xl md:text-4xl font-semibold tracking-tight mb-3 text-[#181512]">
                Legacy Mapping Costs You{' '}
                <span className="font-serif italic font-medium text-[#8A6A3A]">Time &amp; Accuracy</span>
              </h2>
              <p className="text-sm text-[#575049] max-w-2xl mx-auto">
                Every day, teams lose hours to outdated interfaces and manual switching.
                Hive eliminates these friction points.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {problems.map((problem, index) => (
                <Card key={index} className="luxury-card-hover relative overflow-hidden flex flex-col">
                  <div className="p-7 flex flex-col flex-1">
                    <div className="w-12 h-12 rounded-xl flex items-center justify-center mb-5 bg-[#F5EFE4] border border-[#E6DFD3]">
                      <problem.icon className="w-5 h-5 text-[#8A6A3A]" />
                    </div>
                    <h3 className="text-lg font-semibold mb-2.5 text-[#181512]">
                      {problem.title}
                    </h3>
                    <p className="text-sm leading-relaxed flex-1 text-[#575049]">
                      {problem.description}
                    </p>
                    <div className="flex items-baseline gap-2 mt-6 pt-4 border-t border-[#E6DFD3]/70">
                      <span className="text-2xl font-mono font-bold text-[#8A6A3A]">
                        {problem.stat}
                      </span>
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-[#8E857B]">
                        {problem.statLabel}
                      </span>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          </div>
        </section>

        {/* Ecosystem Section */}
        <section className="relative py-16 px-4 sm:px-6">
          <div className="max-w-4xl mx-auto">
            <div className="text-center mb-10">
              <h2 className="text-2xl md:text-3xl font-semibold tracking-tight mb-2 text-[#181512]">
                The Wasp <span className="font-serif italic font-medium text-[#8A6A3A]">&harr; Hive Ecosystem</span>
              </h2>
              <p className="text-sm text-[#575049] max-w-xl mx-auto">
                Sign in once, and the extension handles the rest.
              </p>
            </div>

            <div className="luxury-header-band rounded-2xl border border-[#B08D57]/30 p-8 md:p-10 shadow-luxury-lg">
              <div className="flex flex-col md:flex-row items-center justify-center gap-6 md:gap-10">
                <div className="text-center">
                  <div className="w-14 h-14 rounded-full bg-gradient-to-br from-[#DFC9A6] to-[#8A6A3A] flex items-center justify-center mx-auto mb-3 shadow-luxury-brass">
                    <SiChinaeasternairlines className="h-5 w-5 text-[#181512]" />
                  </div>
                  <div className="text-base font-semibold text-[#F9F7F3]">Wasp</div>
                  <div className="text-[10px] font-semibold uppercase tracking-[0.2em] mt-1 text-[#DFC9A6]/70">
                    Main Platform
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <div className="w-10 h-px bg-[#B08D57]/40" />
                  <ArrowRight className="w-4 h-4 text-[#DFC9A6]" />
                  <div className="w-10 h-px bg-[#B08D57]/40" />
                </div>

                <div className="text-center">
                  <div className="w-14 h-14 rounded-full bg-[#1F7A5A] flex items-center justify-center mx-auto mb-3 shadow-md">
                    <Hexagon className="w-6 h-6 text-white" />
                  </div>
                  <div className="text-base font-semibold text-[#F9F7F3]">Hive</div>
                  <div className="text-[10px] font-semibold uppercase tracking-[0.2em] mt-1 text-[#DFC9A6]/70">
                    Browser Extension
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <div className="w-10 h-px bg-[#B08D57]/40" />
                  <ArrowRight className="w-4 h-4 text-[#DFC9A6]" />
                  <div className="w-10 h-px bg-[#B08D57]/40" />
                </div>

                <div className="text-center">
                  <div className="w-14 h-14 rounded-full bg-[#2D5D8A] flex items-center justify-center mx-auto mb-3 shadow-md">
                    <Workflow className="w-6 h-6 text-white" />
                  </div>
                  <div className="text-base font-semibold text-[#F9F7F3]">SPS Commerce</div>
                  <div className="text-[10px] font-semibold uppercase tracking-[0.2em] mt-1 text-[#DFC9A6]/70">
                    Integration Target
                  </div>
                </div>
              </div>

              <div className="mt-8 pt-6 text-center border-t border-[#B08D57]/20">
                <p className="text-xs font-medium text-[#DFC9A6]/80">
                  Visit <span className="font-mono font-semibold text-[#F9F7F3]">wasp.rohitgadekar.dev</span> and log in &mdash; no manual configuration needed.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Installation Guide */}
        <section id="how-it-works" className="relative py-16 px-4 sm:px-6">
          <div className="max-w-6xl mx-auto">
            <div className="text-center mb-12">
              <div className="luxury-eyebrow mb-4">Quick Setup</div>
              <h2 className="text-3xl md:text-4xl font-semibold tracking-tight mb-3 text-[#181512]">
                Deploy in <span className="font-serif italic font-medium text-[#8A6A3A]">60 Seconds</span>
              </h2>
              <p className="text-sm text-[#575049] max-w-xl mx-auto">
                No complex configuration. No API keys to manage. Download, load unpacked, and start automating.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {steps.map((step, index) => (
                <div key={index} className="luxury-card-hover p-6">
                  <div className="flex items-start gap-4">
                    <div className="w-9 h-9 rounded-full bg-[#181512] text-[#DFC9A6] flex items-center justify-center text-xs font-mono font-bold flex-shrink-0 border border-[#B08D57]/30">
                      {index + 1}
                    </div>
                    <div className="flex-1">
                      <h3 className="text-base font-semibold mb-1.5 text-[#181512]">
                        {step.title}
                      </h3>
                      <p className="text-sm leading-relaxed text-[#575049]">
                        {step.description}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <div className="h-10" />
      </div>
    </div>
  );
};

export default Hive;
