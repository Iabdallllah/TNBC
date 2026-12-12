import { useEffect, useState } from "react";
import type { PageId, TabId } from "./types";

export const VALID_TABS: TabId[] = ["predictions", "statin", "proteins", "explorer"];
export const VALID_PAGES: PageId[] = ["methods", "downloads", "reviewer", "citation", "404"];

export interface LocationState {
  tab: TabId | null;
  page: PageId | null;
  notice: string | null;
}

export function parseLocation(search: string): LocationState {
  const params = new URLSearchParams(search);
  const rawTab = params.get("tab");
  const rawPage = params.get("page");

  if (rawTab) {
    if ((VALID_TABS as string[]).includes(rawTab)) {
      return { tab: rawTab as TabId, page: null, notice: null };
    }
    return {
      tab: null,
      page: null,
      notice: `Unknown tab "${rawTab}". Showing Overview.`,
    };
  }

  if (rawPage) {
    if ((VALID_PAGES as string[]).includes(rawPage)) {
      return { tab: null, page: rawPage as PageId, notice: null };
    }
    return {
      tab: null,
      page: "404",
      notice: `Unknown page "${rawPage}".`,
    };
  }

  return { tab: null, page: null, notice: null };
}

export function hrefForTab(tab: TabId): string {
  return `?tab=${tab}`;
}

export function hrefForPage(page: PageId): string {
  return `?page=${page}`;
}

export function useLocationState() {
  const [state, setState] = useState<LocationState>(() =>
    parseLocation(window.location.search),
  );

  useEffect(() => {
    const onPopState = () => setState(parseLocation(window.location.search));
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  const navigate = (search: string) => {
    window.history.pushState({}, "", search);
    setState(parseLocation(search));
  };

  return { ...state, navigate };
}
