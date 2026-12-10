// comun.js
// Lo que comparten las páginas del administrador: traer pedidos y darles formato.
// Necesita api.js cargado antes.
const AdminDatos = (function () {
  const ESTADOS = {
    pendiente: { texto: 'Pendiente', clase: 'text-bg-warning' },
    enviado: { texto: 'Enviado', clase: 'text-bg-info' },
    entregado: { texto: 'Entregado', clase: 'text-bg-success' },
    cancelado: { texto: 'Cancelado', clase: 'text-bg-secondary' }
  };

  function formatearPrecio(valor) {
    return '$' + Math.round(Number(valor) || 0).toLocaleString('es-CO');
  }

  function formatearFecha(fechaIso) {
    const fecha = new Date(fechaIso);
    if (isNaN(fecha)) {
      return '';
    }
    return fecha.toLocaleDateString('es-CO', { day: '2-digit', month: 'short', year: 'numeric' }) + ' ' +
      fecha.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' });
  }

  function crearBadgeEstado(estado) {
    const datos = ESTADOS[estado] || { texto: estado, clase: 'text-bg-light' };
    const badge = document.createElement('span');
    badge.className = 'badge ' + datos.clase;
    badge.textContent = datos.texto;
    return badge;
  }

  // Trae los pedidos con nombre de cliente, producto y talla.
  // Si el backend todavía no manda esos nombres, se buscan aparte para que la tabla no quede con números.
  function cargarPedidos() {
    return Promise.all([
      ZonaApi.pedir('/api/pedidos'),
      ZonaApi.pedir('/api/productos').catch(function () { return []; }),
      ZonaApi.pedir('/api/tallas').catch(function () { return []; })
    ]).then(function (respuestas) {
      const pedidos = respuestas[0];
      const productos = respuestas[1];
      const tallas = respuestas[2];
      const faltanClientes = pedidos.some(function (p) { return !p.cliente; });
      const usuarios = faltanClientes ? ZonaApi.pedir('/usuarios').catch(function () { return []; }) : Promise.resolve([]);

      return usuarios.then(function (listaUsuarios) {
        return pedidos.map(function (pedido) {
          const usuario = listaUsuarios.find(function (u) { return u.id === pedido.usuarioId; });
          const cliente = pedido.cliente || (usuario
            ? { nombre: usuario.nombre, correo: usuario.correo, telefono: usuario.telefono, direccion: usuario.direccion }
            : { nombre: 'Usuario #' + pedido.usuarioId, correo: '', telefono: '', direccion: '' });

          const detalles = (pedido.detalles || []).map(function (d) {
            const producto = productos.find(function (p) { return p.id === d.productoId; });
            const talla = tallas.find(function (t) { return t.id === d.tallaId; });
            return Object.assign({}, d, {
              producto: d.producto || (producto ? producto.nombre : 'Producto #' + d.productoId),
              talla: d.talla || (talla ? talla.nombre : '')
            });
          });

          return Object.assign({}, pedido, {
            cliente: cliente,
            detalles: detalles,
            unidades: detalles.reduce(function (suma, d) { return suma + d.cantidad; }, 0)
          });
        }).sort(function (a, b) { return new Date(b.creadoEn) - new Date(a.creadoEn); });
      });
    });
  }

  return {
    ESTADOS: ESTADOS,
    formatearPrecio: formatearPrecio,
    formatearFecha: formatearFecha,
    crearBadgeEstado: crearBadgeEstado,
    cargarPedidos: cargarPedidos
  };
})();
