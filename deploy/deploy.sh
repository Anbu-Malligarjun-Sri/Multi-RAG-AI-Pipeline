#!/usr/bin/env bash
# ============================================================
# deploy.sh – Multi-RAG AI Pipeline deployment script
# Usage: ./deploy/deploy.sh <environment> [--dry-run]
# Environments: staging, production
# ============================================================
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"

ENVIRONMENT="${1:-}"
DRY_RUN="${2:-}"
CLUSTER_NAME="multirag-${ENVIRONMENT}"
AWS_REGION="${AWS_REGION:-us-east-1}"
ECR_REGISTRY="${AWS_ACCOUNT_ID}.dkr.ecr.${AWS_REGION}.amazonaws.com"
IMAGE_TAG="${IMAGE_TAG:-$(git rev-parse --short HEAD)}"

# -------------------------------------------------------
# Helpers
# -------------------------------------------------------
info()  { echo "[INFO]  $*"; }
warn()  { echo "[WARN]  $*" >&2; }
error() { echo "[ERROR] $*" >&2; exit 1; }

usage() {
    echo "Usage: $0 <staging|production> [--dry-run]"
    exit 1
}

# -------------------------------------------------------
# Validation
# -------------------------------------------------------
[[ -z "$ENVIRONMENT" ]] && usage
[[ "$ENVIRONMENT" != "staging" && "$ENVIRONMENT" != "production" ]] && usage

command -v aws   >/dev/null || error "aws CLI not found"
command -v kubectl >/dev/null || error "kubectl not found"
command -v docker >/dev/null || error "docker not found"

info "Deploying Multi-RAG AI Pipeline"
info "  Environment : $ENVIRONMENT"
info "  Cluster     : $CLUSTER_NAME"
info "  Image tag   : $IMAGE_TAG"
info "  Region      : $AWS_REGION"

# -------------------------------------------------------
# 1. Build & push Docker images
# -------------------------------------------------------
info "Logging in to ECR..."
aws ecr get-login-password --region "$AWS_REGION" | \
    docker login --username AWS --password-stdin "$ECR_REGISTRY"

for svc in backend frontend; do
    IMAGE="${ECR_REGISTRY}/multirag-${svc}:${IMAGE_TAG}"
    info "Building $svc → $IMAGE"

    docker build \
        -f "$ROOT_DIR/infra/docker/Dockerfile.${svc}" \
        -t "$IMAGE" \
        "$ROOT_DIR"

    if [[ "$DRY_RUN" != "--dry-run" ]]; then
        info "Pushing $IMAGE"
        docker push "$IMAGE"
    else
        info "[DRY-RUN] Would push $IMAGE"
    fi
done

# -------------------------------------------------------
# 2. Update kubeconfig
# -------------------------------------------------------
info "Updating kubeconfig for cluster $CLUSTER_NAME..."
aws eks update-kubeconfig \
    --region "$AWS_REGION" \
    --name "$CLUSTER_NAME"

# -------------------------------------------------------
# 3. Apply Kubernetes manifests
# -------------------------------------------------------
K8S_DIR="$ROOT_DIR/infra/k8s"

info "Applying Kubernetes config..."
if [[ "$DRY_RUN" != "--dry-run" ]]; then
    kubectl apply -f "$K8S_DIR/config.yaml"
    kubectl apply -f "$K8S_DIR/backend.yaml"

    # Update image tags
    kubectl set image deployment/multirag-backend \
        multirag-backend="${ECR_REGISTRY}/multirag-backend:${IMAGE_TAG}" \
        -n multirag

    info "Waiting for rollout..."
    kubectl rollout status deployment/multirag-backend -n multirag --timeout=300s
else
    info "[DRY-RUN] Would apply manifests and set image tag to $IMAGE_TAG"
fi

# -------------------------------------------------------
# 4. Run database migrations
# -------------------------------------------------------
if [[ "$DRY_RUN" != "--dry-run" ]]; then
    info "Running database migrations..."
    kubectl exec deploy/multirag-backend -n multirag -- \
        python -m alembic upgrade head
else
    info "[DRY-RUN] Would run alembic upgrade head"
fi

# -------------------------------------------------------
# 5. Smoke test
# -------------------------------------------------------
if [[ "$DRY_RUN" != "--dry-run" ]]; then
    info "Running smoke test..."
    HEALTH_URL=$(kubectl get svc multirag-backend-svc -n multirag \
        -o jsonpath='{.status.loadBalancer.ingress[0].hostname}')
    
    if [[ -n "$HEALTH_URL" ]]; then
        HTTP_CODE=$(curl -s -o /dev/null -w "%{http_code}" "http://${HEALTH_URL}/api/v1/health" || true)
        if [[ "$HTTP_CODE" == "200" ]]; then
            info "✅ Health check passed (HTTP $HTTP_CODE)"
        else
            warn "⚠️  Health check returned HTTP $HTTP_CODE"
        fi
    else
        warn "Could not determine LoadBalancer URL for smoke test"
    fi
fi

info "Deployment complete!"
