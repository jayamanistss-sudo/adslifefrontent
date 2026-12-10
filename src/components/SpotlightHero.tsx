import { useEffect, useState, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Search, ChevronLeft, ChevronRight, Volume2, VolumeX, MapPin, ArrowUpRight } from 'lucide-react';
import { api, endpoints } from '../utils/api';

interface Slide {
  key: string;
  bannerId?: number;
  mediaUrl: string;
  mediaType: 'image' | 'video';
  title: string;
  tagline?: string;
  businessName?: string;
  city?: string;
  vendorLogo?: string;
  targetUrl?: string;
  source: 'spotlight' | 'banner';
}

interface Props {
  readonly onExplore: () => void;
}

function mapSpotlight(s: Record<string, unknown>): Slide {
  return {
    key:          `spotlight-${s.id}`,
    mediaUrl:     s.video_url as string,
    mediaType:    'video',
    title:        s.title as string,
    tagline:      s.tagline as string | undefined,
    businessName: s.business_name as string | undefined,
    city:         s.city as string | undefined,
    vendorLogo:   s.vendor_logo as string | undefined,
    source:       'spotlight',
  };
}

function mapBannerAd(b: Record<string, unknown>): Slide {
  return {
    key:          `banner-${b.id}`,
    bannerId:     b.id as number,
    mediaUrl:     b.image_url as string,
    mediaType:    (b.media_type as string) === 'video' ? 'video' : 'image',
    title:        (b.title as string) ?? 'Sponsored',
    businessName: b.business_name as string | undefined,
    vendorLogo:   b.vendor_logo as string | undefined,
    targetUrl:    b.target_url as string | undefined,
    source:       'banner',
  };
}

const DEFAULT_VIDEO = 'https://www.w3schools.com/html/mov_bbb.mp4';

export default function SpotlightHero({ onExplore }: Props) {
  const [slides, setSlides] = useState<Slide[]>([]);
  const [current, setCurrent] = useState(0);
  const [muted, setMuted] = useState(true);
  const videoRef = useRef<HTMLVideoElement>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    Promise.all([
      api.get(endpoints.spotlightActive).catch(() => null),
      api.get(endpoints.bannerList).catch(() => null),
    ]).then(([spotlightRes, bannerRes]) => {
      const spotlightSlides: Slide[] = spotlightRes?.data?.success
        ? spotlightRes.data.data.map(mapSpotlight)
        : [];
      const bannerSlides: Slide[] = bannerRes?.data?.success
        ? bannerRes.data.data.map(mapBannerAd)
        : [];
      setSlides([...bannerSlides, ...spotlightSlides]);
    });
  }, []);

  useEffect(() => {
    if (slides.length <= 1) return;
    // Videos advance themselves once playback actually finishes (see the
    // <video onEnded> handler below) — a fixed timer here would cut a longer
    // video short or leave a dead pause after a shorter one. Only images
    // need a timer to know when their "viewing time" is up.
    if (slides[current]?.mediaType === 'video') return;
    timerRef.current = setInterval(() => {
      setCurrent((c) => (c + 1) % slides.length);
    }, 8000);
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [slides, current]);

  useEffect(() => {
    const v = videoRef.current;
    if (v) { v.currentTime = 0; v.play().catch(() => {}); }
  }, [current]);

  // Banner view tracking — no tracking existed for banner ads at all, so a
  // vendor had no way to know how many people actually saw their (paid)
  // banner. Fires once per slide becoming active; the backend dedupes
  // repeats within an hour, this ref just avoids a duplicate call within
  // the same mount for the same slide index.
  const trackedViewRef = useRef<Set<number>>(new Set());
  useEffect(() => {
    const slide = slides[current];
    if (slide?.source !== 'banner' || slide.bannerId == null) return;
    if (trackedViewRef.current.has(slide.bannerId)) return;
    trackedViewRef.current.add(slide.bannerId);
    api.post(endpoints.bannerView(slide.bannerId)).catch(() => {});
  }, [current, slides]);

  const activeSlide = slides[current];
  const activeMediaUrl = activeSlide?.mediaUrl ?? DEFAULT_VIDEO;
  const activeMediaType = activeSlide?.mediaType ?? 'video';

  const prev = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    setCurrent((c) => (c - 1 + slides.length) % slides.length);
  };
  const next = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    setCurrent((c) => (c + 1) % slides.length);
  };

  const handleCta = () => {
    if (activeSlide?.source === 'banner' && activeSlide.targetUrl) {
      if (activeSlide.bannerId != null) {
        api.post(endpoints.bannerClick(activeSlide.bannerId)).catch(() => {});
      }
      window.open(activeSlide.targetUrl, '_blank', 'noopener,noreferrer');
    } else {
      onExplore();
    }
  };

  return (
    <section
      aria-roledescription="carousel"
      aria-label={activeSlide?.source === 'banner' ? 'Sponsored offers' : 'Featured offers'}
      className="relative overflow-hidden mb-5 rounded-xl h-[200px] sm:h-[360px] bg-[#202124]"
    >
      <AnimatePresence mode="wait">
        <motion.div
          key={activeMediaUrl}
          className="absolute inset-0"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.3 }}
        >
          {activeMediaType === 'video' ? (
            <video
              ref={videoRef}
              src={activeMediaUrl}
              className="absolute inset-0 w-full h-full object-cover"
              autoPlay
              // A single video banner loops forever (nothing to advance to);
              // with multiple slides it plays through once and onEnded below
              // moves to the next slide instead of restarting in place.
              loop={slides.length <= 1}
              muted={muted}
              playsInline
              onEnded={() => { if (slides.length > 1) setCurrent((c) => (c + 1) % slides.length); }}
            />
          ) : (
            <img
              src={activeMediaUrl}
              alt=""
              className="absolute inset-0 w-full h-full object-cover"
            />
          )}
        </motion.div>
      </AnimatePresence>

      {/* Scrim for legible text */}
      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-black/5" />
      <div className="absolute inset-0 bg-gradient-to-r from-black/50 via-transparent to-transparent" />

      {activeSlide && (
        <span className="absolute top-3 left-3 sm:top-4 sm:left-4 z-20 inline-flex items-center h-6 px-2.5 rounded-md bg-white/90 text-[#1F1F1F] text-xs font-medium">
          {activeSlide.source === 'banner' ? 'Sponsored' : 'Featured'}
        </span>
      )}

      {activeMediaType === 'video' && (
        <button
          type="button"
          onClick={() => setMuted((m) => !m)}
          aria-label={muted ? 'Unmute video' : 'Mute video'}
          className="absolute top-2 right-2 sm:top-3 sm:right-3 z-20 w-10 h-10 flex items-center justify-center rounded-full bg-black/45 text-white hover:bg-black/60 transition-colors"
        >
          {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
        </button>
      )}

      <div className="absolute inset-0 flex flex-col justify-end p-4 sm:p-8 z-10">
        <AnimatePresence mode="wait">
          <motion.div
            key={current}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
          >
            {activeSlide?.businessName && (
              <div className="flex items-center gap-2 mb-1.5 sm:mb-2">
                <div className="w-6 h-6 rounded-full bg-white/20 flex items-center justify-center text-white text-[11px] font-medium overflow-hidden">
                  {activeSlide.vendorLogo
                    ? <img src={activeSlide.vendorLogo} alt="" className="w-full h-full object-cover" />
                    : activeSlide.businessName[0]}
                </div>
                <span className="text-white/90 text-xs sm:text-sm">{activeSlide.businessName}</span>
                {activeSlide.city && (
                  <span className="flex items-center gap-0.5 text-white/70 text-xs sm:text-sm">
                    <MapPin size={12} /> {activeSlide.city}
                  </span>
                )}
              </div>
            )}

            <h2 className="text-lg sm:text-[2rem] sm:leading-10 font-normal text-white leading-tight mb-1 sm:mb-2 line-clamp-2">
              {activeSlide ? activeSlide.title : "Discover today's best offers near you"}
            </h2>

            <p className="text-white/80 text-xs sm:text-base mb-3 sm:mb-5 max-w-xl line-clamp-1 sm:line-clamp-2">
              {activeSlide?.tagline ?? 'All the deals from shops around you — in one place.'}
            </p>

            <button
              type="button"
              onClick={handleCta}
              className="inline-flex items-center gap-1.5 h-9 sm:h-10 px-4 sm:px-6 rounded-full bg-white text-[#1F1F1F] text-sm font-medium hover:bg-[#F1F3F4] transition-colors w-fit"
            >
              {activeSlide?.source === 'banner' && activeSlide.targetUrl ? (
                <>Visit now <ArrowUpRight size={16} /></>
              ) : (
                <><Search size={16} /> Explore offers</>
              )}
            </button>
          </motion.div>
        </AnimatePresence>

        {slides.length > 1 && (
          <div className="absolute right-3 bottom-3 sm:right-6 sm:bottom-6 flex items-center gap-2">
            <button type="button" onClick={prev} aria-label="Previous slide"
              className="w-8 h-8 flex items-center justify-center rounded-full bg-black/45 hover:bg-black/60 text-white transition-colors">
              <ChevronLeft size={18} />
            </button>
            <div className="flex gap-1.5">
              {slides.map((s, i) => (
                <button
                  key={s.key}
                  type="button"
                  aria-label={`Slide ${i + 1} of ${slides.length}`}
                  aria-current={i === current ? 'true' : undefined}
                  onClick={() => { if (timerRef.current) clearInterval(timerRef.current); setCurrent(i); }}
                  className={`h-2 rounded-full transition-all ${i === current ? 'w-5 bg-white' : 'w-2 bg-white/50 hover:bg-white/70'}`}
                />
              ))}
            </div>
            <button type="button" onClick={next} aria-label="Next slide"
              className="w-8 h-8 flex items-center justify-center rounded-full bg-black/45 hover:bg-black/60 text-white transition-colors">
              <ChevronRight size={18} />
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
