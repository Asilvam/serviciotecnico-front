# Paginación simple de órdenes

25 órdenes por página, controles Anterior/Siguiente y Página X de Y. Se informa el rango mostrado y cantidad filtrada. Cambiar búsqueda/estado o limpiar filtros vuelve a la primera página. Se ajusta a una página válida si una eliminación reduce el conjunto. Los conteos por estado y la exportación Excel mantienen todo el conjunto autorizado, no solo la página visible. No se modifica la API: se siguen descargando todas las órdenes.

Validación: compilación, ESLint y dos pruebas de páginas de 25/25/1 registros y ajuste de página al eliminar o vaciar resultados. Sin commit.
