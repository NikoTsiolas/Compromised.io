// /t, the parent of every theme's address, is Everything (the baseline audit: it was a bare 404).
import { permanentRedirect } from "next/navigation";

export default function Themes() {
  permanentRedirect("/everything");
}
