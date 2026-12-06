# Proyecto

## Requisitos

- Node.js 20 o posterior
- npm

## Backend

```powershell
cd back
npm install
if (!(Test-Path .env)) { Copy-Item .env.example .env }
# Edit .env: database, owner login, and Gmail SMTP values
npm run dev
```

La API queda disponible en `http://localhost:3001`; el estado se consulta en `http://localhost:3001/api/health`.
Los turnos se consultan en `GET /api/appointments/availability?date=AAAA-MM-DD` y se reservan en `POST /api/appointments`. El cliente elige si el turno será presencial o virtual; la reserva requiere correo y envía confirmación por SMTP. Si falla el envío, el turno queda guardado y la página avisa que no se pudo enviar el mensaje.

Primero ejecutá `back/database/schema.sql` en la base MySQL que vayas a usar. Si ya tenías la base creada, ejecutá solo las migraciones que todavía no aplicaste, en orden. La nueva `back/database/migrations/003_appointment_modality.sql` agrega la modalidad y marca los turnos existentes como presenciales. En `back/.env`, `DB_NAME` tiene que coincidir con esa base; completá también `DB_HOST`, `DB_PORT`, `DB_USER` y `DB_PASSWORD`. No compartas ni subas el archivo `.env`.
Si `back/.env` ya existe, no lo reemplaces: agregá o completá allí las variables nuevas de `back/.env.example`.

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

Personalizá todo el contenido público desde [`frontend/src/config/site.config.js`](frontend/src/config/site.config.js): nombre y descripción, marca, colores, tipografías, metadatos, WhatsApp, correo, ubicación, mapa, redes sociales, textos, servicios, galería y puntos incluidos en el precio. No hace falta cambiar el diseño de `App.jsx`.

Para usar el logo, creá `frontend/public` si todavía no existe, copiá allí la imagen y asigná su ruta pública a `negocio.marca.logoImagen` (por ejemplo, `/logo.png`). Si ese campo queda vacío, se muestra el símbolo configurado en `negocio.marca.simbolo`. Los colores y las familias tipográficas se cambian en `negocio.colores` y `negocio.tipografia`; si elegís una fuente web que no está cargada, agregá su importación en `frontend/src/styles.css`.

Completá `negocio.contacto.whatsapp` con código de país y número, sin `+` ni espacios. Dejá vacías las listas de `servicios`, `galeria` o `incluido` para ocultar esas secciones; `negocio.secciones.turnos` controla la agenda pública. El archivo incluye valores de ejemplo: reemplazá también los enlaces sociales, fotos y textos antes de publicar.

El correo del backend se configura por separado en `back/.env`: alineá `BUSINESS_NAME` con `negocio.nombre` para que las confirmaciones usen el nombre correcto. No compartas ni subas ese archivo.

La sección **Incluido en el precio** presenta los puntos del servicio. La publicación está incluida en la propuesta; para hacer pública la web todavía hay que elegir un proveedor de hosting y configurar el dominio.

## Reservas de turnos

El calendario ofrece los horarios configurados por el dueño; los fines de semana solo estarán disponibles si se habilitan desde el panel. Los horarios ya reservados no se ofrecen y los feriados no se descuentan automáticamente. Cambiá `BUSINESS_TIME_ZONE` en `back/.env` y `VITE_BUSINESS_TIME_ZONE` en `frontend/.env` si necesitás otra zona horaria.

Las reservas se guardan en MySQL. La API usa el primer servicio activo de la tabla `services`, los horarios de `business_hours` y los cierres de `business_closures`. El cliente puede reservar un turno; solo el administrador puede cargar una reserva manual y elegir repetición semanal o cada 15 días. Cada serie crea 8 turnos. Si una repetición de 15 días cae en fin de semana, se mueve al siguiente día hábil. Si algún horario de la serie no está disponible, se rechaza la serie completa. Para probar la lógica del calendario, ejecutá `npm test` desde `back`.

El esquema MySQL inicial está en `back/database/schema.sql` (requiere MySQL 8.0.16 o posterior). Seleccioná tu base de datos en MySQL Workbench, abrí y ejecutá ese archivo. Incluye datos de ejemplo para el servicio y el horario; cambialos por los de tu negocio. El backend comprueba los intervalos y usa un bloqueo de MySQL para evitar reservas superpuestas, incluso cuando llegan solicitudes al mismo tiempo.

## Confirmaciones por Gmail y panel del dueño

En `back/.env`, configurá `SMTP_USER` con tu Gmail y `SMTP_PASSWORD` con una **contraseña de aplicación de Google** (requiere verificación en dos pasos); no uses la contraseña normal de Gmail. `SMTP_FROM` puede quedar vacío para usar esa misma cuenta.

Definí `ADMIN_EMAIL` y una `ADMIN_PASSWORD` propia de al menos 16 caracteres. El dueño inicia sesión en `http://localhost:5173/admin`; desde **Días y horarios de atención** puede habilitar o cerrar cada día y configurar hasta seis franjas sin superposición. Estos cambios rigen para nuevas reservas y no cancelan turnos ya confirmados. El panel muestra el calendario mensual a la izquierda y, a la derecha, una agenda semanal de lunes a domingo con los horarios y turnos de cada día. Permite agregar turnos manuales (el correo del cliente es opcional) y convertir un turno existente en una serie semanal o cada 15 días; el cliente solo puede reservar turnos individuales. Al cancelar, el turno desaparece de la agenda y su horario vuelve a estar disponible, aunque se conserva con estado cancelado en MySQL. También permite reprogramar y distingue visualmente las modalidades presencial y virtual. En las reservas manuales, si se ingresa un correo se envía confirmación. La modalidad virtual se registra en la reserva, pero no genera automáticamente un enlace de videollamada. En una serie, cancelar o reprogramar afecta solo ese turno, no las demás repeticiones. Las sesiones duran 8 horas y se guardan en MySQL. Usá HTTPS al publicar el sitio.
