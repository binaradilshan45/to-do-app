pipeline {
    agent any

    options {
        timestamps()
        timeout(time: 15, unit: 'MINUTES')
        disableConcurrentBuilds()
        buildDiscarder(logRotator(numToKeepStr: '10'))
    }

    parameters {
        string(
            name: 'DOCKERHUB_USERNAME',
            defaultValue: 'binaradilshan45',
            description: 'Docker Hub username / namespace for pushing images'
        )
        string(
            name: 'DOCKERHUB_CREDENTIALS_ID',
            defaultValue: 'binaradilshan45-dockerhubpassword',
            description: 'Jenkins Secret text credentials ID holding your Docker Hub password or Personal Access Token'
        )
        string(
            name: 'KIND_CLUSTER_NAME',
            defaultValue: 'todo-cluster',
            description: 'Name of the target kind Kubernetes cluster'
        )
        string(
            name: 'APP_URL',
            defaultValue: 'http://localhost:8081',
            description: 'Base URL for smoke tests (use http://host.docker.internal:8081 when Jenkins runs inside Docker)'
        )
    }

    environment {
        K8S_NAMESPACE         = 'todo-app'
        K8S_CONTEXT           = "kind-${params.KIND_CLUSTER_NAME ?: 'todo-cluster'}"
        DOCKER_USER           = "${params.DOCKERHUB_USERNAME ?: 'binaradilshan45'}"
        BACKEND_REPO          = "${params.DOCKERHUB_USERNAME ?: 'binaradilshan45'}/todo-backend"
        FRONTEND_REPO         = "${params.DOCKERHUB_USERNAME ?: 'binaradilshan45'}/todo-frontend"
        IMAGE_TAG             = "${env.BUILD_NUMBER}"
        BACKEND_IMAGE         = "${params.DOCKERHUB_USERNAME ?: 'binaradilshan45'}/todo-backend:${env.BUILD_NUMBER}"
        BACKEND_IMAGE_LATEST  = "${params.DOCKERHUB_USERNAME ?: 'binaradilshan45'}/todo-backend:latest"
        FRONTEND_IMAGE        = "${params.DOCKERHUB_USERNAME ?: 'binaradilshan45'}/todo-frontend:${env.BUILD_NUMBER}"
        FRONTEND_IMAGE_LATEST = "${params.DOCKERHUB_USERNAME ?: 'binaradilshan45'}/todo-frontend:latest"
        SMOKE_TEST_URL        = "${params.APP_URL ?: 'http://localhost:8081'}"
    }

    stages {
        stage('Checkout') {
            steps {
                echo "Checking out source code for build #${env.BUILD_NUMBER}..."
                checkout scm
            }
        }

        stage('Backend Test') {
            steps {
                echo 'Setting up Python virtual environment and running pytest...'
                script {
                    if (isUnix()) {
                        sh '''
                            set -euo pipefail
                            python3 -m venv backend/.venv
                            backend/.venv/bin/pip install --no-cache-dir -r backend/requirements.txt
                            backend/.venv/bin/pytest -v backend/tests/test_api.py
                        '''
                    } else {
                        bat '''
                            python -m venv backend\\.venv
                            if errorlevel 1 exit /b 1
                            backend\\.venv\\Scripts\\pip.exe install --no-cache-dir -r backend\\requirements.txt
                            if errorlevel 1 exit /b 1
                            backend\\.venv\\Scripts\\pytest.exe -v backend\\tests\\test_api.py
                        '''
                    }
                }
            }
        }

        stage('Frontend Build') {
            steps {
                echo 'Installing frontend dependencies and building production bundle...'
                dir('frontend') {
                    script {
                        if (isUnix()) {
                            sh '''
                                set -euo pipefail
                                npm ci
                                npm run build
                            '''
                        } else {
                            bat '''
                                call npm ci
                                if errorlevel 1 exit /b 1
                                call npm run build
                            '''
                        }
                    }
                }
            }
        }

        stage('Docker Build') {
            steps {
                echo "Building Docker images ${env.BACKEND_IMAGE} and ${env.FRONTEND_IMAGE}..."
                script {
                    if (isUnix()) {
                        sh """
                            set -euo pipefail
                            docker build -t ${env.BACKEND_IMAGE} -t ${env.BACKEND_IMAGE_LATEST} ./backend
                            docker build -t ${env.FRONTEND_IMAGE} -t ${env.FRONTEND_IMAGE_LATEST} ./frontend
                        """
                    } else {
                        bat """
                            docker build -t ${env.BACKEND_IMAGE} -t ${env.BACKEND_IMAGE_LATEST} ./backend
                            if errorlevel 1 exit /b 1
                            docker build -t ${env.FRONTEND_IMAGE} -t ${env.FRONTEND_IMAGE_LATEST} ./frontend
                        """
                    }
                }
            }
        }

        stage('Push to Docker Hub') {
            steps {
                echo "Pushing ${env.BACKEND_IMAGE} and ${env.FRONTEND_IMAGE} (plus :latest) to Docker Hub..."
                withCredentials([
                    string(
                        credentialsId: (params.DOCKERHUB_CREDENTIALS_ID ?: 'binaradilshan45-dockerhubpassword'),
                        variable: 'DOCKER_PASS'
                    )
                ]) {
                    script {
                        if (isUnix()) {
                            sh '''
                                set -euo pipefail
                                export DOCKER_CONFIG="$WORKSPACE/.docker-ci"
                                mkdir -p "$DOCKER_CONFIG"
                                PASS_CLEAN=$(printf '%s' "$DOCKER_PASS" | tr -d '\r\n')
                                echo "Logging in to Docker Hub as user '$DOCKER_USER' (secret length: ${#PASS_CLEAN})"
                                printf '%s' "$PASS_CLEAN" | docker login -u "$DOCKER_USER" --password-stdin
                                docker push "$BACKEND_IMAGE"
                                docker push "$BACKEND_IMAGE_LATEST"
                                docker push "$FRONTEND_IMAGE"
                                docker push "$FRONTEND_IMAGE_LATEST"
                            '''
                        } else {
                            powershell '''
                                $ErrorActionPreference = 'Continue'
                                $OutputEncoding = New-Object System.Text.UTF8Encoding($false)
                                $env:DOCKER_CONFIG = Join-Path $env:WORKSPACE '.docker-ci'
                                New-Item -ItemType Directory -Force -Path $env:DOCKER_CONFIG | Out-Null
                                $cleanPass = $env:DOCKER_PASS.Trim()
                                Write-Output "Logging in to Docker Hub as user '$($env:DOCKER_USER)' (secret length: $($cleanPass.Length))"
                                $cleanPass | docker login -u $env:DOCKER_USER --password-stdin
                                if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
                                docker push $env:BACKEND_IMAGE
                                if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
                                docker push $env:BACKEND_IMAGE_LATEST
                                if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
                                docker push $env:FRONTEND_IMAGE
                                if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
                                docker push $env:FRONTEND_IMAGE_LATEST
                                if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
                            '''
                        }
                    }
                }
            }
        }

        stage('Deploy to Kubernetes') {
            steps {
                echo "Deploying ${env.BACKEND_IMAGE} and ${env.FRONTEND_IMAGE} to namespace '${env.K8S_NAMESPACE}'..."
                script {
                    if (isUnix()) {
                        sh """
                            set -euo pipefail
                            kubectl --context ${env.K8S_CONTEXT} apply -f k8s/namespace.yaml
                            kubectl --context ${env.K8S_CONTEXT} apply -f k8s/backend-pvc.yaml -f k8s/backend-service.yaml -f k8s/frontend-service.yaml
                            kubectl set image --local -f k8s/backend-deployment.yaml backend=${env.BACKEND_IMAGE} -o yaml | kubectl --context ${env.K8S_CONTEXT} apply -f -
                            kubectl set image --local -f k8s/frontend-deployment.yaml frontend=${env.FRONTEND_IMAGE} -o yaml | kubectl --context ${env.K8S_CONTEXT} apply -f -
                            kubectl --context ${env.K8S_CONTEXT} rollout status deployment/backend -n ${env.K8S_NAMESPACE} --timeout=120s
                            kubectl --context ${env.K8S_CONTEXT} rollout status deployment/frontend -n ${env.K8S_NAMESPACE} --timeout=120s
                            kubectl --context ${env.K8S_CONTEXT} get all -n ${env.K8S_NAMESPACE}
                        """
                    } else {
                        bat """
                            kubectl --context ${env.K8S_CONTEXT} apply -f k8s/namespace.yaml
                            if errorlevel 1 exit /b 1
                            kubectl --context ${env.K8S_CONTEXT} apply -f k8s/backend-pvc.yaml -f k8s/backend-service.yaml -f k8s/frontend-service.yaml
                            if errorlevel 1 exit /b 1
                            kubectl set image --local -f k8s/backend-deployment.yaml backend=${env.BACKEND_IMAGE} -o yaml | kubectl --context ${env.K8S_CONTEXT} apply -f -
                            if errorlevel 1 exit /b 1
                            kubectl set image --local -f k8s/frontend-deployment.yaml frontend=${env.FRONTEND_IMAGE} -o yaml | kubectl --context ${env.K8S_CONTEXT} apply -f -
                            if errorlevel 1 exit /b 1
                            kubectl --context ${env.K8S_CONTEXT} rollout status deployment/backend -n ${env.K8S_NAMESPACE} --timeout=120s
                            if errorlevel 1 exit /b 1
                            kubectl --context ${env.K8S_CONTEXT} rollout status deployment/frontend -n ${env.K8S_NAMESPACE} --timeout=120s
                            if errorlevel 1 exit /b 1
                            kubectl --context ${env.K8S_CONTEXT} get all -n ${env.K8S_NAMESPACE}
                        """
                    }
                }
            }
        }

        stage('Smoke Test') {
            steps {
                echo "Verifying live health endpoint at ${env.SMOKE_TEST_URL}/api/health..."
                script {
                    if (isUnix()) {
                        sh """
                            set -euo pipefail
                            HEALTH_URL="${env.SMOKE_TEST_URL}/api/health"
                            for i in 1 2 3 4 5 6 7 8 9 10; do
                                HTTP_CODE=\$(curl -s -o /tmp/health_resp.json -w "%{http_code}" "\$HEALTH_URL" || true)
                                if [ "\$HTTP_CODE" = "200" ]; then
                                    echo "Smoke test passed (HTTP 200): \$(cat /tmp/health_resp.json)"
                                    rm -f /tmp/health_resp.json
                                    exit 0
                                fi
                                echo "Attempt \$i/10 returned HTTP \$HTTP_CODE; retrying in 2s..."
                                sleep 2
                            done
                            echo "Smoke test failed: \$HEALTH_URL did not return HTTP 200."
                            exit 1
                        """
                    } else {
                        powershell """
                            \$ErrorActionPreference = 'Stop'
                            \$healthUrl = "${env.SMOKE_TEST_URL}/api/health"
                            for (\$i = 1; \$i -le 10; \$i++) {
                                try {
                                    \$resp = Invoke-WebRequest -Uri \$healthUrl -UseBasicParsing -TimeoutSec 5
                                    if (\$resp.StatusCode -eq 200) {
                                        Write-Output "Smoke test passed (HTTP 200): \$(\$resp.Content)"
                                        exit 0
                                    }
                                } catch {
                                    Write-Output "Attempt \$i/10 failed: \$(\$_.Exception.Message)"
                                }
                                Start-Sleep -Seconds 2
                            }
                            Write-Error "Smoke test failed: \$healthUrl did not return HTTP 200."
                            exit 1
                        """
                    }
                }
            }
        }
    }

    post {
        always {
            echo 'Running post-build cleanup and logging out of Docker Hub...'
            script {
                if (isUnix()) {
                    sh '''
                        rm -rf "$WORKSPACE/.docker-ci" backend/.venv
                        docker image prune -f || true
                    '''
                } else {
                    bat '''
                        if exist "%WORKSPACE%\\.docker-ci" rmdir /s /q "%WORKSPACE%\\.docker-ci"
                        if exist backend\\.venv rmdir /s /q backend\\.venv
                        docker image prune -f || exit /b 0
                    '''
                }
            }
        }
        success {
            echo "================================================================="
            echo "BUILD #${env.BUILD_NUMBER} SUCCEEDED"
            echo "Pushed & Deployed:"
            echo "  - ${env.BACKEND_IMAGE} (+ :latest)"
            echo "  - ${env.FRONTEND_IMAGE} (+ :latest)"
            echo "Namespace:    ${env.K8S_NAMESPACE} (context: ${env.K8S_CONTEXT})"
            echo "Live App URL: ${env.SMOKE_TEST_URL}"
            echo "================================================================="
        }
        failure {
            echo "================================================================="
            echo "BUILD #${env.BUILD_NUMBER} FAILED — collecting Kubernetes diagnostics"
            echo "================================================================="
            script {
                if (isUnix()) {
                    sh """
                        kubectl --context ${env.K8S_CONTEXT} get pods -n ${env.K8S_NAMESPACE} || true
                        kubectl --context ${env.K8S_CONTEXT} get events -n ${env.K8S_NAMESPACE} --sort-by='.lastTimestamp' | tail -n 20 || true
                    """
                } else {
                    bat """
                        kubectl --context ${env.K8S_CONTEXT} get pods -n ${env.K8S_NAMESPACE} || exit /b 0
                        kubectl --context ${env.K8S_CONTEXT} get events -n ${env.K8S_NAMESPACE} --sort-by=.lastTimestamp || exit /b 0
                    """
                }
            }
        }
    }
}
