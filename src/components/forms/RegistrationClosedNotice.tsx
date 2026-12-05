"use client";

import React from "react";
import Link from "next/link";
import {
  Clock,
  Calendar,
  MapPin,
  ExternalLink,
  Phone,
  Mail,
  ArrowLeft,
  Lock,
} from "lucide-react";
import {
  REGISTRATION_DEADLINE_LONG,
  WORKSHOP_VENUE_MAP_URL,
  WORKSHOP_VENUE_NAME,
} from "@/lib/registration-deadline";

interface RegistrationClosedNoticeProps {
  formLabel?: string;
}

export function RegistrationClosedNotice({ formLabel }: RegistrationClosedNoticeProps) {
  return (
    <div className="min-h-screen bg-slate-100/80 py-8 sm:py-12 px-4 flex items-center justify-center">
      <div className="max-w-xl w-full bg-white rounded-3xl border border-slate-200 shadow-xl p-6 sm:p-8 space-y-6">
        {/* Institutional Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/ministry-logo.png" alt="Ministry of Transport and Highways" className="h-9 w-auto object-contain" />
            <div className="h-7 w-px bg-slate-200" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/rda-logo.png" alt="Road Development Authority" className="h-9 w-auto object-contain" />
            <div className="h-7 w-px bg-slate-200" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/icdp-logo.jpg" alt="ICDP" className="h-9 w-auto object-contain" />
          </div>
          <span className="inline-flex items-center gap-1.5 self-start sm:self-center px-3 py-1 rounded-full bg-rose-100 text-rose-800 border border-rose-200 text-[10.5px] font-black uppercase tracking-wider">
            <Lock className="w-3 h-3 shrink-0" />
            <span>Registration Closed</span>
          </span>
        </div>

        {/* Main Closed Notice */}
        <div className="text-center space-y-3">
          <div className="w-14 h-14 rounded-2xl bg-rose-100 text-rose-700 flex items-center justify-center mx-auto shadow-inner">
            <Clock className="w-8 h-8" />
          </div>
          {formLabel && (
            <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
              {formLabel}
            </p>
          )}
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
            Online Registration Has Closed
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed max-w-md mx-auto">
            The registration deadline for the Early Market Engagement Workshop passed on{" "}
            <strong className="text-rose-800 font-bold">{REGISTRATION_DEADLINE_LONG}</strong>.
            New online submissions and draft edits are no longer accepted.
          </p>
        </div>

        {/* Workshop Schedule & Inquiries */}
        <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-4 sm:p-5 space-y-3 text-xs">
          <div className="text-[10.5px] font-bold text-slate-500 uppercase tracking-wider">
            Workshop Schedule &amp; Inquiries
          </div>

          <div className="space-y-2">
            <div className="flex items-center gap-2 text-slate-800 font-semibold">
              <Calendar className="w-4 h-4 text-blue-900 shrink-0" />
              <span>07 December 2026 at 8.30 AM</span>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <MapPin className="w-4 h-4 text-emerald-700 shrink-0" />
              <span className="font-semibold text-slate-700">Venue:</span>
              <a
                href={WORKSHOP_VENUE_MAP_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-bold text-emerald-700 hover:text-emerald-900 underline"
              >
                <span>{WORKSHOP_VENUE_NAME} (View Map)</span>
                <ExternalLink className="w-3 h-3 shrink-0" />
              </a>
            </div>
          </div>

          <div className="pt-2.5 border-t border-slate-200/80 space-y-1.5 text-[11.5px] text-slate-600">
            <div className="flex items-center gap-2 flex-wrap">
              <Phone className="w-3.5 h-3.5 text-slate-500 shrink-0" />
              <span>
                General: <a href="tel:0112865766" className="font-bold text-blue-900 hover:underline">011 286 5766</a>
              </span>
              <span className="text-slate-300">&bull;</span>
              <span>
                Inquiries: <a href="tel:0706970408" className="font-bold text-blue-900 hover:underline">070 697 0408</a> (Thilina Tharinda)
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Mail className="w-3.5 h-3.5 text-slate-500 shrink-0" />
              <a href="mailto:icdprda@gmail.com" className="font-semibold text-blue-900 hover:underline">
                icdprda@gmail.com
              </a>
            </div>
          </div>
        </div>

        {/* Footer Action */}
        <div className="flex justify-center pt-1">
          <Link
            href="/"
            className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-bold text-white bg-[#0b1f3a] hover:bg-blue-950 rounded-xl shadow-sm transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Return to RDA Portal Home</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
