# Preview build: serves the Our Journey memory site, and the Autonoma
# environment-factory endpoint the end-to-end tests seed through.
FROM node:22-alpine

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --omit=dev

COPY . .

ENV PORT=80
EXPOSE 80

CMD ["node", "server/index.js"]
