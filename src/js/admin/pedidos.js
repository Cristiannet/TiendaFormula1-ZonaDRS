// pedidos.js (admin)
// Lista los pedidos guardados en la base, los filtra y cambia su estado con PUT /api/pedidos/{id}/estado
(function () {
  const lista = document.getElementById('lista-pedidos');
  const mensaje = document.getElementById('estado-pedidos');
  const contador = document.getElementById('contador-pedidos');
  const buscador = document.getElementById('buscar');
  const filtroEstado = document.getElementById('filtroEstado');
  const formFiltros = document.getElementById('form-filtros-pedidos');
  const botonRecargar = document.getElementById('btn-recargar');

  const modal = document.getElementById('modalEditarPedido');
  const titulo = document.getElementById('tituloEditarPedido');
  const formEditar = document.getElementById('formEditarPedido');
  const selectEstado = document.getElementById('estadoPedido');
  const errorEditar = document.getElementById('errorEditarPedido');
  const botonGuardar = document.getElementById('btnGuardarPedido');

  let pedidos = [];
  let pedidoEditando = null;

  function textoComparable(texto) {
    return String(texto || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  }

  function celda(etiqueta, contenido, clase) {
    const td = document.createElement('td');
    td.dataset.label = etiqueta;
    if (clase) {
      td.className = clase;
    }
    if (contenido instanceof Node) {
      td.appendChild(contenido);
    } else {
      td.textContent = contenido;
    }
    return td;
  }

  function bloqueTexto(principal, secundarios) {
    const div = document.createElement('div');
    const fuerte = document.createElement('strong');
    fuerte.className = 'd-block';
    fuerte.textContent = principal;
    div.appendChild(fuerte);
    secundarios.filter(Boolean).forEach(function (texto) {
      const small = document.createElement('small');
      small.className = 'd-block text-muted';
      small.textContent = texto;
      div.appendChild(small);
    });
    return div;
  }

  function listaProductos(detalles) {
    const ul = document.createElement('ul');
    ul.className = 'lista-productos-pedido';
    detalles.forEach(function (d) {
      const li = document.createElement('li');
      // las gorras tienen talla "Unica": no hace falta mostrarla
      const conTalla = d.talla && !/^[uú]nica$/i.test(d.talla);
      li.textContent = d.cantidad + ' × ' + d.producto + (conTalla ? ' (' + d.talla + ')' : '');
      ul.appendChild(li);
    });
    return ul;
  }

  function filtrados() {
    const termino = textoComparable(buscador.value.trim());
    const estado = filtroEstado.value;
    return pedidos.filter(function (p) {
      if (estado && p.estado !== estado) {
        return false;
      }
      if (!termino) {
        return true;
      }
      const texto = [
        p.id, p.cliente.nombre, p.cliente.correo, p.cliente.telefono, p.ciudad,
        p.detalles.map(function (d) { return d.producto; }).join(' ')
      ].join(' ');
      return textoComparable(texto).includes(termino.replace(/^#/, ''));
    });
  }

  function dibujar() {
    const visibles = filtrados();
    lista.replaceChildren();
    contador.textContent = visibles.length + (visibles.length === 1 ? ' resultado' : ' resultados');

    if (pedidos.length === 0) {
      mostrarMensaje('Todavía no hay pedidos. Cuando un cliente confirme una compra aparecerá aquí.');
      return;
    }
    if (visibles.length === 0) {
      mostrarMensaje('No hay pedidos con esa búsqueda.');
      return;
    }
    mensaje.hidden = true;

    visibles.forEach(function (p) {
      const fila = document.createElement('tr');
      const numero = document.createElement('th');
      numero.scope = 'row';
      numero.dataset.label = 'Pedido';
      numero.textContent = '#' + p.id;

      const boton = document.createElement('button');
      boton.type = 'button';
      boton.className = 'btn btn-sm btn-dark';
      boton.textContent = 'Editar';
      boton.dataset.id = p.id;
      if (p.estado === 'cancelado') {
        boton.disabled = true;
        boton.title = 'Un pedido cancelado no se puede modificar';
      }

      fila.append(
        numero,
        celda('Cliente', bloqueTexto(p.cliente.nombre, [p.cliente.correo, p.cliente.telefono])),
        celda('Envío', bloqueTexto(p.ciudad, [p.cliente.direccion])),
        celda('Productos', listaProductos(p.detalles)),
        celda('Total', AdminDatos.formatearPrecio(p.total), 'fw-semibold text-nowrap'),
        celda('Estado', AdminDatos.crearBadgeEstado(p.estado)),
        celda('Fecha', AdminDatos.formatearFecha(p.creadoEn), 'text-nowrap'),
        celda('Acciones', boton, 'text-end')
      );
      lista.appendChild(fila);
    });
  }

  function mostrarMensaje(texto, esError) {
    mensaje.hidden = false;
    mensaje.textContent = texto;
    mensaje.classList.toggle('text-danger', Boolean(esError));
    mensaje.classList.toggle('text-muted', !esError);
  }

  function cargar() {
    mostrarMensaje('Cargando pedidos...');
    botonRecargar.disabled = true;
    AdminDatos.cargarPedidos()
      .then(function (datos) {
        pedidos = datos;
        dibujar();
      })
      .catch(function (error) {
        lista.replaceChildren();
        contador.textContent = '0 resultados';
        mostrarMensaje('No se pudieron cargar los pedidos: ' + error.message, true);
      })
      .finally(function () {
        botonRecargar.disabled = false;
      });
  }

  // ---------- editar estado ----------

  lista.addEventListener('click', function (evento) {
    const boton = evento.target.closest('button[data-id]');
    if (!boton) {
      return;
    }
    pedidoEditando = pedidos.find(function (p) { return String(p.id) === boton.dataset.id; });
    if (!pedidoEditando) {
      return;
    }
    titulo.textContent = 'Editar pedido #' + pedidoEditando.id;
    selectEstado.value = pedidoEditando.estado;
    errorEditar.textContent = '';
    bootstrap.Modal.getOrCreateInstance(modal).show();
  });

  formEditar.addEventListener('submit', function (evento) {
    evento.preventDefault();
    if (!pedidoEditando) {
      return;
    }
    const nuevoEstado = selectEstado.value;
    if (nuevoEstado === pedidoEditando.estado) {
      bootstrap.Modal.getOrCreateInstance(modal).hide();
      return;
    }
    if (nuevoEstado === 'cancelado' &&
        !window.confirm('¿Cancelar el pedido #' + pedidoEditando.id + '? Las unidades vuelven al inventario.')) {
      return;
    }

    botonGuardar.disabled = true;
    errorEditar.textContent = '';
    ZonaApi.pedir('/api/pedidos/' + pedidoEditando.id + '/estado', {
      method: 'PUT',
      body: JSON.stringify({ estado: nuevoEstado })
    })
      .then(function (actualizado) {
        pedidoEditando.estado = actualizado ? actualizado.estado : nuevoEstado;
        bootstrap.Modal.getOrCreateInstance(modal).hide();
        dibujar();
      })
      .catch(function (error) {
        errorEditar.textContent = error.message;
      })
      .finally(function () {
        botonGuardar.disabled = false;
      });
  });

  // ---------- filtros ----------

  buscador.addEventListener('input', dibujar);
  filtroEstado.addEventListener('change', dibujar);
  formFiltros.addEventListener('submit', function (evento) {
    evento.preventDefault();
  });
  formFiltros.addEventListener('reset', function () {
    setTimeout(dibujar, 0);
  });
  botonRecargar.addEventListener('click', cargar);

  cargar();
})();
