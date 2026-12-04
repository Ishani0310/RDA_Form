"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ShieldCheck,
  Building2,
  Lock,
  ChevronDown,
  ExternalLink,
} from "lucide-react";
import { HeroVisualMockup } from "./HeroVisualMockup";

const HERO_BACKGROUNDS = [
  {
    src: "/images/hero-expressway.jpg",
    label: "Expressways & Highways",
    alt: "Modern divided asphalt expressway highway in Sri Lanka",
  },
  {
    src: "/images/highway-bridge.jpg",
    label: "Bridges & Viaducts",
    alt: "Modern concrete highway bridge viaduct spanning a Sri Lankan river valley",
  },
  {
    src: "/images/rural-road-icdp.jpg",
    label: "Regional & ICDP Roads",
    alt: "Newly paved regional asphalt highway winding through Sri Lankan green hills",
  },
];

export const HeroSection: React.FC = () => {
  const [activeBg, setActiveBg] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setActiveBg((prev) => (prev + 1) % HERO_BACKGROUNDS.length);
    }, 5500);
    return () => clearInterval(timer);
  }, []);

  return (
    <section
      id="hero"
      className="relative pt-6 sm:pt-9 pb-10 sm:pb-12 bg-[#061224] border-b border-amber-400/25 overflow-hidden"
    >
      {/* Full-Bleed Crossfading Roads, Highways & Bridges Photography Background */}
      <div className="absolute inset-0 z-0 pointer-events-none" aria-hidden="true">
        {HERO_BACKGROUNDS.map((bg, idx) => (
          <img
            key={bg.src}
            src={bg.src}
            alt={bg.alt}
            className={`absolute inset-0 w-full h-full object-cover object-center transition-opacity duration-1000 ease-in-out ${
              idx === activeBg ? "opacity-100 scale-100" : "opacity-0 scale-[1.02]"
            }`}
          />
        ))}
        {/* Strong Directional Scrim: Razor-sharp contrast on left text, clear scenic road/bridge view on right */}
        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(95deg, rgba(4,13,28,0.95) 0%, rgba(7,22,43,0.88) 48%, rgba(11,31,58,0.45) 100%)",
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#040d1c]/80 via-transparent to-[#040d1c]/35" />
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 relative z-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 lg:gap-9 items-center">
          {/* Left Column: Hero Typography, CTAs & Official Logos */}
          <div className="lg:col-span-7 space-y-4 text-left">
            {/* Government Institutional Badge */}
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#0b1f3a]/85 backdrop-blur-md border border-amber-400/35 text-white text-xs font-semibold shadow-sm">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-amber-400"></span>
              </span>
              <span className="font-extrabold tracking-wide uppercase text-[11px] text-amber-300">
                Road Development Authority
              </span>
              <span className="text-white/40">•</span>
              <span className="text-slate-100 text-[11px] font-semibold">
                National Portal
              </span>
            </div>

            {/* Main Headings */}
            <div className="space-y-2">
              <h1 className="text-3xl sm:text-4xl xl:text-[2.65rem] font-black tracking-tight leading-[1.12] text-white drop-shadow-sm">
                Contractor Data Collection System
              </h1>
              <h2 className="text-base sm:text-lg font-bold text-amber-300 tracking-normal leading-snug">
                Digital Stakeholder Registration &amp; Management for Road Development Authority
              </h2>
            </div>

            {/* Concise Description */}
            <p className="text-sm sm:text-[15px] text-slate-100/95 leading-relaxed max-w-xl font-normal">
              A secure digital platform for collecting, managing and monitoring
              contractor, supplier and stakeholder information for Road
              Development Authority roads, highways, and bridge development programmes.
            </p>

            {/* CTAs */}
            <div className="pt-1 flex flex-wrap items-center gap-3">
              <Link
                href="/login"
                className="inline-flex items-center justify-center gap-2.5 px-5 py-2.5 text-sm font-bold text-slate-950 bg-amber-400 hover:bg-amber-300 rounded-xl shadow-lg shadow-black/30 hover:-translate-y-0.5 transition-all group"
              >
                <span>Access Portal</span>
                <ArrowRight className="w-4 h-4 text-slate-950 transition-transform group-hover:translate-x-1" />
              </Link>

              <Link
                href="/register"
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-bold text-white bg-[#0b1f3a]/85 hover:bg-[#13325b] border border-white/35 rounded-xl shadow-md hover:-translate-y-0.5 transition-all"
              >
                <span>Stakeholder Registration</span>
                <ExternalLink className="w-3.5 h-3.5 text-amber-300" />
              </Link>

              <a
                href="#infrastructure"
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-bold text-white bg-white/10 hover:bg-white/20 border border-white/25 rounded-xl backdrop-blur-md transition-all"
              >
                <span>Infrastructure</span>
                <ChevronDown className="w-3.5 h-3.5 text-amber-300" />
              </a>
            </div>

            {/* Pure Solid White Official Institutional Logos Bar (zero grey box bleed) */}
            <div className="bg-white border border-slate-200 rounded-2xl px-4 py-3 shadow-xl max-w-2xl">
              <div className="text-[9.5px] font-bold uppercase tracking-wider text-slate-500 mb-2">
                Official Implementing Agencies &amp; Project Partners
              </div>
              <div className="flex flex-wrap items-center justify-between gap-4">
                <img
                  src="/ministry-logo.png"
                  alt="Ministry of Transport, Highways and Urban Development"
                  className="h-9 sm:h-10 w-auto object-contain"
                />
                <div className="hidden sm:block h-7 w-px bg-slate-200" />
                <img
                  src="/rda-logo.png"
                  alt="Road Development Authority (RDA)"
                  className="h-9 sm:h-10 w-auto object-contain"
                />
                <div className="hidden sm:block h-7 w-px bg-slate-200" />
                <img
                  src="/icdp-logo.jpg"
                  alt="ICDP World Bank Funded Project"
                  className="h-10 sm:h-11 w-auto object-contain"
                />
              </div>
            </div>

            {/* Trust Micro-Checklist */}
            <div className="pt-1 flex flex-wrap items-center gap-4 text-xs text-slate-100">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[11px] sm:text-xs">
                <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>Official RDA Portal</span>
              </span>
              <span className="inline-flex items-center gap-1.5 font-semibold text-[11px] sm:text-xs">
                <Lock className="w-4 h-4 text-amber-300 shrink-0" />
                <span>Secure Data Collection</span>
              </span>
              <span className="inline-flex items-center gap-1.5 font-semibold text-[11px] sm:text-xs">
                <Building2 className="w-4 h-4 text-sky-300 shrink-0" />
                <span>All 9 Provinces</span>
              </span>
            </div>
          </div>

          {/* Right Column: Compact Scene Cards Synced with Hero Background */}
          <div className="lg:col-span-5">
            <HeroVisualMockup
              activeIndex={activeBg}
              onSelectScene={(idx) => setActiveBg(idx)}
            />
          </div>
        </div>
      </div>
    </section>
  );
};
