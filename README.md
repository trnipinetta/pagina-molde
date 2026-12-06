# Proyecto

## Requisitos

- Node.js 18 o posterior
- npm

## Backend

```powershell
cd back
npm install
Copy-Item .env.example .env
npm run dev
```

La API queda disponible en `http://localhost:3001`; el estado se consulta en `http://localhost:3001/api/health`.

## Frontend

En otra terminal:

```powershell
cd frontend
npm install
Copy-Item .env.example .env
npm run dev
```

Vite muestra la dirección local del frontend en la terminal.

## Personalizar la página

En `frontend/src/App.jsx`, actualizá el objeto `contact` con el WhatsApp (código de país y número, sin `+` ni espacios), el correo, la ubicación y los enlaces reales a Instagram y Facebook. Reemplazá también el nombre y el logo de ejemplo. Las tres fotos de la galería se pueden cambiar editando la lista `gallery`.

La sección **Incluido en el precio** presenta los puntos del servicio. La publicación está incluida en la propuesta; para hacer pública la web todavía hay que elegir un proveedor de hosting y configurar el dominio.
