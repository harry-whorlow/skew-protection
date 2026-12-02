import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { RELEASE } from "~/release";
import { whoServedMe } from "~/serverFns";

export const Route = createFileRoute("/")({
  component: Home,
});

type Result = Awaited<ReturnType<typeof whoServedMe>>;

function Home() {
  const [results, setResults] = useState<
    Array<Result | { error: string; at: string }>
  >([]);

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

  return (
    <main>
      <h1>Something demo</h1>

      <button onClick={call} style={{ fontSize: 16, padding: "8px 14px" }}>
        Call server function
      </button>

      <ul style={{ listStyle: "none", padding: 0 }}>
        {results.map((r, i) =>
          "error" in r ? (
            <li key={i} style={rowStyle("#fdd")}>
              ❌ {r.at}: {r.error}
            </li>
          ) : (
            <li
              key={i}
              style={rowStyle(r.release === RELEASE ? "#dfd" : "#fed")}
            >
              {r.release === RELEASE ? "✅ same release" : "⚠️ SKEW"} — server
              release {r.release} (deploy {r.deployId}), client release{" "}
              {RELEASE}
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

const rowStyle = (background: string) => ({
  background,
  padding: 10,
  borderRadius: 6,
  marginBottom: 8,
  fontFamily: "ui-monospace, monospace",
  fontSize: 13,
});
