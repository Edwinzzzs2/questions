FROM node:18-alpine AS builder
WORKDIR /app

# Install dependencies
COPY package.json package-lock.json ./
RUN npm ci

# Copy source and build
COPY . .

# Set env for build
ENV NEXT_PUBLIC_BACKEND_URL=/api

RUN npm run build

# Start production server
FROM node:18-alpine AS runner
WORKDIR /app

# Enable Next.js standalone mode if you configure it in next.config.mjs,
# otherwise we just copy what we need and run npm start
COPY --from=builder /app/package.json ./
COPY --from=builder /app/package-lock.json ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/.next ./.next
COPY --from=builder /app/public ./public

EXPOSE 3000

ENV PORT=3000
ENV NODE_ENV=production

# The default next.js start command
CMD ["npm", "start"]
