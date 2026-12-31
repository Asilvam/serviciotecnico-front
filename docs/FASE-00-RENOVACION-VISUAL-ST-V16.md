# Servicio Técnico · Renovación visual V16

> Actualización de alcance. Las referencias al seguimiento público describen la versión auditada. Se retiró la consulta por enlace y se mantiene la gestión interna de órdenes.
## Fase 0 · Auditoría de alcance y viabilidad

**Resultado** · Viable por etapas sobre React y CSS existentes. La primera entrega recomendada se limita a las bases visuales compartidas. No requiere nuevas dependencias, API ni migraciones. Fases 1 a 6 aplicadas en develop. Avance al final del informe.

**Base revisada** · Frontend local en develop, HEAD 92976e2, 24 commits por delante de la referencia local origin/develop. El árbol contiene modificaciones y archivos sin seguimiento, incluidos formulario, tabla y selector de tipos. El commit por sí solo no representa la interfaz revisada. Antes de intervenir, conservar esta base y separar los cambios visuales de los funcionales. No se ha consultado el remoto.

**Evidencia** · Lectura de prompt-renovacion-visual-ST.md y del HTML, CSS y comportamiento demostrativo de ordenes-servicio-v16.html. Comparación estática con código local, contratos, reglas de navegación y consulta de órdenes. Cálculo de contraste de colores sólidos. No se ejecutaron scripts de la maqueta, sesiones, pruebas, build, impresiones ni consultas a datos. La comparación de capturas y el comportamiento táctil quedan pendientes.

## Arquitectura y permisos

Vite, React 19 y TypeScript. src/main.tsx define rutas con React Router y ProtectedRoute. src/auth/capabilities.ts controla acciones. src/api/apiClient.ts integra Axios. Los estilos globales están en src/index.css y src/App.css. Las páginas operativas comparten AdminLayout. Dashboard, portada y acceso construyen cabeceras propias. Reutilizar una cabecera compartida con variantes pública y autenticada. Mantener los enlaces como navegación real y conservar la validación de perfil.

| Ruta o acción | Administración | Recepción | Técnico |
|---|---|---|---|
| /dashboard, /service-orders, /products | Sí | Sí | Sí |
| /customers, /technicians | Sí | Sí | Oculto |
| /service-business, /users | Sí | Oculto | Oculto |
| Crear OT | Sí | Sí | Oculto |
| Imprimir OT | Sí | Sí | Sí |

Inicio autenticado apunta a /dashboard. Preservar /, /login y /tracking/:token independientes. Visibilidad de módulo y edición son permisos diferentes. Por ejemplo, recepción puede consultar técnicos y productos sin administrarlos. No mostrar un menú Administración vacío. Mantener el alcance de órdenes por usuario en la API.

## Hallazgos priorizados

Rutas relativas a src/ salvo indicación. Criticidad estimada si se replica literalmente V16. Esfuerzo orientativo en horas de desarrollo por bloque, sin QA integral.

| Módulo | Problema detectado | Archivo afectado | Criticidad | Impacto funcional | Solución propuesta | Esfuerzo | Riesgo de regresión |
|---|---|---|---|---|---|---|---|
| Acceso y navegación | El HTML permite entrada simulada y muestra todos los módulos. El menú actual tiene tres enlaces | components/AdminLayout.tsx, auth/operationalNavigation.ts, pages/LoginPage.tsx | Alto | Exposición de accesos indebidos o pérdida de destinos | Reutilizar permisos, NavLink, useLogout y sesión. Menú de cuenta con retorno del foco y Escape. Mantener ProtectedRoute | 4–6 h | Alto |
| Órdenes e historial | V16 ofrece CSV y cantidad de filas variable. La API fija 25 | pages/ServiceOrdersPage.tsx, pages/service-orders/OrdersTable.tsx | Alto | Exportaciones parciales, filtros o páginas incoherentes | Conservar Excel de todo el resultado filtrado, contador, vistas, mes, actualización y paginación real | 3–5 h | Alto |
| Estados y acciones | La maqueta simula cambios locales y agrupa columnas | pages/service-orders/OrderStatusPicker.tsx, OrderMoreActions.tsx, OrdersTable.tsx | Alto | Cambios fuera de permiso o acciones inaccesibles | Mantener transiciones, guardado directo y confirmaciones de cierre. Ver/Editar e Imprimir visibles. Cancelar y Eliminar en Más. Conservar fecha y prioridad | 3–5 h | Alto |
| Recepción y seguimiento | El formulario de muestra omite parte del seguimiento y simplifica el tipo | pages/service-orders/OrderDialog.tsx, OrderForm.tsx, QuickCustomerForm.tsx, components/DeviceSelector.tsx | Alto | Pérdida de datos o validaciones | Aplicar secciones numeradas. Mantener Otro, catálogo exclusivo de Celular, detección de duplicados, fecha, diagnóstico, costos, ítems, foco y aviso de descarte | 5–8 h | Alto |
| Panel | Hoy presenta tarjetas de acceso. V16 usa métricas ilustrativas | pages/DashboardPage.tsx, components/PrinterStatusIndicator.tsx | Alto | Cifras engañosas o fuga de datos entre roles | Usar el listado real y estado de impresión existentes. Definir indicadores antes de construir el panel | 4–7 h | Medio |
| Identidad | ServiceBusinessBrand usa el nombre configurado y enlaza a la portada | components/ServiceBusinessBrand.tsx, pages/ServiceBusinessPage.tsx, App.tsx | Medio | Confusión entre marca del sistema y comercio | Separar ST y subtítulo del encabezado comercial. Conservar configuración de tres líneas, teléfono, datos impresos y versión/build | 2–4 h | Medio |
| Estilos | Cambiar la fuente raíz altera controles y tablas en rem | index.css, App.css, components/ActionIcon.tsx | Medio | Filas más altas, recortes y áreas táctiles pequeñas | Centralizar variables, ajustar por componente y revisar anchos de tabla. Reutilizar iconos existentes | 3–5 h | Medio |
| Mensajes | 67 coincidencias de Swal.fire repartidas en src. Existen diálogos especializados | ui/loadingAlert.ts, pages/ServiceOrdersPage.tsx, pages/customers/useCustomers.ts, auth/useLogout.ts | Medio | Superposición, doble envío o pérdida de foco | Configuración tipada compartida, conservar coordinador de carga y formularios React. Separar avisos breves de confirmaciones | 4–7 h | Alto |
| Administración | V16 deja Usuarios pendiente y simplifica clientes e inventario | pages/CustomersPage.tsx, ProductsPage.tsx, TechniciansPage.tsx, UsersPage.tsx, pages/customers/CustomerHistory.tsx | Medio | Pérdida de historial, paginación local o reglas de stock | Adaptar tablas y formularios existentes. Conservar repuestos y servicios, SKU, disponibilidad, roles y edición | 5–8 h | Medio |
| Portada y seguimiento público | Sin referencia completa en V16 | App.tsx, pages/TrackingPage.tsx, components/AppFooter.tsx | Bajo | Cambios involuntarios por CSS global | Limitar a estilos comunes y verificar rutas públicas sin sesión | 1–2 h | Bajo |

## Correspondencia visual

| Elemento | Base local | Objetivo V16 y ajuste |
|---|---|---|
| Contenedor | 1080 px, 24 px laterales | Hasta 1440 px y 4 % lateral en operación. Mantener anchos propios en acceso y formularios |
| Tipografía | Inter con alternativas, raíz 17 px | system-ui, cuerpo visual 14 px, título 28 px, marca 18 px. Evitar reducir todos los rem de una vez |
| Color | Principal #2C5F7C, fondo #ECF0F1 | Principal #24647D, texto #243746, fondo #F4F7F9, superficie #FFFFFF, borde #E2E8F0, secundario #64748B |
| Controles | Radios 4 y 8 px, sombras pronunciadas | Controles 7 px, estado 6 px, logo 10 px, diálogo 16 px. Reducir sombras y conservar foco distinguible |
| Formulario | Diálogo React con desplazamiento propio | Referencia de 880 px y alto máximo de ventana menos 32 px. Comprobar que el pie y las listas flotantes sigan accesibles |
| Tabla | Dos líneas, equipo destacado, sin columna Total | Agrupar fecha con folio y prioridad con estado si hace falta espacio. Mantener cliente, equipo y tipo legibles, acceso al texto largo y Total en Excel |
| Filtros | Estados con conteos y mes de historial | Si se compacta a selector, conservar conteos, filtro activo, opción Todas y teclado. Diferenciar filtro de cambio de estado |

**Contraste calculado** · Objetivo 4,5 a 1 para texto normal. Se mantiene el fondo previsto en los seis casos.

| Estado | Texto y fondo de V16 | Relación | Ajuste propuesto |
|---|---|---:|---|
| Pendiente | #B7791F / #FFF5DF | 3,36 | #915C12 alcanza 5,18 |
| En proceso | #2563EB / #EFF6FF | 4,75 | Conservar |
| Espera repuestos | #C2410C / #FFF1E8 | 4,69 | Conservar |
| Completada | #0E7490 / #ECFEFF | 5,15 | Conservar |
| Entregada | #16805A / #E7F6ED | 4,40 | #13754F alcanza 5,10 |
| Cancelada | #B91C1C / #FEECEC | 5,68 | Conservar |

El secundario #64748B alcanza 4,76 sobre blanco y 4,42 sobre el fondo general. Usar #596A80 sobre el fondo general da 5,14. Los bordes claros funcionan como separadores. Mantener contorno de foco contrastado, etiquetas y selección explícita. Conservar el estado actual en el disparador del selector y distinguir los destinos permitidos. Verificar teclado, cierre con Escape, foco restaurado y movimiento reducido.

## Panel y decisiones pendientes

- Una consulta con serviceOrdersApi.listPage para view=work y page=1 proporciona items ordenados por creación descendente y counts del conjunto. Mostrar las cinco primeras OT como propuesta. Nunca calcular métricas contando las filas de la primera página. No cargar clientes, inventario ni técnicos para construir el panel.
- La vista de trabajo incluye el mes actual y abiertas anteriores según hora de Chile. Propuesta de indicadores Pendientes = pending, En reparación = in_progress, Listos para entrega = completed. Confirmar si waiting_parts debe sumarse a En reparación. Por defecto quedaría fuera. Diferenciar error de consulta de cero real.
- Reutilizar PrinterStatusIndicator con /printing/status. Separar agente de impresora, conservar caducidad y estado sin confirmar. Evitar consultas periódicas. Mantener la revalidación al imprimir y los formatos térmico y Carta.
- Requieren aprobación antes de añadirlos el acceso Nueva orden desde Inicio con apertura directa del formulario, mostrar contraseña en Login y la vista previa comercial en configuración. La vista previa sería local, sin enviar una impresión. Confirmar el reemplazo del nombre comercial visible por ST genérico y la preferencia de textos sin tildes frente a la maqueta.
- Excluir datos de muestra, versiones fijas, acceso automático, alertas nativas, selector de tamaño de página y CSV. SweetAlert2 ya está instalado en versión 11.26.25. No se identificaron llamadas nativas alert(), confirm() o prompt() en src. Mantener un único indicador por operación y conservar los diálogos complejos y sus validaciones.

## Ejecución y aceptación

1. **Fundamentos** · Cambiar tokens de color, superficies, tipografía y componentes comunes existentes. Revisar botones, campos, tablas, foco y mensajes en una muestra de pantallas. Sin cambios de rutas o datos.
2. **Login, navegación y panel** · Verificar los tres roles, cuenta y cierre de sesión, acceso directo por URL, indicadores y estados vacío, error y carga. Evitar duplicar tarjetas de navegación.
3. **Órdenes** · Revisar vistas, filtros, conteos, mes, paginación, Excel completo y estados según rol. Probar nombres largos y estados de mayor ancho.
4. **Formularios** · Probar alta, edición, lectura, cliente duplicado, fecha, tipos, catálogo, ítems, descarte y flujo de impresión en entorno de prueba.
5. **Resto de módulos** · Verificar historial de cliente, inventario, técnicos, usuarios y datos comerciales sin alterar reglas.
6. **Mensajes y accesibilidad** · Unificar estilos de SweetAlert2 y comprobar reintento, cierre, foco y ausencia de cargas simultáneas.
7. **QA** · Comparar capturas con V16 en escritorio 1440 y 1280, después iPad Safari vertical y horizontal, otras tablets y por último móvil. Verificar controles sin recortes, navegación táctil y teclado, consola, TypeScript, build, lint y pruebas. Revisar especialmente el intervalo 768–1100 px porque la maqueta concentra ajustes bajo 700 px.

**Cierre de la auditoría inicial** · Fase 0 documentada. Sin cambios de código, dependencias, datos, rama ni despliegues.

## Fase 1 · Fundamentos visuales aplicados en develop

**Alcance** · Solo src/index.css y src/App.css en el frontend. Sin cambios funcionales, paquetes nuevos, cambios de rutas, permisos, API o agente. Se conservan los cambios locales anteriores. Esta fase establece las bases visuales. La composición de las pantallas, el menú y las tarjetas del panel siguen pendientes.

- En index.css se centralizaron colores, bordes de controles, fondos de tablas, radios, ancho, márgenes y tipografía del sistema. Cuerpo de 14 px y títulos administrativos de 28 px con la configuración estándar del navegador. Se conserva la escala del usuario y se distingue el foco de teclado.
- En App.css se adaptaron los estilos que usan AdminLayout, SearchSelect, OrderDialog, OrdersTable y OrderStatusPicker. Contenedor hasta 1440 px, controles de 7 px de radio, superficies blancas de 10 px de radio, modales React de 16 px de radio, botones planos y sombras reducidas. Los estados conservan su texto y llevan los seis colores del informe, con los ajustes de contraste de Pendiente y Entregada.
- Se conservaron las alturas de campos y botones táctiles. En la vista compacta se aumentó la columna de acciones de 204 a 214 px para absorber los 6 px de exceso medidos. Se mantiene la cabecera administrativa en fila hasta 768 px.

**Comprobaciones realizadas** · Chromium con API simulada y datos de prueba aislados. Sin escrituras en el servicio real.

| Orden | Entorno simulado | Resultado |
|---|---|---|
| 1 | Escritorio 1440 y 1280 px | Órdenes, estados y acciones sin desbordamiento. Creación manual y por catálogo, edición, validación de Otro, desvinculación de catálogo y conservación de tipo histórico comprobadas en escritorio |
| 2 | Tamaños de iPad 1180 × 820 y 820 × 1180 | Tabla y acciones completas tras el ajuste de ancho |
| 3 | Otras tablets 1024 y 768 px | Acciones visibles sin desplazamiento horizontal |
| 4 | Móvil 390 px | Sin desplazamiento horizontal de página. La tabla permite desplazamiento interno para alcanzar las columnas finales |

También se abrió Dashboard, Clientes, Productos, Técnicos y Login a 1440, 820, 768 y 390 px. Sin exceso de ancho de página. Se comprobó que el campo enfocado en Login tiene contorno. Estas comprobaciones no cubren todas las operaciones de cada módulo.

**Validación técnica** · Build de frontend, lint, 32 pruebas de Node y git diff --check correctos. Compilación TypeScript de la API con salida temporal correcta. Vite sigue advirtiendo del tamaño del módulo de Excel de unos 934 kB. No se modificó la exportación.

**Pendientes** · Safari en iPad físico, interacción táctil real y QA integral en fase 7. La fase 2 se detalla a continuación.

## Fase 2 · Login, navegación, cuenta y Dashboard

**Estado** · Implementada en develop. La fase 3 se documenta a continuación. Las propuestas del apartado inicial corresponden a la auditoría previa.

| Área | Cambios y archivos en src/ |
|---|---|
| Acceso | pages/LoginPage.tsx usa la tarjeta V16, candado, mostrar y ocultar contraseña, validación y autenticación existentes. Se conserva el mensaje de acceso y el destino /dashboard |
| Marco común | components/AppHeader.tsx, components/AdminLayout.tsx, App.tsx y App.css comparten ST, subtítulo, navegación y Mi cuenta. Se mantienen el correo, la confirmación de salida, cierre exterior, Escape y devolución de foco |
| Marca | components/ServiceBusinessProvider.tsx consulta el nombre comercial para el seguimiento público. Login, portada y área interna muestran ST. Sin cambios en configuración guardada, documentos ni impresión |
| Permisos | auth/operationalNavigation.ts y tests/operational-navigation.test.cjs en la raíz del proyecto incluyen Técnicos para administración y recepción. Administración agrupa datos comerciales y usuarios solo para admin. Se mantienen ProtectedRoute y capacidades |
| Panel | pages/DashboardPage.tsx usa serviceOrdersApi.listPage, ListLoadingState y PrinterStatusIndicator. Se quitaron las tarjetas de acceso duplicadas |
| Alta | pages/ServiceOrdersPage.tsx consume una vez la solicitud Nueva orden de Inicio, tras cargar los recursos, conservando el formulario y sus permisos. Ver todas abre la lista habitual |

**Datos y criterios** · Una consulta a /service-orders/list con view=work y page=1 usa el alcance del usuario definido por la API. Los indicadores salen de counts para pending, in_progress y completed. Espera de repuestos queda fuera de En reparación. Se muestran las tres últimas órdenes de la vista de trabajo, como en V16, en vez de las cinco sugeridas inicialmente. La lista vacía, la carga y el error con reintento se distinguen. /printing/status mantiene estados separados, caducidad y ausencia de refresco periódico. Sin datos de demostración en la aplicación. Se mantuvo la escritura sin tildes del sitio y el rótulo Nueva orden.

**Verificación** · Compilación Vite y TypeScript, lint, 32 pruebas Node, git diff --check y compilación TypeScript de la API con salida temporal correctos. Persiste el aviso de tamaño del módulo Excel. Chromium con respuestas simuladas aisladas, primero escritorio 1440 y 1280, luego tamaños de iPad 1180 y 820, otras tablets 1024 y 768 y móvil 390 px. Login y panel sin desbordamiento de página. Comprobados contador independiente de las filas, tres OT, menú de cuenta, Escape y menú Administración. En escritorio también se comprobó inicio de sesión simulado, permisos de los tres roles, protección de Usuarios, enlaces administrativos, cancelación y confirmación de salida, error y reintento, lista vacía, apertura directa y navegación normal, creación y edición de OT. Sin excepciones de página en la prueba final.

**Límites** · Pendiente comprobar con una sesión real, Safari en iPad físico e impresora conectada. Sin cambios en API, agente, base de datos ni dependencias. Vista previa aprobada posteriormente en fase 5. En fase 5 revisar la descripción de configuración para que refleje la separación de la marca ST.

## Fase 3 · Órdenes e Historial

**Estado** · Implementada en develop. La fase 4 se detalla a continuación.

| Archivo relativo a src/ | Cambio |
|---|---|
| components/AdminLayout.tsx | Se eliminó la posición exclusiva del indicador bajo la acción principal. Órdenes coloca el estado de impresión entre título y listado |
| pages/ServiceOrdersPage.tsx | Panel V16 con vistas, actualización, buscador, estado con conteos y mes de ingreso en Historial. Reutiliza SearchSelect, PrinterStatusIndicator, ListLoadingState y los servicios existentes |
| pages/service-orders/OrdersTable.tsx | Cuatro columnas. Folio con cliente y fecha, equipo y categoría, estado con prioridad y acciones. Navegación por número, anterior y siguiente con rango y total |
| pages/service-orders/OrderStatusPicker.tsx | Estado actual marcado y destinos autorizados. Flechas, Inicio, Fin y Escape con retorno del foco. Se mantienen bloqueo durante el guardado y reintento |
| pages/service-orders/OrderMoreActions.tsx | Botón de tres puntos con etiqueta accesible, título y estado expandido. Mantiene confirmaciones y permisos |
| App.css | Encabezado de tabla fijo, área desplazable de hasta 65 vh, controles de acción de 44 px, estados de color y adaptación de filtros |

**Diferencias deliberadas con la maqueta** · Se conservan los conteos, el formato Excel con tres hojas, el filtro mensual y las páginas de 25 fijadas por la API. Actualizar conserva filtros. Se mantienen las opciones autorizadas por rol y el contraste de fase 1. Sin cambios en contratos, backend, agente o persistencia.

**Validación en Chromium con datos de prueba aislados** · Escritorio 1440 y 1280 px, tamaños iPad 1180 y 820, otras tablets 1024 y 768, móvil 390. Tabla y acciones sin desbordamiento horizontal desde 768 px. En móvil se desplaza solo la tabla. Se comprobó la selección de mes y estado y la actualización en Historial. No se usó una sesión productiva.

- Con 157 OT de prueba se verificaron 25 filas por página, salto a página 3 y retorno a la primera al filtrar. Se leyeron los XLSX descargados y se contaron 27 folios en Órdenes y 26 en Historial. Las solicitudes de exportación respetaron los filtros sin incluir la página.
- Se comprobó la visibilidad por rol de Nueva orden, cambio de estado y acciones adicionales. Se verificó la navegación del selector con teclado, el guardado directo de En proceso y la cancelación de las confirmaciones de Completada y Entregada sin enviar cambios.
- Se verificaron creación y edición simuladas y apertura y cierre del diálogo de impresión sin envío físico. Sin excepciones de página en el recorrido final.
- Build del frontend, lint, 32 pruebas Node, git diff --check y compilación TypeScript de la API en directorio temporal correctos. Persiste el aviso de tamaño del módulo Excel.

**Pendiente de QA** · Safari en iPad físico, validación con sesión real y comprobación de impresión física. No se efectuaron cambios de estado ni operaciones destructivas sobre datos reales.

## Fase 4 · Ingreso, seguimiento y modales de órdenes

**Estado** · Implementada en develop. La fase 5 se documenta a continuación.

| Archivos relativos a src/ | Alcance |
|---|---|
| pages/service-orders/OrderDialog.tsx y App.css | Contenedor de hasta 880 px, cierre accesible, cabecera y pie visibles con desplazamiento interno. Dos columnas desde 601 px y una en teléfonos. Indicadores de campos obligatorios, prioridades con selección y foco visibles |
| pages/service-orders/OrderForm.tsx | Cliente y equipo, falla informada y gestión. En seguimiento se conserva una cuarta sección para diagnóstico, trabajo, repuestos, servicios y mano de obra |
| pages/service-orders/QuickCustomerForm.tsx | Alta rápida dentro de la orden, campos obligatorios identificados, acciones alineadas y error anunciado. Se mantienen formato de nombre, RUT, control de duplicados y selección del cliente |
| pages/service-orders/EstimatedDatePicker.tsx | Escape se procesa desde el campo y el calendario para evitar que se cierre la orden si la tecla se pulsa antes de que el foco pase al día seleccionado |
| pages/ServiceOrdersPage.tsx | Título de ingreso y acciones de selección de impresión y alta de ítems adaptadas. Sin cambios de transporte, productos, permisos ni contrato de datos |

**Adaptaciones de V16** · Se conservaron SearchSelect, DeviceSelector, EstimatedDatePicker, OrderItemFields, OrderDialog y las confirmaciones de SweetAlert2. Marca sigue siendo obligatoria. El ingreso admite Otro y catálogo para Celular. Se mantiene el modo consulta según permisos y se coloca Cancelar antes de la acción principal. La vista de seguimiento adapta los estilos del ingreso a los campos técnicos reales.

**Validación con Chromium y API simulada** · En escritorio a 1440 y 1280 px, tamaños iPad a 1180 y 820, otras tablets a 1024 y 768 y móvil a 390 se verificaron ancho del formulario, visibilidad del pie, alta rápida, retorno del foco, cierre del calendario mediante Escape, prioridad Media, técnico único y seguimiento. Con stock simulado de dos se rechazaron tres unidades y se aceptaron dos. La tabla de ítems admite desplazamiento horizontal propio en pantallas estrechas.

En escritorio se comprobaron alta y edición manual y por catálogo, tipo personalizado e histórico, perfiles de administración, recepción y técnico, solo lectura, rechazo de RUT inválido y confirmaciones de descarte. Se abrió y canceló el diálogo de impresión sin enviar trabajos. Se probaron el cambio directo de estado y la cancelación de Completada y Entregada. No se escribieron datos reales.

**Calidad y límites** · Build, lint, 32 pruebas de Node, git diff --check y compilación TypeScript de la API con salida temporal correctos. Se mantiene el aviso de tamaño de Excel. Pendientes Safari en iPad físico, sesión real e impresión física. No se modificaron backend, agente, dependencias ni base de datos.

## Fase 5 · Administración y configuración

**Estado** · Implementada en develop. Se mantuvieron los contratos, las restricciones por rol y las validaciones de los formularios. Sin dependencias nuevas ni cambios de API, agente o base de datos.

| Módulo | Problema detectado | Archivo afectado | Criticidad | Impacto funcional | Solución aplicada | Esfuerzo | Riesgo de regresión |
|---|---|---|---|---|---|---|---|
| Listados | Controles dispares | src/components/AdminListToolbar.tsx y src/App.css | Bajo | Lectura y búsqueda | Barra común, cabecera fija y contadores | Medio | Bajo |
| Clientes | Jerarquía de contacto y acciones | src/pages/CustomersPage.tsx y customers/CustomerTable.tsx, CustomerForm.tsx, CustomerHistory.tsx | Medio | Consulta de historial | Tabla y modales V16 con paginación de 25 | Medio | Bajo |
| Productos | Stock confundible con servicio | src/pages/ProductsPage.tsx | Medio | Lectura del inventario | Tipo destacado, sin stock para servicios y alerta visual de agotados | Bajo | Bajo |
| Técnicos | Contacto disperso | src/pages/TechniciansPage.tsx | Bajo | Identificación | Iniciales, contacto agrupado, especialidad y disponibilidad | Bajo | Bajo |
| Configuración | Sin referencia del encabezado | src/pages/ServiceBusinessPage.tsx | Bajo | Revisión previa | Dos paneles con nombre y teléfono reactivos | Medio | Bajo |
| Usuarios | V16 sin formulario detallado | src/pages/UsersPage.tsx | Medio | Administración de accesos | Adaptación del formulario real, rol y vínculo con técnico | Medio | Bajo |

**Decisión aprobada** · La vista previa representa únicamente el encabezado comercial. Al escribir usa los valores locales, conserva los saltos de línea y omite el teléfono vacío. El guardado sigue siendo explícito. No reproduce el PDF ni envía una impresión.

**Validación** · Chromium con respuestas simuladas, primero escritorio (1440 y 1280), luego dimensiones de iPad (1180 y 820), otras tablets (1024 y 768) y móvil (390). Sin desbordamiento de página detectado. Se revisaron búsquedas, apertura de altas y edición, historial, paginación, correo inválido, cambio a servicio, vinculación de técnico y bloqueo de guardado sin cambios o con cuatro líneas. Se comprobó acceso por rutas y acciones para administración, recepción y técnico. Sin solicitudes de escritura durante las pruebas. Tras ajustar el singular de los contadores se verificaron compilación frontend, lint, 32 pruebas, git diff --check y compilación TypeScript de API en directorio temporal. Persiste el aviso de tamaño del paquete de Excel.

**Pendiente** · Verificar Safari en iPad físico en ambas orientaciones y guardados con API real. La fase 6 se documenta a continuación.

## Fase 6 · Mensajes, accesibilidad, foco y reintentos

**Estado** · Implementada en develop. Se reutilizaron SweetAlert2, los formularios React, los selectores y el sistema visual de ST. Sin instalación, cambios de servidor, impresión ni modificación de datos reales.

| Módulo | Problema detectado | Archivo afectado | Criticidad | Impacto funcional | Solución aplicada | Esfuerzo | Riesgo de regresión |
|---|---|---|---|---|---|---|---|
| Usuarios | Reintentar omitía la consulta de técnicos | UsersPage.tsx, usersApi.ts | Alto | Podía faltar la lista de asignación | Repetir ambas lecturas bajo el control de permisos y cancelar al desmontar | Medio | Bajo |
| Formularios | Escape global y retorno de foco irregular | ui/dialogFocus.ts, OrderDialog.tsx, CustomerForm.tsx, ProductsPage.tsx, TechniciansPage.tsx, UsersPage.tsx | Medio | Navegación fuera del diálogo y cierre durante el guardado | Teclado compartido, ciclo de Tab, Escape local y restauración del foco | Medio | Medio |
| Alertas | Estilos y etiquetas dispersos | ui/alerts.ts, App.css y consumidores | Medio | Lectura y decisiones sensibles | Configuración tipada, colores ST, foco visible, movimiento reducido y 44 px de alto mínimo en acciones | Medio | Medio |
| Cargas | Indicadores duplicados y pérdida de spinner al cambiar el título | ui/loadingAlert.ts, ListLoadingState.tsx, api, auth, tests/loading-alert.test.cjs | Medio | Confusión sobre operaciones pendientes | Indicador local para vistas y formularios con estado propio. Un diálogo compartido para solicitudes bloqueantes, conservando el spinner hasta el final | Medio | Medio |
| Seguimiento público | Sin recuperación tras error temporal | TrackingPage.tsx, trackingApi.ts | Medio | Recargar la página | Reintento manual ante red o 5xx. Sin reintento para enlaces vencidos | Bajo | Bajo |

**Archivos complementarios** · En src se actualizaron App.tsx, auth/{authApi.ts,ProtectedRoute.tsx,useLogout.ts}, api/{productsApi,techniciansApi}.ts, components/DeviceSelector.tsx, pages/{LoginPage,ServiceBusinessPage,ServiceOrdersPage}.tsx, pages/customers/{createOrReuseCustomer,useCustomers}.ts y pages/service-orders/{confirmDraftDiscard.ts,OrderForm.tsx}. Se conservaron los mensajes específicos y los flujos de confirmación existentes. Los reintentos de lectura no reenvían guardados ni órdenes de impresión.

**Comprobaciones** · Chromium con respuestas aisladas, escritorio 1440 y 1280, dimensiones de iPad 1180 y 820, otras tablets 1024 y 768, móvil 390. Se simuló un 503 de técnicos con usuarios disponibles y se comprobó que Reintentar pide ambos recursos. Se verificaron Tab, Mayús+Tab, Escape y retorno al botón en cuatro formularios, foco inicial en Cancelar al desactivar producto, una sola carga para dos operaciones, permanencia del spinner al finalizar la primera y cierre al finalizar la segunda. Seguimiento probado con 503 seguido de 200 y con 410 sin botón de reintento. Se repitió el flujo de fase 4 en escritorio a 1440, incluido Agregar item. Sin escrituras reales.

**Calidad y límites** · Build frontend, lint, 33 pruebas, git diff --check y compilación TypeScript de API en directorio temporal correctos. Continúa el aviso de Vite por Excel (934 kB). Pendientes Safari físico en iPad, lector de pantalla, interacción táctil real y validación integrada con servidor real. Siguiente fase 7 de QA visual y funcional pendiente de autorización.

### Ajuste posterior a fase 6 · Fecha ingreso

En Órdenes e Historial, Fecha ingreso pasa a la primera columna y muestra createdAt en horario de Chile. Orden / Cliente conserva el folio y el nombre en dos líneas. Equipo, Estado / Prioridad y Acciones mantienen su orden. Cambios en OrdersTable.tsx y App.css. Verificación con datos simulados en Chromium entre 1440 y 390 px, con desplazamiento interno en móvil y acciones visibles a 768 px. Sin cambios en Excel ni API.

### Registro de órdenes e impresión opcional

El alta espera la respuesta de la API con SweetAlert2 y una protección contra envíos repetidos. Si falla, el formulario conserva la información. Tras el alta se cierra el formulario, se vuelve a la primera página de trabajo sin filtros y se actualizan las filas. La confirmación identifica la OT y el cliente. Aceptar termina la operación. Imprimir comprobante abre el selector existente de térmica o Carta. El indicador Registrada y la marca Recién creada son exclusivamente visuales. El resaltado dura cinco segundos al regresar al listado.

Se conserva el mecanismo de envío y consulta de trabajos. Un fallo de impresión permite reintentar con la misma OT y formato. Si solo falla la consulta, se consulta de nuevo el trabajo sin reenviarlo. En caso de resultado incierto o espera agotada se indica comprobar la cola. El envío confirmado no acredita que haya salido el papel.

Archivos del frontend en develop

- src/pages/ServiceOrdersPage.tsx — alta, bloqueo de doble envío y actualización de la lista.
- src/pages/service-orders/orderReceipt.tsx — confirmación, selección, envío y seguimiento del trabajo de impresión.
- src/pages/service-orders/OrdersTable.tsx — fila destacada y etiqueta temporal.
- src/ui/alerts.ts y src/App.css — aviso breve y estilos de los diálogos.

Validación en Chromium con peticiones interceptadas. En escritorio se probaron el alta sin impresión, doble envío, error de creación, térmica, Carta, agente desconectado, trabajo fallido, reintento, resultado incierto, envío con advertencias y fallo al consultar el estado. Se verificaron el identificador de la orden, el formato y el número de envíos. Se comprobó el retiro del resaltado y la apertura y cierre sin imprimir desde el listado. Se revisaron anchos de 1440, 1280, 1180, 820, 1024, 768 y 390 px. Compilación, lint, 33 pruebas existentes y git diff --check correctos. Continúa el aviso de tamaño de Excel. Sin cambios de API, agente o dependencias. Pendientes pruebas con servidor, WebSocket, impresoras y Safari en dispositivos físicos.

### Ancho de listados en escritorio

En src/App.css se centra el panel de Órdenes e Historial, Clientes, Productos, Técnicos y Usuarios con un máximo de 1160 px y 12 px de espacio lateral por celda. Se aplica desde 1200 px con puntero preciso y hover. En Chromium se revisaron los cinco listados con datos simulados a 1440 y 1280 px. Las medidas previas y posteriores de las tablas y columnas coincidieron en emulación táctil a 1366, 820, 1024, 768 y 390 px. Pendiente verificar Safari físico con y sin trackpad.

### Alineación global de escritorio

En src/App.css el contenedor compartido limita el ancho a 1160 px en escritorio desde 1200 px con puntero fino y hover. Se compactaron el encabezado y los indicadores de Inicio. Se verificaron los ejes de encabezado, navegación, contenido y pie en siete páginas a 1440 y 1280 px en Chromium. Las tablas mantuvieron sus medidas en escritorio y emulación táctil. Se revisó el diálogo de eliminación sin modificarlo ni eliminar registros.

### Diálogo de eliminación definitiva de OT

ServiceOrdersPage.tsx y App.css incorporan el diseño de referencia con folio destacado, aviso de auditoría y advertencia irreversible. En Chromium con datos simulados se verificaron ocho anchos de 1440 a 320 px, foco inicial en Cancelar, cierre con Cancelar y Escape, y ausencia del control para recepción y técnico. Sin escrituras. La eliminación y el registro real de auditoría quedaron fuera de la prueba. Compilación, lint y 33 pruebas correctos.

### Avisos de éxito de Órdenes

ServiceOrdersPage.tsx, ui/alerts.ts y App.css muestran un toast de tres segundos al editar, cancelar o eliminar con éxito. Se mantienen los errores modales y confirmaciones previas. Pruebas en Chromium con API simulada para los tres éxitos y errores en escritorio. Se comprobó el aviso de eliminación en ocho anchos de 1440 a 320 px. Sin órdenes reales modificadas. Compilación, lint y 33 pruebas correctos.

### Valor final del servicio en seguimiento

En develop, el importe acordado en CLP se guarda en `finalServiceAmount`. Solo el administrador puede editarlo, igual que la mano de obra. Un valor ausente o nulo se muestra como «Sin definir» y cero indica servicio gratuito. El subtotal de referencia conserva los precios históricos y solo se copia por acción expresa. La consulta desde Historial, el detalle del cliente, el ticket de 80 mm, Carta y Excel distinguen ambos conceptos. Excel deja vacíos los importes sin definir. No se migraron órdenes ni se registran pagos.

- Frontend en src — App.css, types/serviceOrders.ts, pages/ServiceOrdersPage.tsx, pages/service-orders/OrderForm.tsx, pages/customers/CustomerHistory.tsx, utils/serviceOrdersExcel.ts. Prueba en tests/orders-excel.test.cjs.
- API en src/service-orders — service-order.entity.ts, dto/update-service-order.dto.ts, service-orders.service.ts y service-orders.service.spec.ts.
- API en src/printing — interfaces/print-ticket-result.interface.ts, printing.service.ts, printing.service.spec.ts, thermal-ticket-formatter.ts y system-pdf-renderer.ts.
- Compilación de ambos proyectos correcta. Frontend con lint correcto y 33 pruebas aprobadas. API con 176 pruebas aprobadas. ESLint en archivos modificados de API conserva cinco errores de formato y una advertencia en bloques anteriores de service-orders.service.ts y su prueba.
- Chromium con respuestas simuladas en 1440, 1280, 1180, 820, 1024, 768, 390 y 320 px. Verificados copia, edición, rechazo de negativos y decimales, cambios de ítems y mano de obra, guardado y reapertura sin ítems, cero, borrado y consulta de solo lectura. Sin pruebas en Safari físico, MongoDB real ni impresora física.
