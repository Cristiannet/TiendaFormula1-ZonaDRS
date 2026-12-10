// products.js (admin)
// CRUD de productos contra el backend: /api/productos y el stock de cada talla en /api/producto-tallas.
// Lo que se guarda aquí es lo mismo que ve el cliente en el catálogo.
const formulario = document.getElementById('form-producto');
const listaProductos = document.getElementById('lista-productos');
const estadoLista = document.getElementById('estado-lista');
const contadorProductos = document.getElementById('contador-productos');
const mensajeFormulario = document.getElementById('mensaje-formulario');
const entradaImagen = document.getElementById('imagen');
const vistaPrevia = document.getElementById('vista-previa');
const buscador = document.getElementById('buscador');
const botonGuardar = document.getElementById('btn-guardar');
const botonCancelar = document.getElementById('btn-cancelar');
const tituloFormulario = document.getElementById('titulo-formulario');
const camposStock = document.getElementById('campos-stock');
const selectorCategoria = document.getElementById('categoria');
const selectorEquipo = document.getElementById('equipo');

const IMAGEN_VACIA = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="50" height="50" viewBox="0 0 50 50"%3E%3Crect width="50" height="50" fill="%23eaeaea"/%3E%3C/svg%3E';
const LADO_MAXIMO_IMAGEN = 800;

let productos = [];
let tallas = [];
let inventario = {}; // productoId -> [{ tallaId, stock }]
let productoEditando = null;
let imagenNueva = null;

function mostrarMensaje(texto, esError = false) {
    mensajeFormulario.textContent = texto;
    mensajeFormulario.classList.toggle('mensaje-error', esError);
}

// Las imágenes del catálogo original están en assets/ (desde la raíz); las subidas aquí vienen completas
function rutaImagen(imagen) {
    if (!imagen) {
        return IMAGEN_VACIA;
    }
    return /^(data:|https?:|blob:)/.test(imagen) ? imagen : '../../' + imagen;
}

function crearCelda(texto, clase) {
    const celda = document.createElement('td');
    celda.textContent = texto;

    if (clase) {
        celda.className = clase;
    }

    return celda;
}

function stockTotal(productoId) {
    return (inventario[productoId] || []).reduce((suma, fila) => suma + fila.stock, 0);
}

function resumenStock(productoId) {
    return (inventario[productoId] || [])
        .map((fila) => {
            const talla = tallas.find((t) => t.id === fila.tallaId);
            return `${talla ? talla.nombre : fila.tallaId}: ${fila.stock}`;
        })
        .join(' · ');
}

function renderizarProductos() {
    const consulta = buscador.value.trim().toLocaleLowerCase();
    const filtrados = productos.filter((producto) =>
        `${producto.nombre} ${producto.categoria} ${producto.equipo || ''}`.toLocaleLowerCase().includes(consulta)
    );

    listaProductos.replaceChildren();
    contadorProductos.textContent = `${productos.length} PRODUCTOS REGISTRADOS`;
    estadoLista.hidden = filtrados.length > 0;
    estadoLista.textContent = productos.length === 0
        ? 'Todavía no hay productos. Agrega el primero con el formulario.'
        : 'No se encontraron productos con esa búsqueda.';

    filtrados.forEach((producto) => {
        const fila = document.createElement('tr');
        const celdaProducto = document.createElement('td');
        const imagen = document.createElement('img');
        const informacion = document.createElement('div');
        const nombre = document.createElement('span');
        const detalle = document.createElement('span');
        const celdaStock = document.createElement('td');
        const stock = document.createElement('span');
        const celdaAcciones = document.createElement('td');
        const botonEditar = document.createElement('button');
        const botonEliminar = document.createElement('button');
        const total = stockTotal(producto.id);

        celdaProducto.className = 'col-producto';
        imagen.className = 'img-producto';
        imagen.alt = producto.nombre;
        imagen.src = rutaImagen(producto.imagen);
        informacion.className = 'info-prod';
        nombre.className = 'nombre-prod';
        nombre.textContent = producto.nombre;
        detalle.className = 'sku-prod';
        detalle.textContent = `#${producto.id}${producto.equipo ? ' · ' + producto.equipo : ''}`;
        informacion.append(nombre, detalle);
        celdaProducto.append(imagen, informacion);
        fila.append(celdaProducto, crearCelda(producto.categoria, 'categoria-prod'));
        fila.append(crearCelda(new Intl.NumberFormat('es-CO').format(producto.precio) + ' COP', 'precio-prod'));

        stock.className = total <= 5 ? 'badge-stock stock-bajo' : 'badge-stock stock-ok';
        stock.textContent = total;
        stock.title = resumenStock(producto.id) || 'Sin tallas registradas';
        celdaStock.append(stock);
        fila.append(celdaStock, crearCelda(String(producto.estado).toUpperCase(), 'estado-prod'));

        celdaAcciones.className = 'acciones';
        botonEditar.type = 'button';
        botonEditar.className = 'btn-accion btn-editar';
        botonEditar.title = 'Editar';
        botonEditar.setAttribute('aria-label', `Editar ${producto.nombre}`);
        botonEditar.dataset.accion = 'editar';
        botonEditar.dataset.id = producto.id;
        botonEditar.textContent = '✏️';
        botonEliminar.type = 'button';
        botonEliminar.className = 'btn-accion btn-eliminar';
        botonEliminar.title = 'Eliminar';
        botonEliminar.setAttribute('aria-label', `Eliminar ${producto.nombre}`);
        botonEliminar.dataset.accion = 'eliminar';
        botonEliminar.dataset.id = producto.id;
        botonEliminar.textContent = '🗑️';
        celdaAcciones.append(botonEditar, botonEliminar);
        fila.append(celdaAcciones);
        listaProductos.append(fila);
    });
}

// ---------- datos del backend ----------

function llenarSelector(selector, opciones, textoVacio, requerido) {
    const valor = selector.value;
    selector.replaceChildren();
    const vacia = document.createElement('option');
    vacia.value = '';
    vacia.textContent = textoVacio;
    if (requerido) {
        vacia.disabled = true;
    }
    selector.append(vacia);
    opciones.forEach((opcion) => {
        const elemento = document.createElement('option');
        elemento.value = opcion.id;
        elemento.textContent = opcion.nombre;
        selector.append(elemento);
    });
    selector.value = valor;
    if (!selector.value) {
        selector.value = '';
    }
}

function dibujarCamposStock() {
    camposStock.replaceChildren();
    tallas.forEach((talla) => {
        const etiqueta = document.createElement('label');
        const entrada = document.createElement('input');
        etiqueta.textContent = talla.nombre;
        entrada.type = 'number';
        entrada.min = '0';
        entrada.step = '1';
        entrada.className = 'formulario';
        entrada.dataset.tallaId = talla.id;
        entrada.placeholder = '—';
        etiqueta.append(entrada);
        camposStock.append(etiqueta);
    });
}

async function cargarInventario(lista) {
    const filas = await Promise.all(lista.map((producto) =>
        ZonaApi.pedir(`/api/productos/${producto.id}/tallas`).catch(() => [])
    ));
    lista.forEach((producto, indice) => {
        inventario[producto.id] = filas[indice].map((fila) => ({ tallaId: fila.id.tallaId, stock: fila.stock }));
    });
}

async function cargarTodo() {
    estadoLista.hidden = false;
    estadoLista.textContent = 'Cargando productos...';
    try {
        const [listaProductosApi, categorias, equipos, listaTallas] = await Promise.all([
            ZonaApi.pedir('/api/productos'),
            ZonaApi.pedir('/api/categorias'),
            ZonaApi.pedir('/api/equipos'),
            ZonaApi.pedir('/api/tallas')
        ]);
        productos = listaProductosApi.sort((a, b) => b.id - a.id);
        tallas = listaTallas;
        llenarSelector(selectorCategoria, categorias, 'Selecciona una categoría', true);
        llenarSelector(selectorEquipo, equipos, 'Sin equipo', false);
        if (!camposStock.children.length) {
            dibujarCamposStock();
        }
        inventario = {};
        await cargarInventario(productos);
        renderizarProductos();
    } catch (error) {
        estadoLista.hidden = false;
        estadoLista.textContent = `No se pudieron cargar los productos: ${error.message}`;
    }
}

// ---------- imagen ----------

// Achica la foto a 800 px como máximo y la pasa a JPEG: así pesa poco y cabe en la base como texto
function prepararImagen(archivo) {
    return new Promise((resolve, reject) => {
        if (!archivo.type.startsWith('image/')) {
            reject(new Error('Selecciona un archivo de imagen válido.'));
            return;
        }
        if (archivo.size > 8 * 1024 * 1024) {
            reject(new Error('La imagen debe pesar menos de 8 MB.'));
            return;
        }

        const url = URL.createObjectURL(archivo);
        const imagen = new Image();
        imagen.addEventListener('load', () => {
            const escala = Math.min(1, LADO_MAXIMO_IMAGEN / Math.max(imagen.width, imagen.height));
            const lienzo = document.createElement('canvas');
            lienzo.width = Math.round(imagen.width * escala);
            lienzo.height = Math.round(imagen.height * escala);
            const contexto = lienzo.getContext('2d');
            contexto.fillStyle = '#ffffff'; // los PNG transparentes quedan con fondo blanco
            contexto.fillRect(0, 0, lienzo.width, lienzo.height);
            contexto.drawImage(imagen, 0, 0, lienzo.width, lienzo.height);
            URL.revokeObjectURL(url);
            resolve(lienzo.toDataURL('image/jpeg', 0.82));
        });
        imagen.addEventListener('error', () => {
            URL.revokeObjectURL(url);
            reject(new Error('No se pudo leer la imagen seleccionada.'));
        });
        imagen.src = url;
    });
}

// ---------- formulario ----------

function limpiarFormulario() {
    formulario.reset();
    productoEditando = null;
    imagenNueva = null;
    vistaPrevia.removeAttribute('src');
    vistaPrevia.hidden = true;
    camposStock.querySelectorAll('input').forEach((entrada) => { entrada.value = ''; });
    tituloFormulario.textContent = 'AÑADIR PRODUCTO';
    botonGuardar.innerHTML = 'GUARDAR PRODUCTO <span>&rarr;</span>';
    botonCancelar.hidden = true;
    mostrarMensaje('');
}

function leerStockFormulario() {
    return Array.from(camposStock.querySelectorAll('input')).map((entrada) => ({
        tallaId: Number(entrada.dataset.tallaId),
        valor: entrada.value.trim()
    }));
}

// Guarda el stock de cada talla. Una casilla vacía no crea la talla;
// si la talla ya existía se deja en 0 (no se borra porque puede tener pedidos)
async function guardarStock(productoId) {
    const anteriores = inventario[productoId] || [];
    const cambios = leerStockFormulario().filter(({ tallaId, valor }) => {
        const existia = anteriores.find((fila) => fila.tallaId === tallaId);
        if (valor === '') {
            return existia && existia.stock !== 0;
        }
        return !existia || existia.stock !== Number(valor);
    });

    await Promise.all(cambios.map(({ tallaId, valor }) => ZonaApi.pedir('/api/producto-tallas', {
        method: 'POST',
        body: JSON.stringify({ id: { productoId, tallaId }, stock: valor === '' ? 0 : Number(valor) })
    })));
}

formulario.addEventListener('submit', async (evento) => {
    evento.preventDefault();
    mostrarMensaje('');

    const datos = new FormData(formulario);
    const nombre = String(datos.get('nombre') || '').trim();
    const precio = Number(datos.get('precio'));
    const categoriaId = Number(datos.get('categoria'));
    const stock = leerStockFormulario();

    if (!nombre) {
        mostrarMensaje('El nombre es obligatorio.', true);
        return;
    }
    if (!categoriaId) {
        mostrarMensaje('Elige una categoría.', true);
        return;
    }
    if (!(precio > 0)) {
        mostrarMensaje('El precio debe ser mayor a 0.', true);
        return;
    }
    if (stock.some(({ valor }) => valor !== '' && (!Number.isInteger(Number(valor)) || Number(valor) < 0))) {
        mostrarMensaje('El stock de cada talla debe ser un número entero de 0 en adelante.', true);
        return;
    }
    // Sin foto no se puede vender: al crear es obligatoria y al editar no se puede quedar sin ella
    if (!imagenNueva && !(productoEditando && productoEditando.imagen)) {
        mostrarMensaje('La imagen del producto es obligatoria.', true);
        entradaImagen.focus();
        return;
    }
    if (!productoEditando && stock.every(({ valor }) => valor === '')) {
        mostrarMensaje('Escribe el stock de al menos una talla (las gorras usan Unica).', true);
        return;
    }

    const cuerpo = {
        nombre,
        descripcion: String(datos.get('descripcion') || '').trim() || null,
        categoriaId,
        equipoId: datos.get('equipo') ? Number(datos.get('equipo')) : null,
        precio,
        etiqueta: String(datos.get('etiqueta') || '').trim() || null,
        estado: datos.get('estado'),
        imagen: imagenNueva || (productoEditando ? productoEditando.imagen : null)
    };

    botonGuardar.disabled = true;
    try {
        const guardado = productoEditando
            ? await ZonaApi.pedir(`/api/productos/${productoEditando.id}`, { method: 'PUT', body: JSON.stringify(cuerpo) })
            : await ZonaApi.pedir('/api/productos', { method: 'POST', body: JSON.stringify(cuerpo) });
        await guardarStock(guardado.id);
        const eraEdicion = Boolean(productoEditando);
        limpiarFormulario();
        await cargarTodo();
        mostrarMensaje(eraEdicion ? `"${guardado.nombre}" se actualizó.` : `"${guardado.nombre}" ya está en el catálogo.`);
    } catch (error) {
        mostrarMensaje(error.message, true);
    } finally {
        botonGuardar.disabled = false;
    }
});

entradaImagen.addEventListener('change', async () => {
    const archivo = entradaImagen.files[0];
    imagenNueva = null;

    if (!archivo) {
        vistaPrevia.hidden = !productoEditando || !productoEditando.imagen;
        vistaPrevia.src = productoEditando ? rutaImagen(productoEditando.imagen) : '';
        return;
    }

    try {
        imagenNueva = await prepararImagen(archivo);
        vistaPrevia.src = imagenNueva;
        vistaPrevia.hidden = false;
        mostrarMensaje('');
    } catch (error) {
        mostrarMensaje(error.message, true);
        entradaImagen.value = '';
    }
});

listaProductos.addEventListener('click', async (evento) => {
    const boton = evento.target.closest('button[data-accion]');

    if (!boton) {
        return;
    }

    const producto = productos.find((actual) => String(actual.id) === boton.dataset.id);

    if (!producto) {
        return;
    }

    if (boton.dataset.accion === 'eliminar') {
        if (!confirm(`¿Quieres eliminar "${producto.nombre}"? También se borra su stock.`)) {
            return;
        }
        try {
            await ZonaApi.pedir(`/api/productos/${producto.id}`, { method: 'DELETE' });
            if (productoEditando && productoEditando.id === producto.id) {
                limpiarFormulario();
            }
            await cargarTodo();
            mostrarMensaje(`"${producto.nombre}" se eliminó.`);
        } catch (error) {
            // Si ya tiene pedidos la base no deja borrarlo: se sugiere dejarlo inactivo
            mostrarMensaje(error.status === 409
                ? `"${producto.nombre}" ya tiene pedidos y no se puede borrar. Edítalo y ponlo en estado Inactivo para sacarlo del catálogo.`
                : error.message, true);
        }
        return;
    }

    productoEditando = producto;
    imagenNueva = null;
    formulario.elements.nombre.value = producto.nombre;
    formulario.elements.descripcion.value = producto.descripcion || '';
    selectorCategoria.value = String(producto.categoriaId);
    selectorEquipo.value = producto.equipoId ? String(producto.equipoId) : '';
    formulario.elements.precio.value = Number(producto.precio);
    formulario.elements.etiqueta.value = producto.etiqueta || '';
    formulario.elements.estado.value = producto.estado;
    camposStock.querySelectorAll('input').forEach((entrada) => {
        const fila = (inventario[producto.id] || []).find((f) => f.tallaId === Number(entrada.dataset.tallaId));
        entrada.value = fila ? fila.stock : '';
    });
    entradaImagen.value = '';
    vistaPrevia.src = rutaImagen(producto.imagen);
    vistaPrevia.hidden = !producto.imagen;
    tituloFormulario.textContent = 'EDITAR PRODUCTO';
    botonGuardar.innerHTML = 'GUARDAR CAMBIOS <span>&rarr;</span>';
    botonCancelar.hidden = false;
    mostrarMensaje('');
    formulario.scrollIntoView({ behavior: 'smooth', block: 'start' });
});

botonCancelar.addEventListener('click', limpiarFormulario);
buscador.addEventListener('input', renderizarProductos);

cargarTodo();
