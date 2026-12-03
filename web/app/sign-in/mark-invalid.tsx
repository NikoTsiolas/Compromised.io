"use client";

// Marks the sign-in field invalid when the page says the address was not one. The field is part
// of the prerendered page (so it is never replaced while a reader types), and the problem arrives
// after it, so the problem sets the attribute here rather than the field carrying it.
import { useEffect } from "react";

export function MarkInvalid({ id }: { id: string }) {
  useEffect(() => {
    const field = document.getElementById(id);
    field?.setAttribute("aria-invalid", "true");
    return () => field?.removeAttribute("aria-invalid");
  }, [id]);
  return null;
}
