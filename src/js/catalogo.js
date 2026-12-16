
(function () {
  const POR_PAGINA = 8;

  const lista = document.getElementById('listaProductos');
  const form = document.getElementById('formFiltros');
  const busqueda = document.getElementById('busqueda');
  const selectOrden = document.getElementById('ordenar');
  const contador = document.getElementById('contador');
  const paginacion = document.getElementById('paginacion');
  const sinResultados = document.getElementById('sinResultados');
  // Igual que api.js: con localStorage 'zonaDrsApi' se puede probar contra el backend local
  const API_URL = localStorage.getItem('zonaDrsApi') || 'https://backend-tiendaformula1.onrender.com';

  let paginaActual = 1;

  function textoNormalizado(texto) {
    return String(texto || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLocaleLowerCase();
  }

  function slugCategoria(categoria) {
    const texto = textoNormalizado(categoria);
    if (texto.includes('camiseta') || texto.includes('polo')) return 'camisetas';
    if (texto.includes('gorra')) return 'gorras';
    if (texto.includes('chaqueta')) return 'chaquetas';
    if (texto.includes('coleccion')) return 'coleccionables';
    if (texto.includes('accesorio')) return 'accesorios';
    return texto.trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'otros';
  }

  function equipoProducto(producto) {
    const texto = textoNormalizado(producto.nombre + ' ' + producto.categoria);
    if (texto.includes('red bull')) return 'red-bull-racing';
    const equipos = ['ferrari', 'mclaren', 'mercedes', 'cadillac', 'williams'];
    return equipos.find(function (equipo) { return texto.includes(equipo); }) || '';
  }

  function agregarCategoriaFiltro(producto) {
    const categoria = String(producto.categoria || 'Otros');
    const valor = slugCategoria(categoria);
    const fieldset = document.getElementById('filtrosCategorias');
    const existe = Array.from(fieldset.querySelectorAll('input[name="categoria"]'))
      .some(function (input) { return input.value === valor; });
    if (existe) return;

    const contenedor = document.createElement('div');
    const input = document.createElement('input');
    const label = document.createElement('label');
    contenedor.className = 'form-check';
    contenedor.dataset.categoriaAdmin = 'true';
    input.className = 'form-check-input';
    input.type = 'checkbox';
    input.name = 'categoria';
    input.value = valor;
    input.id = 'cat-admin-' + valor;
    label.className = 'form-check-label';
    label.htmlFor = input.id;
    label.textContent = categoria;
    contenedor.append(input, label);
    fieldset.append(contenedor);
  }

  function crearCardAdmin(producto) {
    const contenedor = document.createElement('div');
    const articulo = document.createElement('article');
    const areaImagen = document.createElement('div');
    const imagen = document.createElement('img');
    const cuerpo = document.createElement('div');
    const categoria = document.createElement('small');
    const nombre = document.createElement('h2');
    const precio = document.createElement('p');
    const boton = document.createElement('button');
    const etiquetaTexto = String(producto.etiqueta || '').trim();
    // sin unidades en ninguna talla: se muestra pero no se puede agregar
    const agotado = producto.stock !== undefined && Number(producto.stock) <= 0;

    contenedor.className = 'col producto';
    contenedor.dataset.nombre = producto.nombre;
    contenedor.dataset.codigo = producto.codigo;
    contenedor.dataset.categoria = slugCategoria(producto.categoria);
    contenedor.dataset.equipo = equipoProducto(producto);
    contenedor.dataset.precio = String(Number(producto.precio) || 0);
    contenedor.dataset.stock = String(Number(producto.stock) || 0);
    contenedor.dataset.etiqueta = etiquetaTexto;
    contenedor.dataset.estado = String(producto.estado || '').toLocaleLowerCase();
    contenedor.dataset.vendidos = '0';
    contenedor.dataset.creado = String(Number(producto.createdAt) || Number(String(producto.id).split('-')[0]) || 0);
    contenedor.dataset.origen = 'admin';
    contenedor.dataset.agotado = String(agotado);
    articulo.className = 'card producto-card h-100' + (agotado ? ' producto-agotado' : '');
    areaImagen.className = 'producto-img position-relative';

    if (etiquetaTexto) {
      const etiqueta = document.createElement('span');
      etiqueta.className = 'badge etiqueta position-absolute top-0 start-0 m-2';
      etiqueta.textContent = etiquetaTexto;
      areaImagen.append(etiqueta);
    }

    if (agotado) {
      const sello = document.createElement('span');
      sello.className = 'sello-agotado';
      sello.textContent = 'Agotado';
      areaImagen.append(sello);
    }

    imagen.className = 'card-img-top';
    imagen.alt = producto.nombre;
    imagen.loading = 'lazy';
    imagen.src = producto.imagen || 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="600" height="450" viewBox="0 0 600 450"%3E%3Crect width="600" height="450" fill="%23D9D9D9"/%3E%3C/svg%3E';
    areaImagen.append(imagen);
    if (producto.totalImagenes > 1) {
      // con varias fotos, la imagen abre la galería
      const verFotos = document.createElement('button');
      verFotos.type = 'button';
      verFotos.className = 'btn-ver-fotos';
      verFotos.dataset.productoId = producto.id;
      verFotos.textContent = producto.totalImagenes + ' fotos';
      verFotos.setAttribute('aria-label', 'Ver las ' + producto.totalImagenes + ' fotos de ' + producto.nombre);
      imagen.classList.add('con-galeria');
      imagen.dataset.productoId = producto.id;
      areaImagen.append(verFotos);
    }
    cuerpo.className = 'card-body d-flex flex-column';
    categoria.className = 'producto-categoria text-uppercase';
    categoria.textContent = producto.categoria || 'Otros';
    nombre.className = 'producto-nombre h6';
    nombre.textContent = producto.nombre;
    precio.className = 'producto-precio mb-3';
    precio.textContent = '$ ' + new Intl.NumberFormat('es-CO').format(Number(producto.precio) || 0);
    boton.type = 'button';
    boton.className = 'btn btn-agregar mt-auto w-100';
    boton.textContent = agotado ? 'Agotado' : 'Agregar al carrito';
    boton.disabled = agotado;
    cuerpo.append(categoria, nombre, precio, boton);
    articulo.append(areaImagen, cuerpo);
    contenedor.append(articulo);
    return contenedor;
  }

  // Trae los productos del backend y los pinta con la misma card del administrador
  function mostrarProductosApi() {
    fetch(API_URL + '/api/productos')
      .then(function (respuesta) {
        if (!respuesta.ok) throw new Error('HTTP ' + respuesta.status);
        return respuesta.json();
      })
      .then(function (productos) {
        productos.forEach(function (producto) {
          agregarCategoriaFiltro(producto);
          const card = crearCardAdmin(Object.assign({}, producto, {
            codigo: String(producto.id),
            createdAt: Date.parse(producto.creadoEn),
            // En la base la ruta va desde la raíz (assets/...); esta página está dos carpetas más abajo
            // las fotos subidas desde el admin vienen completas (data: o https:) y no llevan prefijo
            imagen: !producto.imagen ? '' : /^(data:|https?:|blob:)/.test(producto.imagen) ? producto.imagen : '../../' + producto.imagen
          }));
          card.dataset.origen = 'api';
          // id de la base: el carrito lo usa para armar el pedido
          card.dataset.id = String(producto.id);
          // "Red Bull Racing" -> "red-bull-racing", igual que los value del filtro de equipos
          card.dataset.equipo = textoNormalizado(producto.equipo).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
          card.dataset.equipoId = String(producto.equipoId || '');
          lista.prepend(card);
        });
        mostrar();
      })
      .catch(function (error) {
        console.error('No se pudieron cargar los productos del backend:', error);
      });
  }

  // ---------- galería de fotos ----------

  function rutaFoto(foto) {
    return /^(data:|https?:|blob:)/.test(foto) ? foto : '../../' + foto;
  }

  function modalGaleria() {
    let modal = document.getElementById('modalGaleria');
    if (modal) {
      return modal;
    }
    modal = document.createElement('div');
    modal.className = 'modal fade';
    modal.id = 'modalGaleria';
    modal.tabIndex = -1;
    modal.setAttribute('aria-labelledby', 'tituloGaleria');
    modal.setAttribute('aria-hidden', 'true');
    modal.innerHTML =
      '<div class="modal-dialog modal-dialog-centered modal-lg">' +
        '<div class="modal-content">' +
          '<div class="modal-header">' +
            '<h2 class="modal-title h6" id="tituloGaleria"></h2>' +
            '<button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Cerrar"></button>' +
          '</div>' +
          '<div class="modal-body p-0">' +
            '<div id="carruselGaleria" class="carousel slide">' +
              '<div class="carousel-indicators"></div>' +
              '<div class="carousel-inner"></div>' +
              '<button class="carousel-control-prev" type="button" data-bs-target="#carruselGaleria" data-bs-slide="prev">' +
                '<span class="carousel-control-prev-icon" aria-hidden="true"></span><span class="visually-hidden">Anterior</span>' +
              '</button>' +
              '<button class="carousel-control-next" type="button" data-bs-target="#carruselGaleria" data-bs-slide="next">' +
                '<span class="carousel-control-next-icon" aria-hidden="true"></span><span class="visually-hidden">Siguiente</span>' +
              '</button>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>';
    document.body.append(modal);
    return modal;
  }

  function abrirGaleria(productoId) {
    const tarjeta = lista.querySelector('.producto[data-id="' + productoId + '"]');
    const modal = modalGaleria();
    const interior = modal.querySelector('.carousel-inner');
    const indicadores = modal.querySelector('.carousel-indicators');
    modal.querySelector('.modal-title').textContent = tarjeta ? tarjeta.dataset.nombre : 'Fotos del producto';
    interior.innerHTML = '<div class="carousel-item active"><p class="galeria-cargando">Cargando fotos...</p></div>';
    indicadores.replaceChildren();
    bootstrap.Modal.getOrCreateInstance(modal).show();

    fetch(API_URL + '/api/productos/' + productoId + '/imagenes')
      .then(function (respuesta) {
        if (!respuesta.ok) throw new Error('HTTP ' + respuesta.status);
        return respuesta.json();
      })
      .then(function (fotos) {
        interior.replaceChildren();
        fotos.forEach(function (foto, indice) {
          const item = document.createElement('div');
          const imagen = document.createElement('img');
          item.className = 'carousel-item' + (indice === 0 ? ' active' : '');
          imagen.className = 'd-block w-100 galeria-foto';
          imagen.src = rutaFoto(foto);
          imagen.alt = 'Foto ' + (indice + 1) + ' de ' + fotos.length;
          item.append(imagen);
          interior.append(item);

          const punto = document.createElement('button');
          punto.type = 'button';
          punto.dataset.bsTarget = '#carruselGaleria';
          punto.dataset.bsSlideTo = indice;
          punto.setAttribute('aria-label', 'Foto ' + (indice + 1));
          if (indice === 0) {
            punto.className = 'active';
            punto.setAttribute('aria-current', 'true');
          }
          indicadores.append(punto);
        });
        bootstrap.Carousel.getOrCreateInstance(modal.querySelector('.carousel')).to(0);
      })
      .catch(function () {
        interior.innerHTML = '<div class="carousel-item active"><p class="galeria-cargando">No se pudieron cargar las fotos. Intenta de nuevo.</p></div>';
      });
  }

  lista.addEventListener('click', function (evento) {
    const origen = evento.target.closest('.btn-ver-fotos, img.con-galeria');
    if (origen) {
      abrirGaleria(origen.dataset.productoId);
    }
  });

  function obtenerProductos() {
    return Array.from(lista.querySelectorAll('.producto'));
  }

  function marcados(nombre) {
    return Array.from(form.querySelectorAll('input[name="' + nombre + '"]:checked'))
      .map(function (input) { return input.value; });
  }

  function filtrar() {
    const categorias = marcados('categoria');
    const equipos = marcados('equipo');
    const termino = textoNormalizado(busqueda.value.trim());
    const minValor = document.getElementById('precioMin').value;
    const maxValor = document.getElementById('precioMax').value;
    const min = minValor === '' ? 0 : Number(minValor);
    const max = maxValor === '' ? Infinity : Number(maxValor);

    return obtenerProductos().filter(function (p) {
      const d = p.dataset;
      const precio = Number(d.precio);
      // los inactivos solo se ven si están agotados (los que el admin apagó a mano no salen)
      return (d.estado === 'activo' || d.agotado === 'true') &&
        textoNormalizado(d.nombre).includes(termino) &&
        (categorias.length === 0 || categorias.includes(d.categoria)) &&
        (equipos.length === 0 || equipos.includes(d.equipo)) &&
        precio >= min && precio <= max;
    });
  }

  // Id del equipo favorito de quien inició sesión, o null si no hay sesión
  function equipoFavorito() {
    try {
      const usuario = JSON.parse(localStorage.getItem('usuarioActivo'));
      return usuario && usuario.equipoId ? String(usuario.equipoId) : null;
    } catch (error) {
      return null;
    }
  }

  function ordenar(productos) {
    const criterio = selectOrden.value;
    const favorito = equipoFavorito();
    const copia = productos.slice();
    copia.sort(function (a, b) {
      // Los agotados siempre al final
      const aAgotado = a.dataset.agotado === 'true' ? 1 : 0;
      const bAgotado = b.dataset.agotado === 'true' ? 1 : 0;
      if (aAgotado !== bAgotado) return aAgotado - bAgotado;
      // Primero los del equipo favorito; dentro de cada grupo manda el criterio elegido
      if (favorito) {
        const aFavorito = a.dataset.equipoId === favorito ? 0 : 1;
        const bFavorito = b.dataset.equipoId === favorito ? 0 : 1;
        if (aFavorito !== bFavorito) return aFavorito - bFavorito;
      }
      let diferencia;
      if (criterio === 'recientes') diferencia = Number(b.dataset.creado || 0) - Number(a.dataset.creado || 0);
      else if (criterio === 'menor') diferencia = Number(a.dataset.precio) - Number(b.dataset.precio);
      else if (criterio === 'mayor') diferencia = Number(b.dataset.precio) - Number(a.dataset.precio);
      else if (criterio === 'nombre') diferencia = a.dataset.nombre.localeCompare(b.dataset.nombre, 'es');
      else diferencia = Number(b.dataset.vendidos) - Number(a.dataset.vendidos); // más vendidos
      // Si empatan (varios productos se cargaron a la misma hora) se desempata por id; si no,
      // el orden cambiaba entre páginas y un producto salía repetido mientras otro no salía
      return diferencia || Number(b.dataset.id || 0) - Number(a.dataset.id || 0);
    });
    return copia;
  }

  function crearBoton(texto, pagina, deshabilitado, activo, etiqueta) {
    const li = document.createElement('li');
    li.className = 'page-item' + (deshabilitado ? ' disabled' : '') + (activo ? ' active' : '');
    const boton = document.createElement('button');
    boton.type = 'button';
    boton.className = 'page-link';
    boton.textContent = texto;
    if (etiqueta) boton.setAttribute('aria-label', etiqueta);
    if (activo) boton.setAttribute('aria-current', 'page');
    boton.addEventListener('click', function () {
      paginaActual = pagina;
      mostrar();
    });
    li.appendChild(boton);
    return li;
  }

  function dibujarPaginacion(totalPaginas) {
    paginacion.innerHTML = '';
    if (totalPaginas <= 1) return;

    paginacion.appendChild(crearBoton('‹', paginaActual - 1, paginaActual === 1, false, 'Anterior'));
    for (let i = 1; i <= totalPaginas; i++) {
      paginacion.appendChild(crearBoton(String(i), i, false, i === paginaActual, 'Página ' + i));
    }
    paginacion.appendChild(crearBoton('›', paginaActual + 1, paginaActual === totalPaginas, false, 'Siguiente'));
  }

  function mostrar() {
    const filtrados = ordenar(filtrar());
    const total = filtrados.length;
    const totalPaginas = Math.max(1, Math.ceil(total / POR_PAGINA));
    if (paginaActual > totalPaginas) paginaActual = totalPaginas;

    const inicio = (paginaActual - 1) * POR_PAGINA;
    const visibles = filtrados.slice(inicio, inicio + POR_PAGINA);

    obtenerProductos().forEach(function (p) { p.classList.add('d-none'); });
    visibles.forEach(function (p) {
      p.classList.remove('d-none');
      lista.appendChild(p); // reordena según el criterio elegido
    });

    contador.textContent = 'Mostrando ' + visibles.length + ' de ' + total + ' productos';
    sinResultados.classList.toggle('d-none', total !== 0);
    dibujarPaginacion(totalPaginas);
  }

  form.addEventListener('submit', function (evento) {
    evento.preventDefault();
    paginaActual = 1;
    mostrar();
  });

  form.addEventListener('reset', function () {
    busqueda.value = '';
    setTimeout(function () {
      paginaActual = 1;
      mostrar();
    }, 0);
  });

  selectOrden.addEventListener('change', function () {
    paginaActual = 1;
    mostrar();
  });

  busqueda.addEventListener('input', function () {
    paginaActual = 1;
    mostrar();
  });

  window.actualizarCatalogo = function () {
    paginaActual = 1;
    mostrar();
  };

  mostrarProductosApi();

  mostrar();
})();