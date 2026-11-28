"use client";

// The place chosen on the compact globe (#19), shared by the globe and the incident list beside
// it: choosing a dot (or a place in the list under the globe) narrows the posts to the incidents
// at organisations based there. Outside the incident log (the sample preview's parts, tests) the
// globe works on its own.
import { createContext, useContext } from "react";

export type ChosenPlace = { code: string; name: string; count: number; ids: string[] };

export const PlaceChoice = createContext<{
  place: ChosenPlace | null;
  choose: (place: ChosenPlace | null) => void;
} | null>(null);

export const usePlaceChoice = () => useContext(PlaceChoice);
