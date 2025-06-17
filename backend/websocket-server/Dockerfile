# 1. Base image with Node.js
FROM node:20

# 2. Set working directory
WORKDIR /app

# 3. Copy package files and install dependencies
COPY package*.json ./
RUN npm install

# 4. Copy the rest of the code
COPY . .

# 5. Expose WebSocket server port
EXPOSE 5000

# 6. Start server using ts-node
CMD ["npx", "ts-node", "src/server.ts"]
