# Tower of Hanoi

Classic Tower of Hanoi in a responsive progressive web app, with a native SwiftUI app in [`swiftui/`](swiftui/).

The web app lives at the repository root. Each round you choose 3 to 10 rings, then move the tower from Peg 1 to Peg 3. A larger ring can never sit on a smaller ring. Games save in the browser, work offline after the first visit, and can be added to an iPhone or iPad Home Screen or a macOS Dock.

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

- Drag the top ring with mouse or touch, or tap/click a peg to lift and tap/click another peg to drop.
- Keyboard shortcuts: `1` `2` `3` to select or move between pegs, `Cmd/Ctrl+Z` undo, `H` hint, `R` restart round, `N` new round.
- Hint highlights the true optimal next move from the current board. Auto-Solve plays that optimal path and can be paused.

## Kubernetes

The container serves the static PWA with nginx on port 8080 as a non-root user. `GET /healthz` returns `200 OK`. Hashed files under `/assets/` are cached for a year. `index.html`, `sw.js`, and the web manifest are served with no-cache headers so a new deploy is picked up.

```bash
docker build -t tower-of-hanoi-pwa .
docker run --rm -p 8080:8080 tower-of-hanoi-pwa
```

Example manifests:

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: tower-of-hanoi
spec:
  replicas: 2
  selector:
    matchLabels:
      app: tower-of-hanoi
  template:
    metadata:
      labels:
        app: tower-of-hanoi
    spec:
      containers:
        - name: tower-of-hanoi
          image: tower-of-hanoi-pwa:latest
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
  name: tower-of-hanoi
spec:
  selector:
    app: tower-of-hanoi
  ports:
    - port: 80
      targetPort: 8080
```

Point an Ingress at the Service. The app is static, so it does not need a database or secrets.

## Native app

See [`swiftui/README.md`](swiftui/README.md) to open `TowerOfHanoi.xcodeproj` on a Mac and run the universal iOS and macOS app.
