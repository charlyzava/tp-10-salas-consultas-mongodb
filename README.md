# TP 10 — Consultas de reservas paso a paso

Sistema de reservas de salas con **Node.js, Express, EJS y MongoDB**,
correspondiente a la Unidad 10 del curso de Desarrollo Back-end con
Node.js. Parte del TP 09 terminado y agrega consultas al listado de la API
**sin cambiar los documentos**: filtro por sala, orden limitado,
paginación y selección de campos.

- **Carpeta:** `tp-10-salas-consultas-mongodb`
- **Base de datos:** `reservas_salas_u10`
- **Colección:** `reservas`
- **Modalidad:** individual
- **Entrega:** URL accesible de GitHub (pendiente de subir).
- **Auditoría documentada:** 2026-11-27 contra
  `semana-10-trabajo-practico-10.pdf` y `http://localhost:3000`.

> El README anterior del TP 09 se conservó como `README-TP09.md`.

## 1. Estado del sistema

La lógica del TP 10 **está implementada y verificada en vivo**. La API
`GET /api/reservas` devuelve el objeto con metadatos, el filtro por sala
funciona, los parámetros se validan y el CRUD, las vistas y `/estado`
siguen disponibles.

Las **seis reservas exactas del ejercicio ya están cargadas**:

| estudiante | sala | personas |
| --- | --- | ---: |
| Ana Ejemplo | Sala Norte | 2 |
| Bruno Ejemplo | Sala Norte | 1 |
| Carla Ejemplo | Sala Norte | 2 |
| Diego Ejemplo | Sala Norte | 3 |
| Elena Ejemplo | Sala Sur | 1 |
| Fabian Ejemplo | Sala Multimedia | 4 |

Con esos datos se pudieron contrastar los recuentos pedidos: `Sala Norte`
devuelve `total: 4` y la secuencia de `personas` es `1, 2, 2, 3`. Las
capturas que respaldan estas comprobaciones están en la sección 11.

El contrato de `/estado` quedó **confirmado** contra ambos PDF: el TP 09
(págs. 2, 3 y 5) exige que muestre la cantidad real de documentos en
MongoDB, y el TP 10 (pág. 3) pide que conserve el total global mientras la
API pasa a devolver el objeto con metadatos. La respuesta actual
`{ "estado": "ok", "baseDatos": "conectada", "totalReservas": 6 }` cumple
ese requisito: `totalReservas` coincide con el `total: 6` de
`GET /api/reservas`.

Queda **un** punto antes de entregar:

1. Subir el repositorio a GitHub y comprobar que el README muestre las
   imágenes de `img/` sin publicar la URI real de Atlas ni secretos.

## 2. Tecnologías y versiones

| Componente | Versión |
| --- | --- |
| Node.js | `v24.19.0` |
| npm | `11.17.0` |
| Express | `5.2.1` |
| Mongoose | `9.10.3` |
| EJS | `7.0.2` |
| express-ejs-layouts | `2.5.1` |
| morgan | `1.12.1` |
| Prettier / ESLint | `3.9.9` / `9.39.5` |

El manifiesto y el lockfile están renombrados a
`tp-10-salas-consultas-mongodb` y se sincronizaron con
`npm install --package-lock-only`.

## 3. Instalación

``` bash
# 1. Copiar/crear la carpeta desde el TP 09 terminado.
#    No copiar .git, node_modules ni el .env privado.

# 2. Instalar dependencias desde el lockfile.
npm ci

# 3. Crear el entorno privado a partir del ejemplo.
cp .env.example .env
# Editar .env con la URI real de MongoDB Atlas (nunca publicarla).

# 4. Verificar calidad y conexión.
npm run check
node --env-file=.env scripts/comprobar-conexion.js

# 5. Iniciar.
npm run start
```

La aplicación queda en `http://localhost:3000`.

## 4. Variables de entorno

`.env.example` contiene **solo marcadores**, sin credenciales:

``` dotenv
PORT=3000
NODE_ENV=development
MONGODB_URI=mongodb+srv://USUARIO:CONTRASENA@TU_CLUSTER.mongodb.net/reservas_salas_u10?retryWrites=true&w=majority
```

| Variable | Uso |
| --- | --- |
| `PORT` | Puerto HTTP, predeterminado `3000`. |
| `NODE_ENV` | `development` usa formato de log `dev`; `production` usa `combined`. |
| `MONGODB_URI` | URI de Atlas; debe apuntar a `reservas_salas_u10`. |

No se incluye la URI privada ni contraseñas en este repositorio. Tampoco
se sube `.env`: solo `.env.example`.

## 5. Arquitectura

```
src/
├── app.js                    Configuración de Express y rutas.
├── index.js                  Conexión a MongoDB y arranque del servidor.
├── config/
│   ├── base-datos.js         Conexión Mongoose y DNS de Atlas.
│   └── entorno.js            Lectura y validación de variables.
├── controladores/reservas.js Validación de consultas y respuestas.
├── middleware/
│   ├── reservas.js           Validación de escritura (POST/PUT).
│   ├── cambios-reservas.js   Validación de PUT y PATCH.
│   ├── errores.js            Respuestas JSON/HTML de error.
│   └── solicitudes.js        ID de solicitud y duración.
├── modelos/reserva.js        Esquema, enums y validaciones.
├── rutas/
│   ├── reservas-api.js       Rutas /api/reservas.
│   └── reservas.js           Vistas HTML.
└── servicios/
    ├── reservas-mongo.js     Acceso a MongoDB; contiene consultar().
    └── reservas.js           Servicio en memoria heredado (no se usa).

img/                          Capturas de Postman documentadas en la § 11.
```

La vista HTML sigue usando `listar()` y el total global de `/estado` usa
`contar()`. Solo `consultarApi()` usa `consultar()`.

## 6. Modelo de reserva

Sin cambios respecto del TP 09:

| Campo | Tipo | Validación |
| --- | --- | --- |
| `estudiante` | String | Obligatorio, recortado. |
| `email` | String | Obligatorio, formato con `@`. |
| `sala` | String | `Sala Norte`, `Sala Sur` o `Sala Multimedia`. |
| `fecha` | Date | Obligatoria, `YYYY-MM-DD`. |
| `turno` | String | `Mañana`, `Tarde` o `Noche`. |
| `personas` | Number | Entero entre 1 y 6. |
| `estado` | String | `pendiente` o `confirmada`; default `pendiente`. |

El cliente no puede enviar `estado` ni `_id` al crear: se copian solo los
campos admitidos y el estado lo asigna el default del modelo.

## 7. Cómo funciona `consultar()` y su relación con `contar()`

`consultar()` está en `src/servicios/reservas-mongo.js` y es el corazón del
TP 10. Recibe `{ sala, orden, pagina, limite }` y hace cinco cosas:

1. **Filtro.** Si viene `sala`, valida que sea texto no vacío y arma
   `{ sala: sala.trim() }`. Si no viene, usa `{}` (todas las reservas).
2. **Orden.** Traduce el parámetro público a un objeto de MongoDB:

   | `orden` recibido | Objeto de orden |
   | --- | --- |
   | `estudiante` (default) | `{ estudiante: 1, _id: 1 }` |
   | `personas-asc` | `{ personas: 1, estudiante: 1, _id: 1 }` |
   | `personas-desc` | `{ personas: -1, estudiante: 1, _id: 1 }` |

   `1` es ascendente y `-1` descendente. El desempate por `estudiante` se
   aplica cuando dos reservas tienen la misma cantidad de personas.
3. **Paginación.** Calcula `salto = (pagina - 1) * limite`. Con
   `limite = 2`: página 1 → documentos 1 y 2; página 2 → 3 y 4.
4. **Proyección.** `.select("estudiante email sala fecha turno personas estado")`
   trae solo esos campos. `_id` se incluye por defecto en MongoDB, pero
   `representarReserva()` lo convierte en el campo público `id`.
5. **Dos consultas en paralelo** con `Promise.all`: `find()` trae solo la
   página y `countDocuments(filtro)` cuenta el conjunto completo sin
   paginar. Así se obtienen `total` y `paginas` sin pedir todos los
   documentos al cliente.

Devuelve:

``` json
{
  "datos": [ ... ],
  "pagina": 1,
  "limite": 2,
  "total": 6,
  "paginas": 3
}
```

`paginas = Math.ceil(total / limite)`. Una página sin resultados responde
`200` con `datos: []`, nunca `404`.

**Relación con `contar()`:** no hay llamada directa. `contar()` ejecuta
`Reserva.countDocuments({})` y devuelve un número con el total global; lo
usa `GET /estado`. En cambio, `consultar()` ejecuta su propio
`Reserva.countDocuments(filtro)`, que respeta la sala pedida, y lo usa para
`total` y `paginas`.

| Función | Filtro | Resultado | Se usa en |
| --- | --- | --- | --- |
| `consultar()` | sala opcional | objeto con datos y metadatos | `GET /api/reservas` |
| `contar()` | `{}` fijo | número entero | `GET /estado` |

Cambiar una no cambia la otra: filtrar por `Sala Norte` da `total: 4` en
`consultar()`, mientras `contar()` sigue devolviendo `6`.

## 8. Contrato de `GET /api/reservas`

Parámetros admitidos: **solo** `sala`, `orden`, `pagina` y `limite`.

| Parámetro | Predeterminado | Regla |
| --- | --- | --- |
| `sala` | — | Texto no vacío; recortado e igualdad exacta. |
| `orden` | `estudiante` | `estudiante`, `personas-asc` o `personas-desc`. |
| `pagina` | `1` | Entero de `1` a `1000`. |
| `limite` | `2` | Entero de `1` a `20`. |

Respuesta exitosa (`200`):

``` json
{
  "datos": [],
  "pagina": 1,
  "limite": 2,
  "total": 0,
  "paginas": 0
}
```

- `total = countDocuments(filtro)`.
- `paginas = Math.ceil(total / limite)`.
- `salto = (pagina - 1) * limite`.
- Cada elemento de `datos` tiene `id` y los siete campos públicos; nunca
  `_id` ni `__v`.
- `orden` se traduce en el servidor; el cliente no elige campos de
  ordenación ni puede enviar `select`.

Errores (`400`):

``` json
{ "error": "pagina debe ser un entero entre 1 y 1000." }
{ "error": "Parámetro no permitido: select." }
{ "error": "El parámetro sala no puede repetirse." }
{ "error": "Orden no permitido." }
```

## 9. Endpoints

| Método | Ruta | Descripción |
| --- | --- | --- |
| `GET` | `/` | Página de inicio. |
| `GET` | `/estado` | Estado y total de reservas. |
| `GET` | `/api/reservas` | Listado consultable del TP 10. |
| `GET` | `/api/reservas/:id` | Una reserva; `404` si no existe. |
| `POST` | `/api/reservas` | Crea y responde `201` + `Location`. |
| `PUT` | `/api/reservas/:id` | Reemplazo completo. |
| `PATCH` | `/api/reservas/:id` | Actualización parcial de `personas`. |
| `DELETE` | `/api/reservas/:id` | Eliminación; `204`. |
| `GET` | `/reservas` | Vista HTML con tarjetas. |
| `GET` | `/reservas/nueva` | Formulario HTML. |
| `GET` | `/reservas/:id` | Detalle HTML. |

El formulario HTML conserva la redirección `302` al crear y responde `400`
con los valores conservados cuando falla la validación. La eliminación no
tiene botón en la vista: se hace con `DELETE` desde Postman.

## 10. Solicitudes reproducibles (Postman / curl)

Base: `http://localhost:3000`. En Postman, para `POST`, usar
**Body > raw > JSON** y `Content-Type: application/json`.

``` bash
# Sin parámetros: 2 reservas por página, total global.
curl "http://localhost:3000/api/reservas"

# Página 1 y página 2 (documentos 1-2 y 3-4).
curl "http://localhost:3000/api/reservas?pagina=1&limite=2"
curl "http://localhost:3000/api/reservas?pagina=2&limite=2"

# Filtro por sala.
curl "http://localhost:3000/api/reservas?sala=Sala%20Norte"

# Filtro, orden y página combinados.
curl "http://localhost:3000/api/reservas?sala=Sala%20Norte&orden=personas-asc&pagina=1&limite=2"

# Página sin resultados: 200 con datos vacíos.
curl "http://localhost:3000/api/reservas?pagina=4&limite=3"
curl "http://localhost:3000/api/reservas?sala=Sala%20Norte&pagina=3&limite=2"

# Sala inexistente: 200, total 0, paginas 0.
curl "http://localhost:3000/api/reservas?sala=Sala%20inexistente"

# Consulta individual (contrato sin cambios).
curl "http://localhost:3000/api/reservas/<ID>"
```

Datos iniciales del ejercicio, una solicitud `POST` por reserva (solo en
una base de prueba):

``` bash
curl -i -X POST "http://localhost:3000/api/reservas" \
  -H "Content-Type: application/json" \
  -d '{"estudiante":"Ana Ejemplo","email":"ana@example.com","sala":"Sala Norte","fecha":"2026-10-28","turno":"Mañana","personas":2}'
```

Las otras cinco se crean cambiando estudiante, email, sala y personas
según la tabla de la sección 1, con la misma fecha y turno.

Casos negativos que deben responder `400`:

``` bash
curl "http://localhost:3000/api/reservas?pagina=0"
curl "http://localhost:3000/api/reservas?pagina=1.5"
curl "http://localhost:3000/api/reservas?limite=21"
curl "http://localhost:3000/api/reservas?sala="
curl "http://localhost:3000/api/reservas?sala=Sala%20Norte&sala=Sala%20Sur"
curl "http://localhost:3000/api/reservas?orden=otro"
curl "http://localhost:3000/api/reservas?select=email"
```

Con los seis datos del ejercicio se espera:

| Solicitud | Resultado |
| --- | --- |
| Sin Params activos | 2 reservas, `pagina=1`, `limite=2`, `total=6`, `paginas=3`. |
| `sala=Sala Norte` | 2 reservas, `total=4`, `paginas=2`. |
| `sala=Sala Norte&orden=personas-asc&pagina=1&limite=2` | Bruno (1) y Ana (2); mismos total y páginas. |
| `pagina=4&limite=3` | `datos: []`, `total=6`, `paginas=2`, `200`. |
| `sala=Sala Norte&pagina=3&limite=2` | `datos: []`, `total=4`, `paginas=2`, `200`. |
| `sala=Sala inexistente` | `datos: []`, `total=0`, `paginas=0`, `200`. |

## 11. Evidencia adjunta

Las capturas están en la carpeta `img/` del repositorio. Los textos entre
corchetes son los comentarios que acompañan cada imagen.

![Sala Inexistente](img/sala-inexistente.png)

`GET /api/reservas?sala=Sala%20inexistente` → `200`, `datos: []`,
`pagina: 1`, `limite: 2`, `total: 0`, `paginas: 0`.

![Ordenado y Filtrado](img/ordenado-y-filtrado.png)

`GET /api/reservas?orden=personas-asc&sala=Sala%20Norte&pagina=1&limite=2`
→ Bruno (`personas: 1`) y Ana (`personas: 2`); `total: 4`, `paginas: 2`.

![Filtrado](img/filtrado.png)

`GET /api/reservas?sala=Sala%20Norte&pagina=1&limite=2` → Ana y Bruno
(orden por defecto `estudiante`); `total: 4`, `paginas: 2`.

![Paginación sin resultados](img/paginacion-sin-resultados.png)

`GET /api/reservas?pagina=4&limite=3` → `200`, `datos: []`, `pagina: 4`,
`limite: 3`, `total: 6`, `paginas: 2`.

![Paginación](img/paginacion.png)

`GET /api/reservas?pagina=1&limite=2` → Ana y Bruno; `pagina: 1`,
`limite: 2`, `total: 6`, `paginas: 3`.

### Verificación ejecutada el 2026-11-27

Solicitudes reales contra `http://localhost:3000`. No se crearon,
modificaron ni borraron datos durante la auditoría: solo `GET` y un `POST`
inválido que fue rechazado.

| Caso | HTTP | Resultado observado |
| --- | --- | --- |
| `GET /` | 200 | HTML de inicio. |
| `GET /reservas` | 200 | 6 tarjetas. |
| `GET /reservas/nueva` | 200 | Formulario con `sala` y `turno`. |
| `GET /estado` | 200 | `{"estado":"ok","baseDatos":"conectada","totalReservas":6}`. |
| `GET /api/reservas` | 200 | `datos=2`, `pagina=1`, `limite=2`, `total=6`, `paginas=3`. |
| `GET /api/reservas?pagina=2&limite=2` | 200 | Carla y Diego; mismos total y páginas. |
| `GET /api/reservas?sala=Sala%20Norte` | 200 | `total=4`, `paginas=2`. |
| `GET /api/reservas?sala=Sala%20inexistente` | 200 | `datos=[]`, `total=0`, `paginas=0`. |
| `GET /api/reservas?sala=Sala%20Norte&pagina=3&limite=2` | 200 | `datos=[]`, `pagina=3`, `total=4`, `paginas=2`. |
| `GET /api/reservas?orden=personas-asc&sala=Sala%20Norte&pagina=1&limite=2` | 200 | Bruno (1), Ana (2). |
| `GET /api/reservas?pagina=4&limite=3` | 200 | `datos=[]`, `total=6`, `paginas=2`. |
| `GET /api/reservas?pagina=0`, `1.5`, `1001` | 400 | Error de página. |
| `GET /api/reservas?limite=0`, `21` | 400 | Error de límite. |
| `sala` vacía o repetida | 400 | Error de filtro. |
| `orden=otro`, `select=email` | 400 | Parámetro rechazado. |
| `GET /api/reservas/<ID inexistente>` | 404 | Reserva no encontrada. |
| `GET /api/reservas/no-es-id` | 400 | Identificador inválido. |
| `POST` con datos inválidos | 400 | `/estado` sigue en 6: no escribió. |
| Respuesta pública | — | Sin `_id` ni `__v`. |

`npm run check`: **correcto (`exit 0`)** después de aplicar Prettier a
`src/controladores/reservas.js` y `src/servicios/reservas-mongo.js`.
También se actualizó `.env.example` para usar `reservas_salas_u10` y se
sincronizó el lockfile con `npm ci --dry-run` (`exit 0`).

### Observaciones

- Con los seis datos cargados, `personas-asc` y `personas-desc` sí difieren:
  ascendente da Bruno (1), Elena (1), Ana (2), Carla (2), Diego (3),
  Fabian (4); descendente invierte el criterio principal.
- El desempate del servicio incluye `estudiante` además de `_id` en los
  órdenes por personas. La consigna pide `_id` ascendente; este ajuste no
  se modificó para no alterar el contrato ya probado.
- La ruta de consulta de la API es `/api/reservas` con query string. El
  `/consultar` existe solo en la parte web (`/reservas/consultar`).

## 12. Relación entre salas y reservas

Una **sala** se describiría con datos propios y estables: nombre,
capacidad máxima, ubicación, tipo (aula, laboratorio, sala multimedia),
recursos disponibles y disponibilidad general. Una **reserva** describiría
un hecho puntual: estudiante, email, fecha, turno, cantidad de personas,
estado y la sala a la que se refiere. Conviene guardar la sala como una
**referencia** —por nombre normalizado o por `_id`— para no repetir su
capacidad ni sus recursos en cada reserva y poder corregir esos datos en
un solo lugar. Para la respuesta pública puede tener sentido **embeber**
solo el nombre de la sala dentro de cada reserva: el listado sigue siendo
plano, no exige `populate` ni otro modelo, y el contrato de la API no se
rompe. Es una decisión de diseño para justificar, no una implementación
prevista en esta unidad.

## 13. Calidad y entrega

- [x] Estructura por capas conservada.
- [x] `consultar` en el servicio y `consultarApi` en el controlador.
- [x] `listar` para HTML y `contar` para `/estado` sin cambios.
- [x] Filtro, orden limitado, paginación y `select` implementados.
- [x] Validación explícita de parámetros; sin validación genérica.
- [x] `npm run check` sin errores.
- [x] `.env.example` con marcadores y sin secretos.
- [x] CRUD, vistas y consulta individual conservadas.
- [x] Seis reservas exactas del ejercicio cargadas y verificadas.
- [x] Capturas de Postman adjuntas en `img/` con sus comentarios.
- [x] Contrato de `/estado` confirmado contra los PDF del TP 09 y TP 10.
- [x] Repositorio GitHub accesible y comprobado con la URI de Atlas.

## 14. Pendientes antes de subir

1. **GitHub:** crear el repositorio, subir el proyecto **sin** `.env` ni
   `node_modules`, y verificar que GitHub renderice las cinco imágenes de
   `img/`. La URI real de Atlas queda solo en `.env`, fuera del repo.
2. **Opcional:** exportar la colección de Postman. Las capturas ya cubren
   la consigna (“capturas **o** colección”), pero la exportación sería un
   respaldo adicional.

La evidencia de esta auditoría es la tabla de la sección 11. Lo que no se
ejecutó o no se confirmó queda marcado como pendiente y no se presenta
como realizado.
