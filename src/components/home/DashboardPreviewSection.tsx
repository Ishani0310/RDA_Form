"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, MapPin, Compass, Layers, ExternalLink } from "lucide-react";

export const DashboardPreviewSection: React.FC = () => {
  const corridors = [
    {
      title: "National Expressways & Divided Highways",
      tag: "Highways Network",
      location: "Colombo • Southern • Central Corridors",
      image: "/images/hero-expressway.jpg",
      alt: "Modern divided asphalt expressway highway in tropical Sri Lanka",
      icon: Compass,
      accent: "text-amber-300",
      description:
        "High-capacity multi-lane expressways, interchanges, and Class A & B trunk roads engineered for safe, rapid island-wide freight and passenger transit.",
    },
    {
      title: "Major Highway Bridges & River Viaducts",
      tag: "Bridge Engineering",
      location: "Island-Wide Crossing Structures",
      image: "/images/highway-bridge.jpg",
      alt: "Concrete and steel highway bridge viaduct spanning a Sri Lankan river valley",
      icon: Layers,
      accent: "text-sky-300",
      description:
        "Prestressed concrete viaducts, steel bridges, and elevated flyovers spanning major river basins and urban corridors built to resilient national standards.",
    },
    {
      title: "Rural Connectivity & Provincial Roads (ICDP)",
      tag: "ICDP Development",
      location: "All 9 Sri Lankan Provinces",
      image: "/images/rural-road-icdp.jpg",
      alt: "Newly paved regional asphalt highway winding through Sri Lankan hill country",
      icon: MapPin,
      accent: "text-emerald-300",
      description:
        "All-weather asphalt surfacing, slope protection, and modern drainage connecting agricultural regions, rural townships, and provincial economic hubs.",
    },
  ];

  return (
    <section
      id="infrastructure"
      className="py-16 sm:py-22 bg-[#07162b] relative overflow-hidden"
    >
      {/* Full-Bleed Expressway Highway Background with Deep Navy Scrim */}
      <div className="absolute inset-0 z-0 pointer-events-none" aria-hidden="true">
        <img
          src="/images/hero-expressway.jpg"
          alt=""
          className="w-full h-full object-cover object-center"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#061426]/90 via-[#0b1f3a]/84 to-[#061426]/92" />
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 relative z-10">
        {/* Section Header */}
        <div className="max-w-3xl mx-auto text-center space-y-3 mb-12 sm:mb-14">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-white/10 backdrop-blur-md text-amber-300 text-[11px] font-extrabold uppercase tracking-wider border border-white/20 shadow-2xs">
            <img
              src="/rda-emblem-black.png"
              alt="RDA Emblem"
              className="w-4 h-4 object-contain bg-white rounded-full p-0.5"
            />
            <span>Sri Lanka National Infrastructure</span>
          </div>

          <h2 className="text-2xl sm:text-3xl lg:text-4xl font-black text-white tracking-tight">
            Building Sri Lanka&apos;s Roads, Highways &amp; Bridges
          </h2>

          <p className="text-sm sm:text-base text-slate-200 leading-relaxed">
            Supporting accredited civil contractors, asphalt and aggregate suppliers,
            consultants, and government engineers delivering national road development projects.
          </p>
        </div>

        {/* 3 Infrastructure Photography Showcase Cards */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {corridors.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="bg-white rounded-2xl border border-slate-200/90 shadow-md hover:shadow-xl hover:-translate-y-1 transition-all duration-300 overflow-hidden flex flex-col group"
              >
                {/* Photo Header */}
                <div className="relative aspect-[16/10] overflow-hidden bg-slate-900">
                  <img
                    src={item.image}
                    alt={item.alt}
                    className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#07162b]/85 via-[#07162b]/15 to-transparent" />

                  <div className="absolute top-3 left-3">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/95 backdrop-blur-md text-[#0b1f3a] text-[10px] font-extrabold shadow-xs">
                      <Icon className="w-3 h-3 text-blue-900" />
                      <span>{item.tag}</span>
                    </span>
                  </div>

                  <div className="absolute bottom-3 left-4 right-4 text-white">
                    <span className={`text-[10px] font-bold uppercase tracking-wider block ${item.accent}`}>
                      {item.location}
                    </span>
                  </div>
                </div>

                {/* Card Copy */}
                <div className="p-5 sm:p-6 flex-1 flex flex-col justify-between space-y-4">
                  <div>
                    <h3 className="text-base sm:text-lg font-extrabold text-slate-900 leading-snug group-hover:text-blue-900 transition-colors">
                      {item.title}
                    </h3>
                    <p className="text-xs text-slate-600 leading-relaxed mt-2">
                      {item.description}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs font-bold text-blue-900">
                    <span>Road Development Authority</span>
                    <Link
                      href="/register"
                      className="inline-flex items-center gap-1 text-blue-800 hover:text-amber-600 transition-colors"
                    >
                      <span>Register Entity</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Institutional Partner Logos & Direct Registration Banner */}
        <div className="mt-10 bg-white rounded-2xl border border-slate-200/90 shadow-sm p-5 sm:p-6 flex flex-col lg:flex-row items-center justify-between gap-6">
          <div className="flex flex-wrap items-center justify-center lg:justify-start gap-5 sm:gap-7">
            <img
              src="/ministry-logo.png"
              alt="Ministry of Transport, Highways and Urban Development"
              className="h-11 sm:h-12 w-auto object-contain"
            />
            <div className="hidden sm:block h-9 w-px bg-slate-200" />
            <img
              src="/rda-logo.png"
              alt="Road Development Authority"
              className="h-11 sm:h-12 w-auto object-contain"
            />
            <div className="hidden sm:block h-9 w-px bg-slate-200" />
            <img
              src="/icdp-logo.jpg"
              alt="ICDP World Bank Funded Project"
              className="h-11 sm:h-12 w-auto object-contain rounded"
            />
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 shrink-0">
            <Link
              href="/register"
              className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-extrabold text-slate-950 bg-amber-400 hover:bg-amber-300 rounded-xl shadow-sm transition-all"
            >
              <span>Open Stakeholder Form</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </Link>
            <Link
              href="/login"
              className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-bold text-white bg-[#0b1f3a] hover:bg-[#13325b] rounded-xl shadow-sm transition-all"
            >
              <span>Access Officer Portal</span>
              <ArrowRight className="w-3.5 h-3.5 text-amber-400" />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
};
