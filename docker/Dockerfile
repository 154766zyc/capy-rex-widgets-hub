FROM hgc1029/worker-host:1.3.1@sha256:33a1ce760b3e5ccd1fa53e180d0322d4bdcb4f8b0415a8a2909e5e1ed3279174
LABEL org.opencontainers.image.title="Worker部署详解" org.opencontainers.image.authors="芜湖"
USER root
COPY patch-runtime.cjs /tmp/patch-runtime.cjs
RUN node /tmp/patch-runtime.cjs /app/server.js && node --check /app/server.js && rm /tmp/patch-runtime.cjs
USER node
