"use client";

import React from "react";
import ReportDirectoryView from "@/components/admin/ReportDirectoryView";

export default function NotParticipatingConsultantsPage() {
  return (
    <ReportDirectoryView
      title="Non-Attending Consultants"
      subtitle="Engineering consultants who indicated they are unable to participate in the workshop."
      attendanceFilter="No"
      categoryFilter="Consultant"
      parentPath="/reports/not-participating"
      parentLabel="Not Participating Entities"
      currentPath="/reports/not-participating/consultants"
      activeTabKey="consultants"
    />
  );
}
