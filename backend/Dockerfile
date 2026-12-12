# syntax=docker/dockerfile:1
# Build context: backend/. One image per service: --build-arg SERVICE=<name>.
FROM golang:1.27.5-trixie AS build
ARG SERVICE
WORKDIR /src
COPY go.work* ./
COPY pkg ./pkg
COPY gen ./gen
COPY services ./services
COPY tools ./tools
# go.work also lists Mission Control, which is outside this build context.
# Module downloads retry: the Go proxy stream can reset mid-zip (INTERNAL_ERROR), and the go
# command does not retry that. The module cache is a BuildKit cache mount, so retries reuse
# what already arrived.
RUN --mount=type=cache,target=/go/pkg/mod \
    test -n "${SERVICE}" && \
    go work edit -dropuse=../observability/mission-control/backend && \
    for i in 1 2 3 4 5; do go mod download && break; [ "$i" -eq 5 ] && exit 1; echo "go mod download attempt $i failed; retrying"; sleep $((i * 5)); done && \
    CGO_ENABLED=0 go build -trimpath -ldflags="-s -w" -o /out/app ./services/${SERVICE}/cmd/${SERVICE}

# Static, shell-less, non-root runtime (spec §11.1).
FROM gcr.io/distroless/static-debian12:nonroot
COPY --from=build /out/app /app
USER nonroot:nonroot
ENTRYPOINT ["/app"]
