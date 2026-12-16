// cantidad.js
// Lógica de sumar y restar cantidades de cualquier producto del carrito
// Usa las funciones obtenerCarrito, guardarCarrito, actualizarVista y mostrarAlerta de carrito.js

function aumentarCantidad(id) {
  const carrito = obtenerCarrito();
  const producto = buscarLinea(carrito, id);
  if (!producto) {
    return;
  }

  const stock = stockMaximoLinea(producto); // viene de carrito.js
  if (stock !== null && producto.cantidad >= stock) {
    mostrarAlerta('warning', stock === 1
      ? 'Solo queda 1 unidad de "' + producto.nombre + '".'
      : 'Solo quedan ' + stock + ' unidades de "' + producto.nombre + '".');
    return;
  }

  if (producto.cantidad >= MAX_CANTIDAD) {
    mostrarAlerta('warning', 'Solo puedes llevar ' + MAX_CANTIDAD + ' unidades de este producto.');
    return;
  }

  producto.cantidad++;
  ajustarTallas(producto); // viene de carrito.js
  guardarCarrito(carrito);
  actualizarVista();
}

function disminuirCantidad(id) {
  const carrito = obtenerCarrito();
  const producto = buscarLinea(carrito, id);
  if (!producto) {
    return;
  }

  if (producto.cantidad <= 1) {
    mostrarAlerta('warning', 'La cantidad mínima es 1. Si ya no lo quieres, usa el botón Eliminar.');
    return;
  }

  producto.cantidad--;
  ajustarTallas(producto);
  guardarCarrito(carrito);
  actualizarVista();
}

// Cuando escriben la cantidad directamente en el input
function actualizarCantidadManual(id, valor) {
  const nuevaCantidad = parseInt(valor, 10);

  if (isNaN(nuevaCantidad) || nuevaCantidad < 1) {
    mostrarAlerta('danger', 'La cantidad no puede estar vacía ni ser negativa o cero.');
    actualizarVista(); // vuelve a mostrar el valor anterior
    return;
  }

  if (nuevaCantidad > MAX_CANTIDAD) {
    mostrarAlerta('warning', 'El máximo por producto es ' + MAX_CANTIDAD + ' unidades.');
    actualizarVista();
    return;
  }

  const carrito = obtenerCarrito();
  const producto = buscarLinea(carrito, id);
  if (!producto) {
    return;
  }

  const stock = stockMaximoLinea(producto);
  if (stock !== null && nuevaCantidad > stock) {
    mostrarAlerta('warning', 'Solo quedan ' + stock + ' unidades de "' + producto.nombre + '".');
    actualizarVista();
    return;
  }

  producto.cantidad = nuevaCantidad;
  ajustarTallas(producto);
  guardarCarrito(carrito);
  actualizarVista();
}
