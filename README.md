# Full-Stack To-Do App with Local CI/CD Pipeline

A complete To-Do web application with an end-to-end local DevOps workflow:

- **Frontend:** React 19 (Vite) + Tailwind CSS, served via Nginx with `/api/` reverse proxying
- **Backend:** Python Flask + `flask-cors` + SQLite (`gunicorn`, non-root container)
- **Containerization:** Multi-stage Dockerfiles + Docker Compose with persistent volume
- **Orchestration:** Kubernetes running locally on `kind` (Kubernetes in Docker)
- **CI/CD:** Cross-platform Declarative Jenkins Pipeline (`Jenkinsfile`)

---

## Repository Structure

```text
to-do-app/
├── backend/
│   ├── app.py
│   ├── models.py
│   ├── requirements.txt
│   ├── tests/
│   │   └── test_api.py
│   ├── .dockerignore
│   └── Dockerfile
├── frontend/
│   ├── src/
│   │   ├── api/todos.js
│   │   ├── components/
│   │   │   ├── FilterBar.jsx
│   │   │   ├── TodoForm.jsx
│   │   │   └── TodoItem.jsx
│   │   ├── App.jsx
│   │   ├── index.css
│   │   └── main.jsx
│   ├── index.html
│   ├── nginx.conf
│   ├── package.json
│   ├── package-lock.json
│   ├── postcss.config.js
│   ├── tailwind.config.js
│   ├── vite.config.js
│   ├── .dockerignore
│   └── Dockerfile
├── k8s/
│   ├── kind-config.yaml
│   ├── namespace.yaml
│   ├── backend-pvc.yaml
│   ├── backend-deployment.yaml
│   ├── backend-service.yaml
│   ├── frontend-deployment.yaml
│   └── frontend-service.yaml
├── docker-compose.yml
├── Jenkinsfile
├── .gitignore
└── README.md
```

---

## API Reference

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Health check (`{"status": "ok"}`) used by probes and CI smoke tests |
| `GET` | `/api/todos` | List tasks (optional `?status=all\|active\|completed`) |
| `GET` | `/api/todos/<id>` | Get a single task by ID |
| `POST` | `/api/todos` | Create a task (`{"title": "...", "description": "..."}`) |
| `PUT` | `/api/todos/<id>` | Update `title`, `description`, and/or `completed` |
| `DELETE` | `/api/todos/<id>` | Delete a task |

---

## Local Development (Without Docker)

### Backend

```bash
cd backend
python -m venv .venv
# Windows PowerShell: .\.venv\Scripts\Activate.ps1
# Linux/macOS:        source .venv/bin/activate
pip install -r requirements.txt
pytest -v tests/test_api.py
python app.py
```

By default, local runs store SQLite data in `./todos.db` (configurable via `DATABASE_PATH`).

### Frontend

```bash
cd frontend
npm install
npm run dev
```

Vite serves the dev app on `http://localhost:5173` and proxies `/api/*` to `http://localhost:5000`.

---

## Docker Compose

Build and run both services with SQLite persistence on a named Docker volume:

```bash
docker compose up --build -d
```

- **Frontend:** `http://localhost:3000` (override with `FRONTEND_PORT=3001`)
- **Backend:** `http://localhost:5000` (override with `BACKEND_PORT=5001`)

Stop the stack:

```bash
docker compose down
# Add -v to also delete the persistent SQLite volume
```

---

## Kubernetes (`kind`) Deployment

### 1. Create the Local Cluster

`k8s/kind-config.yaml` maps NodePort `30080` to host port `8081` (leaving `8080` available for Jenkins):

```bash
kind create cluster --name todo-cluster --config k8s/kind-config.yaml
```

### 2. Build and Push Images to Docker Hub

```bash
docker login
docker build -t binaradilshan45/todo-backend:latest ./backend
docker build -t binaradilshan45/todo-frontend:latest ./frontend
docker push binaradilshan45/todo-backend:latest
docker push binaradilshan45/todo-frontend:latest
```

### 3. Apply Manifests and Verify

Kubernetes pulls `binaradilshan45/todo-backend` and `binaradilshan45/todo-frontend` directly from Docker Hub (`imagePullPolicy: IfNotPresent`), matching production EKS/GKE/AKS workflows:

```bash
kubectl --context kind-todo-cluster apply -f k8s/namespace.yaml
kubectl --context kind-todo-cluster apply \
  -f k8s/backend-pvc.yaml \
  -f k8s/backend-deployment.yaml \
  -f k8s/backend-service.yaml \
  -f k8s/frontend-deployment.yaml \
  -f k8s/frontend-service.yaml

kubectl --context kind-todo-cluster rollout status deployment/backend -n todo-app --timeout=120s
kubectl --context kind-todo-cluster rollout status deployment/frontend -n todo-app --timeout=120s
kubectl --context kind-todo-cluster get all,pvc -n todo-app
curl http://localhost:8081/api/health
```

Open `http://localhost:8081` in your browser to use the app.

---

## Running Jenkins Locally with Docker Hub & `kind`

The root `Jenkinsfile` runs all 7 stages automatically on either a **native Jenkins controller** (Windows/macOS/Linux) or a **containerized Jenkins controller**:

1. **Checkout** — Pulls source code from Git
2. **Backend Test** — Creates a Python venv, installs requirements, and runs `pytest`
3. **Frontend Build** — Runs `npm ci` and `npm run build`
4. **Docker Build** — Builds `binaradilshan45/todo-backend:${BUILD_NUMBER}` (+ `:latest`) and `binaradilshan45/todo-frontend:${BUILD_NUMBER}` (+ `:latest`)
5. **Push to Docker Hub** — Authenticates via Jenkins Secret text credential (`binaradilshan45-dockerhubpassword`, `--password-stdin`) and pushes both build-numbered and `:latest` tags
6. **Deploy to Kubernetes** — Updates deployments via `kubectl set image --local` to the immutable `:${BUILD_NUMBER}` Docker Hub tags and waits for `kubectl rollout status`
7. **Smoke Test** — Verifies `/api/health` returns HTTP `200`

### Prerequisite: Add Docker Hub Credentials in Jenkins

1. On Docker Hub, create a **Personal Access Token (PAT)** with Read & Write permissions (**Account Settings → Personal access tokens**).
2. In Jenkins, go to **Manage Jenkins → Credentials → System → Global credentials → Add Credentials**:
   - **Kind:** `Secret text`
   - **Secret:** *(paste your Docker Hub password or PAT)*
   - **ID:** `binaradilshan45-dockerhubpassword`
   - **Description:** `Docker Hub push token`

*(If you make your Docker Hub repositories **Private**, also create a Kubernetes `docker-registry` pull secret in the `todo-app` namespace and reference it under `spec.template.spec.imagePullSecrets` in `k8s/backend-deployment.yaml` and `k8s/frontend-deployment.yaml`.)*

### Option A: Native Jenkins (Recommended on Windows/macOS)

If Jenkins is already running natively on `http://localhost:8080`:

1. Ensure `git`, `python`, `node`/`npm`, `docker`, and `kubectl` are on the Jenkins service `PATH`.
2. Ensure the Jenkins service user can access the Docker daemon and your kubeconfig (`~/.kube/config`, containing the `kind-todo-cluster` context).
   - On Windows, add a global Jenkins environment variable (**Manage Jenkins → System → Global properties → Environment variables**): `KUBECONFIG=C:\Users\<user>\.kube\config`.
3. In Jenkins, install the **Pipeline**, **Git**, and **Credentials Binding** plugins, then create a **Pipeline** job:
   - **Definition:** `Pipeline script from SCM`
   - **SCM:** `Git` → point to your repository path or remote URL (branch `*/main`)
   - **Script Path:** `Jenkinsfile`
4. Run **Build with Parameters** using defaults (`DOCKERHUB_USERNAME=binaradilshan45`, `DOCKERHUB_CREDENTIALS_ID=binaradilshan45-dockerhubpassword`, `KIND_CLUSTER_NAME=todo-cluster`, `APP_URL=http://localhost:8081`).

### Option B: Jenkins in Docker (with Docker Socket + `kind` kubeconfig)

To run Jenkins inside a container with access to the host Docker daemon and the `kind` cluster:

1. **Build a Jenkins image containing `docker-cli`, `kubectl`, `kind`, `python3`, and `node`:**

```dockerfile
FROM jenkins/jenkins:lts-jdk21
USER root

RUN apt-get update && apt-get install -y --no-install-recommends \
      ca-certificates curl git python3 python3-venv python3-pip gnupg \
    && install -m 0755 -d /etc/apt/keyrings \
    && curl -fsSL https://download.docker.com/linux/debian/gpg | gpg --dearmor -o /etc/apt/keyrings/docker.gpg \
    && echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] https://download.docker.com/linux/debian $(. /etc/os-release && echo "$VERSION_CODENAME") stable" \
       > /etc/apt/sources.list.d/docker.list \
    && curl -fsSL https://deb.nodesource.com/setup_22.x | bash - \
    && apt-get update && apt-get install -y --no-install-recommends docker-ce-cli nodejs \
    && curl -fsSL -o /usr/local/bin/kubectl "https://dl.k8s.io/release/$(curl -L -s https://dl.k8s.io/release/stable.txt)/bin/linux/$(dpkg --print-architecture)/kubectl" \
    && chmod +x /usr/local/bin/kubectl \
    && curl -fsSL -o /usr/local/bin/kind "https://kind.sigs.k8s.io/dl/v0.27.0/kind-linux-$(dpkg --print-architecture)" \
    && chmod +x /usr/local/bin/kind \
    && rm -rf /var/lib/apt/lists/*
```

2. **Export an internal-network kubeconfig for `kind`** (so the Jenkins container reaches the `kind` API server over the shared `kind` Docker network instead of `127.0.0.1`):

```bash
mkdir -p ./jenkins-kube
kind get kubeconfig --name todo-cluster --internal > ./jenkins-kube/config
```

3. **Run Jenkins attached to the `kind` Docker network with the Docker socket and kubeconfig mounted:**

```bash
docker run -d \
  --name jenkins-ci \
  --network kind \
  -p 8080:8080 -p 50000:50000 \
  --add-host=host.docker.internal:host-gateway \
  -v jenkins_home:/var/jenkins_home \
  -v /var/run/docker.sock:/var/run/docker.sock \
  -v "$(pwd)/jenkins-kube/config:/var/jenkins_home/.kube/config:ro" \
  -e KUBECONFIG=/var/jenkins_home/.kube/config \
  --user root \
  my-jenkins-ci:latest
```

4. **Retrieve the initial admin password and configure the Pipeline job:**

```bash
docker exec jenkins-ci cat /var/jenkins_home/secrets/initialAdminPassword
```

5. When triggering the job from containerized Jenkins, set parameter:
   - `APP_URL=http://host.docker.internal:8081` (or `http://todo-cluster-control-plane:30080` directly over the `kind` Docker network).

---

## Troubleshooting

- **Port 3000 or 8080 already in use:** Override Docker Compose ports via `FRONTEND_PORT=3001 docker compose up --build`, or edit `hostPort` in `k8s/kind-config.yaml` and recreate the `kind` cluster.
- **`ErrImageNeverPull` in Kubernetes:** Ensure the exact image tag referenced by the Deployment was loaded into `todo-cluster` using `kind load docker-image <image>:<tag> --name todo-cluster`.
- **SQLite write locks on upgrades:** The backend Deployment intentionally runs `replicas: 1` with `strategy.type: Recreate` and WAL mode so only one pod accesses `/data/todos.db` at a time.
