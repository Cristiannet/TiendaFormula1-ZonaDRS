// carrito.js
// Vista del carrito, agregar, eliminar y guardado en localStorage
// La lógica de sumar y restar cantidades está en cantidad.js
// Cada producto ocupa una sola línea con su cantidad. Las gorras no tienen talla; la ropa elige
// una talla para todas las unidades (modo "una") o reparte la cantidad entre varias (modo "varias")
const CLAVE_CARRITO = 'carritoZonaDRS';
const MAX_CANTIDAD = 20;
// Se usan solo si no se pudo leer el inventario del backend
const TALLAS_POR_DEFECTO = ['S', 'M', 'L', 'XL'];
const URL_LOGIN = new URL('../../pages/auth/login.html', document.currentScript.src).href;

function obtenerUsuarioActivo() {
  try {
    return JSON.parse(localStorage.getItem('usuarioActivo'));
  } catch (error) {
    return null;
  }
}

function requiereInicioSesion() {
  if (obtenerUsuarioActivo()) {
    return false;
  }
  sessionStorage.setItem('volverDespuesLogin', window.location.href);

  const modal = document.getElementById('modal-login-compra');
  if (modal && window.bootstrap) {
    bootstrap.Modal.getOrCreateInstance(modal).show();
  } else {
    window.location.href = URL_LOGIN;
  }
  return true;
}

// ---------- localStorage ----------

function obtenerCarrito() {
  const guardado = localStorage.getItem(CLAVE_CARRITO);
  if (!guardado) {
    return [];
  }
  let carrito;
  try {
    carrito = JSON.parse(guardado);
  } catch (error) {
    // si el dato se dañó empezamos con el carrito vacío
    return [];
  }
  return normalizarCarrito(carrito);
}

// Los carritos guardados con versiones anteriores tenían una línea por cada camiseta.
// Aquí se juntan en una sola línea por producto y se conservan las tallas que ya habían elegido
function normalizarCarrito(carrito) {
  const resultado = [];
  carrito.forEach(function (item) {
    if (esGorra(item)) {
      item.linea = item.linea || item.id;
      resultado.push(item);
      return;
    }
    if (item.modo) {
      resultado.push(item);
      return;
    }
    let linea = resultado.find(function (otra) { return otra.id === item.id && !esGorra(otra); });
    if (!linea) {
      linea = {
        linea: item.linea || crearLinea(item.id),
        id: item.id,
        nombre: item.nombre,
        precio: item.precio,
        imagen: item.imagen,
        categoria: item.categoria || '',
        cantidad: 0,
        modo: 'una',
        talla: '',
        tallas: {}
      };
      resultado.push(linea);
    }
    const unidades = item.cantidad || 1;
    linea.cantidad += unidades;
    if (item.talla) {
      linea.tallas[item.talla] = (linea.tallas[item.talla] || 0) + unidades;
    }
    const elegidas = Object.keys(linea.tallas);
    if (elegidas.length === 1 && linea.tallas[elegidas[0]] === linea.cantidad) {
      linea.modo = 'una';
      linea.talla = elegidas[0];
    } else if (elegidas.length > 0) {
      linea.modo = 'varias';
      linea.talla = '';
    }
  });
  return resultado;
}

function esGorra(producto) {
  return /gorra/i.test((producto.categoria || '') + ' ' + (producto.nombre || ''));
}

let contadorLineas = 0;
function crearLinea(id) {
  contadorLineas++;
  return id + '-' + Date.now() + '-' + contadorLineas;
}

function buscarLinea(carrito, linea) {
  return carrito.find(function (item) {
    return item.linea === linea;
  });
}

function guardarCarrito(carrito) {
  localStorage.setItem(CLAVE_CARRITO, JSON.stringify(carrito));
}

// ---------- funciones de ayuda ----------

function formatearPrecio(valor) {
  return '$' + valor.toLocaleString('es-CO');
}

function crearId(nombre) {
  return nombre.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

function escaparTexto(texto) {
  const div = document.createElement('div');
  div.textContent = texto;
  return div.innerHTML;
}

function calcularTotal(carrito) {
  let total = 0;
  carrito.forEach(function (producto) {
    total += producto.precio * producto.cantidad;
  });
  return total;
}

function contarUnidades(carrito) {
  let unidades = 0;
  carrito.forEach(function (producto) {
    unidades += producto.cantidad;
  });
  return unidades;
}

// ---------- alertas de Bootstrap ----------

// Hay un solo aviso a la vez: si agregan varios productos seguidos, el aviso nuevo
// reemplaza al que estaba en pantalla en lugar de hacer una fila de notificaciones
let avisoActual = null;
let temporizadorAviso = null;

function mostrarAlerta(tipo, mensaje, imagen) {
  let zona = document.getElementById('zona-alertas');
  if (!zona) {
    zona = document.createElement('div');
    zona.id = 'zona-alertas';
    zona.setAttribute('aria-live', 'polite');
    document.body.appendChild(zona);
  }

  const contenido = (imagen ? '<img class="aviso-imagen" src="' + escaparTexto(imagen) + '" alt="">' : '') +
    '<span>' + escaparTexto(mensaje) + '</span>' +
    '<button type="button" class="btn-close" data-bs-dismiss="alert" aria-label="Cerrar"></button>';

  clearTimeout(temporizadorAviso);
  if (avisoActual && avisoActual.isConnected) {
    // se reutiliza el aviso: cambia el texto y da un pequeño salto para que se note
    avisoActual.className = 'alert alert-' + tipo + ' alert-dismissible fade show shadow-sm aviso-cambio';
    avisoActual.innerHTML = contenido;
    void avisoActual.offsetWidth;
    avisoActual.classList.add('aviso-salto');
  } else {
    zona.replaceChildren();
    avisoActual = document.createElement('div');
    avisoActual.className = 'alert alert-' + tipo + ' alert-dismissible fade show shadow-sm';
    avisoActual.setAttribute('role', 'alert');
    avisoActual.innerHTML = contenido;
    zona.appendChild(avisoActual);
  }

  // se quita solo a los 3 segundos (los errores duran un poco más para alcanzar a leerlos)
  const alerta = avisoActual;
  temporizadorAviso = setTimeout(function () {
    alerta.classList.remove('show');
    setTimeout(function () {
      alerta.remove();
    }, 200);
  }, tipo === 'danger' || tipo === 'warning' ? 5000 : 3000);
}

// ---------- agregar y eliminar ----------

function agregarAlCarrito(producto) {
  if (producto.agotado) {
    mostrarAlerta('warning', '"' + producto.nombre + '" está agotado.');
    return;
  }
  const carrito = obtenerCarrito();
  // cada producto va en una sola línea: si ya está, se suma una unidad
  const existente = carrito.find(function (item) {
    return item.id === producto.id;
  });

  if (existente) {
    // en el catálogo se sabe cuántas unidades hay sumando todas las tallas
    if (producto.stock !== null && existente.cantidad >= producto.stock) {
      mostrarAlerta('warning', producto.stock === 1
        ? 'Solo queda 1 unidad de "' + producto.nombre + '" y ya está en tu carrito.'
        : 'Solo quedan ' + producto.stock + ' unidades de "' + producto.nombre + '" y ya están en tu carrito.');
      return;
    }
    if (existente.cantidad >= MAX_CANTIDAD) {
      mostrarAlerta('warning', 'Solo puedes llevar ' + MAX_CANTIDAD + ' unidades de este producto.');
      return;
    }
    existente.cantidad++;
    ajustarTallas(existente);
  } else {
    const nueva = {
      linea: esGorra(producto) ? producto.id : crearLinea(producto.id),
      id: producto.id,
      nombre: producto.nombre,
      precio: producto.precio,
      imagen: producto.imagen,
      categoria: producto.categoria,
      cantidad: 1
    };
    if (!esGorra(producto)) {
      nueva.modo = 'una';
      nueva.talla = '';
      nueva.tallas = {};
    }
    carrito.push(nueva);
  }

  guardarCarrito(carrito);
  actualizarVista();
  animarBotonCarrito();
  // En celular el desplegable taparía la pantalla; basta con el aviso de arriba y el contador
  if (window.matchMedia('(min-width: 769px)').matches) {
    abrirMiniCarrito();
  }
  mostrarAlerta('success', 'Agregaste "' + producto.nombre + '" al carrito.', producto.imagen);
}

function animarBotonCarrito() {
  const boton = document.querySelector('#carrito-flotante .cart-link');
  if (!boton) {
    return;
  }
  boton.classList.remove('rebote');
  void boton.offsetWidth; // reinicia la animación si agregan varios seguidos
  boton.classList.add('rebote');
}

// ---------- tallas de la ropa ----------

function sumaTallas(linea) {
  return Object.keys(linea.tallas || {}).reduce(function (suma, talla) {
    return suma + linea.tallas[talla];
  }, 0);
}

// Deja las tallas de la línea en orden después de cambiar la cantidad:
// si bajó la cantidad se quitan unidades del reparto empezando por la última talla
function ajustarTallas(linea) {
  if (esGorra(linea)) {
    return;
  }
  linea.tallas = linea.tallas || {};
  if (linea.cantidad <= 1 && linea.modo === 'varias') {
    const elegidas = Object.keys(linea.tallas).filter(function (t) { return linea.tallas[t] > 0; });
    linea.modo = 'una';
    linea.talla = elegidas.length === 1 ? elegidas[0] : '';
    linea.tallas = {};
    return;
  }
  let sobran = sumaTallas(linea) - linea.cantidad;
  const nombres = Object.keys(linea.tallas);
  for (let i = nombres.length - 1; i >= 0 && sobran > 0; i--) {
    const quitar = Math.min(sobran, linea.tallas[nombres[i]]);
    linea.tallas[nombres[i]] -= quitar;
    sobran -= quitar;
    if (linea.tallas[nombres[i]] === 0) {
      delete linea.tallas[nombres[i]];
    }
  }
}

// Las tallas que maneja el producto y cuánto queda de cada una.
// Si no se pudo leer el inventario se muestran las tallas comunes sin límite de stock
function tallasDeLinea(linea) {
  const inventario = inventarioDeLinea(linea);
  if (!inventario) {
    return TALLAS_POR_DEFECTO.map(function (nombre) { return { nombre: nombre, stock: Infinity }; });
  }
  return inventario.map(function (t) { return { nombre: t.nombre, stock: t.stock }; });
}

function stockDeTalla(linea, nombre) {
  const talla = tallasDeLinea(linea).find(function (t) { return t.nombre === nombre; });
  return talla ? talla.stock : 0;
}

function cambiarTalla(linea, talla) {
  const carrito = obtenerCarrito();
  const producto = buscarLinea(carrito, linea);
  if (!producto || stockDeTalla(producto, talla) <= 0) {
    return;
  }
  producto.talla = talla;
  guardarCarrito(carrito);
  actualizarVista();
}

// "una": la misma talla para todas las unidades; "varias": se reparte la cantidad entre tallas
function cambiarModo(linea, modo) {
  const carrito = obtenerCarrito();
  const producto = buscarLinea(carrito, linea);
  if (!producto || producto.modo === modo) {
    return;
  }
  if (modo === 'varias') {
    producto.tallas = {};
    if (producto.talla && stockDeTalla(producto, producto.talla) > 0) {
      producto.tallas[producto.talla] = Math.min(producto.cantidad, stockDeTalla(producto, producto.talla));
    }
    producto.talla = '';
  } else {
    const elegidas = Object.keys(producto.tallas || {}).filter(function (t) { return producto.tallas[t] > 0; });
    producto.talla = elegidas.length === 1 ? elegidas[0] : '';
    producto.tallas = {};
  }
  producto.modo = modo;
  guardarCarrito(carrito);
  actualizarVista();
}

// Cambia cuántas unidades van en una talla sin pasarse de la cantidad pedida ni del stock.
// No vuelve a dibujar todo para que el cursor no salte mientras la persona escribe
function repartirTalla(campo) {
  const carrito = obtenerCarrito();
  const producto = buscarLinea(carrito, campo.dataset.id);
  if (!producto) {
    return;
  }
  const talla = campo.dataset.talla;
  const enOtras = sumaTallas(producto) - (producto.tallas[talla] || 0);
  const disponibles = producto.cantidad - enOtras;
  const stock = stockDeTalla(producto, talla);
  let valor = campo.value === '' ? 0 : parseInt(campo.value, 10);
  if (isNaN(valor) || valor < 0) {
    valor = 0;
  }
  if (valor > disponibles) {
    mostrarAlerta('warning', 'Pediste ' + producto.cantidad + ' unidades: ' +
      (disponibles === 1 ? 'solo te queda 1' : 'solo te quedan ' + disponibles) + ' por repartir. Sube la cantidad si quieres más.');
    valor = disponibles;
  }
  if (valor > stock) {
    mostrarAlerta('warning', 'Solo quedan ' + stock + ' unidades en talla ' + talla + '.');
    valor = stock;
  }
  if (campo.value !== '' || valor !== 0) {
    campo.value = valor;
  }
  if (valor === 0) {
    delete producto.tallas[talla];
  } else {
    producto.tallas[talla] = valor;
  }
  guardarCarrito(carrito);
  dibujarMiniCarrito();
  pintarEstadoReparto(producto);
}

// Actualiza el texto "Repartidas X de Y" y el máximo de cada casilla de esa línea
function pintarEstadoReparto(producto) {
  const bloque = document.querySelector('.reparto[data-id="' + producto.linea + '"]');
  if (!bloque) {
    return;
  }
  const repartidas = sumaTallas(producto);
  const faltan = producto.cantidad - repartidas;
  const estado = bloque.querySelector('.reparto-estado');
  estado.textContent = 'Repartidas ' + repartidas + ' de ' + producto.cantidad +
    (faltan > 0 ? ' · faltan ' + faltan : ' · listo');
  estado.classList.toggle('completo', faltan === 0);
  bloque.querySelectorAll('.input-reparto').forEach(function (campo) {
    const enEsta = producto.tallas[campo.dataset.talla] || 0;
    campo.max = Math.min(stockDeTalla(producto, campo.dataset.talla), enEsta + faltan);
  });
}

// Describe las tallas elegidas: "XL", "5 XL, 3 L" o "" si falta elegir
function textoTallas(linea) {
  if (linea.modo === 'varias') {
    return Object.keys(linea.tallas || {}).map(function (t) { return linea.tallas[t] + ' ' + t; }).join(', ');
  }
  return linea.talla || '';
}

// Lo que le falta a cada prenda antes de poder pagar
function problemasDeTallas(carrito) {
  const problemas = [];
  carrito.forEach(function (linea) {
    if (esGorra(linea)) {
      return;
    }
    if (linea.modo === 'varias') {
      const faltan = linea.cantidad - sumaTallas(linea);
      if (faltan > 0) {
        problemas.push('Te faltan ' + faltan + ' por repartir en tallas de "' + linea.nombre + '".');
      }
      Object.keys(linea.tallas).forEach(function (t) {
        if (linea.tallas[t] > stockDeTalla(linea, t)) {
          problemas.push('No hay ' + linea.tallas[t] + ' de "' + linea.nombre + '" en talla ' + t + '.');
        }
      });
    } else if (!linea.talla) {
      problemas.push('Elige la talla de "' + linea.nombre + '".');
    } else if (stockDeTalla(linea, linea.talla) < linea.cantidad) {
      problemas.push('No hay ' + linea.cantidad + ' de "' + linea.nombre + '" en talla ' + linea.talla + '.');
    }
  });
  return problemas;
}

function eliminarDelCarrito(linea) {
  let carrito = obtenerCarrito();
  const producto = buscarLinea(carrito, linea);

  carrito = carrito.filter(function (item) {
    return item.linea !== linea;
  });

  guardarCarrito(carrito);
  actualizarVista();
  if (producto) {
    mostrarAlerta('info', 'Quitaste "' + producto.nombre + '" del carrito.');
  }
}

function vaciarCarrito() {
  guardarCarrito([]);
  actualizarVista();
  mostrarAlerta('info', 'Vaciaste el carrito.');
}

// Lee los datos de una tarjeta de producto.
// Sirve para las tarjetas del catálogo (data-...) y también para las del index (.product-card / .new-card)
function leerProducto(tarjeta) {
  const datosProducto = tarjeta.closest('.producto') || tarjeta;
  const elementoNombre = tarjeta.querySelector('.product-name, .new-name, .nombre-producto, .producto-nombre');
  const elementoPrecio = tarjeta.querySelector('.product-price, .new-price, .precio-producto, .producto-precio');
  const imagen = tarjeta.querySelector('img');

  const nombre = (datosProducto.dataset.nombre || (elementoNombre ? elementoNombre.textContent : '')).trim();
  const textoPrecio = datosProducto.dataset.precio || (elementoPrecio ? elementoPrecio.textContent : '');
  const precio = parseInt(String(textoPrecio).replace(/\D/g, ''), 10);
  const elementoCategoria = tarjeta.querySelector('.producto-categoria');
  const categoria = (datosProducto.dataset.categoria || (elementoCategoria ? elementoCategoria.textContent : '')).trim();

  const stock = datosProducto.dataset.stock;
  return {
    id: datosProducto.dataset.id || crearId(nombre),
    nombre: nombre,
    precio: precio,
    imagen: imagen ? imagen.src : '',
    categoria: categoria,
    agotado: datosProducto.dataset.agotado === 'true',
    // las tarjetas del inicio solo saben el stock si ya se consultó la base
    stock: stock !== undefined && stock !== '' ? Number(stock) : null
  };
}

// ---------- carrito flotante ----------
const URL_PAGINA_CARRITO = new URL('../../pages/shop/carrito.html', document.currentScript.src).href;

function montarCarritoFlotante() {
  if (document.getElementById('carrito-flotante')) {
    return;
  }

  const contenedor = document.createElement('div');
  const enlace = document.createElement('a');
  const imagen = document.createElement('img');
  const contador = document.createElement('span');
  const panel = document.createElement('div');

  contenedor.id = 'carrito-flotante';
  enlace.className = 'cart-link';
  enlace.href = URL_PAGINA_CARRITO;
  enlace.setAttribute('aria-label', 'Abrir carrito de compras');
  enlace.setAttribute('aria-expanded', 'false');
  imagen.className = 'nav-icon';
  imagen.src = 'https://cdn-icons-png.flaticon.com/512/1170/1170678.png';
  imagen.alt = '';
  contador.className = 'cart-count';
  contador.textContent = '0';
  contador.hidden = true;
  enlace.append(imagen, contador);

  panel.id = 'mini-carrito-panel';
  panel.setAttribute('role', 'region');
  panel.setAttribute('aria-label', 'Carrito de compras');
  panel.innerHTML =
    '<h6>Tu carrito</h6>' +
    '<div id="mini-lista"></div>' +
    '<div class="mini-total-fila"><span>Total</span><span id="mini-total">$0</span></div>' +
    '<a class="mini-ver" href="' + URL_PAGINA_CARRITO + '">Ver carrito</a>';

  contenedor.append(enlace, panel);
  document.body.appendChild(contenedor);
  enlace.setAttribute('aria-controls', panel.id);

  enlace.addEventListener('click', function (evento) {
    evento.preventDefault();
    const abierto = panel.classList.toggle('abierto');
    enlace.setAttribute('aria-expanded', String(abierto));
  });

  document.addEventListener('click', function (evento) {
    if (!evento.composedPath().includes(contenedor)) {
      panel.classList.remove('abierto');
      enlace.setAttribute('aria-expanded', 'false');
    }
  });
}

// Abre el desplegable al agregar un producto.
function abrirMiniCarrito() {
  const panel = document.getElementById('mini-carrito-panel');
  if (panel) {
    panel.classList.add('abierto');
    const enlace = document.querySelector('#carrito-flotante .cart-link');
    if (enlace) {
      enlace.setAttribute('aria-expanded', 'true');
    }
  }
}

// ---------- dibujar la vista ----------

function dibujarMiniCarrito() {
  montarCarritoFlotante();
  const carrito = obtenerCarrito();

  const unidades = contarUnidades(carrito);
  document.querySelectorAll('.cart-count, #contador-carrito').forEach(function (contador) {
    contador.textContent = unidades;
    contador.hidden = unidades === 0;
  });

  const lista = document.getElementById('mini-lista');
  const total = document.getElementById('mini-total');
  if (!lista) {
    return;
  }

  if (total) {
    total.textContent = formatearPrecio(calcularTotal(carrito));
  }

  if (carrito.length === 0) {
    lista.innerHTML = '<p class="mini-vacio mb-0">Todavía no has agregado productos.</p>';
    return;
  }

  let html = '';
  carrito.forEach(function (producto) {
    const tallas = esGorra(producto) ? '' : ' · Talla: ' + (textoTallas(producto) || 'sin elegir');
    const detalle = '<small>' + producto.cantidad + ' x ' + formatearPrecio(producto.precio) + escaparTexto(tallas) + '</small>' +
      '<div class="mini-cantidad">' +
        '<button type="button" data-accion="menos" data-id="' + producto.linea + '" aria-label="Disminuir cantidad">&minus;</button>' +
        '<span>' + producto.cantidad + '</span>' +
        '<button type="button" data-accion="mas" data-id="' + producto.linea + '" aria-label="Aumentar cantidad">+</button>' +
      '</div>';

    html += '<div class="mini-item">' +
      '<img src="' + producto.imagen + '" alt="' + escaparTexto(producto.nombre) + '">' +
      '<div class="flex-grow-1">' +
        '<p class="mini-nombre">' + escaparTexto(producto.nombre) + '</p>' +
        detalle +
      '</div>' +
      '<button type="button" class="btn-quitar" data-accion="eliminar" data-id="' + producto.linea + '" aria-label="Eliminar producto">&times;</button>' +
    '</div>';
  });
  lista.innerHTML = html;
}

function dibujarCarrito() {
  const lista = document.getElementById('lista-carrito');
  if (!lista) {
    return; // esta página no es la del carrito
  }

  const carrito = obtenerCarrito();
  const vacio = document.getElementById('carrito-vacio');
  const contenido = document.getElementById('carrito-contenido');

  const confirmado = document.getElementById('pedido-confirmado');
  const pasarela = document.getElementById('pasarela-pago');
  if (carrito.length === 0) {
    // si se acaba de confirmar un pedido se deja ver el mensaje de confirmación
    vacio.classList.toggle('d-none', confirmado && !confirmado.classList.contains('d-none'));
    contenido.classList.add('d-none');
    if (pasarela) {
      pasarela.classList.add('d-none');
    }
    return;
  }

  vacio.classList.add('d-none');
  if (confirmado) {
    confirmado.classList.add('d-none');
  }
  // mientras la pasarela está abierta el carrito se queda escondido
  if (!pasarela || pasarela.classList.contains('d-none')) {
    contenido.classList.remove('d-none');
  }

  let html = '';
  carrito.forEach(function (producto) {
    const subtotal = producto.precio * producto.cantidad;
    const control = '<label class="form-label small mb-1" for="cantidad-' + producto.linea + '">Cantidad</label>' +
      '<div class="input-group input-group-sm controles-cantidad">' +
        '<button type="button" class="btn btn-outline-dark" data-accion="menos" data-id="' + producto.linea + '" aria-label="Disminuir cantidad">&minus;</button>' +
        '<input type="number" class="form-control text-center input-cantidad" id="cantidad-' + producto.linea + '" value="' + producto.cantidad + '" min="1" max="' + MAX_CANTIDAD + '" data-id="' + producto.linea + '">' +
        '<button type="button" class="btn btn-outline-dark" data-accion="mas" data-id="' + producto.linea + '" aria-label="Aumentar cantidad">+</button>' +
      '</div>';
    const tallas = esGorra(producto) ? '' : '<div class="col-12">' + bloqueTallas(producto) + '</div>';
    html += '<article class="item-carrito card mb-3">' +
      '<div class="card-body">' +
        '<div class="row align-items-center g-3">' +
          '<div class="col-4 col-md-2">' +
            '<img class="img-item" src="' + producto.imagen + '" alt="' + escaparTexto(producto.nombre) + '">' +
          '</div>' +
          '<div class="col-8 col-md-4">' +
            '<h2 class="nombre-item">' + escaparTexto(producto.nombre) + '</h2>' +
            '<p class="precio-unitario mb-0">' + formatearPrecio(producto.precio) + ' c/u</p>' +
          '</div>' +
          '<div class="col-7 col-md-3">' +
            control +
          '</div>' +
          '<div class="col-5 col-md-3 text-end">' +
            '<p class="subtotal-item mb-1">' + formatearPrecio(subtotal) + '</p>' +
            '<button type="button" class="btn btn-sm btn-eliminar" data-accion="eliminar" data-id="' + producto.linea + '">Eliminar</button>' +
          '</div>' +
          tallas +
        '</div>' +
      '</div>' +
    '</article>';
  });
  lista.innerHTML = html;
  carrito.forEach(function (producto) {
    if (!esGorra(producto) && producto.modo === 'varias') {
      pintarEstadoReparto(producto);
    }
  });

  document.getElementById('resumen-unidades').textContent = contarUnidades(carrito);
  document.getElementById('resumen-total').textContent = formatearPrecio(calcularTotal(carrito));
}

// Selector de tallas de una prenda. Con 1 unidad es un desplegable; con más se puede
// elegir la misma talla para todas o repartir la cantidad entre tallas
function bloqueTallas(producto) {
  const tallas = tallasDeLinea(producto);
  const id = producto.linea;
  let html = '<div class="tallas-linea">';

  if (producto.cantidad > 1) {
    html += '<div class="btn-group btn-group-sm modo-tallas mb-2" role="group" aria-label="Cómo elegir las tallas">' +
      '<input type="radio" class="btn-check input-modo" name="modo-' + id + '" id="modo-una-' + id + '" value="una" data-id="' + id + '"' + (producto.modo !== 'varias' ? ' checked' : '') + '>' +
      '<label class="btn btn-outline-dark" for="modo-una-' + id + '">Misma talla para las ' + producto.cantidad + '</label>' +
      '<input type="radio" class="btn-check input-modo" name="modo-' + id + '" id="modo-varias-' + id + '" value="varias" data-id="' + id + '"' + (producto.modo === 'varias' ? ' checked' : '') + '>' +
      '<label class="btn btn-outline-dark" for="modo-varias-' + id + '">Tallas diferentes</label>' +
    '</div>';
  }

  if (producto.modo === 'varias' && producto.cantidad > 1) {
    html += '<div class="reparto" data-id="' + id + '">' +
      '<p class="reparto-estado small mb-2" aria-live="polite"></p>' +
      '<div class="reparto-tallas">';
    tallas.forEach(function (t) {
      const agotada = t.stock <= 0;
      const campo = 'reparto-' + id + '-' + t.nombre;
      html += '<div class="reparto-talla' + (agotada ? ' agotada' : '') + '">' +
        '<label for="' + escaparTexto(campo) + '">' + escaparTexto(t.nombre) + '</label>' +
        '<input type="number" class="form-control form-control-sm input-reparto" id="' + escaparTexto(campo) + '" min="0" inputmode="numeric" placeholder="0"' +
          ' value="' + (producto.tallas[t.nombre] || '') + '" data-id="' + id + '" data-talla="' + escaparTexto(t.nombre) + '"' + (agotada ? ' disabled' : '') + '>' +
        '<small>' + (agotada ? 'Agotada' : t.stock === Infinity ? '&nbsp;' : 'Quedan ' + t.stock) + '</small>' +
      '</div>';
    });
    html += '</div></div>';
  } else {
    const tallaValida = producto.talla && stockDeTalla(producto, producto.talla) >= producto.cantidad ? producto.talla : '';
    const conStock = tallas.filter(function (t) { return t.stock > 0; });
    let opciones = '<option value="" disabled' + (tallaValida ? '' : ' selected') + '>' +
      (conStock.length === 0 ? 'Agotado' : 'Elige talla') + '</option>';
    tallas.forEach(function (t) {
      // si no alcanza para todas las unidades, la talla se muestra pero no se puede elegir
      const alcanza = t.stock >= producto.cantidad;
      opciones += '<option value="' + escaparTexto(t.nombre) + '"' + (tallaValida === t.nombre ? ' selected' : '') + (alcanza ? '' : ' disabled') + '>' +
        escaparTexto(t.nombre) + (t.stock <= 0 ? ' (agotada)' : alcanza ? '' : ' (quedan ' + t.stock + ')') + '</option>';
    });
    html += '<label class="form-label small mb-1" for="talla-' + id + '">Talla' + (producto.cantidad > 1 ? ' para las ' + producto.cantidad : '') + '</label>' +
      '<select class="form-select form-select-sm select-talla' + (tallaValida ? '' : ' is-invalid') + '" id="talla-' + id + '" data-id="' + id + '">' +
        opciones +
      '</select>';
  }
  return html + '</div>';
}

function actualizarVista() {
  dibujarMiniCarrito();
  dibujarCarrito();
}

function abrirPasarelaPago() {
  const carrito = obtenerCarrito();
  document.getElementById('carrito-contenido').classList.add('d-none');
  document.getElementById('pasarela-pago').classList.remove('d-none');
  document.getElementById('resumen-pago-total').textContent = formatearPrecio(calcularTotal(carrito));
  document.getElementById('pasarela-pago').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function volverAlCarrito() {
  document.getElementById('pasarela-pago').classList.add('d-none');
  document.getElementById('carrito-contenido').classList.remove('d-none');
}

// Unidades que hay de un producto sumando sus tallas, o null si en esta página no se sabe.
// En el carrito sale del inventario; en el catálogo y el inicio, de la tarjeta del producto
function stockMaximoLinea(linea) {
  const inventario = inventarioDeLinea(linea);
  if (inventario) {
    return inventario.reduce(function (suma, t) { return suma + t.stock; }, 0);
  }
  const tarjeta = Array.from(document.querySelectorAll('[data-stock]')).find(function (elemento) {
    return elemento.dataset.id === String(linea.id);
  });
  return tarjeta && tarjeta.dataset.stock !== '' ? Number(tarjeta.dataset.stock) : null;
}

// ---------- productos del inicio ----------
// Las tarjetas del inicio están escritas en el HTML; aquí se buscan en la base por nombre
// para saber su id y su stock. Si un producto está agotado o ya no existe, no se deja comprar
function revisarTarjetasInicio() {
  const tarjetas = document.querySelectorAll('.product-card, .new-card');
  if (tarjetas.length === 0) {
    return;
  }
  let base = 'https://backend-tiendaformula1.onrender.com';
  try {
    base = localStorage.getItem('zonaDrsApi') || base;
  } catch (error) {
    // sin localStorage se usa Render
  }
  fetch(base + '/api/productos')
    .then(function (respuesta) {
      if (!respuesta.ok) throw new Error('HTTP ' + respuesta.status);
      return respuesta.json();
    })
    .then(function (productos) {
      tarjetas.forEach(function (tarjeta) {
        const nombre = tarjeta.querySelector('.product-name, .new-name');
        if (!nombre) {
          return;
        }
        const producto = productos.find(function (p) {
          return textoComparable(p.nombre) === textoComparable(nombre.textContent);
        });
        const disponible = producto && (producto.estado === 'activo' || producto.stock === 0);
        const boton = tarjeta.querySelector('.btn-f1, .btn-f1-dark');
        if (producto) {
          tarjeta.dataset.id = String(producto.id);
          tarjeta.dataset.stock = String(producto.stock);
        }
        if (!disponible || producto.stock === 0) {
          tarjeta.dataset.agotado = 'true';
          tarjeta.classList.add('tarjeta-agotada');
          if (boton) {
            boton.disabled = true;
            boton.textContent = disponible ? 'Agotado' : 'No disponible';
          }
        }
      });
    })
    .catch(function (error) {
      console.error('No se pudo revisar el stock del inicio:', error);
    });
}

// ---------- inventario del backend ----------
// En la página del carrito se lee el catálogo para saber qué tallas tiene cada producto
// y cuánto stock queda. También sirve para armar el pedido con los id de la base.
let catalogo = null;
let catalogoCargando = null;

function textoComparable(texto) {
  return String(texto || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}

// Las tarjetas del catálogo guardan el id de la base; las del inicio solo traen el nombre
function productoDeLinea(linea) {
  if (!catalogo) {
    return null;
  }
  const porId = /^\d+$/.test(String(linea.id)) && catalogo.productos.find(function (p) {
    return String(p.id) === String(linea.id);
  });
  return porId || catalogo.productos.find(function (p) {
    return textoComparable(p.nombre) === textoComparable(linea.nombre);
  }) || null;
}

// Tallas con stock de ese producto, en el orden de la tienda (S, M, L, XL...)
function inventarioDeLinea(linea) {
  const producto = productoDeLinea(linea);
  return producto && catalogo.inventario[producto.id] ? catalogo.inventario[producto.id] : null;
}

function cargarCatalogo() {
  if (typeof ZonaApi === 'undefined') {
    return Promise.reject(new Error('Falta api.js en esta página.'));
  }
  if (catalogoCargando) {
    return catalogoCargando;
  }
  catalogoCargando = Promise.all([ZonaApi.pedir('/api/productos'), ZonaApi.pedir('/api/tallas')])
    .then(function (respuestas) {
      const productos = respuestas[0];
      const tallas = respuestas[1];
      catalogo = { productos: productos, inventario: {} };

      // Solo se consulta el inventario de los productos que están en el carrito
      const ids = [];
      obtenerCarrito().forEach(function (linea) {
        const producto = productoDeLinea(linea);
        if (producto && ids.indexOf(producto.id) === -1) {
          ids.push(producto.id);
        }
      });

      return Promise.all(ids.map(function (id) {
        return ZonaApi.pedir('/api/productos/' + id + '/tallas').then(function (filas) {
          catalogo.inventario[id] = filas.map(function (fila) {
            const talla = tallas.find(function (t) { return t.id === fila.id.tallaId; });
            return {
              tallaId: fila.id.tallaId,
              nombre: talla ? talla.nombre : String(fila.id.tallaId),
              orden: talla ? talla.orden : 0,
              stock: fila.stock
            };
          }).sort(function (a, b) { return a.orden - b.orden; });
        });
      }));
    })
    .then(function () {
      dibujarCarrito();
      return catalogo;
    })
    .catch(function (error) {
      catalogoCargando = null; // se vuelve a intentar al confirmar la compra
      throw error;
    });
  return catalogoCargando;
}

// Convierte el carrito en el pedido que espera el backend y revisa el stock antes de enviarlo
function armarPedido(carrito) {
  const cantidades = {};
  const errores = [];

  carrito.forEach(function (linea) {
    const producto = productoDeLinea(linea);
    if (!producto) {
      errores.push('"' + linea.nombre + '" ya no está en el catálogo. Quítalo del carrito.');
      return;
    }
    const inventario = catalogo.inventario[producto.id] || [];
    // las gorras no eligen talla: usan la única que tienen (talla Única)
    let partes;
    if (esGorra(linea)) {
      partes = [{ talla: inventario[0], nombre: '', cantidad: linea.cantidad }];
    } else {
      const elegidas = linea.modo === 'varias' ? linea.tallas : {};
      if (linea.modo !== 'varias') {
        elegidas[linea.talla] = linea.cantidad;
      }
      partes = Object.keys(elegidas).map(function (nombre) {
        return {
          talla: inventario.find(function (t) { return t.nombre === nombre; }),
          nombre: nombre,
          cantidad: elegidas[nombre]
        };
      });
    }
    const asignadas = partes.reduce(function (suma, parte) { return suma + parte.cantidad; }, 0);
    if (asignadas !== linea.cantidad) {
      errores.push('Revisa las tallas de "' + linea.nombre + '": pediste ' + linea.cantidad + ' y elegiste ' + asignadas + '.');
      return;
    }
    partes.forEach(function (parte) {
      if (!parte.talla) {
        errores.push('"' + linea.nombre + '" no tiene la talla ' + (parte.nombre || 'elegida') + '.');
        return;
      }
      const llave = producto.id + '-' + parte.talla.tallaId;
      if (!cantidades[llave]) {
        cantidades[llave] = {
          productoId: producto.id, tallaId: parte.talla.tallaId, cantidad: 0,
          precio: producto.precio, nombre: producto.nombre, talla: parte.talla
        };
      }
      cantidades[llave].cantidad += parte.cantidad;
    });
  });

  const detalles = Object.keys(cantidades).map(function (llave) { return cantidades[llave]; });
  detalles.forEach(function (d) {
    if (d.cantidad > d.talla.stock) {
      errores.push(d.talla.stock === 0
        ? '"' + d.nombre + '" se agotó en talla ' + d.talla.nombre + '.'
        : 'Solo quedan ' + d.talla.stock + ' de "' + d.nombre + '" en talla ' + d.talla.nombre + '.');
    }
  });

  return {
    errores: errores,
    detalles: detalles.map(function (d) {
      // el backend toma el precio de la base; se manda por compatibilidad con la versión anterior
      return { productoId: d.productoId, tallaId: d.tallaId, cantidad: d.cantidad, precioUnitario: d.precio };
    })
  };
}

// ---------- eventos ----------

document.addEventListener('click', function (evento) {
  // botones de agregar (catálogo y tarjetas del index)
  const botonAgregar = evento.target.closest('.btn-agregar, .product-card .btn-f1, .new-card .btn-f1-dark');
  if (botonAgregar) {
    const tarjeta = botonAgregar.closest('.tarjeta-producto, .producto, .product-card, .new-card');
    if (tarjeta) {
      agregarAlCarrito(leerProducto(tarjeta));
    }
    return;
  }

  // botones del carrito (más, menos, eliminar)
  const boton = evento.target.closest('[data-accion]');
  if (!boton) {
    return;
  }
  const id = boton.dataset.id;

  if (boton.dataset.accion === 'eliminar') {
    eliminarDelCarrito(id);
  } else if (boton.dataset.accion === 'mas') {
    aumentarCantidad(id);      // viene de cantidad.js
  } else if (boton.dataset.accion === 'menos') {
    disminuirCantidad(id);     // viene de cantidad.js
  }
});

document.addEventListener('change', function (evento) {
  if (evento.target.classList.contains('input-cantidad')) {
    actualizarCantidadManual(evento.target.dataset.id, evento.target.value); // viene de cantidad.js
  } else if (evento.target.classList.contains('select-talla')) {
    cambiarTalla(evento.target.dataset.id, evento.target.value);
  } else if (evento.target.classList.contains('input-modo')) {
    cambiarModo(evento.target.dataset.id, evento.target.value);
  } else if (evento.target.classList.contains('input-reparto')) {
    repartirTalla(evento.target);
  }
});

// el reparto se guarda mientras escriben, sin esperar a que salgan de la casilla
document.addEventListener('input', function (evento) {
  if (evento.target.classList.contains('input-reparto')) {
    repartirTalla(evento.target);
  }
});

document.addEventListener('DOMContentLoaded', function () {
  const botonVaciar = document.getElementById('btn-vaciar');
  const botonFinalizar = document.getElementById('btn-finalizar');
  const formularioPago = document.getElementById('formulario-pago');
  const botonConfirmarPedido = document.getElementById('btn-confirmar-pedido');
  const ayudaMetodoPago = document.getElementById('ayuda-metodo-pago');
  const instruccionesPago = {
    tarjeta: 'Tarjeta débito o crédito seleccionada.',
    nequi: 'Nequi seleccionado.',
    efecty: 'Efecty seleccionado.',
    pse: 'PSE seleccionado.'
  };

  if (botonVaciar) {
    botonVaciar.addEventListener('click', vaciarCarrito);
  }

  if (botonFinalizar) {
    botonFinalizar.addEventListener('click', function () {
      const problemas = problemasDeTallas(obtenerCarrito());
      if (problemas.length > 0) {
        mostrarAlerta('warning', problemas[0]);
        const pendiente = document.querySelector('.select-talla.is-invalid, .reparto-estado:not(.completo)');
        if (pendiente) {
          pendiente.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
        return;
      }
      if (requiereInicioSesion()) {
        return;
      }
      abrirPasarelaPago();
    });
  }

  const botonVolverCarrito = document.getElementById('btn-volver-carrito');
  if (formularioPago && botonVolverCarrito) {
    botonVolverCarrito.addEventListener('click', volverAlCarrito);

    formularioPago.addEventListener('change', function (evento) {
      if (evento.target.name !== 'metodo-pago') {
        return;
      }
      botonConfirmarPedido.disabled = false;
      ayudaMetodoPago.textContent = instruccionesPago[evento.target.value];
    });

    formularioPago.addEventListener('submit', function (evento) {
      evento.preventDefault();
      const metodoSeleccionado = formularioPago.querySelector('input[name="metodo-pago"]:checked');
      const campoCiudad = document.getElementById('ciudad-envio');
      const ciudad = campoCiudad.value.trim();
      const carrito = obtenerCarrito();
      if (carrito.length === 0) {
        return;
      }
      campoCiudad.classList.toggle('is-invalid', ciudad === '');
      if (ciudad === '') {
        campoCiudad.focus();
        return;
      }
      const problemas = problemasDeTallas(carrito);
      if (problemas.length > 0) {
        mostrarAlerta('warning', problemas[0]);
        return;
      }
      if (!metodoSeleccionado) {
        mostrarAlerta('warning', 'Selecciona un método de pago.');
        return;
      }

      const nombreMetodo = metodoSeleccionado.parentElement.querySelector('strong').textContent;
      const textoBoton = botonConfirmarPedido.textContent;
      botonConfirmarPedido.disabled = true;
      botonConfirmarPedido.textContent = 'Registrando pedido...';

      cargarCatalogo()
        .then(function () {
          const pedido = armarPedido(carrito);
          if (pedido.errores.length > 0) {
            throw new Error(pedido.errores.join(' '));
          }
          return ZonaApi.pedir('/api/pedidos', {
            method: 'POST',
            // el usuario real sale del token; usuarioId se manda por compatibilidad con la versión anterior
            body: JSON.stringify({ usuarioId: ZonaApi.usuarioActivo().id, ciudad: ciudad, detalles: pedido.detalles })
          });
        })
        .then(function (pedidoGuardado) {
          guardarCarrito([]);
          formularioPago.reset();
          ayudaMetodoPago.textContent = 'Selecciona un método de pago para continuar.';
          document.getElementById('pasarela-pago').classList.add('d-none');

          const confirmado = document.getElementById('pedido-confirmado');
          document.getElementById('numero-pedido').textContent = '#' + pedidoGuardado.id;
          document.getElementById('detalle-pedido-confirmado').textContent =
            'Total: ' + formatearPrecio(Number(pedidoGuardado.total)) + ' · Pago: ' + nombreMetodo +
            ' · Envío a ' + pedidoGuardado.ciudad + '.';
          confirmado.classList.remove('d-none');
          actualizarVista();
          confirmado.scrollIntoView({ behavior: 'smooth', block: 'center' });
        })
        .catch(function (error) {
          mostrarAlerta('danger', error.message);
          // el inventario pudo cambiar: se vuelve a leer para mostrar las tallas al día
          catalogoCargando = null;
          cargarCatalogo().catch(function () {});
          botonConfirmarPedido.disabled = false;
        })
        .finally(function () {
          botonConfirmarPedido.textContent = textoBoton;
        });
    });

    document.getElementById('ciudad-envio').addEventListener('input', function (evento) {
      evento.target.classList.remove('is-invalid');
    });
  }

  actualizarVista();
  revisarTarjetasInicio();

  // En la página del carrito se traen las tallas y el stock reales
  if (document.getElementById('lista-carrito') && obtenerCarrito().length > 0) {
    cargarCatalogo().catch(function (error) {
      console.error('No se pudo leer el inventario:', error);
    });
  }

});

// si abren el carrito en otra pestaña, se mantiene sincronizado
window.addEventListener('storage', function (evento) {
  actualizarVista();
});

document.addEventListener('click', function (evento) {
  document.querySelectorAll('.usuario-menu').forEach(function (item) {
    if (!item.contains(evento.target)) {
      item.querySelector('.usuario-menu-desplegable').classList.remove('abierto');
      item.querySelector('.usuario-menu-boton').setAttribute('aria-expanded', 'false');
    }
  });
});
