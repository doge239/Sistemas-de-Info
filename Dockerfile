FROM postgres:17-alpine AS local-db
COPY database/01_schema.sql database/02_demo.sql database/05_paginacion.sql /docker-entrypoint-initdb.d/
COPY database/local/08_powerbi.sql /opt/pcfactory/08_powerbi.sql

FROM node:22-alpine AS frontend-build
WORKDIR /frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY frontend/index.html frontend/vite.config.js ./
COPY frontend/src ./src
COPY frontend/public ./public
RUN npm run build

FROM node:22-alpine AS local-app
ENV NODE_ENV=production
WORKDIR /app
COPY backend/package.json backend/package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund && npm cache clean --force
COPY backend/src.js backend/app.js backend/pagination.js backend/delivery.js ./
COPY database/06_ajustes_inventario.sql /database/
COPY --from=frontend-build /frontend/dist ./public
COPY backend/scripts/seedUsers.js database/demo/09_datos_presentacion.sql database/demo/10_catalogo_ampliado.sql ./scripts/
USER node
EXPOSE 4000
CMD ["node", "src.js"]
