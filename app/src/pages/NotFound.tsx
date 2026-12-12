import { hrefForPage, hrefForTab } from "../navigation";

export function NotFound({ requested }: { requested?: string | null }) {
  return (
    <div className="space-y-4">
      <p className="section-kicker">404</p>
      <h1 className="m-0 text-2xl font-semibold">Page not found</h1>
      <p className="m-0 text-sm text-[var(--text-secondary)]">
        {requested
          ? `The requested view "${requested}" is not part of this static release.`
          : "The requested view is not part of this static release."}
      </p>
      <div className="flex flex-wrap gap-2">
        <a className="chip" href="?">
          Overview
        </a>
        <a className="chip" href={hrefForTab("predictions")}>
          Sealed Predictions
        </a>
        <a className="chip" href={hrefForPage("reviewer")}>
          Reviewer Guide
        </a>
      </div>
    </div>
  );
}
