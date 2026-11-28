// Every name the catalog knows, for the lookup field's suggestions (#12). The browser fetches the
// whole list once and filters it as the reader types, so no keystroke is ever sent anywhere.
import { getCatalogNames } from "@/lib/api";
import type { Suggestion } from "@/lib/lookup";

export async function GET() {
  try {
    const { names } = await getCatalogNames();
    const suggestions: Suggestion[] = names.map((n) => ({ name: n.name, aliases: n.aliases }));
    return Response.json(suggestions, {
      headers: { "Cache-Control": "public, max-age=3600" },
    });
  } catch {
    // Suggestions are a convenience: without them, typed names still work.
    return Response.json([], { headers: { "Cache-Control": "no-store" } });
  }
}
