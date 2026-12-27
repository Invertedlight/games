# Solitaire

Klondike, Spider, and FreeCell in a responsive progressive web app, with a native SwiftUI app in [`swiftui/`](swiftui/).

The web app lives at the repository root. It supports Draw 1 and Draw 3 Klondike, Spider with 1, 2, or 4 suits, and FreeCell with supermoves and optional safe auto-move. Games save in the browser, work offline after the first visit, and can be added to an iPhone or iPad Home Screen or a macOS Dock.

## Play locally

```bash
npm install
npm test
npm run dev
```

Open the URL Vite prints. Production build:

```bash
npm run build
npm run preview
```

## Controls

- Drag a card or stack with mouse or touch.
- Tap or click a card to send it to the best legal spot.
- Double-tap or double-click to send a card to its foundation.
- On Klondike, tap the stock to draw. On Spider, tap the stock to deal a row.
- macOS and desktop shortcuts: `Cmd/Ctrl+Z` undo, `H` hint, `N` new deal.

## Kubernetes

The container serves the static PWA with nginx on port 8080 as a non-root user. `GET /healthz` returns `200 OK`. Hashed files under `/assets/` are cached for a year. `index.html`, `sw.js`, and the web manifest are served with no-cache headers so a new deploy is picked up.

```bash
docker build -t solitaire-pwa .
docker run --rm -p 8080:8080 solitaire-pwa
```

Example manifests:

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: solitaire
spec:
  replicas: 2
  selector:
    matchLabels:
      app: solitaire
  template:
    metadata:
      labels:
        app: solitaire
    spec:
      containers:
        - name: solitaire
          image: solitaire-pwa:latest
          ports:
            - containerPort: 8080
          readinessProbe:
            httpGet:
              path: /healthz
              port: 8080
          livenessProbe:
            httpGet:
              path: /healthz
              port: 8080
---
apiVersion: v1
kind: Service
metadata:
  name: solitaire
spec:
  selector:
    app: solitaire
  ports:
    - port: 80
      targetPort: 8080
```

Point an Ingress at the Service. The app is static, so it does not need a database or secrets.

## Native app

See [`swiftui/README.md`](swiftui/README.md) to open `Solitaire.xcodeproj` on a Mac and run the universal iOS and macOS app.
