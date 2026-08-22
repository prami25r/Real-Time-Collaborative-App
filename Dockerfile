FROM node:22-alpine AS deps
WORKDIR /workspace
COPY package*.json ./
COPY apps/web/package*.json apps/web/
COPY apps/server/package*.json apps/server/
COPY packages/shared/package*.json packages/shared/
RUN npm install

FROM deps AS build
WORKDIR /workspace
COPY . .
RUN npm run build

FROM node:22-alpine AS runtime
WORKDIR /workspace
ENV NODE_ENV=production
COPY --from=build /workspace/apps/server/dist ./apps/server/dist
COPY --from=build /workspace/apps/server/package.json ./apps/server/package.json
COPY --from=build /workspace/node_modules ./node_modules
EXPOSE 4000
CMD ["node", "apps/server/dist/index.js"]
