# Base Node.js Alpine
FROM node:24-alpine

# Variables para Puppeteer
ENV NODE_ENV=production
ENV PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium-browser

# Crear directorio de la app
WORKDIR /app

# Instalar dependencias del sistema necesarias para Chromium
RUN apk add --no-cache \
    chromium \
    nss \
    freetype \
    harfbuzz \
    ca-certificates \
    ttf-freefont \
    fontconfig \
    bash \
    curl \
    udev \
    chromium-chromedriver \
    python3 \
    make \
    g++

# Copiar solo los manifests primero (package.json + package-lock.json)
COPY package*.json ./

# Instalar dependencias de Node
RUN npm ci --only=production

# Copiar el resto del código
COPY . .

# Exponer puerto
EXPOSE 3000

# Comando para iniciar la app
CMD ["node", "script.js"]
