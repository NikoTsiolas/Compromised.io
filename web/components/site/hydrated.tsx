"use client";

// Marks the page as hydrated (`<html data-hydrated>`) once React has attached its handlers. The
// browser suite waits for it after every navigation, so a test never presses a control before it
// can respond (CI loads pages more slowly than a laptop). Nothing on the site reads it.
import { useEffect } from "react";

export function Hydrated() {
  useEffect(() => {
    document.documentElement.dataset.hydrated = "";
  }, []);
  return null;
}
