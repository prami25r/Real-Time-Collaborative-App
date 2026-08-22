FROM node:22-alpine AS base
WORKDIR /app

COPY package.json package-lock.json* ./
COPY ../../packages/shared/package.json ../../packages/shared/package.json
RUN npm install

COPY . .
COPY ../../packages/shared ../../packages/shared
RUN npm --workspace packages/shared run build
RUN npm run build

EXPOSE 4000
CMD ["npm", "start"]
