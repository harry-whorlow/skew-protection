import { createFileRoute } from "@tanstack/react-router";
import { useRef, useState, type ReactNode } from "react";
import { DEPLOY_ID } from "~/deploy";
import { deployLabel } from "~/deploy-color";
import { whoServedMe, whoServedMeGet } from "~/serverFns";
import badgeImgUrl from "~/generated/deploy-badge-img.svg?url";

export const Route = createFileRoute("/")({
  component: Home,
});

type Method = "GET" | "POST";
type Served = Awaited<ReturnType<typeof whoServedMe>>;
type ImageStatus = "loading" | "loaded" | "failed";

type Entry =
  | { kind: "fn"; id: number; served: Served }
  | { kind: "error"; id: number; method: Method; message: string; at: string }
  | { kind: "img"; id: number; src: string; at: string; status: ImageStatus };

function Home() {
  const [entries, setEntries] = useState<Entry[]>([]);
  const nextId = useRef(0);

  const add = (entry: Entry) => setEntries((prev) => [entry, ...prev]);

  const call = async (method: Method) => {
    const id = nextId.current++;
    try {
      const served = await (method === "GET"
        ? whoServedMeGet()
        : whoServedMe());
      add({ kind: "fn", id, served });
    } catch (e) {
      add({
        kind: "error",
        id,
        method,
        message: String(e),
        at: new Date().toISOString(),
      });
    }
  };

  // Adds an <img> pointing at this deploy's build-time SVG. The extra query
  // param makes every click a real request instead of a browser cache hit;
  // the ?dpl= param the build put on the URL is kept.
  const loadImage = () => {
    const url = new URL(badgeImgUrl, window.location.href);
    // A data: URI would mean Vite inlined the file; use it untouched.
    if (url.protocol !== "data:") {
      url.searchParams.set("_", Date.now().toString());
    }
    add({
      kind: "img",
      id: nextId.current++,
      src: url.protocol === "data:" ? badgeImgUrl : url.pathname + url.search,
      at: new Date().toISOString(),
      status: "loading",
    });
  };

  const setImageStatus = (id: number, status: ImageStatus) =>
    setEntries((prev) =>
      prev.map((e) => (e.kind === "img" && e.id === id ? { ...e, status } : e)),
    );

  return (
    <main>
      <section className="card">
        <div className="card-head">
          <h2 className="card-title">Tests</h2>
          {entries.length > 0 && (
            <button className="link-btn" onClick={() => setEntries([])}>
              Clear results
            </button>
          )}
        </div>
        <p className="card-body">
          Each test makes a request pinned to the deploy this tab was loaded
          from. Run them before and after the new deploy goes live, then open
          the code-split route tab for the chunk, loader and CSS tests.
        </p>

        <div className="tests">
          <TestRow
            method="POST"
            name="Server function"
            desc="Sends the deploy ID as the X-Netlify-Deploy-ID header."
          >
            <button className="btn btn-secondary" onClick={() => call("POST")}>
              Run
            </button>
          </TestRow>
          <TestRow
            method="GET"
            name="Server function"
            desc="Payload goes in the query string; same header."
          >
            <button className="btn btn-secondary" onClick={() => call("GET")}>
              Run
            </button>
          </TestRow>
          <TestRow
            method="IMG"
            name="Image asset"
            desc="An SVG drawn at build time in this deploy's colour, pinned with ?dpl=."
          >
            <button className="btn btn-secondary" onClick={loadImage}>
              Load
            </button>
          </TestRow>
        </div>

        {entries.length > 0 && (
          <ul className="log">
            {entries.map((e) => (
              <LogEntry key={e.id} entry={e} onImage={setImageStatus} />
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}

function TestRow(props: {
  method: string;
  name: string;
  desc: string;
  children: ReactNode;
}) {
  return (
    <div className="test">
      <span className="method">{props.method}</span>
      <div className="test-text">
        <div className="test-name">{props.name}</div>
        <div className="test-desc">{props.desc}</div>
      </div>
      {props.children}
    </div>
  );
}

function LogEntry({
  entry: e,
  onImage,
}: {
  entry: Entry;
  onImage: (id: number, status: ImageStatus) => void;
}) {
  if (e.kind === "error") {
    return (
      <li className="err">
        <div className="log-line">
          <span className="method">{e.method}</span>
          {e.message}
        </div>
        <small>{e.at}</small>
      </li>
    );
  }

  if (e.kind === "img") {
    const failed = e.status === "failed";
    return (
      <li className={failed ? "err" : "ok"}>
        <div className="log-line">
          {!failed && <span className="badge">{e.status}</span>}
          <span className="method">IMG</span>
          {failed
            ? "This deploy's image didn't load (old file gone?)"
            : "Image built for this deploy"}
        </div>
        <img
          className="log-img"
          src={e.src}
          alt="Deploy badge"
          hidden={failed}
          onLoad={() => onImage(e.id, "loaded")}
          onError={() => onImage(e.id, "failed")}
        />
        <small>
          {e.src} · {e.at}
        </small>
      </li>
    );
  }

  const r = e.served;
  const same = r.deployId === DEPLOY_ID;
  return (
    <li className={same ? "ok" : "skew"}>
      <div className="log-line">
        <span className="badge">{same ? "same deploy" : "skew"}</span>
        <span className="method">{r.method}</span>
        server <code>{deployLabel(r.deployId)}</code> (release {r.release}) ·
        client <code>{deployLabel(DEPLOY_ID)}</code>
      </div>
      <small>
        X-Netlify-Deploy-ID: {r.receivedDeployHeader ?? "(none)"} · {r.servedAt}
      </small>
    </li>
  );
}
