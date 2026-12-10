// dashboard.js (admin)
// Calcula las métricas del panel con los pedidos y productos reales del backend
(function () {
  const STOCK_BAJO = 3;
  const DIA = 24 * 60 * 60 * 1000;

  function poner(id, texto) {
    const elemento = document.getElementById(id);
    if (elemento) {
      elemento.textContent = texto;
    }
  }

  // $1.250.000 -> "$1,3M" para que quepa en las tarjetas
  function precioCorto(valor) {
    if (valor >= 1000000) {
      return '$' + (valor / 1000000).toLocaleString('es-CO', { maximumFractionDigits: 1 }) + 'M';
    }
    if (valor >= 1000) {
      return '$' + Math.round(valor / 1000).toLocaleString('es-CO') + 'K';
    }
    return AdminDatos.formatearPrecio(valor);
  }

  function itemLista(texto, extra, claseExtra) {
    const li = document.createElement('li');
    li.append(document.createTextNode(texto + ' '));
    if (extra !== undefined) {
      const span = document.createElement('span');
      span.className = claseExtra || '';
      span.textContent = extra;
      li.appendChild(span);
    }
    return li;
  }

  function mostrarFecha() {
    poner('fechaHoy', new Date().toLocaleDateString('es-CO', { day: '2-digit', month: 'short', year: 'numeric' }));
  }

  function pintarMetricas(pedidos, productos) {
    const ahora = new Date();
    const validos = pedidos.filter(function (p) { return p.estado !== 'cancelado'; });
    const delMes = validos.filter(function (p) {
      const fecha = new Date(p.creadoEn);
      return fecha.getMonth() === ahora.getMonth() && fecha.getFullYear() === ahora.getFullYear();
    });
    const pendientes = pedidos.filter(function (p) { return p.estado === 'pendiente'; });
    const atrasados = pendientes.filter(function (p) { return ahora - new Date(p.creadoEn) > 3 * DIA; });
    const activos = productos.filter(function (p) { return p.estado === 'activo'; });

    poner('totalProductos', productos.length);
    poner('notaProductos', activos.length + ' activos en el catálogo');
    poner('totalPedidos', pedidos.length);
    poner('notaPedidos', delMes.length + ' este mes');
    poner('ventasMes', precioCorto(delMes.reduce(function (suma, p) { return suma + Number(p.total); }, 0)));
    poner('notaVentas', 'Sin contar pedidos cancelados');
    poner('pedidosPendientes', pendientes.length);
    poner('notaPendientes', atrasados.length + ' con más de 3 días');
  }

  // Seis barras: la última es la semana actual
  function pintarVentasSemanales(pedidos) {
    const contenedor = document.getElementById('barrasVentas');
    const hoy = new Date();
    hoy.setHours(23, 59, 59, 999);
    const semanas = [];
    for (let i = 5; i >= 0; i--) {
      const fin = new Date(hoy.getTime() - i * 7 * DIA);
      const inicio = new Date(fin.getTime() - 7 * DIA);
      const total = pedidos
        .filter(function (p) {
          const fecha = new Date(p.creadoEn);
          return p.estado !== 'cancelado' && fecha > inicio && fecha <= fin;
        })
        .reduce(function (suma, p) { return suma + Number(p.total); }, 0);
      semanas.push({ total: total, etiqueta: fin.toLocaleDateString('es-CO', { day: '2-digit', month: '2-digit' }) });
    }
    const maximo = Math.max.apply(null, semanas.map(function (s) { return s.total; })) || 1;

    contenedor.replaceChildren();
    semanas.forEach(function (semana, indice) {
      const barra = document.createElement('div');
      barra.className = 'barra' + (indice === semanas.length - 1 ? ' barra-actual' : '');
      // con 0 ventas se deja una rayita para que se note que la semana existe
      barra.style.setProperty('--v', semana.total === 0 ? 2 : Math.round(semana.total / maximo * 100));
      const valor = document.createElement('span');
      valor.textContent = precioCorto(semana.total);
      const etiqueta = document.createElement('small');
      etiqueta.textContent = semana.etiqueta;
      barra.append(valor, etiqueta);
      contenedor.appendChild(barra);
    });
  }

  function pintarEstados(pedidos) {
    const conteo = { entregado: 0, enviado: 0, pendiente: 0, cancelado: 0 };
    pedidos.forEach(function (p) {
      if (conteo[p.estado] !== undefined) {
        conteo[p.estado]++;
      }
    });
    const total = pedidos.length;
    poner('totalEstados', total + ' en total');
    Object.keys(conteo).forEach(function (estado) {
      const segmento = document.querySelector('#barraEstados .seg-' + estado);
      if (segmento) {
        segmento.style.setProperty('--v', total ? Math.round(conteo[estado] / total * 100) : 0);
      }
      const numero = document.querySelector('#listaEstados [data-estado="' + estado + '"]');
      if (numero) {
        numero.textContent = conteo[estado];
      }
    });
  }

  function pintarUltimos(pedidos) {
    const cuerpo = document.getElementById('ultimosPedidos');
    cuerpo.replaceChildren();
    if (pedidos.length === 0) {
      const fila = document.createElement('tr');
      fila.innerHTML = '<td colspan="5" class="text-muted">Todavía no hay pedidos.</td>';
      cuerpo.appendChild(fila);
      return;
    }
    pedidos.slice(0, 5).forEach(function (p) {
      const fila = document.createElement('tr');
      const numero = document.createElement('th');
      numero.scope = 'row';
      numero.textContent = p.id;
      const cliente = document.createElement('td');
      cliente.textContent = p.cliente.nombre;
      const producto = document.createElement('td');
      producto.className = 'd-none d-md-table-cell';
      producto.textContent = p.detalles.length === 0 ? '' :
        p.detalles[0].producto + (p.detalles.length > 1 ? ' y ' + (p.detalles.length - 1) + ' más' : '');
      const total = document.createElement('td');
      total.className = 'text-nowrap';
      total.textContent = AdminDatos.formatearPrecio(p.total);
      const estado = document.createElement('td');
      estado.appendChild(AdminDatos.crearBadgeEstado(p.estado));
      fila.append(numero, cliente, producto, total, estado);
      cuerpo.appendChild(fila);
    });
  }

  function pintarMasVendidos(pedidos) {
    const lista = document.getElementById('rankingVendidos');
    const unidades = {};
    pedidos.filter(function (p) { return p.estado !== 'cancelado'; }).forEach(function (p) {
      p.detalles.forEach(function (d) {
        unidades[d.producto] = (unidades[d.producto] || 0) + d.cantidad;
      });
    });
    const top = Object.keys(unidades)
      .map(function (nombre) { return { nombre: nombre, cantidad: unidades[nombre] }; })
      .sort(function (a, b) { return b.cantidad - a.cantidad; })
      .slice(0, 3);

    lista.replaceChildren();
    if (top.length === 0) {
      lista.appendChild(itemLista('Aún no hay ventas.'));
      return;
    }
    top.forEach(function (item, indice) {
      const li = document.createElement('li');
      const posicion = document.createElement('span');
      posicion.className = 'pos';
      posicion.textContent = 'P' + (indice + 1);
      const cantidad = document.createElement('strong');
      cantidad.textContent = item.cantidad;
      li.append(posicion, document.createTextNode(' ' + item.nombre + ' '), cantidad);
      lista.appendChild(li);
    });
  }

  // Revisa el inventario de cada producto y lista las tallas que están por agotarse
  function pintarStockBajo(productos) {
    const lista = document.getElementById('listaStockBajo');
    return Promise.all([
      ZonaApi.pedir('/api/tallas'),
      Promise.all(productos.map(function (p) {
        return ZonaApi.pedir('/api/productos/' + p.id + '/tallas')
          .then(function (filas) { return { producto: p, filas: filas }; })
          .catch(function () { return { producto: p, filas: [] }; });
      }))
    ]).then(function (respuestas) {
      const tallas = respuestas[0];
      const bajos = [];
      respuestas[1].forEach(function (item) {
        item.filas.forEach(function (fila) {
          if (fila.stock <= STOCK_BAJO) {
            const talla = tallas.find(function (t) { return t.id === fila.id.tallaId; });
            bajos.push({ nombre: item.producto.nombre, talla: talla ? talla.nombre : '', stock: fila.stock });
          }
        });
      });
      bajos.sort(function (a, b) { return a.stock - b.stock; });

      poner('contadorStockBajo', bajos.length);
      lista.replaceChildren();
      if (bajos.length === 0) {
        lista.appendChild(itemLista('Todo el inventario está por encima de ' + STOCK_BAJO + ' unidades.'));
        return;
      }
      bajos.slice(0, 5).forEach(function (b) {
        const texto = b.nombre + (b.talla && b.talla !== 'Unica' ? ' (talla ' + b.talla + ')' : '');
        lista.appendChild(itemLista(texto, b.stock === 0 ? 'Agotado' : b.stock + ' und.',
          'stock' + (b.stock <= 1 ? ' stock-critico' : '')));
      });
    });
  }

  function mostrarError(error) {
    const cuerpo = document.getElementById('ultimosPedidos');
    cuerpo.replaceChildren();
    const fila = document.createElement('tr');
    const td = document.createElement('td');
    td.colSpan = 5;
    td.className = 'text-danger';
    td.textContent = 'No se pudieron cargar los datos: ' + error.message;
    fila.appendChild(td);
    cuerpo.appendChild(fila);
  }

  mostrarFecha();
  Promise.all([AdminDatos.cargarPedidos(), ZonaApi.pedir('/api/productos')])
    .then(function (respuestas) {
      const pedidos = respuestas[0];
      const productos = respuestas[1];
      pintarMetricas(pedidos, productos);
      pintarVentasSemanales(pedidos);
      pintarEstados(pedidos);
      pintarUltimos(pedidos);
      pintarMasVendidos(pedidos);
      return pintarStockBajo(productos);
    })
    .catch(mostrarError);
})();
