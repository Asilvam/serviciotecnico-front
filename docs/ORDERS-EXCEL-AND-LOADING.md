# Exportación Excel y carga única de órdenes

14 de noviembre de 2026.

## Carga de órdenes

La carga inicial y Actualizar lista reutilizan loadOrderResources: órdenes, productos y, para admin/recepción, clientes y técnicos se consultan en paralelo. Se muestra un único SweetAlert «Cargando órdenes de servicio…» desde el primer acceso real a HTTP hasta completar todas las consultas. No aparece loading por caché completa. Las consultas de directorios no generan ventanas separadas. Las demás pantallas conservan sus cargas habituales. Actualizar lista fuerza datos nuevos; se bloquea durante carga.

El flujo espera que terminen todas las peticiones incluso ante un error, libera el loading siempre y no escribe estado tras cancelar la carga inicial. Los técnicos no solicitan los directorios restringidos. La comprobación de permisos de la ruta permanece separada.

## Excel

Botón Exportar a Excel (N), disponible para quienes ven órdenes. Exporta todas las órdenes del filtro de estado y búsqueda actual, en el mismo orden. Un técnico solo recibe y exporta sus órdenes autorizadas. No consulta datos adicionales al exportar ni modifica registros. Se bloquea sin resultados, durante carga o generación y ante doble clic. Muestra un único «Preparando Excel…» si tarda y comunica errores.

Archivo XLSX real con ExcelJS, cargado dinámicamente solo al exportar. Hojas Órdenes, Detalle y Resumen. N.º de OT completo como primera columna en órdenes y detalle. Nombres de cliente y técnico sin identificadores internos, estados y prioridad en español, fechas/horas de Chile, fecha estimada sin desplazar el día, IMEI como texto e importes numéricos CLP. No incluye RUT ni contactos ni tokens de seguimiento.

Encabezados congelados, autofiltros, filas alternadas, anchos y ajuste de texto. Total de órdenes con SUBTOTAL y resumen por estado; canceladas separadas y total sin canceladas. Importes identificados como costos registrados, no pagos cobrados. En detalle los subtotales son cantidad por precio unitario sin repetir los totales de la OT.

Archivo Ordenes-servicio-AAAAMMDD-HHmm.xlsx en hora de Chile. La descarga se solicita al navegador; su guardado final depende de este. La API y los esquemas permanecen sin cambios. Si se incorpora paginación de servidor, deberá ampliarse la exportación para obtener todo el conjunto filtrado autorizado.

## Validación

28 pruebas del frontend correctas. Nuevas pruebas verifican concurrencia de carga, un único loading hasta la última respuesta, caché silenciosa, directorios restringidos y cierre ante error. Escritura/lectura real del XLSX comprueba OT, tipos numéricos/texto, ceros iniciales, textos con =, fechas cerca de medianoche UTC, subconjunto filtrado, detalle vacío y canceladas separadas. Compilación y ESLint correctos.

No fue posible completar verificación visual en navegador: localhost:5173 no tenía servidor iniciado. No se usaron ni alteraron datos de negocio para las pruebas. Sin commit ni despliegue.

## Ubicación de las acciones

Exportar a Excel y ↻ Actualizar se agrupan a la derecha de la barra, con búsqueda a la izquierda. Actualizar conserva menor énfasis visual y texto compacto. El grupo permite saltos de línea en pantallas estrechas; Nueva orden mantiene su ubicación como acción principal. Compilación y ESLint correctos.
