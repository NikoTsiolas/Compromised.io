// The widgets beside the feed, in their default order. The homepage passes the API's figures
// (null when they could not be loaded); the sample preview passes invented values.
import type { ReactNode } from "react";

import type { RailWidget } from "@/components/bencho-pro/arrange/widget-rail";

import { ExploitationChart } from "./exploitation-chart";
import { MostReported } from "./most-reported";
import { RecentlyExploited } from "./recently-exploited";
import type { ExploitedFlaw, MonthFigure, OrganisationFigure } from "./types";

export function railWidgets({
  frequency,
  recentlyExploited,
  mostReported,
  sourceStatus,
}: {
  frequency: MonthFigure[] | null;
  recentlyExploited: ExploitedFlaw[] | null;
  mostReported: OrganisationFigure[] | null;
  sourceStatus: ReactNode;
}): RailWidget[] {
  return [
    {
      id: "exploitation",
      title: "Exploited flaws by month",
      // The API's date basis (#22, exploited-by-month `date_basis`): the day CISA added each
      // flaw to its catalog, not when exploitation began.
      description:
        "Flaws confirmed as used in attacks, by the month CISA added them to its list, not when attacks began",
      body: <ExploitationChart frequency={frequency} />,
    },
    {
      id: "recently-exploited",
      title: "Recently exploited",
      description: "Newest flaws known to be used in attacks",
      body: <RecentlyExploited items={recentlyExploited} />,
    },
    {
      id: "most-reported",
      title: "Most reported organisations",
      // Counts evidenced victims only (#22, most-reported `rule`).
      description:
        "Named by a source as breached, attacked or hit in the last 30 days. Makers of flawed products, researchers and companies only mentioned are not counted.",
      body: <MostReported items={mostReported} />,
    },
    {
      id: "sources",
      title: "Source status",
      description: "When each source was last checked",
      body: sourceStatus,
    },
  ];
}
