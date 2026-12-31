# Fase 00 — Auditoría del frontend de Servicio Técnico

> Actualización de alcance. Las referencias al seguimiento público describen la versión auditada. Se retiró la consulta por enlace y se mantiene la gestión interna de órdenes.

**Base revisada** · develop, commit 92976e2
**Alcance** · El orden de diseño, implementación y validación es **escritorio → iPad → otras tablets → móvil**. Primero se trabaja en escritorio, después se verifica iPad en vertical y horizontal, luego se cubren otras tablets y al final se adapta para teléfonos. Las mediciones a 360 y 390 px quedan como referencia para esa última etapa.

## Resumen ejecutivo

La mejora de mayor impacto está en Órdenes. En una tablet vertical de 768 px, la tabla dispone de 684 px para mostrar 950 px de contenido. Editar e imprimir quedan fuera del primer encuadre. Al abrir el formulario de ingreso, Tab continúa navegando la pantalla de fondo, y Escape descarta lo escrito sin aviso. Se reprodujeron ambos problemas en Brave.

La aplicación ya cuenta con una identidad visual reconocible, filtros de estado con cantidades, paginación, búsqueda de modelos, historial de clientes y flujos diferenciados por rol. La propuesta conserva esa base. Primero se corrigen los flujos de trabajo en escritorio, iPad y otras tablets, en ese orden, incluidos el acceso con teclado y la recuperación de borradores. Después se abordan la consistencia visual, el peso de la portada y la estructura de Órdenes. La adaptación específica para teléfonos queda al final.

**Prioridades** · 0 críticos, 5 altos, 6 medios y 2 bajos entre los hallazgos registrados. La clasificación mide impacto sobre la operación observada. Esta revisión cubre criterios seleccionados de WCAG 2.2 AA y deja la conformidad completa para una auditoría posterior.

## Arquitectura, navegación y diseño actual

| Área | Diagnóstico |
| --- | --- |
| Plataforma | React 19, TypeScript 6, React Router 7, Vite 8, Axios, SweetAlert2 y ExcelJS. La aplicación usa rutas cliente, TypeScript estricto y una capa HTTP común. |
| Estructura | Las carpetas pages, components, api, auth, types, utils y ui separan responsabilidades. AdminLayout, AppFooter, SearchSelect, DeviceSelector y ListLoadingState ya ofrecen puntos de reutilización. |
| Identidad visual | Azul petróleo #2c5f7c, cian #4a9fbf, fondo gris azulado #ecf0f1 y fondos blancos. Los tokens se declaran en src/index.css. La familia declarada empieza por Inter y continúa con Segoe UI, Roboto y Arial. Los paneles usan radios, bordes y sombras suaves, sobre un fondo con degradado. |
| Sistema de diseño | Existe una base de tokens y clases compartidas, junto con valores directos de color, espaciado, radios y tamaños en App.css. Los controles nativos, SearchSelect y SweetAlert2 cubren necesidades distintas. Conviene homogeneizar sus estados, dimensiones y variantes. |
| Navegación pública | Portada en /, acceso en /login y seguimiento en /tracking/:token. La portada usa una galería de tres fotografías y una acción principal simple. El seguimiento tiene estados de carga y error. |
| Navegación privada | Dashboard como punto de entrada y enlace de retorno. Órdenes y Productos admiten administración, recepción y técnicos. Clientes y Técnicos admiten administración y recepción. Usuarios y Datos del servicio técnico son de administración. La revisión de permisos se hizo sobre las rutas del frontend y la sesión disponible. |
| Operación | Órdenes reúne altas, edición, estados, impresión, selección de catálogo y exportación. Clientes separa formulario, historial y tabla. El dominio de impresión continúa gestionado por la API y el agente. |

## Evidencia de navegador y de compilación

Se abrió la aplicación local con la sesión de administración disponible. Se revisaron Portada, Login, Dashboard, Órdenes, Clientes, Técnicos, Productos, Usuarios, Datos del servicio técnico y el estado público de una orden inexistente. En Órdenes se probaron teclado, cierre de diálogos, creación rápida de cliente sin guardar y el diálogo de impresión sin enviar un trabajo. El seguimiento de una orden válida y los recorridos completos con sesiones de recepción o técnicos quedan pendientes de comprobación dinámica.

### Anchos principales y referencia para teléfonos

Medidas en píxeles CSS, con altura de vista de 900 px. Las dos medidas de Órdenes corresponden al ancho interno de la zona desplazable y al contenido de la tabla. Una diferencia de 15 px en el ancho útil de ciertas páginas correspondió a la barra vertical del navegador.

| Vista | Portada | Dashboard | Órdenes, zona / contenido |
| ---: | --- | --- | --- |
| 768 | Galería de 478 px dentro de un área de 690 px | Dos columnas | 684 / 950. Primera acción fuera de vista |
| 1024 | Galería de 478 px dentro de un área de 918 px | Dos columnas | 925 / 950. Quedan 25 px por desplazar |
| 1440 | Portada en dos columnas, imagen 418 × 261 | Dos columnas | 960 / 960 |
| 1920 | Portada en dos columnas, imagen 418 × 261 | Dos columnas | 960 / 960 |

**Referencia para la revisión final en teléfonos**

| Vista | Portada | Dashboard | Órdenes, zona / contenido |
| ---: | --- | --- | --- |
| 360 | Galería debajo del texto, imagen 280 × 174 | Una columna | 276 / 950. Primera acción fuera de vista |
| 390 | Galería debajo del texto, imagen 310 × 193 | Una columna | 306 / 950. Primera acción fuera de vista |

A 768 px, Clientes también presentó desplazamiento horizontal interno, con 735 px de tabla en una zona de 669 px. Técnicos, Productos y Usuarios mostraron sus tablas completas dentro de 684 px con los datos revisados. Datos del servicio técnico mostró el formulario. A 360 px, el diálogo de impresión midió 325 px, mantuvo el título centrado, mostró ambos formatos y recibió el foco. El formulario de ingreso midió 297 × 852 px, con desplazamiento interno.

La inspección visual de portada a 768 px confirmó un espacio vacío amplio a la derecha de la galería. Como comparación para una fase posterior, mantener la composición actual en escritorio y alinear la galería apilada con el ancho de la portada en tablet. Para Órdenes, el objetivo visual es que la fila conserve OT, equipo, estado y acción primaria dentro del primer encuadre a 768 px, con los datos secundarios accesibles en el detalle.

**Verificaciones técnicas** · Compilación y ESLint correctos. Pasaron 30 pruebas existentes, incluidas paginación, exportación, permisos, catálogo y alertas de carga. Vite advirtió por el tamaño de un bloque generado. La compilación midió 473,91 kB para el JavaScript inicial y 933,94 kB para Excel, equivalentes a 140,88 y 258,40 kB en gzip. Excel se importa al exportar. Las tres fotografías pesan 7,47 MB en conjunto según la salida de Vite. Quedan pendientes mediciones de Core Web Vitals con condiciones controladas y validación en Safari o Firefox, tablet física y lectores de pantalla. Las cifras del build describen archivos, no tiempos de carga de usuarios.

## Hallazgos

### A01 — Foco detrás del formulario de órdenes

**Pantalla y código** · Órdenes, src/pages/ServiceOrdersPage.tsx, líneas 727–746 y 1234. **Categoría** · Accesibilidad y diálogos. **Prioridad alta · Complejidad media · Riesgo medio**.

**Evidencia e impacto** · En Brave, «Nueva orden» abrió un diálogo sin nombre accesible. El foco quedó en el botón que lo abrió y, al presionar Tab, pasó al buscador de la pantalla de fondo. El teclado podía operar fuera del formulario mientras seguía abierto. Se observó un patrón similar de implementación en Productos, Técnicos, Usuarios y Clientes. En esas pantallas queda pendiente repetir la prueba. El diálogo nativo de historial de Clientes sirve como referencia interna.

**Propuesta y aceptación** · Adoptar un patrón común con nombre accesible, foco inicial dentro del diálogo, fondo inactivo y retorno de foco al cerrar. Tab y Shift+Tab recorren el diálogo. Escape cierra primero la capa superior y, al cerrar el formulario principal, el foco vuelve a su disparador. Probar también la selección flotante de marca y modelo. [Patrón de diálogo modal de W3C](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/)

### A02 — Pérdida del borrador al cerrar

**Pantalla y código** · Órdenes, src/pages/ServiceOrdersPage.tsx, líneas 727–746, 1234 y 1543. **Categoría** · Prevención de errores. **Prioridad alta · Complejidad media · Riesgo medio**.

**Evidencia e impacto** · Se escribió una nota de prueba en «Falla informada por el cliente». Escape cerró el formulario sin aviso y, al reabrirlo, el campo estaba vacío. El cierre por fondo comparte el mismo manejador según el código. El usuario puede perder el ingreso de un equipo por una pulsación accidental.

**Propuesta y aceptación** · Detectar cambios respecto al estado inicial. Cerrar directamente un formulario intacto. Si hay cambios, confirmar el descarte o devolver el foco al borrador. Cubrir Escape, clic en el fondo, Cerrar y Cancelar. Una vez guardado, el cierre sigue siendo inmediato.

### A03 — Acciones de fila fuera del área inicial en tablet

**Pantalla y código** · Órdenes, src/App.css, líneas 1377–1380, y src/pages/ServiceOrdersPage.tsx, líneas 1122–1216. Clientes, src/pages/customers/CustomerTable.tsx. **Categoría** · Tablas y responsive. **Prioridad alta · Complejidad media · Riesgo medio**.

**Evidencia e impacto** · La tabla de Órdenes tiene un mínimo de 950 px. En 768 px, el primer control de fila queda oculto hasta desplazar horizontalmente. A 1024 px aún sobran 25 px. Los botones miden 34 × 34 px y el contenedor de Órdenes carece de tabindex explícito. El alcance por teclado del desplazamiento depende del navegador y del contenido enfocable. Esta dificultad afecta al trabajo frecuente de abrir e imprimir órdenes. Las tablas que necesitan dos dimensiones tienen una excepción en el criterio de reflujo. Aquí el hallazgo principal es operativo.

**Propuesta y aceptación** · A 768–1024 px, priorizar folio, equipo, estado y una acción directa, con acciones secundarias en un menú o detalle accesible por teclado y toque. Conservar la tabla completa en escritorio. Al abrir la pantalla a 768 px, el usuario puede llegar a editar o ver e imprimir sin arrastrar horizontalmente. Probar permisos por rol y 200 % de zoom. [WCAG 2.2, reflujo](https://www.w3.org/TR/WCAG22/#reflow)

### A04 — Contraste bajo en textos secundarios

**Pantalla y código** · Portada y componentes compartidos, src/index.css, líneas 6–18, y src/App.css, líneas 143–145, 1419 y 1476. **Categoría** · Contraste. **Prioridad alta · Complejidad baja · Riesgo bajo**.

**Evidencia e impacto** · Brave mostró el texto secundario de portada en rgb(127, 140, 141). El color #7f8c8d produce 3,48:1 sobre blanco y 3,03:1 sobre el fondo base #ecf0f1. Esos pares quedan por debajo de 4,5:1 para texto normal. El uso compartido del token afecta a textos que ayudan a operar formularios, filtros y estados. Cada superficie con degradado requiere una medición propia.

**Propuesta y aceptación** · Oscurecer el token de texto secundario dentro de la misma paleta. Medir etiquetas, ayuda, datos secundarios, estados y foco sobre sus superficies reales. Alcanzar 4,5:1 en texto normal y verificar los umbrales correspondientes para texto grande y controles. [WCAG 2.2, contraste](https://www.w3.org/TR/WCAG22/#contrast-minimum)

### A05 — Las validaciones de acceso no se asocian a los campos

**Pantalla y código** · Login, src/pages/LoginPage.tsx, líneas 104–131. Patrón relacionado en src/pages/customers/CustomerForm.tsx, líneas 158–161. **Categoría** · Formularios y accesibilidad. **Prioridad alta · Complejidad baja · Riesgo bajo**.

**Evidencia e impacto** · Al enviar Login vacío se mostraron ambas ayudas. Los campos no recibieron aria-invalid ni aria-describedby y el foco quedó en Ingresar. Al regresar al campo, un lector de pantalla podría omitir el motivo del error. En el RUT se encontró aria-invalid, con asociación del mensaje aún pendiente.

**Propuesta y aceptación** · Asociar cada error con su campo y enfocar el primer inválido al enviar. Anunciar errores de red en el área del formulario y preservar lo digitado. En una prueba solo con teclado, desde Ingresar el foco vuelve al correo o contraseña correspondiente y su error queda disponible en el árbol accesible. [WCAG 2.2, identificación de errores](https://www.w3.org/TR/WCAG22/#error-identification)

### A06 — Igual prominencia para acciones frecuentes y destructivas

**Pantalla y código** · Órdenes, src/pages/ServiceOrdersPage.tsx, líneas 915–1045 y 1160–1216. **Categoría** · Jerarquía y prevención de errores. **Prioridad media · Complejidad baja · Riesgo medio**.

**Evidencia e impacto** · En filas activas el administrador encuentra hasta cuatro iconos alineados, entre ellos cancelar y eliminar definitivamente. Hay confirmaciones y etiquetas accesibles. En tablet, los iconos tienen 34 × 34 px, por lo que aumentar espacio y diferenciación ayuda a separar decisiones frecuentes e irreversibles.

**Propuesta y aceptación** · Dejar visibles Ver o Editar e Imprimir. Ofrecer Cancelar y Eliminar en acciones secundarias conservando permisos, textos y confirmaciones. Verificar que la eliminación exige la misma confirmación y muestra el folio correcto. Dimensionar o espaciar los objetivos para uso táctil y comprobar el criterio aplicable. [WCAG 2.2, tamaño de objetivos](https://www.w3.org/TR/WCAG22/#target-size-minimum)

### A07 — Cambio de módulo mediante un retorno al Dashboard

**Pantalla y código** · Dashboard y cabecera, src/pages/DashboardPage.tsx, líneas 31–74, y src/components/AdminLayout.tsx, líneas 35–46. **Categoría** · Navegación. **Prioridad media · Complejidad baja · Riesgo bajo**.

**Evidencia e impacto** · Al recorrer Clientes, Productos y Órdenes, el enlace común de retorno fue Dashboard. Sus tarjetas combinan rótulos en español, títulos en inglés y una llamada a la acción dentro de un enlace que ocupa la tarjeta completa. Esto agrega un paso al alternar módulos y repite información visual.

**Propuesta y aceptación** · Unificar texto en español y dar acceso directo a los módulos de uso frecuente desde la cabecera o un menú compacto, con estado activo. Mantener los permisos existentes y preservar el ancho útil de escritorio. Recepción puede cambiar de Clientes a Órdenes en una sola acción.

### A08 — Cargas globales y estados en pantalla pueden superponerse

**Pantalla y código** · src/ui/loadingAlert.ts, líneas 7–26 y 42–62, src/api/apiClient.ts, línea 43, src/pages/ServiceOrdersPage.tsx, líneas 1097–1105, y src/components/ListLoadingState.tsx. **Categoría** · Retroalimentación y resiliencia. **Prioridad media · Complejidad media · Riesgo medio**.

**Evidencia e impacto** · El código abre una alerta bloqueante para solicitudes que superan 180 ms, salvo las marcadas como silenciosas. Las listas también renderizan estados locales. Las pruebas protegen la agrupación de solicitudes y el cierre correcto. La superposición concreta bajo red lenta queda por reproducir. Durante el recorrido normal se encontraron mensajes mixtos, con textos específicos en seguimiento y carga genérica en otros flujos.

**Propuesta y aceptación** · Hacer visible una sola señal por operación. Mantener SweetAlert2 para confirmaciones y procesos que deban impedir reenvíos. Usar el estado local para cargas de lectura, errores recuperables, listas vacías y reintentos. Bajo red lenta simulada, abrir Órdenes o cambiar marca produce una señal continua y una lectura fallida permite reintentar.

### A09 — Portada pesada para la función que cumple

**Pantalla y código** · src/App.tsx, líneas 106–123, src/App.css, líneas 631–682 y 1197–1214, y src/assets. **Categoría** · Composición y rendimiento. **Prioridad media · Complejidad baja · Riesgo bajo**.

**Evidencia e impacto** · Se renderizan tres miniaturas con los mismos recursos de la galería. A 1440 px, la imagen principal de 1600 × 912 se ve a 418 × 261 y las miniaturas rondan 131 × 98. En el DOM se observó ausencia de srcset y modo de carga auto. A 768 px la galería ocupa 478 px de un área de 690 px, con espacio lateral sin función. Las imágenes son pertinentes para el taller. Su tamaño de archivo es alto para el área en que se muestran.

**Propuesta y aceptación** · Conservar las fotografías y usar variantes para miniaturas, fuentes responsivas y dimensiones reservadas. Ajustar la alineación de la galería apilada en tablet. Comparar el peso de la portada antes y después con caché vacía y comprobar que la selección de imágenes se mantiene por teclado y toque.

### A10 — Órdenes concentra demasiadas responsabilidades

**Pantalla y código** · src/pages/ServiceOrdersPage.tsx, líneas 52–193, 254–271, 640–746 y 1060–1560. **Categoría** · React y TypeScript. **Prioridad media · Complejidad media · Riesgo medio**.

**Evidencia e impacto** · 1.560 líneas reúnen consulta y filtros, formulario, estados, exportación, impresión y diálogos de ítems. Clientes ya separa formulario, historial, tabla y hook. En Órdenes, corregir scroll o foco exige revisar código de operaciones no relacionadas.

**Propuesta y aceptación** · Extraer primero el formulario y la tabla, reutilizando el patrón de Clientes. Mantener contratos HTTP, permisos, validación y salida Excel. Las pruebas existentes siguen pasando y los recorridos de registrar, editar, imprimir y exportar se ejecutan desde las mismas acciones.

### A11 — Rutas privadas incluidas en la carga inicial

**Pantalla y código** · src/main.tsx, líneas 9–19, y src/pages/ServiceOrdersPage.tsx, función de exportación. **Categoría** · Rendimiento técnico. **Prioridad media · Complejidad media · Riesgo bajo**.

**Evidencia e impacto** · Las páginas se importan de forma estática. Vite produjo un bloque inicial de 473,91 kB. Excel ya está separado y representa el aviso de tamaño más visible. No hay evidencia de que esa descarga diferida perjudique el primer render de la portada.

**Propuesta y aceptación** · Medir el rendimiento por ruta antes de dividir código. Probar carga diferida por módulo privado si reduce el JavaScript necesario para portada o acceso. Comparar caché vacía, primera navegación autenticada y exportación, con una señal de carga estable y sin regresiones de rutas o permisos.

### A12 — Inconsistencia de etiquetas y valores de diseño

**Pantalla y código** · src/index.css, líneas 1–30, src/App.css, reglas de botones, paneles y selectores, y src/pages/DashboardPage.tsx, líneas 31–74. **Categoría** · Sistema de diseño. **Prioridad baja · Complejidad baja · Riesgo bajo**.

**Evidencia e impacto** · El CSS principal tiene 1.502 líneas y coexistencia de tokens con valores directos. Hay estados visuales específicos por módulo, llamadas redundantes en algunas tarjetas y variantes de textos como Home, Dashboard y «Actualizar lista». El color principal y los radios dan continuidad visual. La dispersión complica mantener consistencia.

**Propuesta y aceptación** · Acordar variantes primaria, secundaria y destructiva, además de escalas de espaciado, radio y foco. Unificar rótulos y acentos visibles. Usar el mismo contrato visual para formularios comparables. Validar capturas de Dashboard, Clientes y Órdenes manteniendo la identidad actual.

### A13 — Movimiento reducido e identificadores internos

**Pantallas y código** · src/App.css, líneas 600–616 y 753, y src/pages/ServiceOrdersPage.tsx, líneas 337–342 y 576–579. **Categoría** · Accesibilidad y claridad operativa. **Prioridad baja · Complejidad baja · Riesgo bajo**.

**Evidencia e impacto** · El CSS define animaciones de entrada y carga. La búsqueda del código propio no encontró una regla prefers-reduced-motion. En el navegador se observó una fila histórica que exponía un identificador de MongoDB en la descripción del cliente. El operador necesita reconocer que falta la ficha y poder actuar, y el identificador largo agrega ruido a la fila.

**Propuesta y aceptación** · Respetar movimiento reducido en las transiciones propias manteniendo señales estáticas de carga. Mostrar un texto claro cuando falte el cliente y reservar el identificador para diagnóstico autorizado. Verificar que la OT, la búsqueda y la exportación conservan los datos requeridos.

## Plan de implementación

| Fase | Entrega y criterio de cierre |
| --- | --- |
| 0 · Auditoría | Informe, mediciones a seis anchos y priorización. Completada. |
| 1 · Sistema visual | Contraste y foco de controles compartidos implementados para A04. Jerarquía y espaciados alineados en portada y Dashboard para A12. Queda pendiente extender el patrón a otros módulos. |
| 2 · Jerarquía | Acciones de fila de Órdenes implementadas para A06. Títulos, tarjetas del Dashboard y composición de portada ajustados para A09 y A12. |
| 3 · Formularios y modales | Foco y descarte de Órdenes implementados para A01 y A02. Asociación de errores y foco inválido en Login y Clientes implementados para A05. Queda pendiente extender la revisión a otros formularios. |
| 4 · Tablas y navegación | Acciones visibles desde 768 px implementadas para A03. Accesos directos entre Órdenes, Clientes y Productos verificados y rótulos del Panel principal unificados en español para A07. |
| 5 · Estados de interfaz | Carga única, errores, reintento y resultados vacíos de Órdenes y Clientes implementados para A08. Se unificaron también los indicadores del catálogo, guardado, Excel e impresión en esos módulos. Queda pendiente revisar otros listados y la salida física de impresión. |
| 6 · Responsive principal | Validar primero escritorio a 1440 y 1920 px, después iPad en Safari en vertical y horizontal y luego otras tablets en anchos representativos. Probar toque, teclado, zoom y seguimiento público. Revalidar A03 y A09. |
| 7 · Accesibilidad | A13 implementado en Órdenes. Se respetó movimiento reducido y se reemplazaron los identificadores visibles de clientes sin ficha ni nombre histórico. Queda QA con lector de pantalla y Safari para A01, A04, A05 y A13. |
| 8 · React y TypeScript | A10 implementado. Formulario y tabla de Órdenes separados, con verificación de alta, edición, impresión y Excel. |
| 9 · Rendimiento | Variantes de imágenes, medición del build por ruta y carga diferida si la medición lo justifica. Cubre A09 y A11. |
| 10 · QA de escritorio, iPad y otras tablets | En ese orden, repetir los flujos por rol, probar carga lenta, sesión vencida, seguimiento válido y detección de errores, y comparar capturas con la línea base. |
| 11 · Revisión en teléfonos | Al final, comprobar 360 y 390 px. Priorizar el acceso y el seguimiento público, y registrar las limitaciones de la administración para una etapa posterior si corresponde. |

**Primera entrega sugerida** · Agrupar A01, A02 y A03 como corrección operativa de Órdenes en escritorio, iPad y otras tablets, y abordar A04 y A05 en un cambio breve de accesibilidad. El registro de implementación indica los hallazgos abordados después de la auditoría.


## Implementación — Primera mejora de Órdenes

Se abordaron A01, A02 y A03 en el frontend. En tablet, la tabla conserva cuatro columnas visibles y agrupa la fecha bajo la orden, y la prioridad y el total bajo el estado. Los botones disponibles por rol permanecen al alcance. A 768, 820 y 1024 px, Brave mostró las acciones de la primera fila dentro de la tabla sin desplazamiento horizontal. A 1101 y 1440 px se verificaron las siete columnas de escritorio.

El formulario da foco a su encabezado, mantiene Tab y Shift+Tab dentro del diálogo y devuelve el foco al botón que lo abrió. El formulario de nuevo cliente recibe primero el foco en Nombre completo. Su cierre devuelve el foco a «+ Nuevo cliente». Escape cierra el selector de marca antes de cerrar el formulario. Cuando hay un borrador, Escape, Cerrar, Cancelar y el clic en el fondo usan la misma confirmación de descarte. «Seguir editando» conserva lo escrito y devuelve el foco al campo. Se comprobó también que revertir lo editado permite cerrar directamente.

Compilación, ESLint y las 30 pruebas existentes pasaron con Node 22. Las pruebas de interacción se realizaron en Brave con anchos simulados, sin guardar datos de prueba ni enviar trabajos de impresión. Quedan pendientes Safari en un iPad físico y la revisión en teléfonos al final del plan.


## Implementación — Contraste y validaciones de Login y Clientes

**Avance** · 5 de los 13 hallazgos tienen cambios implementados en el alcance acordado (38 %). Se completó la segunda entrega, correspondiente al contraste compartido de A04 y las validaciones de Login y Clientes de A05. La revisión transversal de accesibilidad y las pruebas en iPad físico siguen en las fases de QA.

El texto secundario pasó de 3,48:1 a 6,47:1 sobre blanco y de 3,03:1 a 5,64:1 sobre el fondo base. Los errores en rojo oscuro alcanzan 7,28:1 sobre blanco y 6,35:1 sobre el fondo base. El blanco frente al extremo más claro del degradado primario alcanza 5,65:1. Se reforzó el anillo de foco de los campos y botones principales. Los tonos base de la identidad se conservan para las demás funciones visuales. Las cifras se calcularon para los pares indicados y no sustituyen la verificación de otras superficies.

En Login, el correo y la contraseña tienen un nombre accesible separado de su mensaje de error. El envío inválido enfoca el primer campo, los mensajes se retiran al corregirlo y los errores de la solicitud tienen una región de alerta. En Clientes, el nombre obligatorio, el RUT inválido y el correo mal formado tienen mensajes asociados y se validan en el orden del formulario. Los campos opcionales siguen admitiendo valores vacíos. El RUT mantiene la comprobación de dígito verificador. Los errores de formato se corrigen en línea en vez de abrir un diálogo adicional.

Se comprobó en Brave el foco en Clientes a 768 px, la alineación de su formulario a 1440 px y el flujo de errores de Login a 1024 px. Se revisó también el formulario de Login a 1440 px. Las pruebas se hicieron sin guardar clientes ni enviar credenciales al servidor. Compilación, ESLint y las 30 pruebas existentes pasaron con Node 22. Queda pendiente comprobar el anuncio con VoiceOver en Safari en iPad físico. La revisión en teléfonos se mantiene al final.


## Implementación — Acciones de fila de Órdenes

**Avance** · 6 de los 13 hallazgos tienen cambios implementados en el alcance acordado (46 %). Se abordó A06 en Órdenes.

Ver o Editar e Imprimir quedan visibles. Cancelar y Eliminar definitivamente pasan a «Más acciones». Cancelar se ofrece con el permiso existente en órdenes activas. Eliminar definitivamente sigue reservado a administración. Una orden entregada o cancelada omite Cancelar. Cuando el usuario no dispone de acciones adicionales, se omite el botón del menú.

El menú abre junto a su botón, permite recorrer sus opciones con Tab y se cierra con Escape, con el mismo botón o al tocar fuera. Las dos confirmaciones conservan el folio y las consecuencias de la acción. «Conservar orden» recibe el foco inicial y devuelve el foco a «Más acciones» al cerrar.

Se verificó en Brave a 768, 820, 1024, 1440 y 1920 px que la tabla cabe sin desplazamiento horizontal y que los botones quedan visibles. La prueba de menús y confirmaciones se hizo con la sesión administrativa disponible, en una orden activa y una entregada. Se comprobaron las condiciones de recepción y técnicos en el código. Conservar orden cerró ambos avisos durante la prueba sin cambiar datos. Pasaron la compilación, ESLint y las 30 pruebas existentes. Queda pendiente la verificación en Safari con un iPad físico. La revisión en teléfonos se conserva para la última fase.


## Implementación — Navegación entre módulos

**Avance** · 7 de los 13 hallazgos tienen cambios implementados dentro del alcance acordado (54 %). Se abordó el acceso directo de A07.

La cabecera de trabajo ofrece accesos a **Órdenes**, **Clientes** y **Productos**. Administración y recepción ven los tres. Técnicos ven Órdenes y Productos. Los accesos usan las capacidades existentes y cada ruta mantiene su verificación de permisos. La sección actual se señala mediante un borde y aria-current. El Dashboard conserva su acceso y sus tarjetas.

En Brave, los accesos quedaron visibles en una fila con objetivos de 44 px de alto a 768, 820, 1024, 1440 y 1920 px. Con la sesión administrativa disponible, se verificó el recorrido de Órdenes a Clientes, de Clientes a Productos con Enter y de Productos de vuelta a Órdenes. Cada transición requirió una sola acción y el módulo activo se actualizó correctamente.

Pasaron la compilación, ESLint y 32 pruebas, incluidas dos nuevas sobre la visibilidad de enlaces por rol. Sigue pendiente la verificación manual con una sesión de recepción en Safari en un iPad físico. La revisión en teléfonos permanece al final del plan.


## Implementación — Cargas, errores y reintentos

**Avance** · 8 de los 13 hallazgos tienen cambios implementados dentro del alcance acordado (62 %). Se abordó A08 en Órdenes y Clientes.

Cada listado muestra un solo aviso en la pantalla durante la consulta. Las solicitudes que componen Órdenes se ejecutan en paralelo bajo ese estado. El reintento y la actualización consultan datos frescos, conservan los filtros y cancelan la solicitud al salir del módulo. Un fallo ofrece «Reintentar». Una búsqueda sin coincidencias ofrece «Limpiar filtros» o «Limpiar búsqueda». Un listado realmente vacío ofrece la acción de crear cuando el rol lo permite.

El catálogo indica el avance en el selector de marca o modelo correspondiente y permite reintentar esa consulta individualmente. El guardado conserva la indicación del formulario y Excel la del botón. La impresión tiene un aviso de progreso desde el envío hasta la consulta de resultado. El guardado de una nueva orden termina antes de ofrecer la impresión. El catálogo conserva la caché para consultas normales y la evita en los reintentos.

En Brave con una API simulada se comprobó, en este orden, la presencia de un solo aviso de carga en Órdenes a 1440 px, el fallo y el reintento de Clientes a 820 px con comprobación de la recuperación a 1180 px y el fallo y reintento de modelos a 768 px. También se probaron las búsquedas sin coincidencias. Pasaron la compilación, ESLint y 32 pruebas. La validación en Safari con iPad físico, la impresión real y la revisión en teléfonos quedan pendientes.


## Implementación — Consistencia visual de portada y Panel principal

**Avance** · 10 de los 13 hallazgos tienen cambios implementados dentro del alcance acordado (77 %). Se completaron los rótulos previstos en A07 y se abordaron la composición de A09 y la consistencia de A12 en estas dos pantallas.

El Dashboard se muestra como **Panel principal**. Órdenes, Clientes y Productos aparecen primero, seguidos por los módulos adicionales según el rol. Cada tarjeta tiene un título en español, una descripción funcional y una señal de navegación. Se retiraron los rótulos duplicados, el correo repetido de la sesión y las sombras individuales que competían con el contenido.

La portada ofrece una acción principal por sesión. Comparte el ancho del panel, los márgenes y la jerarquía tipográfica del Dashboard. En escritorio, texto y galería se reparten el espacio en dos columnas. En orientación vertical, la galería queda debajo del texto y se alinea al ancho interior completo. Las tres fotografías se conservan, con nombres accesibles y selección por teclado. La compresión y las variantes de imágenes quedan en la fase de rendimiento.

Se comprobó en Brave primero a 1440 y 1920 px de escritorio, después a 820 y 1180 px de iPad simulado y luego a 768 y 1024 px de otras tablets. El Panel principal muestra tres columnas cuando caben y dos en las configuraciones verticales comprobadas. No se observó desbordamiento horizontal. Se probó la galería con Enter y el enlace hacia Órdenes y de vuelta al panel con una sesión simulada de administración. La compilación, ESLint y las 32 pruebas pasaron. Se mantiene pendiente la verificación en Safari con un iPad físico y el móvil sigue al final del plan.


## Implementación — Movimiento reducido y clientes sin ficha en Órdenes

**Avance** · 11 de los 13 hallazgos tienen cambios implementados dentro del alcance acordado (85 %). Se abordó A13 en Órdenes.

Cuando el sistema pide reducir el movimiento, los diálogos de Órdenes y sus alertas prescinden de animaciones y transiciones. Los indicadores de carga mantienen el texto de estado. La preferencia habitual conserva las animaciones existentes.

La tabla, la ficha de la orden, el diálogo de impresión y la exportación usan el mismo nombre visible del cliente. Se muestra el nombre de la ficha o el registrado en la orden. Cuando ambos faltan aparece «Cliente no disponible». La búsqueda por identificador interno sigue funcionando para diagnóstico sin mostrarlo en la fila.

En Brave, con órdenes simuladas y la preferencia emulada mediante DevTools, se comprobaron el formulario y la etiqueta primero en escritorio a 1440 y 1920 px, luego a anchos de iPad de 820 y 1180 px y después a 768 y 1024 px de otras tablets. Se comprobó también el diálogo de impresión en escritorio y que las animaciones regresan al restablecer la preferencia. Pasaron compilación, ESLint y 32 pruebas. Queda pendiente Safari en un iPad físico. La revisión del móvil se mantiene al final.


## Implementación de A10 — Formulario y tabla de Órdenes

**Avance** · 12 de los 13 hallazgos tienen cambios implementados dentro del alcance acordado (92 %). A11 sigue pendiente.

`OrderForm.tsx` reúne los campos de ingreso y seguimiento. `OrdersTable.tsx` reúne las filas, sus acciones y la paginación. `ServiceOrdersPage.tsx` coordina el borrador, los permisos, los datos, las llamadas a la API y la exportación. Se conservaron la estructura visual, el manejo de foco y los contratos con la API.

En Brave a 1440 × 1000 px, una API simulada confirmó el alta, el guardado de un diagnóstico y los envíos de ticket térmico de 80 mm y resumen Carta. El Excel descargado se abrió para verificar tres hojas, los dos folios de prueba y el nombre del cliente. Después se revisaron los tamaños de iPad de 820 × 1180 y 1180 × 820 px, y luego los de otras tablets de 768 × 1024 y 1024 × 768 px. En los cuatro tamaños se abrieron los diálogos de ingreso, edición e impresión, se verificó el diagnóstico guardado y se comprobó que Excel estuviera disponible y la página no tuviera desbordamiento horizontal.

Pasaron la compilación, ESLint y las 32 pruebas existentes. Quedan pendientes la prueba en Safari con un iPad físico y la impresión en hardware. La revisión del móvil sigue al final del plan.


## Ajuste de A06 — Cambio de estado desde la tabla

La etiqueta de estado abre una lista junto a la orden con los destinos habilitados para el rol. Los cambios habituales se guardan al seleccionar y muestran «Guardando…» en la fila. Si la API falla, la fila conserva el estado anterior y ofrece «Reintentar». La confirmación de Completada o Entregada identifica la orden y también se aplica al guardar desde el formulario de seguimiento. Cancelar orden conserva su flujo en «Más acciones».

Se verificaron en Brave con una API simulada el cambio directo, el reintento, las dos confirmaciones, la conservación del borrador y el foco al cerrar el listado con Escape. Las sesiones simuladas de técnico y recepción mostraron únicamente sus transiciones permitidas. La validación se ejecutó primero en escritorio a 1440 px, después en tamaños de iPad de 820 y 1180 px, luego en otras tablets de 768 y 1024 px y por último a 390 px en móvil. El listado abrió hacia arriba al probar una fila junto al borde inferior y sus opciones midieron 44 px de alto en tablet. Sigue pendiente Safari en un iPad físico.

En el formulario de seguimiento, Estado usa el mismo selector flotante que Técnico asignado, sin buscador ni opción vacía. Conserva los permisos y aplica la selección al guardar el seguimiento. Se comprobó con datos simulados el guardado con confirmación en escritorio y la apertura del listado sin recortes en tamaños de iPad, otras tablets y móvil, en ese orden.


## Fecha estimada en Órdenes

El selector de ingreso y seguimiento usa un calendario en español con semana de lunes a domingo, el mismo estilo de los formularios y una fecha visible en formato día-mes-año. «Hoy» usa la fecha de Chile y «Quitar fecha» deja el campo vacío. Las fechas pasadas están bloqueadas para nuevas selecciones. Las fechas históricas se siguen mostrando en las órdenes que ya las tienen y se conservan al guardar otros cambios.

Se comprobó en Brave con una API simulada la navegación por meses y con teclado, el cierre con Escape, el guardado de una selección y su eliminación al editar. El calendario quedó dentro de la ventana en escritorio, en ambos tamaños de iPad, en otras dos configuraciones de tablet y en móvil a 390 px, en ese orden. Sigue pendiente comprobarlo en Safari en un iPad físico.


## Esquinas de la interfaz

Paneles, tablas y diálogos usan un radio de 8 px. Botones, campos, etiquetas y filtros usan 4 px. Las marcas de estado de Órdenes, agente e impresora pasan a cuadrados con un radio de 1 px. Se verificaron los radios aplicados en Órdenes en Brave, primero a 1440 px, luego en tamaños de iPad de 820 y 1180 px, otras tablets de 768 y 1024 px y por último en móvil a 390 px.


## Textos de la interfaz

La navegación principal muestra ORDENES, CLIENTES y PRODUCTOS en mayúsculas. Los demás textos de la interfaz conservan su uso habitual de mayúsculas y minúsculas y se presentan sin tildes. Los nombres, correos y valores capturados conservan su escritura original. Se verificaron el menú y los títulos de página con datos simulados en Brave, primero en escritorio, luego en tamaños de iPad, otras tablets y móvil.


## Cantidad al agregar repuestos y servicios

El diálogo usa un campo de cantidad compacto con teclado numérico. Admite enteros entre 1 y 999, con un máximo menor si el stock del repuesto es insuficiente. La API aplica el rango a cantidades nuevas o modificadas y conserva las cantidades históricas que se mantienen iguales. Los errores aparecen junto al campo, con el foco listo para corregirlos. Se verificaron el guardado y los límites con datos simulados en escritorio, y la ubicación del aviso en tamaños de iPad, otras tablets y móvil.


## Órdenes del mes e Historial

Órdenes muestra los ingresos del mes actual según la hora de Chile y las OT anteriores abiertas, incluidas las completadas que esperan entrega. Historial muestra las entregadas y canceladas de meses anteriores. El mes se filtra por ingreso y se puede buscar por folio o cliente. Los permisos existentes también se aplican a la consulta paginada y a la exportación.

La API filtra antes de devolver cada página de 25. La consulta del Historial empieza al abrir esa vista. Excel usa la vista, el mes, el estado y la búsqueda seleccionados, con todas las coincidencias. El historial de reparaciones por cliente conserva su ruta actual.

Se verificó en Brave, con datos simulados, que una OT entregada del mes sigue visible en Órdenes y que una OT antigua sale de Órdenes al entregarla y aparece en Historial. Se abrió un Excel con 28 coincidencias exportadas desde la segunda página y se comprobaron sus filtros. El selector de mes se verificó en escritorio, tamaños de iPad, otras tablets y móvil, en ese orden. Las reglas de mes, rol y paginación tienen cobertura automatizada. La consulta no se ejecutó contra la base de datos real.

La tabla compartida de Órdenes e Historial muestra marca y modelo en la primera línea y la categoría en una segunda línea más pequeña. El folio queda completo y los clientes y equipos largos se recortan con puntos suspensivos. Total se retiró de la tabla y sigue en Excel. Se verificó con textos largos que las filas mantuvieran una altura pareja y las acciones cupieran en Brave, primero a 1440 px y luego a 1180 y 820 px para iPad.

Se dio más espacio a Equipo ajustando el ancho de las demás columnas. En la revisión a 1440 px, Equipo pasó de 194 a 226 px aproximadamente. A 820 px ocupa 210 px. El folio, el estado y las acciones caben sin desplazamiento horizontal en ambos tamaños.

### Tipo de equipo en ingreso y seguimiento

El selector ofrece Celular por defecto, Tablet, Consola, Notebook, PC de escritorio, Monitor y Otro. Otro requiere un texto de hasta 60 caracteres. Solo Celular habilita el catálogo. Cambiar de tipo conserva la marca y modelo como texto y desvincula sus identificadores. Las categorías históricas se conservan al editar otros datos.

Se verificaron creación y edición en Chromium con API simulada, validación de Otro y desvinculación del catálogo. Se comprobó el ancho del campo a 820, 1180, 768 y 390 px. Queda pendiente Safari en iPad físico.
