FROM node:24-bookworm-slim
ENV NODE_ENV=production
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts
COPY main.mjs service.mjs fulfillment.mjs firestore-store.mjs gmail-sender.mjs protected-signer.mjs offer.json original-seller-public.pem ./
USER node
EXPOSE 8080
CMD ["node","main.mjs"]
