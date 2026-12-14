import { useEffect, useState, type FormEvent } from "react";
import { DEPLOY_ID } from "~/deploy";
import { deployLabel } from "~/deploy-color";
import { triggerDeploy } from "~/serverFns";
import { useLiveDeploy } from "./LiveDeploy";

const GIVE_UP_MS = 6 * 60_000;

type DeployState =
  | { status: "idle" }
  | { status: "pending" }
  | {
      status: "building";
      startedMs: number;
      elapsedS: number;
      // The deploy that was live when the build started; done when it changes.
      fromLiveId: string;
    }
  | { status: "live"; deployId: string; tookS: number }
  | { status: "timeout" }
  | { status: "error"; message: string };

// Lives in the root layout's banner, so a build keeps being tracked while the
// presenter moves between routes.
export function DeployControl() {
  const [deploy, setDeploy] = useState<DeployState>({ status: "idle" });
  const [password, setPassword] = useState("");
  const { liveId } = useLiveDeploy();

  const startDeploy = async (e: FormEvent) => {
    e.preventDefault();
    setDeploy({ status: "pending" });
    try {
      const r = await triggerDeploy({ data: { password } });
      if (!r.ok) {
        setDeploy({ status: "error", message: "Wrong password." });
        return;
      }
      setPassword("");
      setDeploy({
        status: "building",
        startedMs: Date.now(),
        elapsedS: 0,
        fromLiveId: liveId ?? DEPLOY_ID,
      });
    } catch (e) {
      setDeploy({ status: "error", message: String(e) });
    }
  };

  // While building, tick the elapsed timer every second.
  const building = deploy.status === "building";
  useEffect(() => {
    if (!building) return;
    const tick = setInterval(() => {
      setDeploy((d) => {
        if (d.status !== "building") return d;
        if (Date.now() - d.startedMs > GIVE_UP_MS) return { status: "timeout" };
        return {
          ...d,
          elapsedS: Math.round((Date.now() - d.startedMs) / 1000),
        };
      });
    }, 1000);
    return () => {
      clearInterval(tick);
    };
  }, [building]);

  // Done when the shared poller sees a different deploy go live.
  useEffect(() => {
    if (deploy.status !== "building" || !liveId) return;
    if (liveId === deploy.fromLiveId) return;
    setDeploy({
      status: "live",
      deployId: liveId,
      tookS: Math.round((Date.now() - deploy.startedMs) / 1000),
    });
  }, [liveId, deploy]);

  const busy = deploy.status === "pending" || building;

  return (
    <div className="banner-deploy">
      <form className="banner-form" onSubmit={startDeploy}>
        <input
          className="banner-input"
          type="password"
          placeholder="Deploy password"
          aria-label="Deploy password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          disabled={busy}
          required
        />
        <button
          className="banner-btn"
          type="submit"
          disabled={busy || !password}
        >
          {busy && <span className="spinner" aria-hidden />}
          {deploy.status === "pending"
            ? "Starting…"
            : building
              ? "Building…"
              : "Deploy new release"}
        </button>
      </form>

      <div
        className={`banner-status banner-status-${deploy.status}`}
        aria-live="polite"
        role={deploy.status === "error" ? "alert" : undefined}
      >
        {deploy.status === "idle" &&
          "Rebuilds the site with a new deploy ID, so every chunk and asset gets a new hash."}
        {deploy.status === "pending" && "Calling the build hook…"}
        {deploy.status === "building" && (
          <>
            Building on Netlify{" "}
            <span className="timer">{formatElapsed(deploy.elapsedS)}</span>.
            Usually 1–2 minutes.
          </>
        )}
        {deploy.status === "live" && (
          <>
            <strong>
              Deploy <code>{deployLabel(deploy.deployId)}</code> is live
            </strong>{" "}
            (took {formatElapsed(deploy.tookS)}). Run the tests without
            reloading this tab.
          </>
        )}
        {deploy.status === "timeout" && (
          <>
            No new deploy went live within {GIVE_UP_MS / 60_000} minutes. It may
            still be queued, or the build failed; check the Netlify deploy log.
          </>
        )}
        {deploy.status === "error" && deploy.message}
      </div>
    </div>
  );
}

const formatElapsed = (s: number) =>
  `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
