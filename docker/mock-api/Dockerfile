FROM node:18-alpine
WORKDIR /app
COPY package.json ./
RUN npm install --production=false
COPY tsconfig.json ./
COPY src/ ./src/
RUN npx tsc
EXPOSE 443
CMD ["node", "dist/server.js"]