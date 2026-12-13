import { useEffect, useState } from "react";
import type { StaticData } from "./types";
import { loadStaticData } from "./data";
import { hrefForPage, hrefForTab, useLocationState, type LocationState } from "./navigation";
import { Footer } from "./components/Footer";
import { Header } from "./components/Header";
import { Icon } from "./components/Icons";
import { IntegrityMismatch } from "./components/IntegrityMismatch";
import { Tabs } from "./components/Tabs";
import { StudyGuideBanner } from "./components/StudyGuideBanner";
import { CalloutBanner } from "./components/CalloutBanner";
import { dismissStudyGuide, isStudyGuideDismissed, reopenStudyGuide } from "./studyGuide";
import { Overview } from "./pages/Overview";
import { SealedPredictions } from "./pages/SealedPredictions";
import { StatinCombinations } from "./pages/StatinCombinations";
import { RestProteins } from "./pages/RestProteins";
import { LiveExplorerPage } from "./pages/LiveExplorerPage";
import { MethodsProvenance } from "./pages/MethodsProvenance";
import { DataDownloads } from "./pages/DataDownloads";
import { ReviewerGuide } from "./pages/ReviewerGuide";
import { Citation } from "./pages/Citation";
import { NotFound } from "./pages/NotFound";

const DISCLAIMER =
  "Research Use Only — Computational hypothesis tool; not validated for clinical or diagnostic decisions.";

type Location = LocationState & { navigate: (search: string) => void };

function AppShell({ data, location }: { data: StaticData; location: Location }) {
  const { tab, page, notice, navigate } = location;
  const blindMode = data.overview.blind_mode;
  const [guideOpen, setGuideOpen] = useState(
    () => !isStudyGuideDismissed(blindMode),
  );
  const openGuide = () => {
    reopenStudyGuide(blindMode);
    setGuideOpen(true);
  };
  const closeGuide = () => {
    dismissStudyGuide(blindMode);
    setGuideOpen(false);
  };
  let content;

  if (tab === "predictions") {
    content = (
      <SealedPredictions
        view={data.predictions}
        provenance={data.provenance}
        wetlab={data.wetlab}
      />
    );
  } else if (tab === "statin") {
    content = <StatinCombinations payload={data.statin} wetlab={data.wetlab} />;
  } else if (tab === "proteins") {
    content = <RestProteins payload={data.restProteins} />;
  } else if (tab === "explorer") {
    content = (
      <LiveExplorerPage
        blindMode={data.overview.blind_mode === "ON"}
        compounds={data.compounds.compounds}
        manifest={data.predictions.manifest}
        provenance={data.provenance}
      />
    );
  } else if (page === "methods") {
    content = (
      <MethodsProvenance evaluation={data.modelEvaluation} provenance={data.provenance} />
    );
  } else if (page === "downloads") {
    content = <DataDownloads overview={data.overview} />;
  } else if (page === "reviewer") {
    content = <ReviewerGuide onNavigate={navigate} />;
  } else if (page === "citation") {
    content = <Citation />;
  } else if (page === "404") {
    content = <NotFound requested={new URLSearchParams(window.location.search).get("page")} />;
  } else {
    content = (
      <Overview
        overview={data.overview}
        predictions={data.predictions}
        provenance={data.provenance}
        onNavigate={navigate}
      />
    );
  }

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">
        Skip to main content
      </a>
      <Header
        overview={data.overview}
        provenance={data.provenance}
        onOpenStudyGuide={openGuide}
        studyGuideOpen={guideOpen}
      />
      {page !== "404" ? (
        <div className="mx-auto w-full max-w-[1440px] px-5 pt-3">
          <StudyGuideBanner
            open={guideOpen}
            onDismiss={closeGuide}
            blindMode={blindMode}
          />
        </div>
      ) : null}
      <Tabs activeTab={tab} onNavigate={navigate} />
      <main id="main-content" className="app-main">
        {notice ? (
          <div className="mb-4">
            <CalloutBanner tone="warning" title="Navigation notice">
              {notice}{" "}
              <a href="?" className="underline">
                Return to Overview
              </a>
            </CalloutBanner>
          </div>
        ) : null}
        {content}
      </main>
      <Footer provenance={data.provenance} disclaimer={data.overview.disclaimer} />
    </div>
  );
}

function FallbackShell({ error }: { error?: string }) {
  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">
        Skip to main content
      </a>
      <header className="app-header">
        <div className="header-inner">
          <div className="brand">
            <div className="brand-mark" aria-hidden="true">
              TN
            </div>
            <div>
              <p className="brand-title">TNBC Ferroptosis–Statin Companion</p>
              <p className="brand-subtitle">v1.0-paper</p>
            </div>
          </div>
          <div className="chip-row">
            <span className="chip chip--pending">
              <Icon name="clock" />
              Leakage Audit: PENDING
            </span>
            <span className="chip chip--mono">
              Git {__GIT_TAG__} / {__GIT_COMMIT__}
            </span>
            <span className="chip">
              <Icon name="lock" />
              BLIND_MODE ON
            </span>
            <span className="chip chip--disclaimer">{DISCLAIMER}</span>
          </div>
        </div>
      </header>
      <main id="main-content" className="app-main">
        {error ? (
          <IntegrityMismatch detail={error} />
        ) : (
          <p className="text-[var(--text-muted)]" aria-busy="true">
            Loading static data…
          </p>
        )}
      </main>
      <footer className="footer">
        <div className="footer-inner">
          <span>Research Use Only</span>
          <span className="mono">
            Git {__GIT_TAG__} / {__GIT_COMMIT__} · UTC {__BUILD_TIMESTAMP_UTC__}
          </span>
        </div>
        <div className="print-footer">
          Git {__GIT_TAG__} / {__GIT_COMMIT__} · UTC {__BUILD_TIMESTAMP_UTC__} · Research Use
          Only
        </div>
      </footer>
    </div>
  );
}

export default function App() {
  const location = useLocationState();
  const [data, setData] = useState<StaticData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    loadStaticData()
      .then((payload) => {
        if (!cancelled) setData(payload);
      })
      .catch((caught: unknown) => {
        if (!cancelled) {
          setError(caught instanceof Error ? caught.message : "Static data could not be loaded.");
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (error) return <FallbackShell error={error} />;
  if (!data) return <FallbackShell />;
  return <AppShell data={data} location={location} />;
}

export { hrefForPage, hrefForTab };
