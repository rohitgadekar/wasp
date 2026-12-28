import { useLocation } from "react-router-dom";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { ArrowLeft } from "lucide-react";

interface NotFoundProps {
  title?: string;
  description?: string;
  cta?: string;
  href?: string;
  className?: string;
}

const NotFound = ({
  title = "This blueprint was never drawn.",
  description = "The page you're looking for isn't in the archive. It may have been moved, renamed, or never existed.",
  cta = "Return to the Archive",
  href = "/",
  className = "",
}: NotFoundProps) => {
  const location = useLocation();

  useEffect(() => {
    console.error(
      "404 Error: User attempted to access non-existent route:",
      location.pathname
    );
  }, [location.pathname]);

  return (
    <div className={`relative grid min-h-screen w-full place-items-center px-4 py-16 bg-[#F7F5F0] ${className}`}>
      <div className="relative w-full max-w-lg animate-in fade-in slide-in-from-bottom-4 duration-500">
        <div className="luxury-card px-8 py-12 text-center sm:px-12 sm:py-14 rounded-3xl">
          <div className="mx-auto mb-7 h-3 w-3 rotate-45 border border-[#B08D57] bg-[#F5EFE4]" />

          <p className="mb-3 font-mono text-[10px] font-semibold uppercase tracking-[0.32em] text-[#8A6A3A]">
            Drawing Not On File
          </p>

          <div className="mb-4 text-7xl font-serif font-medium tracking-tight text-[#181512] sm:text-8xl">
            404
          </div>

          <h1 className="mb-3 text-2xl font-serif italic text-[#181512] sm:text-3xl">
            {title}
          </h1>

          <p className="mx-auto mb-8 max-w-sm text-sm leading-relaxed text-[#575049]">
            {description}
          </p>

          <a href={href} className="inline-block">
            <Button className="luxury-btn-primary px-6 h-11 rounded-xl text-xs uppercase tracking-[0.18em]">
              <ArrowLeft className="h-4 w-4 mr-1.5 text-[#DFC9A6]" />
              {cta}
            </Button>
          </a>

          <div className="mt-10 grid grid-cols-2 gap-y-4 border-t border-[#E6DFD3] pt-5 text-left font-mono text-[10px] uppercase tracking-wider sm:grid-cols-4">
            <div>
              <div className="text-[#8E857B]">Sheet</div>
              <div className="text-[#8A6A3A] font-semibold">A-404</div>
            </div>
            <div>
              <div className="text-[#8E857B]">Status</div>
              <div className="text-[#8A6A3A] font-semibold">Not Found</div>
            </div>
            <div className="col-span-2 sm:col-span-1">
              <div className="text-[#8E857B]">Requested</div>
              <div className="truncate text-[#181512] font-semibold" title={location.pathname}>
                {location.pathname}
              </div>
            </div>
            <div>
              <div className="text-[#8E857B]">Scale</div>
              <div className="text-[#8A6A3A] font-semibold">N/A</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default NotFound;
