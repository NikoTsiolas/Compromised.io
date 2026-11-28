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
      // One title and sentence on both pages (#19 finish review), from the incident log.
      title: "Flaws attackers are using",
      description:
        "Security flaws newly confirmed as used in attacks, each month, from the US government’s list. Months in teal were unusually busy.",
      body: <ExploitationChart frequency={frequency} />,
    },
    {
      id: "recently-exploited",
      title: "Recently exploited",
      description: "The newest flaws known to be used in attacks, in products people use.",
      body: <RecentlyExploited items={recentlyExploited} />,
    },
    {
      id: "most-reported",
      title: "Most reported organisations",
      description: "Named in the most events, last 30 days",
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
