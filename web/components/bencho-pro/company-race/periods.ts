// The incident log's periods for "Companies hit most" (#18), shared by the server, which loads
// each period, and the sidebar, which switches between them. Not Bencho code.
import type { OrganisationFigure } from "@/components/widgets/types";

export const RACE_PERIODS = [7, 30, 90] as const;
export type RacePeriod = (typeof RACE_PERIODS)[number];
export type CompaniesByPeriod = Record<RacePeriod, OrganisationFigure[] | null>;
