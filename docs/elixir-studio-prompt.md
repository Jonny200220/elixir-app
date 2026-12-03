# Prompt maestro — L'Élixir de Miin Studio

## 1. Rol y objetivo

Actúa como Senior Frontend Engineer, Software Architect y Product Designer especializado en SaaS de belleza y bienestar. Implementa una aplicación administrativa y de reservas inspirada funcionalmente en AgendaPro, adaptada a L'Élixir de Miin. No entregues una maqueta estática: construye flujos navegables, interactivos y coherentes con datos simulados.

Referencias:
- Funcional: https://agendapro.com/mx
- Identidad visual y catálogo: https://www.elixirdemiin.com/

Consulta estas referencias antes de implementar. No copies código, marcas ni diseño literal de AgendaPro. Verifica el catálogo comercial y distingue los datos oficiales de los datos de demostración.

## 2. Contexto y restricciones

Proyecto: `elixir-app`. Ya existe un preset shadcn/ui con código `b4tnTFwcHA`, basado en Radix UI. Inspecciona `package.json`, `components.json`, configuración TypeScript, Tailwind, CSS y estructura actual. Conserva el preset, las fuentes y las convenciones existentes; no reinicialices el proyecto ni sobrescribas cambios del usuario. Si existe alguna incompatibilidad, explica y resuelve la mínima necesaria.

Esta etapa es exclusivamente frontend. No implementes backend, base de datos remota, ORM, Prisma, Supabase, autenticación real, middleware de autenticación, Server Actions de negocio, Route Handlers de negocio, pasarelas de pago, facturación, mensajería real ni IA. Los roles, cobros y comunicaciones serán demostraciones explícitas. No solicites credenciales. No utilices datos personales o de salud reales en el almacenamiento local.

## 3. Stack

- Next.js App Router, React y TypeScript estricto.
- Tailwind CSS v4 y shadcn/ui con Radix UI; preset existente `b4tnTFwcHA`.
- TanStack Query para consultas, mutaciones e invalidación de datos simulados.
- Zustand para preferencias y estado global de interfaz únicamente cuando aporte valor.
- TanStack Form + Zod; TanStack Table para tablas administrativas.
- Lucide React, date-fns, Recharts mediante shadcn Charts, next-themes y Sonner.
- FullCalendar o alternativa compatible con React, previa comprobación de licencias y funciones gratuitas. Las vistas por recurso/profesional deberán implementarse sin depender de módulos premium no autorizados; si hace falta, construye una vista propia.
- pnpm. Usa versiones compatibles con el repositorio y evita dependencias redundantes.

No utilices Vite, React Router ni TanStack Router. No introduzcas microservicios.

## 4. Identidad visual

Construye una extensión natural de la web de Élixir: elegante, cálida, minimalista, premium y eficiente para el trabajo diario. Prioriza los tokens semánticos del preset sobre cualquier valor de referencia:

| Token orientativo | Color |
|---|---|
| Primary | #591E3E |
| Background | #FBF5F1 |
| Foreground | #2B1220 |
| Muted foreground | #805B6D |
| Border | #E7D1DA |
| Secondary | #F0E3E7 |

Usa `bg-background`, `text-foreground`, `bg-primary`, `bg-card`, `text-muted-foreground`, `border-border`, etc. Centraliza tokens nuevos para estados, calendario y gráficos. Respeta las fuentes instaladas; Playfair Display y Manrope son referencias, no sustituciones obligatorias. Usa serif para encabezados editoriales y sans-serif para controles y datos. Usa sombras discretas, bordes suaves, contraste accesible, focus visible, iconos lineales, densidad adecuada y cursor pointer en botones habilitados. Evita gradientes, glassmorphism, exceso de tarjetas, espacios vacíos, decoraciones y emojis como iconos. Soporta modo oscuro si está contemplado en el preset.

La agenda debe ocupar la mayor parte del espacio disponible, con controles compactos, cabeceras legibles, columna de horas, tarjetas de citas con altura proporcional a la duración y estados distinguibles por texto además de color.

## 5. Arquitectura Next.js

Monolito modular por dominio; adapta esta estructura a las convenciones existentes:

```text
src/
  app/
    layout.tsx
    globals.css
    (public)/
      layout.tsx
      reservar/page.tsx
      reservar/confirmacion/page.tsx
    (studio)/
      layout.tsx
      dashboard/page.tsx
      agenda/page.tsx
      reservaciones/page.tsx
      clientes/page.tsx
      clientes/[clientId]/page.tsx
      tratamientos/page.tsx
      profesionales/page.tsx
      recursos/page.tsx
      ventas/page.tsx
      caja/page.tsx
      inventario/page.tsx
      fidelizacion/page.tsx
      promociones/page.tsx
      reportes/page.tsx
      configuracion/page.tsx
  components/{ui,layout,shared,providers}/
  features/{dashboard,appointments,booking,clients,services,professionals,resources,sales,cash-register,inventory,loyalty,promotions,reports,settings}/
  hooks/
  lib/
  mocks/{seed,repositories}/
  stores/
  types/
```

Organiza cada feature en components, hooks, schemas, services, queries, types y utils cuando sea necesario. Mantén páginas ligeras y reglas de negocio fuera de los componentes. Usa Server Components por defecto; delimita `use client` para interactividad, providers y APIs del navegador. Usa `next/link`, `next/navigation`, `next/font` cuando corresponda, `next/image`, Metadata API, loading, error y not-found. Evita errores de hidratación: inicializa los repositorios locales después de montar el cliente, con un estado de carga coherente. Los layouts público y administrativo son independientes. La ruta inicial debe dirigir al dashboard o agenda.

## 6. App Shell administrativo

Sidebar colapsable y responsive, con navegación activa y perfil inferior. Grupos: General (Inicio, Agenda, Reservaciones); Gestión (Clientes, Tratamientos, Profesionales, Cabinas y recursos); Administración (Ventas, Caja, Inventario, Reportes); Crecimiento (Promociones, Fidelización); Sistema (Configuración). Header con breadcrumbs, búsqueda, notificaciones simuladas, tema, acciones rápidas y menú de usuario. Command Palette con Ctrl/Cmd+K para buscar clientes, tratamientos y rutas. En móvil utiliza un Sheet de navegación y controles adaptados.

## 7. Agenda — prioridad P0

Ruta `/agenda`. Vista semanal predeterminada; vistas diaria, mensual, lista, por profesional y por cabina/recurso. Incluye Hoy, anterior/siguiente, selector de fecha, mini calendario, selector de vista, filtros por profesional, categoría, estado, modalidad y recurso, botón Nueva cita e indicador de hora actual. Muestra horarios laborales, descansos, bloqueos y horas no disponibles. En móvil ofrece una vista diaria/lista utilizable.

Cada evento muestra cliente, tratamiento, hora, profesional, modalidad, estado de cita y de pago según espacio. Estados de cita: pendiente de confirmación, confirmada, cliente presente, en tratamiento, completada, cancelada, no asistió. Estados de pago independientes: pendiente, anticipo recibido, parcial, pagado, reembolsado.

Permite seleccionar un espacio libre, crear, editar, duplicar, confirmar, cancelar, reprogramar, arrastrar, redimensionar, cambiar profesional/recurso, bloquear horarios y registrar descansos o días no laborables. Ofrece alternativa mediante formulario para acciones drag-and-drop. Muestra detalle en Sheet/Dialog, con historial de cambios, notas, pagos y enlace al perfil del cliente. No ocultes conflictos ni confirmes cambios inválidos.

Reglas de disponibilidad centralizadas y compartidas con el portal público: horario laboral, excepciones, descansos, vacaciones, duración, preparación, limpieza, traslado, profesionales autorizados y recursos exclusivos. Impide superposición para el mismo profesional o recurso, incluso al mover/redimensionar; excluye la cita editada al comprobarse a sí misma. Las canceladas no bloquean disponibilidad. Usa intervalos semiabiertos [inicio, fin) y considera los buffers. Las citas a domicilio bloquean tiempo de traslado pero no cabina. Revalida al guardar y revierte movimientos inválidos con un mensaje comprensible.

## 8. Creación y edición de citas

Formulario Sheet o Dialog con cliente existente/nuevo, nombre, teléfono, correo opcional, tratamiento y variante, profesional, fecha, inicio, duración, fin calculado, modalidad, recurso, precio, descuento, anticipo, saldo, notas, estado y preferencias de recordatorio. Autocompleta duración y precio desde el tratamiento, con edición autorizada en la demo. Calcula importes y valida campos; no permitas saldo negativo ni pagos superiores al total sin un flujo explícito de ajuste.

Modalidades configurables: establecimiento y domicilio. Para domicilio solicita calle, números, colonia, municipio, CP, referencias, enlace de ubicación opcional, tiempo estimado de traslado y cargo de desplazamiento. No asignes cabina física. Detalle de cita: resumen, cliente, tratamiento, profesional, dirección si aplica, desglose, historial y acciones para asistencia, reprogramación, cancelación, confirmación y pago simulado.

## 9. Tratamientos

Ruta `/tratamientos`. Catálogo editable en tabla y tarjetas. Verifica los siguientes nombres, variantes y precios de referencia contra la web original antes de tratarlos como oficiales; si no puedes acceder a ella, identifícalos como datos provisionales de demostración. No inventes servicios oficiales.

| Categoría | Tratamiento | Descripción | Precio MXN de referencia |
|---|---|---|---:|
| Facial | Glow de Miin | Limpieza facial básica | 860 |
| Facial | Hydra Luxe | Facial hidratante | 1053 |
| Facial | Detox Facial | Limpieza facial profunda | 970 |
| Facial | Silk Collagen Glow | Hilos de colágeno | 700 |
| Facial | Élixir Homme | Facial para caballeros | 760 |
| Facial | Dermapen Facial | Microestimulación facial | 1000 |
| Corporal | Masaje Relajante | Bienestar corporal | 600 |
| Corporal | Masaje Descontracturante | Alivio muscular | 870 |
| Corporal | Masaje de Piedras Calientes | Relajación profunda | 870 |
| Corporal | Masaje Reductivo | Moldeo corporal | 1100 |
| Corporal | Auriculoterapia | Balines | 300 |
| Corporal | Dermapen Corporal | Microestimulación corporal | 800 |

Variantes faciales de referencia: PDRN de Salmón, despigmentante, líneas de expresión, marcas post acné, BB Glow, revitalizante. Corporales: estrías, alopecia, fortalecimiento del cabello. Verifica su disponibilidad y denominaciones. Las duraciones, buffers y recursos no verificados serán configurables y marcados como demo.

Campos: ID, nombre, categoría, descripción, precio, duración, preparación, limpieza, modalidades, profesionales elegibles, recursos, variantes, imagen opcional, estado activo y disponibilidad pública. Crear, editar, duplicar, activar/desactivar. No borrar registros históricos al desactivar un tratamiento.

## 10. Clientes y CRM

Ruta `/clientes`: búsqueda, filtros, etiquetas, orden, paginación, alta/edición y acciones; nombre, teléfono, correo, última visita, próxima cita, visitas, gasto y estado.

Ruta `/clientes/[clientId]` con pestañas:
- General: contacto, nacimiento, direcciones, preferencias, etiquetas y notas.
- Historial: citas anteriores/futuras, cancelaciones e inasistencias.
- Ficha estética: tipo de piel, alergias declaradas, sensibilidades, antecedentes, contraindicaciones declaradas, observaciones, cuidados y consentimientos de demostración.
- Tratamientos y sesiones: contratadas, realizadas, pendientes y seguimiento.
- Pagos: gasto, anticipos, saldos e historial.
- Fotografías: antes/después, fecha y tratamiento asociado, usando material ficticio o autorizado.

Los consentimientos son prototipos, no documentos legales. No almacenes datos sensibles reales en localStorage. Deriva estadísticas desde citas y pagos.

## 11. Profesionales y recursos

`/profesionales`: alta/edición, avatar, especialidades, tratamientos autorizados, horario semanal, descansos, comida, vacaciones, excepciones por fecha, modalidades, comisiones y estado. Permite un solo profesional inicialmente y múltiples sin modificar el modelo.

`/recursos`: cabinas, camillas, equipos Dermapen y recursos compartidos. Campos: nombre, tipo, disponibilidad, compatibilidad, capacidad/exclusividad, estado y notas. Bloqueos de limpieza y mantenimiento. La agenda debe comprobar recursos y horarios; un servicio a domicilio no consume cabina.

## 12. Portal público de reservaciones

`/reservar`, sin sidebar administrativo, estética de la web original y mobile-first. Wizard con navegación atrás, validación por paso y resumen:
1. Elegir ritual: faciales/corporales, servicio, variante, precio y duración.
2. Modalidad habilitada y dirección cuando corresponda.
3. Profesional específico o cualquiera disponible; omite paso si solo hay uno elegible.
4. Fecha y hora: mostrar únicamente opciones disponibles según las mismas reglas de agenda.
5. Datos de contacto y comentarios.
6. Resumen: servicio, fecha, horario, profesional, modalidad, cargos, anticipo configurable y total.
7. Confirmación simulada con folio local, en `/reservar/confirmacion`.

La reserva debe crear una cita y asociar un cliente en la misma fuente de datos; debe aparecer en la agenda al navegar en el mismo navegador/origen. No prometas sincronización entre dispositivos, cobros ni envío real de mensajes. Identifica el portal como demo. No crees citas duplicadas al hacer doble clic o recargar la confirmación.

## 13. Reservaciones administrativas

`/reservaciones`: pestañas pendientes, confirmadas, completadas, canceladas y todas; filtros por fecha y origen (web, WhatsApp, Instagram, manual, otro), confirmación, rechazo, reprogramación y detalle. Es una vista de Appointment, no una entidad duplicada.

## 14. Dashboard

`/dashboard`: citas de hoy y por estado, ingresos día/mes, ticket promedio, nuevos clientes, ocupación, próximas citas, tratamientos populares, distribución facial/corporal, serie histórica y comparación anterior. Filtros hoy, semana, mes y rango. Calcula indicadores desde los registros compartidos; define ocupación como tiempo reservado elegible dividido entre tiempo laboral disponible, y distingue ingresos cobrados de previstos. Maneja periodos vacíos y divisiones por cero.

## 15. Ventas y pagos

`/ventas`: registro de tratamientos, productos, paquetes, descuentos, anticipos y liquidaciones. Métodos efectivo, transferencia, tarjeta y otro. Folio, cliente, conceptos, subtotal, descuento, total, pagado, saldo, método, fecha y profesional. Detalle, filtros y cobro simulado desde cita. Distingue venta, pago y reembolso; evita duplicar transacciones. Guarda precio histórico para no alterar ventas previas al editar el catálogo.

## 16. Caja

`/caja`: apertura, fondo inicial, ingresos, egresos, retiros, movimientos, desglose por método, cierre, efectivo esperado/contado, diferencia e historial. Los pagos se reflejan automáticamente una sola vez. Distingue efectivo físico de tarjeta y transferencia. Si no hay caja abierta, muestra aviso y aplica una regla explícita para operaciones en efectivo. Todo simulado.

## 17. Inventario

`/inventario`: productos e insumos ficticios (sérums, aceites, mascarillas, cartuchos Dermapen, guantes, desechables, cremas). SKU, categoría, unidad, existencias, mínimo, costo, precio opcional, entradas, salidas, ajustes, historial y alertas. Contempla insumos vinculados a tratamientos, con consumo automático solo si se implementa de forma idempotente. No presentes stock ficticio como real. Valida existencias y evita cantidades negativas no autorizadas.

## 18. Fidelización y paquetes

`/fidelizacion`: paquetes, bonos, sesiones disponibles/usadas, vigencia, clientes frecuentes, tarjetas regalo, recompensas e historial. Una cita completada con paquete consume exactamente una sesión; evita duplicados y contempla reversión explícita cuando proceda. Programas y precios de demo.

## 19. Promociones y comunicaciones

`/promociones`: promociones, cupones, descuentos fijos/porcentuales, campañas, segmentos, cumpleaños, recordatorios y seguimiento. Editor y previsualización de plantillas de WhatsApp con variables de nombre, servicio, fecha, hora y profesional. No envíes ni simules entregas reales; indica claramente que es una demostración.

## 20. Reportes

`/reportes`: ingresos, ventas, citas, cancelaciones, inasistencias, clientes nuevos/recurrentes, tratamientos, ocupación por profesional, comisiones, domicilio, categorías e inventario. Filtros por periodo, profesional y categoría, comparación anterior, gráficos, tablas y exportación CSV local. Deriva métricas de la misma fuente. No utilices cifras desconectadas. Escapa campos CSV adecuadamente.

## 21. Configuración

`/configuracion`: datos de negocio, horarios, modalidades, zonas de atención, políticas de reservas/anticipos/cancelaciones, métodos de pago, notificaciones, apariencia, usuarios y permisos simulados. Español de México, moneda MXN, formato es-MX, zona horaria configurable y formato de horario configurable. No presupongas políticas comerciales no confirmadas. Los permisos simulados no constituyen seguridad real.

## 22. Modelos y reglas de datos

Define modelos TypeScript y relaciones explícitas: BusinessSettings, User, Client, ClientAddress, AestheticProfile, Professional, ProfessionalSchedule, Service, ServiceCategory, ServiceVariant, Appointment, AppointmentStatus, AppointmentStatusHistory, AppointmentSource, AppointmentModality, Resource, TimeBlock, Payment, PaymentStatus, Sale, SaleItem, CashRegister, CashMovement, CashSession, Product, InventoryMovement, TreatmentPackage, ClientPackage, PackageSession, Promotion, Notification.

Usa IDs estables, dinero en centavos enteros, timestamps coherentes y zona horaria explícita. Evita `any`, relaciones duplicadas y estados inconsistentes. Conserva snapshots históricos de precios cuando corresponda. Centraliza reglas de disponibilidad, transiciones de estado, pagos, paquetes y caja. Valida datos al ingresar y al persistir.

## 23. Mock API, estado y persistencia

Implementa repositorios locales y servicios asíncronos con interfaces tipadas (`list`, `getById`, `create`, `update`, `remove` cuando proceda) reemplazables por HTTP en una fase futura. Una única fuente de verdad para las entidades: repositorio local persistido en localStorage; TanStack Query como caché y mutaciones; Zustand solo para estado UI; formularios en TanStack Form; filtros compartibles en URL cuando convenga. No dupliques entidades en los tres mecanismos.

Usa semilla reproducible con citas, clientes, profesionales, recursos, pagos y datos suficientes para demostrar todos los módulos. Crea fechas relativas al día de ejecución de la demo. Usa versión de esquema y manejo de almacenamiento corrupto; ofrece restaurar datos de demostración con confirmación. No accedas a localStorage durante SSR. Invalida consultas dependientes tras mutaciones; evita dobles operaciones y carreras locales mediante una capa de escritura coherente. Si soportas pestañas múltiples, escucha cambios de almacenamiento e invalida la caché; no afirmes que la demo ofrece consistencia transaccional entre dispositivos.

## 24. Calidad, UX y accesibilidad

Usa componentes shadcn antes de crear equivalentes propios. Implementa loading, skeleton, empty states, errores, validaciones inline, toasts, confirmaciones para acciones destructivas, manejo de teclado, etiquetas accesibles y focus visible. Todas las acciones principales deben funcionar. No dejes enlaces muertos, botones decorativos que aparenten funcionar ni datos sensibles reales. Responsive en escritorio, tablet y móvil. Optimiza render de calendario y tablas; evita abstracciones prematuras. No modifiques archivos ajenos al alcance.

## 25. Plan de ejecución

1. Fundamentos: inspección, design system, App Shell, navegación, providers, tipos, semilla, repositorios y persistencia.
2. Operación P0: agenda, disponibilidad, citas, clientes, tratamientos, profesionales, recursos y reserva pública. Prioriza un flujo vertical completo antes de expandir.
3. Administración: dashboard, ventas/pagos, caja e inventario.
4. Crecimiento: fidelización, promociones, reportes y configuración.
5. Validación: responsive, accesibilidad, errores, pruebas, lint, typecheck y build.

No avances dejando funcionalidades críticas rotas. Si el alcance excede una ejecución, completa primero la fase P0, documenta lo implementado y los pendientes concretos; no declares terminado lo que no existe. Implementa el código en el repositorio, no te limites a describirlo. Antes de agregar librerías, verifica licencia y compatibilidad.

## 26. Criterios de aceptación

- Crear una reserva desde el portal, seleccionar solo horarios válidos, elegir modalidad y obtener folio; verla inmediatamente en agenda del mismo navegador.
- Confirmar, registrar asistencia, iniciar y completar tratamiento, cobrar y reflejar pago en cliente, caja y reportes sin duplicados.
- Crear y editar citas desde calendario, reprogramar/arrastrar, modificar duración, cancelar y bloquear horarios.
- Rechazar conflictos de profesional, recurso, descanso, preparación y traslado; permitir citas contiguas si no hay buffers.
- Mantener datos al recargar y restaurar semilla con confirmación.
- Navegación completa, diseño responsive, filtros funcionales, métricas coherentes y ningún error de hidratación.
- Pruebas de reglas de disponibilidad, importes, pagos duplicados, consumo de paquetes y flujos críticos; comprueba también estados vacíos y errores.
- Ejecuta scripts existentes de lint, typecheck y build (`pnpm exec tsc --noEmit` si corresponde). Corrige errores y reporta comandos realmente ejecutados y resultados. Si hay limitaciones del entorno, documéntalas sin afirmar que las pruebas pasaron.

## 27. Entrega final del agente

Entrega implementación funcional, resumen de cambios, decisiones técnicas, rutas disponibles, instrucciones de ejecución con pnpm, explicación de la persistencia mock, resultados de validación y limitaciones/pendientes. Incluye un README breve si hace falta. El resultado debe estar preparado para evolucionar a backend real, sin implementarlo en esta fase.
