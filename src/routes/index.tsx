import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { DEPLOY_ID } from "~/deploy";
import { latestDeploy, triggerDeploy, whoServedMe } from "~/serverFns";

const POLL_MS = 10_000;
const GIVE_UP_MS = 6 * 60_000;

export const Route = createFileRoute("/")({
  component: Home,
});

type Result = Awaited<ReturnType<typeof whoServedMe>>;

type DeployState =
  | { status: "idle" }
  | { status: "pending" }
  | { status: "building"; startedMs: number; elapsedS: number }
  | { status: "live"; deployId: string; tookS: number }
  | { status: "timeout" }
  | { status: "error"; message: string };

function Home() {
  const [results, setResults] = useState<
    Array<Result | { error: string; at: string }>
  >([]);
  const [deploy, setDeploy] = useState<DeployState>({ status: "idle" });
  const [password, setPassword] = useState("");

  const call = async () => {
    try {
      const r = await whoServedMe();
      setResults((prev) => [r, ...prev]);
    } catch (e) {
      setResults((prev) => [
        { error: String(e), at: new Date().toISOString() },
        ...prev,
      ]);
    }
  };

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
      });
    } catch (e) {
      setDeploy({ status: "error", message: String(e) });
    }
  };

  // While building, tick the elapsed timer every second and ask which deploy
  // is live every POLL_MS. Done when it is no longer this tab's deploy.
  const building = deploy.status === "building";
  useEffect(() => {
    if (deploy.status !== "building") return;
    const { startedMs } = deploy;
    let stopped = false;

    const tick = setInterval(() => {
      setDeploy((d) =>
        d.status === "building"
          ? { ...d, elapsedS: Math.round((Date.now() - d.startedMs) / 1000) }
          : d,
      );
    }, 1000);

    const poll = async () => {
      if (stopped) return;
      const tookS = Math.round((Date.now() - startedMs) / 1000);
      try {
        const { deployId } = await latestDeploy();
        if (stopped) return;
        if (deployId && deployId !== DEPLOY_ID) {
          setDeploy({ status: "live", deployId, tookS });
          return;
        }
      } catch {
        // Transient failure; try again on the next poll.
      }
      if (Date.now() - startedMs > GIVE_UP_MS) {
        setDeploy({ status: "timeout" });
        return;
      }
      timer = setTimeout(poll, POLL_MS);
    };
    let timer = setTimeout(poll, POLL_MS);

    return () => {
      stopped = true;
      clearInterval(tick);
      clearTimeout(timer);
    };
    // Only restart when a new build starts, not on every timer tick.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [building]);

  const deployLabel =
    deploy.status === "pending"
      ? "Starting…"
      : building
        ? "Building…"
        : "Deploy new release";

  return (
    <main>
      <h1>Skew protection demo</h1>
      <p className="lede">
        Start a new deploy, then keep using this tab. With skew protection it
        keeps talking to the deploy it was loaded from.
      </p>

      <section className="card">
        <div className="step-head">
          <span className="step-num">1</span>
          <h2>Start a new deploy</h2>
        </div>
        <p className="step-body">
          Rebuilds the site with a new deploy ID, so every chunk gets a new
          hash. Keep this tab open while it builds. Needs the demo password.
        </p>
        <form className="actions" onSubmit={startDeploy}>
          <input
            className="input"
            type="password"
            placeholder="Deploy password"
            aria-label="Deploy password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            disabled={deploy.status === "pending" || building}
            required
          />
          <button
            className="btn"
            type="submit"
            disabled={deploy.status === "pending" || building || !password}
          >
            {(deploy.status === "pending" || building) && (
              <span className="spinner" aria-hidden />
            )}
            {deployLabel}
          </button>
        </form>

        {deploy.status === "building" && (
          <div className="note note-info" aria-live="polite">
            <p>
              Building on Netlify…{" "}
              <span className="timer">{formatElapsed(deploy.elapsedS)}</span>
            </p>
            <small>
              Usually 1–2 minutes. This page checks every {POLL_MS / 1000}s.
            </small>
          </div>
        )}
        {deploy.status === "live" && (
          <div className="note note-ok" aria-live="polite">
            <p>
              <strong>
                Deploy <code>{deploy.deployId.slice(-6)}</code> is live
              </strong>{" "}
              (took {formatElapsed(deploy.tookS)}).
            </p>
            <small>
              This tab is still on the old deploy. Try step 2 now, then{" "}
              <a href="/" target="_blank" rel="noreferrer">
                open a new tab
              </a>{" "}
              to see the new banner.
            </small>
          </div>
        )}
        {deploy.status === "timeout" && (
          <div className="note note-warn">
            <p>
              No new deploy went live within {GIVE_UP_MS / 60_000} minutes.
            </p>
            <small>
              It may still be queued, or the build failed. Check the Netlify
              deploy log.
            </small>
          </div>
        )}
        {deploy.status === "error" && (
          <div className="note note-err" role="alert">
            <p>{deploy.message}</p>
          </div>
        )}
      </section>

      <section className="card">
        <div className="step-head">
          <span className="step-num">2</span>
          <h2>Use this (now old) tab</h2>
        </div>
        <p className="step-body">
          Call the server function, or open the code-split route above. Don't
          reload.
        </p>
        <div className="actions">
          <button className="btn btn-secondary" onClick={call}>
            Call server function
          </button>
        </div>

        {results.length > 0 && (
          <ul className="log">
            {results.map((r, i) =>
              "error" in r ? (
                <li key={i} className="err">
                  <div className="log-line">{r.error}</div>
                  <small>{r.at}</small>
                </li>
              ) : (
                <li key={i} className={r.deployId === DEPLOY_ID ? "ok" : "skew"}>
                  <div className="log-line">
                    <span className="badge">
                      {r.deployId === DEPLOY_ID ? "same deploy" : "skew"}
                    </span>
                    server <code>{r.deployId.slice(-6)}</code> (release{" "}
                    {r.release}) · client <code>{DEPLOY_ID.slice(-6)}</code>
                  </div>
                  <small>
                    X-Netlify-Deploy-ID: {r.receivedDeployHeader ?? "(none)"} ·{" "}
                    {r.servedAt}
                  </small>
                </li>
              ),
            )}
          </ul>
        )}
      </section>
    </main>
  );
}

const formatElapsed = (s: number) =>
  `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
