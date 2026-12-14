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

  return (
    <main>
      <h1>Something demo</h1>

      <section style={stepStyle}>
        <strong>1. Start a new deploy</strong>
        <p style={{ margin: "6px 0 10px" }}>
          Rebuilds the site with a new deploy ID, so every chunk gets a new
          hash. Keep this tab open while it builds. Needs the demo password.
        </p>
        <form onSubmit={startDeploy} style={{ display: "flex", gap: 8 }}>
          <input
            type="password"
            placeholder="Deploy password"
            aria-label="Deploy password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            disabled={deploy.status === "pending" || building}
            required
            style={{ fontSize: 16, padding: "8px 10px" }}
          />
          <button
            type="submit"
            disabled={deploy.status === "pending" || building || !password}
            style={buttonStyle}
          >
            {deploy.status === "pending"
              ? "Starting…"
              : building
                ? "Building…"
                : "Deploy new release"}
          </button>
        </form>
        {deploy.status === "building" && (
          <p style={noteStyle("#eef4ff")}>
            ⏳ Building on Netlify… {formatElapsed(deploy.elapsedS)}
            <br />
            <small>
              Usually 1–2 minutes. This page checks every{" "}
              {POLL_MS / 1000}s.
            </small>
          </p>
        )}
        {deploy.status === "live" && (
          <p style={noteStyle("#dfd")}>
            ✅ New deploy <code>{deploy.deployId.slice(-6)}</code> is live
            (took {formatElapsed(deploy.tookS)}). This tab is still on the old
            deploy. Try step 2 now, then{" "}
            <a href="/" target="_blank" rel="noreferrer">
              open a new tab
            </a>{" "}
            to see the new banner.
          </p>
        )}
        {deploy.status === "timeout" && (
          <p style={noteStyle("#fed")}>
            ⚠️ No new deploy went live within {GIVE_UP_MS / 60_000} minutes. It
            may still be queued, or the build failed. Check the Netlify deploy
            log.
          </p>
        )}
        {deploy.status === "error" && (
          <p style={{ margin: "10px 0 0", color: "#b00" }}>
            ❌ {deploy.message}
          </p>
        )}
      </section>

      <section style={stepStyle}>
        <strong>2. Use this (now old) tab</strong>
        <p style={{ margin: "6px 0 10px" }}>
          Call the server function, or open the code-split route above.
        </p>
        <button onClick={call} style={buttonStyle}>
          Call server function
        </button>
      </section>

      <ul style={{ listStyle: "none", padding: 0 }}>
        {results.map((r, i) =>
          "error" in r ? (
            <li key={i} style={rowStyle("#fdd")}>
              ❌ {r.at}: {r.error}
            </li>
          ) : (
            <li
              key={i}
              style={rowStyle(r.deployId === DEPLOY_ID ? "#dfd" : "#fed")}
            >
              {r.deployId === DEPLOY_ID ? "✅ same deploy" : "⚠️ SKEW"} —
              server deploy {r.deployId} (release {r.release}), client deploy{" "}
              {DEPLOY_ID}
              <br />
              <small>
                X-Netlify-Deploy-ID received:{" "}
                {r.receivedDeployHeader ?? "(none)"} · {r.servedAt}
              </small>
            </li>
          ),
        )}
      </ul>
    </main>
  );
}

const stepStyle = {
  border: "1px solid #ddd",
  borderRadius: 8,
  padding: 14,
  marginBottom: 14,
};

const buttonStyle = { fontSize: 16, padding: "8px 14px" };

const noteStyle = (background: string) => ({
  background,
  margin: "10px 0 0",
  padding: 10,
  borderRadius: 6,
});

const formatElapsed = (s: number) =>
  `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

const rowStyle = (background: string) => ({
  background,
  padding: 10,
  borderRadius: 6,
  marginBottom: 8,
  fontFamily: "ui-monospace, monospace",
  fontSize: 13,
});
