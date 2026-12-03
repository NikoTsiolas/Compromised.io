// Teams as the API returns them (docs/api-email-and-teams.md, section 2). Server-side helpers.
import { accountApi, currentSession, type Account } from "@/lib/account";
import type { VerdictLevel } from "@/lib/api";

export type TeamRow = { id: string; name: string; role: "owner" | "member"; created_at: string; members: number; tools: number };

export type Team = {
  id: string;
  name: string;
  role: "owner" | "member";
  created_at: string;
  members: { id: string; role: "owner" | "member"; joined_at: string; you: boolean; email?: string }[];
  tools: { id: string; key: string | null; name: string; logo_key: string | null }[];
  tool_limit: number;
  channels: {
    id: string;
    kind: "slack" | "teams";
    label: string;
    url_hint: string;
    status: "active" | "disabled";
    last_posted_at: string | null;
    failures: number;
    disabled_reason: string | null;
  }[];
  recipients: { id: string; email: string; status: "pending" | "confirmed"; invited_at: string; confirmed_at: string | null }[];
  delivery: { chat_levels: VerdictLevel[]; excluded_sources: string[] };
};

type Counts = Record<VerdictLevel | "none", number>;

export type TeamSummary = {
  team: { id: string; name: string };
  period: { from: string; to: string; days: number };
  total: number;
  by_verdict: Counts;
  by_tool: { tool_id: string; name: string; total: number; by_verdict: Counts }[];
  incidents: { id: number; headline: string; published_at: string; verdict: VerdictLevel | null; tools: string[]; url: string }[];
};

/** The signed-in reader's session and forgery token, or null. */
export async function signedIn(): Promise<{ session: string; csrf: string } | null> {
  const session = await currentSession();
  if (!session) return null;
  const me = await accountApi("/v1/account", { session }).catch(() => null);
  return me?.status === 200 ? { session, csrf: (me.body as Account).csrf_token } : null;
}
