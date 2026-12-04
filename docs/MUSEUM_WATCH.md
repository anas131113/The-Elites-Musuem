# Museum Watch 2046

Open the public 3D Logs room at /museum-watch or from the Défis menu. It starts inside. To connect a hallway door, use the route or mount WatchRoom with the hallway return callback. /admin/logs opens the separately authenticated administrator dashboard.

## Configure the museum

1. Deploy the standalone Museum Watch service with persistent SQLite storage and HTTPS.
2. Set `VITE_MUSEUM_WATCH_URL` to its origin at museum build time. Configure the museum origin in the service's `WATCH_ORIGINS`.
3. Set Pages runtime `WATCH_INGEST_URL` to the same service origin and `WATCH_SERVER_KEY` to the service's trusted ingestion key. Use Pages secrets for the key.
4. For a local smoke test, use the Watch service at `http://127.0.0.1:8787`, Vite at `http://127.0.0.1:5174`, and `npm run dev:api` for Cloudflare Functions.

The dashboard collects new errors from this museum once telemetry is configured. Browser capture covers runtime, React, Three.js loading, WebGL, catalogue failures, and instrumented API requests, including Cyber Escape. The Pages middleware records API 5xx responses and uncaught exceptions. DocAgent also reports failures after a streaming response starts. This integration does not backfill GitHub Actions, Cloudflare history, or browser console history. Browser errors raised before collector startup and handled errors in uninstrumented code are outside the capture scope.

Public room panels show sanitized aggregates. Detailed messages, traces, notes, and exports require administrator sign-in. Museum and dashboard event data lives on the service volume. Keep databases, credentials, and raw logs out of Git.
