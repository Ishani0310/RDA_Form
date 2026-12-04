"use client";

import React from "react";
import {
  Landmark,
  ShieldCheck,
  Lock,
  Database,
} from "lucide-react";

export const TrustStrip: React.FC = () => {
  const trustItems = [
    {
      icon: Landmark,
      primary: "Road Development Authority",
      secondary: "Government of Sri Lanka",
      accent: "text-amber-400",
    },
    {
      icon: ShieldCheck,
      primary: "Official Digital Portal",
      secondary: "Ministry of Transport & Highways",
      accent: "text-emerald-400",
    },
    {
      icon: Lock,
      primary: "Secure Data Collection",
      secondary: "Encrypted & Audited Records",
      accent: "text-sky-400",
    },
    {
      icon: Database,
      primary: "Centralized Registry",
      secondary: "ICDP Stakeholder Network",
      accent: "text-indigo-300",
    },
  ];

  return (
    <div className="bg-gradient-to-r from-[#07162b] via-[#0b1f3a] to-[#08182e] text-white border-y border-amber-400/20 py-4 px-4 sm:px-6 relative shadow-inner">
      <div className="max-w-7xl mx-auto">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5 divide-y sm:divide-y-0 sm:divide-x divide-white/10">
          {trustItems.map((item, idx) => {
            const Icon = item.icon;
            return (
              <div
                key={idx}
                className={`flex items-center gap-3 ${
                  idx > 0 ? "pt-3.5 sm:pt-0 sm:pl-5" : ""
                }`}
              >
                <div className="w-9 h-9 rounded-xl bg-white/[0.08] border border-white/15 flex items-center justify-center shrink-0">
                  <Icon className={`w-4 h-4 ${item.accent}`} />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-extrabold tracking-wide text-white uppercase leading-snug">
                    {item.primary}
                  </div>
                  <div className="text-[11px] text-slate-300 font-medium leading-snug mt-0.5">
                    {item.secondary}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
