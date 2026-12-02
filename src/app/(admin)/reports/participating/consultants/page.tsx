"use client";

import React from "react";
import ReportDirectoryView from "@/components/admin/ReportDirectoryView";

export default function ParticipatingConsultantsPage() {
  return (
    <ReportDirectoryView
      title="Participating Consultants"
      subtitle="Engineering consultants and advisory firms confirmed to attend the ICDP Capacity Workshop."
      attendanceFilter="Yes"
      categoryFilter="Consultant"
      parentPath="/reports/participating"
      parentLabel="Participating Entities"
      currentPath="/reports/participating/consultants"
      activeTabKey="consultants"
    />
  );
}
