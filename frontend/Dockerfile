FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY index.html tsconfig*.json vite.config.ts ./
COPY public ./public
COPY src ./src
RUN npm run build

FROM alpine:3.22
COPY --from=build /app/dist /dist
# Publish index.html after its assets so Nginx can serve it during updates.
CMD ["sh", "-ec", "cp -R /dist/assets /dist/fonts /site/ && cp /dist/index.html /site/index.html.new && mv /site/index.html.new /site/index.html"]
