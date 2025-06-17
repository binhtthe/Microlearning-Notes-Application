# Use Node.js base image
FROM node:20-alpine

# Create app directory
WORKDIR /app

# Install dependencies
COPY package*.json ./
RUN npm install

# Copy source code
COPY . .

# Expose the port App Runner expects
EXPOSE 8080

# Run the server using ts-node
CMD ["npx", "ts-node", "src/server.ts"]
