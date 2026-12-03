// The incident page's vocabulary (v1 layouts, issue #29): how each verdict level, data type and
// reaction is named and drawn. Icons come from lucide, never emoji (the owner's ban), so the
// reactions the API names with an emoji are drawn here with a line icon and their label.
import {
  Angry,
  Building2,
  CircleCheck,
  Clock3,
  CreditCard,
  FileCode,
  FileText,
  HandHeart,
  Hash,
  HeartPulse,
  IdCard,
  KeyRound,
  Landmark,
  Mail,
  MapPin,
  Phone,
  ShieldAlert,
  ThumbsDown,
  ThumbsUp,
  TriangleAlert,
  User,
  Users,
  Zap,
  type LucideIcon,
} from "lucide-react";

import type { ReactionKind, VerdictLevel } from "@/lib/api";

/** Each level's mark and hue. The hue appears only in the mark and the rule above the verdict,
 * never as a fill behind text (DESIGN.md, the Verdict Rule). */
export const VERDICT: Record<VerdictLevel, { label: string; icon: LucideIcon; tone: string }> = {
  act_now: { label: "Act now", icon: TriangleAlert, tone: "act" },
  worth_checking: { label: "Worth checking", icon: ShieldAlert, tone: "check" },
  no_action: { label: "No action needed", icon: CircleCheck, tone: "clear" },
  not_enough_known: { label: "Not enough known yet", icon: Clock3, tone: "unknown" },
};

/** The data a source says was involved (contract section 4's fixed vocabulary). */
export const DATA_TYPE_ICON: Record<string, LucideIcon> = {
  passwords: KeyRound,
  login_details: User,
  email_addresses: Mail,
  names: User,
  phone_numbers: Phone,
  postal_addresses: MapPin,
  dates_of_birth: Hash,
  payment_cards: CreditCard,
  bank_details: Landmark,
  government_id: IdCard,
  health_records: HeartPulse,
  source_code: FileCode,
  internal_documents: FileText,
  personal_information: Users,
  customer_records: Building2,
};

/** The fixed reaction set, in the API's display order, with a line icon each. */
export const REACTIONS: { kind: ReactionKind; label: string; icon: LucideIcon }[] = [
  { kind: "useful", label: "Useful", icon: ThumbsUp },
  { kind: "not_useful", label: "Not useful", icon: ThumbsDown },
  { kind: "thanks", label: "Thanks", icon: HandHeart },
  { kind: "surprised", label: "Surprised", icon: Zap },
  { kind: "angry", label: "Angry", icon: Angry },
  { kind: "done", label: "Done", icon: CircleCheck },
];

/** "1,204": counts are real and shown in full, never rounded into "1.2k". */
export const count = (n: number) => n.toLocaleString("en-GB");
