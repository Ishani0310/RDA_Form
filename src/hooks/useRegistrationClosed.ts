"use client";

import { useEffect, useState } from "react";
import {
  REGISTRATION_DEADLINE_TIMESTAMP,
  isRegistrationClosed,
} from "@/lib/registration-deadline";

/**
 * Syncs registration open/closed state with the Sunday 06 Dec 2026 11:00 AM (+05:30) cutoff.
 */
export function useRegistrationClosed(): boolean {
  const [closed, setClosed] = useState<boolean>(false);

  useEffect(() => {
    const sync = () => setClosed(isRegistrationClosed());
    sync();

    const remainingMs = REGISTRATION_DEADLINE_TIMESTAMP - Date.now();
    let timeoutId: ReturnType<typeof setTimeout> | undefined;
    if (remainingMs > 0 && remainingMs <= 2_147_483_647) {
      timeoutId = setTimeout(sync, remainingMs + 250);
    }

    const intervalId = setInterval(sync, 15_000);
    return () => {
      if (timeoutId) clearTimeout(timeoutId);
      clearInterval(intervalId);
    };
  }, []);

  return closed;
}
