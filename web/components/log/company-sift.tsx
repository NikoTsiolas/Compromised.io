"use client";

// "Show only this company" from a post's corner actions (#19): on the incident log it narrows the
// posts in place through this context; elsewhere (search, lookup, an event's page) the action is
// a link to the log with `?company=`, which the log reads.
import { createContext, useContext } from "react";

export const CompanySift = createContext<((company: string | null) => void) | null>(null);

export const useCompanySift = () => useContext(CompanySift);

/** The company the posts are narrowed to, for the overview's list to show as chosen. */
export const ChosenCompany = createContext<string | null>(null);
