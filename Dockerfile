FROM oven/bun:1-alpine
WORKDIR /app
COPY server.ts pre-deploy.ts ./
EXPOSE 8080
CMD ["bun", "/app/server.ts"]
