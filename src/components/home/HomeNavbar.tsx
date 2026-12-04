"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import {
  ShieldCheck,
  Menu,
  X,
  ArrowRight,
  ExternalLink,
  ChevronRight,
} from "lucide-react";

export const HomeNavbar: React.FC = () => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 20);
    };
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const navLinks = [
    { label: "Home", href: "#hero" },
    { label: "Infrastructure", href: "#infrastructure" },
    { label: "About", href: "#about" },
    { label: "Modules", href: "#modules" },
    { label: "Process", href: "#how-it-works" },
    { label: "Contact", href: "#contact" },
  ];

  return (
    <>
      <header
        className={`sticky top-0 z-40 w-full transition-all duration-300 ${
          scrolled
            ? "bg-white/95 backdrop-blur-xl border-b border-slate-200/90 shadow-md shadow-slate-900/[0.04]"
            : "bg-white/90 backdrop-blur-md border-b border-slate-200/70"
        }`}
      >
        {/* Top National Identity Ribbon */}
        <div className="bg-gradient-to-r from-[#07162b] via-[#0b1f3a] to-[#0d2749] text-slate-200 text-[11px] py-1.5 px-4 sm:px-6 border-b border-amber-400/15">
          <div className="max-w-7xl mx-auto flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.8)] shrink-0"></span>
              <span className="font-semibold tracking-wider text-amber-300 uppercase text-[10px] sm:text-[11px] truncate">
                Democratic Socialist Republic of Sri Lanka
              </span>
              <span className="text-slate-600 hidden md:inline">|</span>
              <span className="text-slate-300/90 hidden md:inline whitespace-nowrap">
                Ministry of Transport and Highways
              </span>
            </div>

            <div className="flex items-center gap-3 text-[11px] shrink-0">
              <span className="hidden sm:flex items-center gap-1.5 text-slate-300 whitespace-nowrap">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                <span>Official Institutional Portal</span>
              </span>
              <span className="text-amber-300 font-mono font-bold text-[10px] px-2 py-0.5 rounded-md bg-amber-400/10 border border-amber-400/25 tracking-wider">
                RDA-ICDP
              </span>
            </div>
          </div>
        </div>

        {/* Main Navbar */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between gap-4">
          {/* Left: RDA Identity */}
          <Link
            href="/"
            className="flex items-center gap-3 focus:outline-none group shrink-0"
            aria-label="Road Development Authority Home"
          >
            {/* Official RDA Emblem */}
            <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl bg-white p-1 border-2 border-slate-900 shadow-sm flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-[1.03]">
              <img
                src="/rda-emblem-black.png"
                alt="Road Development Authority Emblem"
                className="w-full h-full object-contain"
              />
            </div>

            {/* Organization Title */}
            <div className="flex flex-col">
              <span className="text-[10px] sm:text-[11px] font-extrabold text-blue-900 tracking-wider uppercase leading-none">
                Road Development Authority
              </span>
              <span className="text-xs sm:text-sm font-black text-slate-900 tracking-tight leading-tight mt-0.5">
                Contractor Data Collection System
              </span>
              <span className="text-[10px] text-slate-500 hidden sm:inline leading-none mt-0.5 font-medium">
                Inclusive Connectivity and Development Project (ICDP)
              </span>
            </div>
          </Link>

          {/* Right: Desktop Navigation Items & Access Portal Button */}
          <div className="hidden lg:flex items-center gap-5">
            <nav className="flex items-center gap-1" aria-label="Main Navigation">
              {navLinks.map((link) => (
                <a
                  key={link.label}
                  href={link.href}
                  className="px-3 py-1.5 text-xs font-semibold text-slate-600 hover:text-[#0b1f3a] hover:bg-slate-100/80 rounded-lg transition-all whitespace-nowrap"
                >
                  {link.label}
                </a>
              ))}
            </nav>

            <div className="h-5 w-px bg-slate-200"></div>

            {/* Access Portal CTA */}
            <Link
              href="/login"
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-bold text-white bg-gradient-to-r from-[#0b1f3a] to-[#13325b] hover:from-[#102b50] hover:to-[#183e70] rounded-xl shadow-sm shadow-blue-950/20 hover:shadow-md transition-all group whitespace-nowrap border border-amber-400/20"
            >
              <span>Access Portal</span>
              <ArrowRight className="w-3.5 h-3.5 text-amber-400 transition-transform group-hover:translate-x-0.5" />
            </Link>
          </div>

          {/* Mobile Right Controls */}
          <div className="flex items-center gap-2 lg:hidden">
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-[#0b1f3a] rounded-lg shadow-sm"
            >
              <span>Access</span>
              <ArrowRight className="w-3 h-3 text-amber-400" />
            </Link>

            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2 text-slate-700 hover:text-slate-900 hover:bg-slate-100 rounded-lg focus:outline-none"
              aria-label="Toggle navigation menu"
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? (
                <X className="w-5 h-5" />
              ) : (
                <Menu className="w-5 h-5" />
              )}
            </button>
          </div>
        </div>

        {/* Mobile Navigation Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-slate-200 bg-white px-4 py-3 shadow-lg">
            <nav className="flex flex-col space-y-1">
              {navLinks.map((link) => (
                <a
                  key={link.label}
                  href={link.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center justify-between px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 rounded-lg"
                >
                  <span>{link.label}</span>
                  <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                </a>
              ))}
            </nav>

            <div className="pt-3 mt-2 border-t border-slate-100 flex flex-col gap-2">
              <Link
                href="/login"
                onClick={() => setMobileMenuOpen(false)}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-bold text-white bg-[#0b1f3a] rounded-lg shadow"
              >
                <span>Access Portal (Administrative Login)</span>
                <ArrowRight className="w-3.5 h-3.5 text-amber-400" />
              </Link>
              <Link
                href="/register"
                onClick={() => setMobileMenuOpen(false)}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
              >
                <span>Stakeholder Registration Form</span>
                <ExternalLink className="w-3 h-3 text-slate-500" />
              </Link>
            </div>
          </div>
        )}
      </header>
    </>
  );
};
