// carrito.js
// Vista del carrito, agregar, eliminar y guardado en localStorage
// La lógica de sumar y restar cantidades (solo gorras) está en cantidad.js
// Las gorras se agrupan con contador; los demás productos se agregan uno por línea y cada línea elige su talla
const CLAVE_CARRITO = 'carritoZonaDRS';
const MAX_CANTIDAD = 10;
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

// Los carritos guardados antes de este cambio no tienen "linea":
// las gorras quedan igual y los demás productos se separan en una línea por unidad
function normalizarCarrito(carrito) {
  const resultado = [];
  carrito.forEach(function (item) {
    if (item.linea) {
      resultado.push(item);
      return;
    }
    if (esGorra(item)) {
      item.linea = item.id;
      resultado.push(item);
      return;
    }
    for (let i = 0; i < (item.cantidad || 1); i++) {
      resultado.push({
        linea: crearLinea(item.id),
        id: item.id,
        nombre: item.nombre,
        precio: item.precio,
        imagen: item.imagen,
        categoria: item.categoria || '',
        talla: item.talla || '',
        cantidad: 1
      });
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

function mostrarAlerta(tipo, mensaje, imagen) {
  let zona = document.getElementById('zona-alertas');
  if (!zona) {
    zona = document.createElement('div');
    zona.id = 'zona-alertas';
    document.body.appendChild(zona);
  }

  const alerta = document.createElement('div');
  alerta.className = 'alert alert-' + tipo + ' alert-dismissible fade show shadow-sm';
  alerta.setAttribute('role', 'alert');
  alerta.innerHTML = (imagen ? '<img class="aviso-imagen" src="' + escaparTexto(imagen) + '" alt="">' : '') +
    '<span>' + escaparTexto(mensaje) + '</span>' +
    '<button type="button" class="btn-close" data-bs-dismiss="alert" aria-label="Cerrar"></button>';
  zona.appendChild(alerta);

  // se quita sola a los 3 segundos (los errores duran un poco más para alcanzar a leerlos)
  setTimeout(function () {
    alerta.classList.remove('show');
    setTimeout(function () {
      alerta.remove();
    }, 200);
  }, tipo === 'danger' || tipo === 'warning' ? 5000 : 3000);
}

// ---------- agregar y eliminar ----------

function agregarAlCarrito(producto) {
  const carrito = obtenerCarrito();

  if (esGorra(producto)) {
    // las gorras se agrupan en una sola línea con contador
    const existente = carrito.find(function (item) {
      return item.id === producto.id;
    });

    if (existente) {
      if (existente.cantidad >= MAX_CANTIDAD) {
        mostrarAlerta('warning', 'Solo puedes llevar ' + MAX_CANTIDAD + ' unidades de este producto.');
        return;
      }
      existente.cantidad++;
    } else {
      carrito.push({
        linea: producto.id,
        id: producto.id,
        nombre: producto.nombre,
        precio: producto.precio,
        imagen: producto.imagen,
        categoria: producto.categoria,
        cantidad: 1
      });
    }
  } else {
    // camisetas y demás productos: cada clic agrega una línea nueva con su propia talla
    const lineasDelProducto = carrito.filter(function (item) {
      return item.id === producto.id;
    }).length;

    if (lineasDelProducto >= MAX_CANTIDAD) {
      mostrarAlerta('warning', 'Solo puedes llevar ' + MAX_CANTIDAD + ' unidades de este producto.');
      return;
    }

    carrito.push({
      linea: crearLinea(producto.id),
      id: producto.id,
      nombre: producto.nombre,
      precio: producto.precio,
      imagen: producto.imagen,
      categoria: producto.categoria,
      talla: '',
      cantidad: 1
    });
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

function cambiarTalla(linea, talla) {
  const carrito = obtenerCarrito();
  const producto = buscarLinea(carrito, linea);
  if (!producto || tallasParaLinea(producto).indexOf(talla) === -1) {
    return;
  }
  producto.talla = talla;
  guardarCarrito(carrito);
  actualizarVista();
}

function lineasSinTalla(carrito) {
  return carrito.filter(function (item) {
    return !esGorra(item) && tallasParaLinea(item).indexOf(item.talla) === -1;
  }).length;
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

  return {
    id: datosProducto.dataset.id || crearId(nombre),
    nombre: nombre,
    precio: precio,
    imagen: imagen ? imagen.src : '',
    categoria: categoria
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
    let detalle;
    if (esGorra(producto)) {
      detalle = '<small>' + producto.cantidad + ' x ' + formatearPrecio(producto.precio) + '</small>' +
        '<div class="mini-cantidad">' +
          '<button type="button" data-accion="menos" data-id="' + producto.linea + '" aria-label="Disminuir cantidad">&minus;</button>' +
          '<span>' + producto.cantidad + '</span>' +
          '<button type="button" data-accion="mas" data-id="' + producto.linea + '" aria-label="Aumentar cantidad">+</button>' +
        '</div>';
    } else {
      detalle = '<small>' + formatearPrecio(producto.precio) + ' · Talla: ' +
        (producto.talla ? producto.talla : 'sin elegir') + '</small>';
    }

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
    let control;
    if (esGorra(producto)) {
      control = '<div class="input-group input-group-sm controles-cantidad">' +
          '<button type="button" class="btn btn-outline-dark" data-accion="menos" data-id="' + producto.linea + '" aria-label="Disminuir cantidad">&minus;</button>' +
          '<input type="number" class="form-control text-center input-cantidad" value="' + producto.cantidad + '" min="1" max="' + MAX_CANTIDAD + '" data-id="' + producto.linea + '" aria-label="Cantidad">' +
          '<button type="button" class="btn btn-outline-dark" data-accion="mas" data-id="' + producto.linea + '" aria-label="Aumentar cantidad">+</button>' +
        '</div>';
    } else {
      const tallas = tallasParaLinea(producto);
      // si la talla guardada ya no tiene stock, se pide elegir otra
      const tallaValida = tallas.indexOf(producto.talla) !== -1 ? producto.talla : '';
      let opciones = '<option value="" disabled' + (tallaValida ? '' : ' selected') + '>' +
        (tallas.length === 0 ? 'Agotado' : 'Elige talla') + '</option>';
      tallas.forEach(function (talla) {
        opciones += '<option value="' + talla + '"' + (tallaValida === talla ? ' selected' : '') + '>' + talla + '</option>';
      });
      control = '<label class="form-label small mb-1" for="talla-' + producto.linea + '">Talla</label>' +
        '<select class="form-select form-select-sm select-talla' + (tallaValida ? '' : ' is-invalid') + '" id="talla-' + producto.linea + '" data-id="' + producto.linea + '">' +
          opciones +
        '</select>';
    }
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
        '</div>' +
      '</div>' +
    '</article>';
  });
  lista.innerHTML = html;

  document.getElementById('resumen-unidades').textContent = contarUnidades(carrito);
  document.getElementById('resumen-total').textContent = formatearPrecio(calcularTotal(carrito));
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

function tallasParaLinea(linea) {
  const inventario = inventarioDeLinea(linea);
  if (!inventario) {
    return TALLAS_POR_DEFECTO;
  }
  return inventario.filter(function (t) { return t.stock > 0; }).map(function (t) { return t.nombre; });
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
    const talla = esGorra(linea) ? inventario[0] : inventario.find(function (t) { return t.nombre === linea.talla; });
    if (!talla) {
      errores.push('"' + linea.nombre + '" no tiene la talla ' + (linea.talla || 'elegida') + '.');
      return;
    }
    const llave = producto.id + '-' + talla.tallaId;
    if (!cantidades[llave]) {
      cantidades[llave] = {
        productoId: producto.id, tallaId: talla.tallaId, cantidad: 0,
        precio: producto.precio, nombre: producto.nombre, talla: talla
      };
    }
    cantidades[llave].cantidad += linea.cantidad;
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
      if (lineasSinTalla(obtenerCarrito()) > 0) {
        mostrarAlerta('warning', 'Elige la talla de cada producto antes de finalizar la compra.');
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
