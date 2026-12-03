import Link from "next/link";
import { Compass, PhoneCall } from "lucide-react";

interface SeoCtaBannerProps {
  title?: string;
  subtitle?: string;
}

export function SeoCtaBanner({
  title = "Plan Your Kashmir Dream Journey",
  subtitle = "Experience verified local hotels, licensed drivers, and customized itineraries backed by local Kashmir hospitality.",
}: SeoCtaBannerProps) {
  return (
    <div className="bg-gradient-to-br from-emerald-950 via-slate-900 to-emerald-900 rounded-2xl p-8 sm:p-10 mb-14 text-center text-white shadow-lg">
      <h2 className="text-2xl sm:text-3xl font-bold mb-3 font-display">
        {title}
      </h2>
      <p className="text-emerald-200 text-sm sm:text-base mb-6 max-w-xl mx-auto">
        {subtitle}
      </p>
      <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
        <Link
          href="/tours"
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-semibold text-sm transition-colors shadow-sm"
        >
          <Compass className="w-4 h-4" />
          Explore Kashmir Tours
        </Link>
        <Link
          href="/contact"
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-white/10 hover:bg-white/20 text-white font-semibold text-sm transition-colors border border-white/20"
        >
          <PhoneCall className="w-4 h-4" />
          Speak with a Specialist
        </Link>
      </div>
    </div>
  );
}
