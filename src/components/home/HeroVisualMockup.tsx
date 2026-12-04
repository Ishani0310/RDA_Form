"use client";

import React from "react";
import { MapPin, Compass, Layers } from "lucide-react";

interface HeroVisualMockupProps {
  activeIndex?: number;
  onSelectScene?: (index: number) => void;
}

export const HeroVisualMockup: React.FC<HeroVisualMockupProps> = ({
  activeIndex = 0,
  onSelectScene,
}) => {
  const scenes = [
    {
      index: 0,
      title: "National Expressways & Highways",
      subtitle: "Multi-Lane Divided Corridors",
      image: "/images/hero-expressway.jpg",
      alt: "Modern divided asphalt expressway highway in Sri Lanka",
      icon: MapPin,
      badge: "Class E & A Roads",
    },
    {
      index: 1,
      title: "Major Highway Bridges & Viaducts",
      subtitle: "Steel & Concrete Crossing Structures",
      image: "/images/highway-bridge.jpg",
      alt: "Concrete and steel highway bridge viaduct spanning a Sri Lankan river valley",
      icon: Compass,
      badge: "River & Flyover Bridges",
    },
    {
      index: 2,
      title: "Regional & Rural Connectivity Roads",
      subtitle: "All-Weather ICDP Surfacing",
      image: "/images/rural-road-icdp.jpg",
      alt: "Newly paved regional asphalt highway winding through Sri Lankan hills",
      icon: Layers,
      badge: "9 Provinces Network",
    },
  ];

  return (
    <div className="relative w-full max-w-xl mx-auto lg:max-w-none space-y-2.5">
      {/* Compact Header Strip */}
      <div className="bg-[#07162b]/90 backdrop-blur-md rounded-xl px-3.5 py-2 border border-white/20 shadow-lg flex items-center justify-between gap-2 text-white">
        <div className="flex items-center gap-2 min-w-0">
          <img
            src="/rda-emblem-black.png"
            alt="RDA Official Emblem"
            className="w-7 h-7 object-contain bg-white rounded-lg p-0.5 shrink-0"
          />
          <span className="text-[11px] font-extrabold tracking-wide uppercase truncate">
            Sri Lanka Road &amp; Bridge Showcase
          </span>
        </div>
        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-400 text-slate-950 shrink-0 whitespace-nowrap">
          Select View
        </span>
      </div>

      {/* 3 Compact Scene Selector Cards */}
      <div className="space-y-2">
        {scenes.map((scene) => {
          const Icon = scene.icon;
          const isActive = activeIndex === scene.index;
          return (
            <button
              key={scene.index}
              type="button"
              onClick={() => onSelectScene?.(scene.index)}
              className={`w-full text-left relative rounded-2xl overflow-hidden border-2 transition-all duration-300 flex items-center gap-3 p-2 cursor-pointer ${
                isActive
                  ? "bg-white border-amber-400 shadow-2xl"
                  : "bg-white/90 hover:bg-white border-white/70 shadow-lg opacity-95 hover:opacity-100"
              }`}
            >
              <div className="w-24 aspect-[16/10] rounded-xl overflow-hidden shrink-0 bg-slate-900">
                <img
                  src={scene.image}
                  alt={scene.alt}
                  className="w-full h-full object-cover"
                />
              </div>

              <div className="min-w-0 flex-1 pr-1">
                <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-blue-900">
                  <Icon className="w-3 h-3 text-amber-600 shrink-0" />
                  <span>{scene.badge}</span>
                </div>
                <div className="text-xs sm:text-sm font-black text-slate-900 leading-snug mt-0.5">
                  {scene.title}
                </div>
                <div className="text-[11px] text-slate-500 font-medium leading-tight">
                  {scene.subtitle}
                </div>
              </div>

              <div
                className={`w-2.5 h-2.5 rounded-full shrink-0 mr-1.5 transition-all ${
                  isActive ? "bg-amber-500 ring-4 ring-amber-200" : "bg-slate-300"
                }`}
              />
            </button>
          );
        })}
      </div>
    </div>
  );
};
