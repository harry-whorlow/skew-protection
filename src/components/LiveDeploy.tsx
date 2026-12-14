import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { DEPLOY_ID } from "~/deploy";
import { deployLabel } from "~/deploy-color";
import { latestDeploy } from "~/serverFns";

// How often to ask which deploy is live. One steady pace, building or not, so
// the indicator keeps a calm rhythm. latestDeploy() caches for 2s per function
// instance, so several open tabs don't each render the site.
const POLL_MS = 5_000;
// A check shows for at least one full, slow dim of the dot, so a quick request
// doesn't make it twitch.
const MIN_FLASH_MS = 1_200;

type LiveDeploy = {
  // The currently published deploy, or null until the first answer (and
  // always null locally, where latestDeploy() has no site URL to fetch).
  liveId: string | null;
  // True once a deploy other than this tab's is live.
  isNewer: boolean;
  // Poll status, for the indicator in the banner.
  checking: boolean;
  lastCheckedAt: number | null;
  // "local": no Netlify site to ask. "error": the last request failed.
  failed: "local" | "error" | null;
  intervalMs: number;
};

const Ctx = createContext<LiveDeploy | null>(null);

export function useLiveDeploy() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useLiveDeploy needs a <LiveDeployProvider>");
  return ctx;
}

// One poller for the whole page. It checks on an interval while the tab is
// visible, and straight away when the tab becomes visible again: the moment a
// presenter switches back to an old tab is when the indicator matters.
export function LiveDeployProvider({ children }: { children: ReactNode }) {
  const [liveId, setLiveId] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const [lastCheckedAt, setLastCheckedAt] = useState<number | null>(null);
  const [failed, setFailed] = useState<"local" | "error" | null>(null);
  const inFlight = useRef(false);
  const intervalMs = POLL_MS;

  const check = useCallback(async () => {
    if (inFlight.current || document.visibilityState !== "visible") return;
    inFlight.current = true;
    setChecking(true);
    const startedAt = Date.now();
    try {
      const { deployId, available } = await latestDeploy();
      if (deployId) setLiveId(deployId);
      setFailed(available ? null : "local");
    } catch {
      // Not on Netlify, or a transient failure: keep the last answer.
      setFailed("error");
    } finally {
      // Keep the "checking" flash visible even when the request is quick.
      const wait = MIN_FLASH_MS - (Date.now() - startedAt);
      if (wait > 0) await new Promise((r) => setTimeout(r, wait));
      inFlight.current = false;
      setChecking(false);
      setLastCheckedAt(Date.now());
    }
  }, []);

  useEffect(() => {
    check();
    const timer = setInterval(check, intervalMs);
    const onVisible = () => {
      if (document.visibilityState === "visible") check();
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
    };
  }, [check, intervalMs]);

  const isNewer = liveId !== null && liveId !== DEPLOY_ID;

  return (
    <Ctx.Provider
      value={{
        liveId,
        isNewer,
        checking,
        lastCheckedAt,
        failed,
        intervalMs,
      }}
    >
      {children}
    </Ctx.Provider>
  );
}

// Shown at the top of the banner once this tab is running an old deploy.
export function NewDeployIndicator() {
  const { liveId, isNewer } = useLiveDeploy();
  if (!isNewer || !liveId) return null;

  return (
    <div className="banner-alert" role="status">
      <span className="pulse-dot" aria-hidden />
      <div className="banner-alert-text">
        <strong>New deploy available</strong>
        <span>
          <code>{deployLabel(liveId)}</code> is live. This tab is still on{" "}
          <code>{deployLabel(DEPLOY_ID)}</code>.
        </span>
      </div>
      <div className="banner-alert-actions">
        <a href="/" target="_blank" rel="noreferrer">
          New tab
        </a>
        <button type="button" onClick={() => window.location.reload()}>
          Reload
        </button>
      </div>
    </div>
  );
}

// The "Live" row in the banner: which deploy is published right now, compared
// with this tab's. The text only changes when the answer does (no ticking
// timer), and a check in progress just softly dims the dot.
export function PollStatus() {
  const { checking, liveId, lastCheckedAt, failed, intervalMs, isNewer } =
    useLiveDeploy();

  const state = failed
    ? "off"
    : isNewer
      ? "newer"
      : lastCheckedAt === null
        ? "waiting"
        : "same";

  const text =
    failed === "local"
      ? "Needs Netlify"
      : failed === "error"
        ? "Can't reach the site, retrying"
        : isNewer && liveId
          ? (
              <>
                <code>{deployLabel(liveId)}</code> is newer
              </>
            )
          : lastCheckedAt === null
            ? "Checking…"
            : "Same as this tab";

  const checkedAt =
    lastCheckedAt === null
      ? ""
      : ` Last checked ${new Date(lastCheckedAt).toLocaleTimeString()}.`;

  return (
    <span
      className={`poll-status is-${state}${checking ? " is-checking" : ""}`}
      title={`Asks which deploy is live every ${intervalMs / 1000}s while this tab is visible.${checkedAt}`}
      aria-busy={checking}
    >
      <span className="poll-dot" aria-hidden />
      {text}
    </span>
  );
}
