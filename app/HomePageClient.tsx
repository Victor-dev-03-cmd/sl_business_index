"use client";
import "./home-mobile.css";
import "./home-native.css";
import MobileHomeExperience from "./MobileHomeExperience";

import React, { useState, useRef, useEffect, useCallback } from "react";
import { getBusinessDisplayAddress } from "@/lib/businessAddress";
import Link from "next/link";
import SmartPrefetchLink from "./components/SmartPrefetchLink";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";
import { useQuery } from "@tanstack/react-query";
import {publicCategoryQuery} from "@/lib/discovery/category-query";
import {
  ChevronLeft,
  ChevronRight,
  Building2,
  Star,
  Tags,
  Navigation,
  Search,
  MapPin,
  LayoutGrid,
  ArrowUpRight,
  ArrowRight,
} from "lucide-react";
import CategoryIcon from "./components/CategoryIcon";
import BrandIcon from "./components/BrandIcon";
import { Skeleton } from "@/components/ui/skeleton";
import dynamic from "next/dynamic";
import VerifiedBadge from "./components/VerifiedBadge";
import DeferredTestimonials from "./components/DeferredTestimonials";
import { toast } from "sonner";
import { locationError, requestPreciseLocation } from "@/lib/location/precise-geolocation";
import HeroDiscoveryGraphic from "./components/HeroDiscoveryGraphic";

// Server-render the visible search form: client-only 64px placeholder shifted
// the entire hero after hydration (a major mobile CLS source).
const HeroSearch = dynamic(() => import("./components/HeroSearch"), {
  loading: () => <div aria-hidden="true" className="min-h-[190px] w-full rounded-[14px] bg-white/10 sm:min-h-[72px]" />,
});

const EMPTY_ARRAY: any[] = [];

type FeaturedBusiness = {
  id: string;
  name: string;
  slug?: string | null;
  category?: string | null;
  address?: string | null;
  detailed_address?: string | null;
  city?: string | null;
  image_url?: string | null;
  logo_url?: string | null;
  rating?: number | null;
  is_verified?: boolean | null;
  can_show_badge?: boolean | null;
};

// Avoid re-rendering all portrait cards on every scroll-control update.
// Use lightweight SVGs rather than dozens of asynchronous icon web components
// inside the carousel. Navbar/category Iconsax styling is unchanged.
const FeaturedListingCard = React.memo(function FeaturedListingCard({
  business,
}: { business: FeaturedBusiness }) {
  return (
                <SmartPrefetchLink
                  href={`/business/${business.slug || business.id}`}
                  aria-label={`View ${business.name} business profile`}
                  className="slbi-home-featured-card group relative block aspect-[9/16] [content-visibility:auto] [contain-intrinsic-size:237px_422px] w-[178px] shrink-0 snap-start overflow-hidden rounded-[22px] border border-[#E0EADB] bg-[#1B3430] shadow-[0_3px_12px_rgba(15,40,67,0.07)] transition-colors duration-150 hover:border-[#75AB8D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 focus-visible:ring-offset-2 sm:w-[207px] lg:w-[229px] xl:w-[237px]"
                >
                  {/* 9:16 visual works with landscape photos as well as portrait images. */}
                  <div className="absolute inset-0 overflow-hidden">
                    {business.image_url ? (
                      <Image
                        src={business.image_url}
                        alt={business.name}
                        fill
                        loading="lazy"
                        quality={55}
                        decoding="async"
                        sizes="(max-width: 639px) 310px, (max-width: 1024px) 207px, 237px"
                        className="object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#26483B] via-[#1B3430] to-[#152C25]">
                        {business.logo_url ? (
                          <div className="relative flex h-28 w-28 items-center justify-center overflow-hidden rounded-[24px] border border-white/15 bg-white/95 p-4 shadow-xl">
                            <Image src={business.logo_url} alt={business.name} fill loading="lazy" quality={55} sizes="112px" className="object-contain p-4" />
                          </div>
                        ) : (
                          <Building2 size={55} strokeWidth={1.6} className="text-[#F0D9AC]" />
                        )}
                      </div>
                    )}
                  </div>

                  {/* Contrast stays legible without requiring hover or animation. */}
                  <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0D211B] via-[#0D211B]/65 via-[39%] to-transparent" />

                  <div className="absolute inset-x-0 top-0 z-10 flex flex-wrap items-start justify-between gap-1.5 p-3 sm:p-4">
                    {business.is_verified && business.can_show_badge ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-white/20 bg-[#F0F2E9]/95 px-2.5 py-1 text-[10px] font-bold text-[#26483B] shadow-sm">
                        <VerifiedBadge size={12} /> Verified
                      </span>
                    ) : (
                      <span className="inline-flex items-center rounded-full border border-white/30 bg-black/25 px-2.5 py-1 text-[10px] font-semibold text-white">
                        Featured
                      </span>
                    )}
                    {typeof business.rating === "number" && business.rating > 0 && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-white/25 bg-black/35 px-2.5 py-1 text-[10px] font-semibold text-white">
                        <Star size={12} className="fill-[#FCD34D] text-[#FCD34D]" />
                        {business.rating.toFixed(1)}
                      </span>
                    )}
                  </div>

                  <div className="absolute inset-x-0 bottom-0 z-10 p-3.5 text-white sm:p-5">
                    <span className="mb-2 inline-block max-w-full truncate rounded-full border border-white/20 bg-white/15 px-2.5 py-1 text-[10px] font-semibold text-[#F0F2E9]">
                      {business.category || "Local business"}
                    </span>
                    <h3 className="line-clamp-2 text-[17px] font-semibold leading-[1.25] tracking-[-0.035em] drop-shadow-sm sm:text-[20px]">
                      {business.name}
                    </h3>
                    <p className="mt-2 flex min-w-0 items-center gap-1.5 text-[11px] font-medium text-[#E0EADB]">
                      <MapPin size={13} className="shrink-0" />
                      <span className="line-clamp-2 break-words">{getBusinessDisplayAddress(business)}</span>
                    </p>
                    <div className="mt-4 flex items-center justify-between border-t border-white/20 pt-3 text-[11px] font-semibold text-white/90">
                      <span>View business</span>
                      <span className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/25 bg-white/15 transition-colors group-hover:bg-white group-hover:text-[#1B3430]">
                        <ArrowUpRight size={17} />
                      </span>
                    </div>
                  </div>
                </SmartPrefetchLink>
  );
});

export default function HomePageClient() {
  const router = useRouter();

  // On phones the desktop hero, category grid and carousel are CSS-hidden, yet
  // their React trees, Iconsax observers and a second HeroSearch were still
  // mounted. Hydrate the same SSR tree first, then remove those hidden trees
  // on small screens; desktop SSR and SEO markup stay exactly as before.
  const [renderDesktopSections,setRenderDesktopSections]=useState(true);
  const [renderMobileSections,setRenderMobileSections]=useState(true);
  useEffect(()=>{
    const media=window.matchMedia('(min-width: 640px)');
    const update=()=>{setRenderDesktopSections(media.matches);setRenderMobileSections(!media.matches);};
    update();
    media.addEventListener?.('change',update);
    return()=>media.removeEventListener?.('change',update);
  },[]);

  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [isFetchingLocation, setIsFetchingLocation] = useState(false);
  const [locationNotice, setLocationNotice] = useState("");
  const locationController = useRef<AbortController | null>(null);
  useEffect(() => () => { locationController.current?.abort(); }, []);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);
  const [showAllCategories, setShowAllCategories] = useState(false);
  const featuredScrollRef = useRef<HTMLDivElement>(null);
  const featuredFrameRef = useRef<number | null>(null);
  const [canFeaturedScrollLeft, setCanFeaturedScrollLeft] = useState(false);
  const [canFeaturedScrollRight, setCanFeaturedScrollRight] = useState(false);

  const { data: categorySnapshot, isLoading: categoriesLoading } = useQuery(publicCategoryQuery);
  const categories = categorySnapshot?.rows ?? EMPTY_ARRAY;

  const {
    data: featuredBusinesses = EMPTY_ARRAY,
    isLoading: featuredLoading,
    error: featuredError,
  } = useQuery({
    queryKey: ["featured-businesses-home"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("featured_listings")
        .select(
          `
          business_id,
          businesses (
            id, slug, name, category, address, detailed_address, city, image_url, logo_url, rating, is_verified, status, can_show_badge
          )
        `,
        )
        .order("order_index", { ascending: true })
        .limit(18);

      if (error) {
        console.error("Featured listings fetch error:", error);
        throw error;
      }

      return (data as any[])
        .map((item) => item.businesses)
        .filter((b) => b && b.status === "approved") as any[];
    },
    staleTime: 15000,
    refetchOnWindowFocus: true,
    refetchInterval: 30000,
  });

  // Browse Categories uses manual navigation only: no perpetual animation loop.
  const updateScrollControls = useCallback(() => {
    const container = scrollContainerRef.current;
    if (!container) return;
    setCanScrollLeft(container.scrollLeft > 8);
    setCanScrollRight(container.scrollLeft + container.clientWidth < container.scrollWidth - 8);
  }, []);

  useEffect(() => {
    if(!renderDesktopSections)return;
    const container = scrollContainerRef.current;
    if (!container) return;
    updateScrollControls();
    const observer = typeof ResizeObserver !== "undefined"
      ? new ResizeObserver(updateScrollControls)
      : null;
    observer?.observe(container);
    window.addEventListener("resize", updateScrollControls);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", updateScrollControls);
    };
  }, [renderDesktopSections, categoriesLoading, categories.length, updateScrollControls]);

  const scroll = (direction: "left" | "right") => {
    const container = scrollContainerRef.current;
    if (!container) return;
    const distance = Math.max(230, Math.round(container.clientWidth * 0.75));
    container.scrollBy({
      left: direction === "left" ? -distance : distance,
      behavior: "smooth",
    });
  };

  // Scroll and ResizeObserver events can arrive many times in a frame.
  // Measure horizontal scroll bounds at most once per animation frame and
  // avoid redundant React state updates while the user scrolls the page.
  const updateFeaturedScrollControls = useCallback(() => {
    if (featuredFrameRef.current !== null) return;
    featuredFrameRef.current = window.requestAnimationFrame(() => {
      featuredFrameRef.current = null;
      const container = featuredScrollRef.current;
      if (!container) return;
      const nextLeft = container.scrollLeft > 8;
      const nextRight = container.scrollLeft + container.clientWidth < container.scrollWidth - 8;
      setCanFeaturedScrollLeft(previous => previous === nextLeft ? previous : nextLeft);
      setCanFeaturedScrollRight(previous => previous === nextRight ? previous : nextRight);
    });
  }, []);

  useEffect(() => {
    if(!renderDesktopSections)return;
    const container = featuredScrollRef.current;
    if (!container) return;
    updateFeaturedScrollControls();
    const observer = typeof ResizeObserver !== "undefined"
      ? new ResizeObserver(updateFeaturedScrollControls)
      : null;
    observer?.observe(container);
    window.addEventListener("resize", updateFeaturedScrollControls, { passive: true });
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", updateFeaturedScrollControls);
      if (featuredFrameRef.current !== null) {
        cancelAnimationFrame(featuredFrameRef.current);
        featuredFrameRef.current = null;
      }
    };
  }, [renderDesktopSections, featuredLoading, featuredBusinesses.length, updateFeaturedScrollControls]);

  const scrollFeatured = (direction: "left" | "right") => {
    const container = featuredScrollRef.current;
    if (!container) return;
    const distance = Math.max(194, Math.round(container.clientWidth * 0.75));
    container.scrollBy({
      left: direction === "left" ? -distance : distance,
      behavior: "smooth",
    });
  };

  const handleUseCurrentLocation = (autoSearch: boolean = false, nextSearch?: URLSearchParams) => {
    // GPS is optional for SEARCH, never a prerequisite for reaching results.
    // Start high-accuracy permission request on the user gesture; bound the wait.
    locationController.current?.abort();
    const controller = new AbortController();
    locationController.current = controller;
    let navigated = false;
    let searchDeadline: ReturnType<typeof setTimeout> | null = null;
    setIsFetchingLocation(true);
    setLocationNotice("");

    const openResults = (coords?: { lat: number; lng: number }) => {
      if (!autoSearch || navigated || locationController.current !== controller) return;
      navigated = true;
      const params = new URLSearchParams(nextSearch?.toString());
      if (coords) {
        params.set("lat", coords.lat.toString());
        params.set("lng", coords.lng.toString());
        params.set("radius", params.get("radius") || "5000");
        params.set("source", "gps");
        params.delete("locationStatus");
      } else {
        // No IP-derived origin, no guessed town and no misleading GPS radius.
        // Nearby already supports an island-wide keyword search without coords.
        params.delete("lat");
        params.delete("lng");
        params.delete("radius");
        params.delete("source");
        params.set("locationStatus", "gps-unavailable");
      }
      window.dispatchEvent(new Event("slbi:navigation-start"));
      router.push("/nearby?" + params.toString());
    };

    if (autoSearch) {
      // Some desktop/mobile geolocation providers never call either callback.
      // The search must still navigate, even when the browser stalls.
      searchDeadline = setTimeout(() => {
        if (locationController.current !== controller) return;
        openResults();
        controller.abort();
      }, 7000);
    }
    void requestPreciseLocation({
      signal: controller.signal,
      initialTimeoutMs: autoSearch ? 4800 : undefined,
      refinementTimeoutMs: autoSearch ? 1700 : undefined,
    })
      .then(fix => {
        if (locationController.current !== controller || controller.signal.aborted) return;
        const coords = { lat: fix.lat, lng: fix.lng };
        setUserCoords(coords);
        openResults(coords);
      })
      .catch(error => {
        if (locationController.current !== controller || controller.signal.aborted) return;
        if (autoSearch) {
          // Denied, coarse-only, unavailable or timed-out GPS must never strand
          // a customer's keyword/category query on the Home page.
          openResults();
          return;
        }
        const message = locationError(error).message;
        setLocationNotice(message);
        toast.error(message, { duration: 8000 });
      })
      .finally(() => {
        if (searchDeadline !== null) clearTimeout(searchDeadline);
        if (locationController.current === controller) {
          locationController.current = null;
          setIsFetchingLocation(false);
        }
      });
  };

  const handleCategoryClick = (categoryName: string) => {
    const params = new URLSearchParams({q: categoryName});
    // Category taps follow exactly the same fresh-GPS route as Hero Search.
    handleUseCurrentLocation(true, params);
  };

  // The database has only 16 parent groups, while important Food & Dining,
  // Health & Medical and Shopping & Retail entries are children. Include those
  // explicitly on the homepage without altering the category table or full directory.
  const featuredCategories = React.useMemo(() => {
    const spotlightNames = [
      "food & dining",
      "health & medical",
      "shopping & retail",
      "hotels & restaurants",
      "educational institutes & services",
    ];
    const broadPriorities = [
      /\bfood\b/i,
      /\b(health(?:care)?|medical|hospital|clinic|doctor|pharmacy)\b/i,
      /\b(restaurant|dining|cafe|catering)\b/i,
      /\b(shopping|retail|grocery|supermarket)\b/i,
      /\b(education|educational|school|tuition|academy|training)\b/i,
      /\b(travel|tourism|hotel|accommodation)\b/i,
      /\b(transport|vehicle|automotive|logistics)\b/i,
      /\b(professional|finance|insurance|banking)\b/i,
      /\b(construction|industrial|engineering)\b/i,
    ];
    const normalizedName = (name: string) => name.trim().toLowerCase();
    const rank = (category: { name: string }) => {
      const featuredIndex = spotlightNames.indexOf(normalizedName(category.name));
      if (featuredIndex >= 0) return featuredIndex;
      const broadIndex = broadPriorities.findIndex(pattern => pattern.test(category.name));
      return spotlightNames.length + (broadIndex === -1 ? broadPriorities.length : broadIndex);
    };
    return [...categories]
      .filter(category => category.parent_id == null || spotlightNames.includes(normalizedName(category.name)))
      .sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name))
      .slice(0, 24);
  }, [categories]);

  return (
    <div className="slbi-home-root min-h-[100dvh] bg-white font-normal">
      {/* Mobile-only presentation, sharing the original data and callbacks. */}
      {renderMobileSections&&<MobileHomeExperience
        categories={categories}
        featuredBusinesses={featuredBusinesses}
        categoriesLoading={categoriesLoading}
        featuredLoading={featuredLoading}
        featuredError={featuredError}
        userCoords={userCoords}
        isFetchingLocation={isFetchingLocation}
        handleUseCurrentLocation={handleUseCurrentLocation}
        handleCategoryClick={handleCategoryClick}
        locationNotice={locationNotice}
      />}

      {renderDesktopSections&&<>
      {/* --- PHASE 3: Split editorial hero with accessible SVG product motion --- */}
      <section
        aria-labelledby="homepage-hero-title"
        className="slbi-home-hero relative isolate hidden bg-[#1B3430] text-white sm:block"
      >
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute inset-0">
            <div className="absolute -left-56 top-0 h-[750px] w-[750px] rounded-full bg-[radial-gradient(circle,rgba(38,72,59,0.24)_0%,transparent_72%)]" />
            <div className="absolute -right-28 top-12 h-[740px] w-[740px] rounded-full bg-[radial-gradient(circle,rgba(54,120,94,0.20)_0%,transparent_72%)]" />
          </div>
          <div className="absolute inset-0 opacity-[0.16]" style={{ backgroundImage: "radial-gradient(rgba(234,194,133,0.22) 0.8px,transparent 0.8px)", backgroundSize: "32px 32px" }} />
          <div className="absolute bottom-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-[#E7C58E]/40 to-transparent" />
        </div>

        <div aria-hidden="true" className="slbi-home-mobile-map md:hidden">
          <Image src="/sri-lanka-gold-outline.svg" width={240} height={425}
            alt="" unoptimized className="h-auto w-full"/>
        </div>
        <div className="slbi-home-hero-grid relative mx-auto grid min-h-[540px] max-w-[1500px] items-center gap-7 px-5 pb-12 pt-14 sm:px-8 sm:pb-14 sm:pt-16 lg:min-h-[620px] lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:gap-6 lg:px-12 lg:pb-14 lg:pt-14 xl:gap-10 xl:px-16">
          <div
            className="relative z-30 min-w-0 max-w-[790px] text-left"
          >
            <div
              className="slbi-home-hero-badge mb-5 inline-flex max-w-full items-center gap-2.5 rounded-full border border-white/15 bg-white/[0.05] px-4 py-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#F0D9AC] sm:text-[11px]"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-300 shadow-[0_0_14px_rgba(231,197,142,0.65)]" />
              Discover Sri Lanka, differently
            </div>

            <h1
              id="homepage-hero-title"
              className="slbi-home-hero-title text-balance text-[clamp(3.3rem,5.4vw,6.35rem)] font-medium leading-[1.055] tracking-[-0.065em] text-white"
            >
              Discover <span className="bg-gradient-to-r from-[#F8F7F2] via-[#F0D9AC] to-[#E7C58E] bg-clip-text text-transparent">better.</span>
              <br />
              Grow together.
            </h1>

            <p
              className="slbi-home-hero-description mt-5 max-w-[600px] text-pretty text-[15px] leading-[1.65] text-[#CADDCB] sm:text-[17px]"
            >
              <span className="sm:hidden">Discover businesses, services, and people worth knowing in Sri Lanka.</span>
              <span className="hidden sm:inline">Discover businesses, services and people worth knowing. Your connection to opportunities across Sri Lanka starts here.</span>
            </p>

            {/* Unified search experience: one surface, clear primary and secondary actions. */}
            <div
              className="slbi-home-search-wrap relative z-40 mt-6 w-full max-w-[680px]"
            >
              <div className="slbi-home-search-surface rounded-[22px] border border-white/[0.18] bg-white/[0.075] p-2.5 shadow-[0_22px_70px_rgba(0,0,0,0.23)] sm:p-3">
                <div className="mb-2 flex items-center justify-between gap-3 px-2 sm:mb-3">
                  <span className="text-[10px] font-bold uppercase tracking-[0.17em] text-[#CADDCB]">
                    What are you looking for?
                  </span>
                  <span className="hidden items-center gap-1.5 text-[11px] font-medium text-[#94BAA0] sm:inline-flex">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-300" />
                    Search across Sri Lanka
                  </span>
                </div>
                <HeroSearch
                  categories={categories}
                  featuredBusinesses={featuredBusinesses}
                  userCoords={userCoords}
                  isFetchingLocation={isFetchingLocation}
                  handleUseCurrentLocation={handleUseCurrentLocation}
                />
                <div className="slbi-home-search-actions mt-2.5 flex flex-col items-start gap-2 border-t border-white/10 px-0.5 pt-2.5 sm:mt-3 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3 sm:pt-3">
                  <button
                    type="button"
                    onClick={() => handleUseCurrentLocation(true)}
                    disabled={isFetchingLocation}
                    className="group inline-flex min-h-10 items-center justify-center gap-2 rounded-[11px] border border-[#E7C58E]/25 bg-[#F0F2E9]/[0.10] px-3.5 text-[12px] font-semibold text-[#F0F2E9] transition-all duration-200 hover:border-[#E7C58E]/50 hover:bg-[#F0F2E9]/[0.18] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300 disabled:cursor-wait disabled:opacity-60 sm:px-4 sm:text-[13px]"
                  >
                    <BrandIcon name="location" size={17} color="#F0D9AC" />
                    {isFetchingLocation ? "Finding location…" : "Explore near me"}
                  </button>
                  <Link
                    href="/category"
                    className="group inline-flex min-h-10 items-center justify-center gap-2 rounded-[11px] border border-white/[0.12] bg-white/[0.035] px-3.5 text-[12px] font-semibold text-[#E0EADB] transition-all duration-200 hover:border-white/30 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300 sm:px-4 sm:text-[13px]"
                  >
                    <BrandIcon name="category-2" size={17} color="#CADDCB" />
                    Browse categories
                    <ChevronRight size={15} className="text-[#CADDCB] transition-transform group-hover:translate-x-0.5" />
                  </Link>
                </div>
              </div>
              {locationNotice && <p role="alert" className="mt-3 text-[12px] leading-5 text-[#FFE0BB]">{locationNotice}</p>}
              <p className="slbi-home-search-hint mt-3 pl-1 text-[12px] text-[#94BAA0] sm:text-[13px]">
                Try “Restaurants in Colombo” or “Electrician in Jaffna”
              </p>
            </div>

            <p className="mt-5 hidden text-[12px] font-medium tracking-wide text-[#75AB8D] sm:block">
              Built for discovery. Designed for connection.
            </p>
          </div>

          {/* Lightweight cartographic SVG; no heavy looping animations or filters. */}
          <div className="hidden lg:block"><HeroDiscoveryGraphic /></div>
        </div>
      </section>

      {/* --- BROWSE CATEGORIES: editorial, accessible, and lightweight --- */}
      <section
        aria-labelledby="browse-categories-heading"
        className="slbi-home-categories relative isolate hidden border-b border-[#F0F2E9] bg-[#F8F7F2] py-20 sm:block sm:py-24 lg:py-28"
      >
        <div className="pointer-events-none absolute right-0 top-0 h-72 w-72 rounded-full bg-[#F0D9AC]/25 blur-[100px]" aria-hidden="true" />
        <div className="relative mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-12">
          <div className="mb-10 flex flex-col justify-between gap-8 md:mb-12 lg:flex-row lg:items-end">
            <div className="max-w-[820px]">
              <p className="mb-5 inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.18em] text-[#2B6552]">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-[10px] border border-[#E0EADB] bg-white text-[#2B6552]">
                  <LayoutGrid size={16} strokeWidth={1.8} />
                </span>
                Explore Sri Lanka
              </p>
              <h2
                id="browse-categories-heading"
                className="text-balance text-[clamp(2.75rem,5vw,5.3rem)] font-semibold leading-[1.08] tracking-[-0.065em] text-[#1B3430]"
              >
                Browse categories<span className="text-[#4A8C70]">.</span>
              </h2>
              <p className="mt-5 max-w-[620px] text-pretty text-[15px] leading-[1.8] text-stone-500 sm:text-[17px]">
                From everyday essentials to specialized expertise. Explore local
                businesses and services across Sri Lanka, all in one place.
              </p>
            </div>
            <Link
              href="/category"
              className="group inline-flex h-12 w-fit shrink-0 items-center gap-3 rounded-xl border border-[#E0EADB] bg-white px-5 text-[13px] font-semibold text-[#1B3430] shadow-[0_5px_20px_rgba(15,47,74,0.04)] transition-all duration-200 hover:-translate-y-0.5 hover:border-[#B0CFB5] hover:shadow-[0_8px_24px_rgba(15,47,74,0.1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
            >
              Explore all categories
              <ArrowUpRight size={17} className="transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
            </Link>
          </div>

          <div className="mb-5 flex items-center justify-between gap-3">
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-stone-400">
              Discover by industry
            </p>
            <div className="hidden items-center gap-2 md:flex">
              <button
                type="button"
                aria-label="Scroll categories left"
                onClick={() => scroll("left")}
                disabled={!canScrollLeft}
                className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[#E0EADB] bg-white text-[#26483B] transition-all duration-150 hover:border-[#B0CFB5] hover:bg-[#F0F2E9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 disabled:cursor-not-allowed disabled:opacity-35"
              >
                <BrandIcon name="arrow-left-2" size={19} />
              </button>
              <button
                type="button"
                aria-label="Scroll categories right"
                onClick={() => scroll("right")}
                disabled={!canScrollRight}
                className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[#E0EADB] bg-white text-[#26483B] transition-all duration-150 hover:border-[#B0CFB5] hover:bg-[#F0F2E9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 disabled:cursor-not-allowed disabled:opacity-35"
              >
                <ChevronRight size={19} strokeWidth={1.8} />
              </button>
            </div>
          </div>

          <div
            ref={scrollContainerRef}
            onScroll={updateScrollControls}
            aria-label="Browse business categories"
            className="slbi-mobile-category-grid grid grid-cols-2 gap-3 sm:gap-4 md:flex md:snap-x md:snap-mandatory md:gap-4 md:overflow-x-auto md:overscroll-x-contain md:pb-6 md:scroll-smooth md:[scrollbar-width:none] md:[&::-webkit-scrollbar]:hidden"
          >
            {categoriesLoading ? (
              Array.from({ length: 8 }, (_, i) => (
                <div
                  key={i}
                  aria-hidden="true"
                  className="flex min-h-[182px] flex-col justify-between rounded-[22px] border border-[#F0F2E9] bg-white p-5 md:h-[228px] md:w-[232px] md:shrink-0"
                >
                  <Skeleton className="h-16 w-16 rounded-2xl" />
                  <div className="space-y-3">
                    <Skeleton className="h-4 w-3/4 rounded-md" />
                    <Skeleton className="h-3 w-1/2 rounded-md" />
                  </div>
                </div>
              ))
            ) : featuredCategories.length > 0 ? (
              featuredCategories.map((cat, idx) => (
                <button
                  key={cat.id ?? idx}
                  type="button"
                  onClick={() => handleCategoryClick(cat.name)}
                  aria-label={"Browse " + cat.name}
                  className={
                    "slbi-mobile-category-tile group relative min-h-[182px] w-full flex-col justify-between overflow-hidden rounded-[22px] border border-[#E0EADB] bg-white p-4 text-left shadow-[0_3px_16px_rgba(15,40,67,0.025)] transition-[border-color,box-shadow,transform] duration-200 hover:-translate-y-1 hover:border-[#CADDCB] hover:shadow-[0_12px_30px_rgba(15,40,67,0.09)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 sm:p-5 md:h-[228px] md:w-[232px] md:shrink-0 md:snap-start " +
                    (!showAllCategories && idx >= 8 ? "hidden md:flex" : "flex")
                  }
                >
                  <div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-16 h-40 w-40 rounded-full bg-[#F0F2E9] opacity-70 transition-transform duration-300 group-hover:scale-110" />
                  <div className="relative flex w-full items-start justify-between gap-3">
                    <div className="relative flex h-[72px] w-[72px] shrink-0 items-center justify-center rounded-[19px] border border-[#E0EADB] bg-[#F0F2E9] text-[#2B6552] transition-colors group-hover:border-[#B0CFB5] group-hover:bg-[#E7F0E6] sm:h-[82px] sm:w-[82px]">
                      <CategoryIcon name={cat.icon} categoryName={cat.name} size={42} />
                    </div>
                    <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#F0F2E9] bg-white text-[#75AB8D] transition-colors duration-200 group-hover:border-[#CADDCB] group-hover:bg-[#F0F2E9] group-hover:text-[#26483B]">
                      <ArrowUpRight size={16} strokeWidth={1.7} />
                    </span>
                  </div>
                  <div className="relative mt-6 w-full">
                    <span className="mb-2 block text-[10px] font-semibold tracking-[0.1em] text-[#75AB8D]">
                      {String(idx + 1).padStart(2, "0")}
                    </span>
                    <h3 className="line-clamp-2 text-[14px] font-semibold leading-[1.4] tracking-[-0.025em] text-[#1B3430] transition-colors group-hover:text-[#2B6552] sm:text-[17px]">
                      {cat.name}
                    </h3>
                  </div>
                </button>
              ))
            ) : (
              <div className="col-span-2 flex w-full flex-col items-center justify-center rounded-2xl border border-dashed border-[#E0EADB] bg-white px-6 py-14 text-center text-stone-500">
                <LayoutGrid size={26} className="mb-3 text-[#75AB8D]" />
                <p className="text-sm font-semibold">No categories available right now.</p>
                <Link href="/nearby" className="mt-3 text-xs font-semibold text-[#2B6552] hover:underline">
                  Explore businesses instead
                </Link>
              </div>
            )}
          </div>

          {!categoriesLoading && featuredCategories.length > 8 && (
            <button
              type="button"
              onClick={() => setShowAllCategories(value => !value)}
              className="mx-auto mt-5 inline-flex min-h-11 items-center gap-2 rounded-xl border border-[#E0EADB] bg-white px-5 text-[13px] font-semibold text-[#26483B] transition-colors hover:bg-[#F0F2E9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 md:hidden"
            >
              {showAllCategories ? "Show fewer categories" : "Show more categories"}
              <ChevronRight size={16} className={showAllCategories ? "-rotate-90" : "rotate-90"} />
            </button>
          )}

          <div className="mt-9 flex flex-col justify-between gap-4 border-t border-[#E0EADB] pt-6 sm:flex-row sm:items-center">
            <p className="flex items-center gap-2 text-[13px] text-stone-500">
              <MapPin size={16} className="shrink-0 text-[#4A8C70]" />
              Discover businesses wherever you are in Sri Lanka.
            </p>
            <Link
              href="/nearby"
              className="group inline-flex w-fit items-center gap-2 text-[13px] font-semibold text-[#26483B] transition-colors hover:text-[#1B3430] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
            >
              Find businesses near you
              <ArrowRight size={16} className="transition-transform duration-150 group-hover:translate-x-1" />
            </Link>
          </div>
        </div>
      </section>

      {/* --- FEATURED LISTINGS: premium portrait business showcase --- */}
      <section
        aria-labelledby="featured-listings-title"
        className="slbi-home-featured relative isolate hidden overflow-hidden border-b border-[#F0F2E9] bg-white py-20 sm:block sm:py-24 lg:py-28"
      >
        <div className="pointer-events-none absolute -left-48 top-0 h-[500px] w-[500px] rounded-full bg-[radial-gradient(circle,rgba(224,234,219,0.32)_0%,transparent_72%)]" aria-hidden="true" />
        <div className="relative mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-12">
          <div className="mb-9 flex flex-col justify-between gap-7 sm:mb-11 lg:flex-row lg:items-end">
            <div className="max-w-[780px]">
              <p className="mb-5 inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.18em] text-[#2B6552]">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-[10px] border border-[#E0EADB] bg-[#F8F7F2] text-[#2B6552]">
                  <BrandIcon name="star-1" size={18} variant="bulk" />
                </span>
                The spotlight
              </p>
              <h2
                id="featured-listings-title"
                className="text-balance text-[clamp(2.7rem,5vw,5.2rem)] font-semibold leading-[1.08] tracking-[-0.065em] text-[#1B3430]"
              >
                Featured listings<span className="text-[#4A8C70]">.</span>
              </h2>
              <p className="mt-5 max-w-[620px] text-pretty text-[15px] leading-[1.8] text-stone-500 sm:text-[17px]">
                Discover businesses and services across Sri Lanka,
                presented in a fresh perspective.
              </p>
            </div>
            <Link
              href="/nearby"
              className="group inline-flex h-12 w-fit shrink-0 items-center gap-3 rounded-xl border border-[#E0EADB] bg-[#F8F7F2] px-5 text-[13px] font-semibold text-[#1B3430] transition-all duration-200 hover:-translate-y-0.5 hover:border-[#B0CFB5] hover:bg-white hover:shadow-[0_8px_22px_rgba(15,47,74,0.08)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
            >
              Explore businesses
              <ArrowUpRight size={17} className="transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
            </Link>
          </div>

          <div className="mb-5 flex items-center justify-between gap-3">
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-stone-400">
              Discover a business worth knowing
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => scrollFeatured("left")}
                disabled={!canFeaturedScrollLeft}
                aria-label="Scroll featured listings left"
                aria-controls="featured-listings-carousel"
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#E0EADB] bg-white text-[#26483B] transition-colors hover:border-[#B0CFB5] hover:bg-[#F8F7F2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 disabled:cursor-not-allowed disabled:opacity-35 sm:h-11 sm:w-11"
              >
                <ChevronLeft size={19} strokeWidth={1.8} />
              </button>
              <button
                type="button"
                onClick={() => scrollFeatured("right")}
                disabled={!canFeaturedScrollRight}
                aria-label="Scroll featured listings right"
                aria-controls="featured-listings-carousel"
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#E0EADB] bg-white text-[#26483B] transition-colors hover:border-[#B0CFB5] hover:bg-[#F8F7F2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 disabled:cursor-not-allowed disabled:opacity-35 sm:h-11 sm:w-11"
              >
                <BrandIcon name="arrow-right-3" size={19} />
              </button>
            </div>
          </div>

          <div
            id="featured-listings-carousel"
            ref={featuredScrollRef}
            onScroll={updateFeaturedScrollControls}
            aria-label="Featured Sri Lankan business listings"
            className="slbi-home-featured-carousel flex gap-3 overflow-x-auto overscroll-x-contain pb-6 pr-2 snap-x snap-proximity [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:gap-4 lg:gap-5"
          >
            {featuredLoading ? (
              Array.from({ length: 6 }, (_, i) => (
                <div
                  key={i}
                  aria-hidden="true"
                  className="relative aspect-[9/16] w-[178px] shrink-0 snap-start overflow-hidden rounded-[22px] bg-stone-100 sm:w-[207px] lg:w-[229px]"
                >
                  <Skeleton className="absolute inset-0 h-full w-full rounded-none" />
                  <div className="absolute bottom-0 left-0 right-0 space-y-3 p-5">
                    <Skeleton className="h-4 w-4/5 bg-stone-200" />
                    <Skeleton className="h-3 w-1/2 bg-stone-200" />
                  </div>
                </div>
              ))
            ) : featuredError ? (
              <div className="flex min-h-[250px] w-full flex-col items-center justify-center rounded-[22px] border border-rose-100 bg-rose-50/40 px-6 text-center">
                <p className="text-sm font-semibold text-stone-800">Featured listings are unavailable right now.</p>
                <p className="mt-2 text-xs text-stone-500">Please refresh the page or try again shortly.</p>
              </div>
            ) : featuredBusinesses.length > 0 ? (
              featuredBusinesses.map((business) => (
                <FeaturedListingCard key={business.id} business={business} />
              ))
            ) : (
              <div className="flex min-h-[270px] w-full flex-col items-center justify-center rounded-[22px] border border-dashed border-[#E0EADB] bg-[#F8F7F2] px-6 text-center">
                <Building2 size={30} className="text-[#75AB8D]" />
                <h3 className="mt-4 text-base font-semibold text-[#1B3430]">No featured businesses yet</h3>
                <p className="mt-2 max-w-sm text-sm text-stone-500">
                  Browse businesses across Sri Lanka while new listings are being added.
                </p>
                <Link href="/nearby" className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-[#26483B] hover:underline">
                  Explore businesses <ArrowRight size={16} />
                </Link>
              </div>
            )}
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-[#F0F2E9] pt-6">
            <p className="text-[12px] text-stone-500">
              Swipe or use the arrows to explore featured businesses.
            </p>
            <Link href="/nearby" className="inline-flex items-center gap-2 text-[12px] font-semibold text-[#26483B] hover:text-[#1B3430]">
              Explore nearby listings <ArrowRight size={15} />
            </Link>
          </div>
        </div>
      </section>


      </>}

      {/* --- HOW DISCOVERY WORKS --- */}
      <section aria-labelledby="discovery-process-heading" className="relative bg-[#F8F7F2] py-20 sm:py-24 lg:py-28">
        <div className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-12">
          <div className="flex flex-col justify-between gap-8 lg:flex-row lg:items-end">
            <div className="max-w-[790px]">
              <p className="mb-5 flex items-center gap-3 text-[11px] font-bold uppercase tracking-[0.17em] text-[#2B6552]">
                <span className="h-px w-9 bg-[#4A8C70]" />
                A simpler way to discover
              </p>
              <h2 id="discovery-process-heading" className="text-balance text-[clamp(2.65rem,5vw,5.1rem)] font-semibold leading-[1.08] tracking-[-0.065em] text-[#1B3430]">
                Find more. <span className="text-[#4A8C70]">Go further.</span>
              </h2>
              <p className="mt-5 max-w-[610px] text-[15px] leading-[1.8] text-stone-500 sm:text-[17px]">
                A thoughtful way to connect with the businesses, services and local expertise you need — wherever you are in Sri Lanka.
              </p>
            </div>
            <Link href="/nearby" className="group inline-flex h-12 w-fit shrink-0 items-center gap-2.5 rounded-xl bg-[#1B3430] px-5 text-[13px] font-semibold text-white transition-colors hover:bg-[#26483B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 focus-visible:ring-offset-2">
              Start exploring <ArrowUpRight size={17} className="transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
            </Link>
          </div>

          <div className="mt-12 grid gap-4 md:grid-cols-3 lg:mt-14 lg:gap-5">
            {[
              {
                index: "01",
                title: "Choose what matters",
                description: "Search for a service, business, or category — from everyday essentials to specialist support.",
                icon: Search,
              },
              {
                index: "02",
                title: "Explore your area",
                description: "Select a town or use your location to discover relevant listings on the map.",
                icon: MapPin,
              },
              {
                index: "03",
                title: "Make a connection",
                description: "Open a business profile, review its available details and reach out with confidence.",
                icon: Navigation,
              },
            ].map((step) => {
              const Icon = step.icon;
              return (
                <div key={step.index} className="group relative flex min-h-[300px] flex-col overflow-hidden rounded-[26px] border border-[#E0EADB] bg-white p-7 shadow-[0_8px_24px_rgba(13,45,75,0.025)] transition-[border-color,box-shadow,transform] duration-200 hover:-translate-y-1 hover:border-[#CADDCB] hover:shadow-[0_16px_36px_rgba(13,45,75,0.08)] sm:p-8">
                  <div aria-hidden="true" className="pointer-events-none absolute -right-14 -top-16 h-44 w-44 rounded-full bg-[#F0F2E9] opacity-60" />
                  <div className="relative flex items-start justify-between">
                    <span className="inline-flex h-14 w-14 items-center justify-center rounded-2xl border border-[#E0EADB] bg-[#F8F7F2] text-[#2B6552]">
                      <Icon size={25} strokeWidth={1.65} />
                    </span>
                    <span className="text-[36px] font-extrabold leading-none tracking-[-0.075em] text-[#4A8C70] sm:text-[44px]">{step.index}</span>
                  </div>
                  <div className="relative mt-auto pt-12">
                    <h3 className="text-[22px] font-semibold leading-[1.25] tracking-[-0.04em] text-[#1B3430]">{step.title}</h3>
                    <p className="mt-3 max-w-[340px] text-[14px] leading-[1.75] text-stone-500">{step.description}</p>
                  </div>
                </div>
              );
            })}
          </div>
          <div className="mt-8 flex flex-wrap items-center gap-x-7 gap-y-3 text-[12px] font-medium text-[#4A8C70]">
            <span className="flex items-center gap-2"><span className="h-1.5 w-1.5 rounded-full bg-[#75AB8D]" /> Explore categories</span>
            <span className="flex items-center gap-2"><span className="h-1.5 w-1.5 rounded-full bg-[#75AB8D]" /> Discover nearby</span>
            <span className="flex items-center gap-2"><span className="h-1.5 w-1.5 rounded-full bg-[#75AB8D]" /> Connect directly</span>
          </div>
        </div>
      </section>

      {/* --- DISCOVERY CTA: static, lightweight and functional --- */}
      <section aria-labelledby="discover-nearby-title" className="border-y border-[#F0F2E9] bg-white py-18 sm:py-20">
        <div className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-12">
          <div className="relative isolate grid items-center gap-9 overflow-hidden rounded-[30px] bg-[#1B3430] px-6 py-12 sm:px-10 sm:py-14 lg:grid-cols-[1fr_0.72fr] lg:gap-16 lg:px-14 lg:py-16">
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
              <div className="absolute -left-28 -top-32 h-80 w-80 rounded-full bg-[#4A8C70]/15 blur-[85px]" />
              <div className="absolute -right-32 bottom-0 h-80 w-80 rounded-full bg-[#DCB179]/10 blur-[95px]" />
            </div>
            <div className="relative z-10">
              <p className="text-[11px] font-bold uppercase tracking-[0.19em] text-[#F0D9AC]">Explore around you</p>
              <h2 id="discover-nearby-title" className="mt-5 max-w-[650px] text-balance text-[clamp(2.4rem,4vw,4.4rem)] font-semibold leading-[1.09] tracking-[-0.06em] text-white">
                Discover more, right where you are.
              </h2>
              <p className="mt-5 max-w-[530px] text-[15px] leading-[1.8] text-[#CADDCB]">
                Search businesses, choose an area and explore local services in a few simple steps.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => handleUseCurrentLocation(true)}
                  disabled={isFetchingLocation}
                  className="inline-flex min-h-12 items-center justify-center gap-2.5 rounded-xl bg-white px-5 text-[13px] font-bold text-[#1B3430] transition-colors hover:bg-[#F0F2E9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300 disabled:cursor-wait disabled:opacity-60"
                >
                  <Navigation size={17} />
                  {isFetchingLocation ? "Finding your location…" : "Explore near me"}
                </button>
                <Link href="/category" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-white/25 px-5 text-[13px] font-semibold text-white transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300">
                  Browse categories <ArrowUpRight size={16} />
                </Link>
              </div>
            </div>
            <div className="relative z-10 flex min-h-[220px] items-center justify-center overflow-hidden rounded-[24px] border border-white/15 bg-white/[0.06] p-6 sm:min-h-[270px]">
              <div aria-hidden="true" className="absolute -left-20 -top-20 h-56 w-56 rounded-full border border-[#E7C58E]/20" />
              <div aria-hidden="true" className="absolute -right-14 -bottom-28 h-72 w-72 rounded-full border border-[#E7C58E]/20" />
              <div className="relative w-full max-w-[350px] rounded-[22px] border border-[#94BAA0]/20 bg-[#1B3430] p-5 shadow-[0_24px_55px_rgba(0,0,0,0.2)]">
                <div className="flex items-center gap-3">
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#F0D9AC]/15 text-[#F0D9AC]"><MapPin size={21} /></span>
                  <div className="min-w-0">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.13em] text-[#B0CFB5]">Local discovery</p>
                    <p className="mt-1 text-[15px] font-semibold text-white">Made for Sri Lanka</p>
                  </div>
                </div>
                <div className="mt-6 space-y-3">
                  <div className="h-2.5 w-[85%] rounded-full bg-white/15" />
                  <div className="h-2.5 w-[63%] rounded-full bg-white/10" />
                  <div className="mt-5 flex items-center justify-between gap-3 border-t border-white/15 pt-4">
                    <span className="text-xs font-medium text-[#F0D9AC]">Search · Explore · Connect</span>
                    <ArrowUpRight size={17} className="text-[#F0D9AC]" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* --- COMMON QUESTIONS: compact, semantic accordions --- */}
      <section aria-labelledby="homepage-faq-title" className="bg-[#F8F7F2] py-20 sm:py-24 lg:py-28">
        <div className="mx-auto grid max-w-[1440px] gap-10 px-5 sm:px-8 lg:grid-cols-[0.85fr_1.15fr] lg:gap-20 lg:px-12">
          <div>
            <p className="mb-5 flex items-center gap-3 text-[11px] font-bold uppercase tracking-[0.17em] text-[#2B6552]">
              <span className="h-px w-9 bg-[#4A8C70]" /> Good to know
            </p>
            <h2 id="homepage-faq-title" className="text-balance text-[clamp(2.5rem,4.4vw,4.5rem)] font-semibold leading-[1.1] tracking-[-0.065em] text-[#1B3430]">
              Questions, answered<span className="text-[#4A8C70]">.</span>
            </h2>
            <p className="mt-5 max-w-[425px] text-[15px] leading-[1.8] text-stone-500">
              Everything you need to start exploring — or put your own business on the map.
            </p>
            <Link href="/faq" className="group mt-7 inline-flex items-center gap-2 text-[13px] font-semibold text-[#26483B] transition-colors hover:text-[#1B3430] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400">
              Visit the Help Center <ArrowUpRight size={16} className="transition-transform group-hover:translate-x-0.5" />
            </Link>
          </div>
          <div className="space-y-3">
            {[
              {
                question: "What is SL Business Index?",
                answer: "SL Business Index is a directory for discovering Sri Lankan businesses and services. Browse categories, search by name or service, and explore listings by location.",
              },
              {
                question: "How can I find a business near me?",
                answer: "Use the Nearby feature and allow location access, or choose a town or district in search. You can then browse matching listings and view their details.",
              },
              {
                question: "What does a Verified badge mean?",
                answer: "A Verified badge identifies a listing that has met the platform's verification requirements. Always review business details and make your own checks before a transaction.",
              },
              {
                question: "How do I add my business?",
                answer: "Select List Your Business to start registering. Complete your business profile and any requested verification steps to submit the listing for review.",
              },
            ].map((item, i) => (
              <details key={item.question} className="group rounded-[18px] border border-[#E0EADB] bg-white px-5 py-1 transition-colors open:border-[#CADDCB] sm:px-6">
                <summary className="flex min-h-[70px] cursor-pointer list-none items-center justify-between gap-4 py-3 text-left text-[15px] font-semibold text-[#1B3430] marker:hidden [&::-webkit-details-marker]:hidden sm:text-[16px]">
                  <span className="flex items-center gap-4">
                    <span className="text-[11px] font-semibold text-[#94BAA0]">{String(i + 1).padStart(2, "0")}</span>
                    {item.question}
                  </span>
                  <span aria-hidden="true" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#E0EADB] bg-[#F8F7F2] text-[#36785E] transition-transform duration-200 group-open:rotate-45">
                    <span className="text-lg font-normal leading-none">+</span>
                  </span>
                </summary>
                <p className="border-t border-[#F0F2E9] pb-6 pt-4 pl-0 text-[14px] leading-[1.8] text-stone-500 sm:pl-8">
                  {item.answer}
                </p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <DeferredTestimonials />

      {/* --- GROW WITH SLBI: business listing + developer services --- */}
      <section aria-labelledby="grow-with-slbi-title" className="border-t border-[#F0F2E9] bg-white py-20 sm:py-24 lg:py-28">
        <div className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-12">
          <div className="grid items-stretch gap-8 overflow-hidden rounded-[30px] bg-[#1B3430] px-6 py-10 sm:px-10 sm:py-12 lg:grid-cols-2 lg:gap-12 lg:px-12 lg:py-12">
            <div className="flex min-w-0 flex-col justify-center">
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#F0D9AC]">For local businesses</p>
              <h2 id="grow-with-slbi-title" className="mt-5 max-w-[580px] text-balance text-[clamp(2.5rem,4vw,4.6rem)] font-semibold leading-[1.07] tracking-[-0.065em] text-white">
                Get discovered. Grow your reach.
              </h2>
              <p className="mt-5 max-w-[450px] text-[14px] leading-[1.85] text-[#CADDCB] sm:text-[15px]">
                Give people a better way to find your business. Create your listing and share what makes you different.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link href="/register-business" className="group inline-flex min-h-12 items-center gap-2 rounded-xl bg-white px-5 text-[13px] font-bold text-[#1B3430] transition-colors hover:bg-[#F0F2E9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300">
                  List your business <ArrowUpRight size={16} className="transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                </Link>
                <Link href="/how-to-list" className="inline-flex min-h-12 items-center gap-2 rounded-xl border border-white/20 px-5 text-[13px] font-semibold text-white transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300">
                  How it works <ChevronRight size={16} />
                </Link>
              </div>
            </div>
            <div className="relative flex min-w-0 flex-col justify-between gap-8 overflow-hidden rounded-[24px] border border-white/20 bg-[#F8F7F2] p-6 text-[#1B3430] shadow-[0_18px_55px_rgba(7,21,17,0.16)] sm:p-8">
              <div aria-hidden="true" className="pointer-events-none absolute -right-24 -top-28 h-64 w-64 rounded-full bg-[#DCEADF]/70 blur-3xl" />
              <div className="relative">
                <p className="inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.16em] text-[#36785E]">
                  <span className="inline-flex h-8 w-8 items-center justify-center rounded-[10px] border border-[#D4E5D9] bg-white">
                    <BrandIcon name="monitor" size={18} />
                  </span>
                  Web development &amp; digital solutions
                </p>
                <p className="mt-6 text-[13px] font-semibold text-[#2F765C]">Laxsan Dev <span className="font-normal text-stone-500">/ Web Developer</span></p>
                <h3 className="mt-3 max-w-[520px] text-balance text-[clamp(1.8rem,2.7vw,2.9rem)] font-semibold leading-[1.13] tracking-[-0.055em] text-[#1B3430]">
                  Your business deserves a website built to stand out.
                </h3>
                <p className="mt-4 max-w-[520px] text-[13px] leading-[1.85] text-stone-600 sm:text-[14px]">
                  From modern business websites and online stores to custom dashboards,
                  I design and develop responsive digital experiences using React and Next.js.
                </p>
              </div>
              <div className="relative">
                <div className="grid gap-3 border-t border-[#DDE5DB] pt-5 sm:grid-cols-2">
                  {[
                    { icon: "monitor", label: "Business websites" },
                    { icon: "shopping-cart", label: "Online stores" },
                    { icon: "element-3", label: "Custom dashboards" },
                    { icon: "cpu", label: "Full-stack development" },
                  ].map((service) => (
                    <span key={service.label} className="inline-flex items-center gap-2 text-[12px] font-semibold text-[#355648]">
                      <BrandIcon name={service.icon} size={19} />
                      {service.label}
                    </span>
                  ))}
                </div>
                <div className="mt-7 flex flex-wrap gap-3">
                  <a href="https://laxsan-dev.vercel.app/" target="_blank" rel="noopener noreferrer"
                     className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#1B3430] px-5 text-[12px] font-bold text-white transition-colors hover:bg-[#2F765C] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500">
                    View my work <ArrowUpRight size={15} />
                  </a>
                  <a href="mailto:laxsan732@gmail.com?subject=Website%20development%20enquiry"
                     className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-[#CAD8CB] bg-white px-5 text-[12px] font-bold text-[#1B3430] transition-colors hover:bg-[#EAF3ED] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500">
                    Start a website project <ArrowRight size={15} />
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

    </div>
  );
}
