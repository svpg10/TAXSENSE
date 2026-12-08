import React, { useEffect, useState } from 'react';
import { Landmark, ArrowUpRight } from 'lucide-react';

// Official updates from the Income Tax portal's RSS feed, relayed and checked by our server.
interface NewsItem {
  id: string;
  text: string;
  url: string;
  date: string; // YYYY-MM-DD, or '' when the feed gave none
}

const PORTAL_NEWS = 'https://www.incometax.gov.in/iec/foportal/latest-news';
const REFRESH_MS = 60 * 60 * 1000;

// Each headline gets a colour by kind, on the dark strip: deadlines yellow, alerts red, refunds green, notices blue
const KINDS = [
  { test: /deadline|due date|last date|by \d{1,2} \w+ 20\d\d|file your itr|extend/i, label: 'Deadline', color: 'text-[#ffd166]' },
  { test: /alert|phishing|fraud|on hold|action required|caution|beware/i, label: 'Alert', color: 'text-[#ff7b7b]' },
  { test: /refund|relief|exempt|rebate|scheme/i, label: 'Refund and relief', color: 'text-[#5fe0a5]' },
] as const;
const kindOf = (text: string) => KINDS.find((k) => k.test.test(text)) ?? { label: 'Notice', color: 'text-[#8cb4ff]' };

const formatDate = (iso: string) =>
  iso ? new Date(`${iso}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : '';

export const FinanceNewsTicker: React.FC = () => {
  const [news, setNews] = useState<NewsItem[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'unavailable'>('loading');

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const response = await fetch('/api/finance-news');
        const data = await response.json();
        if (cancelled) return;
        const items: NewsItem[] = Array.isArray(data.news) ? data.news : [];
        setNews(items);
        setStatus(items.length > 0 ? 'ready' : 'unavailable');
      } catch {
        if (!cancelled) setStatus('unavailable');
      }
    };
    load();
    const timer = setInterval(load, REFRESH_MS);
    return () => { cancelled = true; clearInterval(timer); };
  }, []);

  return (
    <div
      id="finance-news-ticker-container"
      className="w-full bg-[#0d1424] text-white text-sm h-10 overflow-hidden relative"
    >
      <style>{`
        @keyframes ticker-scroll {
          0% { transform: translate3d(0, 0, 0); }
          100% { transform: translate3d(-50%, 0, 0); }
        }
        .animate-ticker {
          display: inline-flex;
          white-space: nowrap;
          animation: ticker-scroll 60s linear infinite;
        }
        .animate-ticker:hover, .animate-ticker:focus-within { animation-play-state: paused; }
      `}</style>

      <a
        href={PORTAL_NEWS}
        target="_blank"
        rel="noopener noreferrer"
        className="absolute left-0 top-0 bottom-0 bg-[#0d1424] border-r border-white/15 px-4 flex items-center gap-2 z-10 font-medium text-white hover:bg-white/10 transition-colors"
        title="Latest updates published by the Income Tax Department. Opens incometax.gov.in"
      >
        <Landmark className="w-4 h-4 text-white/70" aria-hidden />
        <span>IT Dept updates</span>
      </a>

      <div className="flex w-full h-full items-center pl-44">
        {status === 'loading' && <span className="text-white/60 pl-2">Loading the latest updates…</span>}

        {status === 'unavailable' && (
          <a href={PORTAL_NEWS} target="_blank" rel="noopener noreferrer" className="pl-2 text-white/80 hover:underline">
            Updates are unavailable right now. See the latest news on incometax.gov.in
          </a>
        )}

        {status === 'ready' && (
          /* The list is repeated once so the scroll loops without a gap */
          <div className="animate-ticker items-center gap-14" aria-label="Income Tax Department updates">
            {[...news, ...news].map((item, idx) => (
              <a
                key={`${item.id}-${idx}`}
                href={item.url}
                target="_blank"
                rel="noopener noreferrer"
                tabIndex={idx < news.length ? 0 : -1}
                aria-hidden={idx >= news.length}
                className="flex items-center gap-2.5 group"
              >
                <span className={`font-medium ${kindOf(item.text).color}`}>{kindOf(item.text).label}</span>
                {item.date && <span className="figure text-white/50">{formatDate(item.date)}</span>}
                <span className="text-white/90 group-hover:text-white group-hover:underline flex items-center gap-1">
                  {item.text}
                  <ArrowUpRight className="w-3.5 h-3.5 opacity-0 group-hover:opacity-100 transition-opacity text-white/60" aria-hidden />
                </span>
              </a>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
