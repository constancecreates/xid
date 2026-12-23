FROM node:22-slim
RUN apt-get update && apt-get install -y ffmpeg ca-certificates && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .
RUN npm run build
ENV NODE_ENV=production FFMPEG_PATH=/usr/bin/ffmpeg
EXPOSE 3000
CMD ["node", "server.js"]
