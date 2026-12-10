// Raíz del proyecto, calculada desde este archivo (src/js/navbar.js).
// Así el navbar carga igual desde index.html, pages/ o pages/shop/, en Live Server y en GitHub Pages.
const raizProyecto = new URL("../../", document.currentScript.src);
const URL_LOGIN_NAVBAR = new URL("pages/auth/login.html", raizProyecto).href;
const URL_PANEL_ADMIN_NAVBAR = new URL("pages/admin/dashboard.html", raizProyecto).href;
const hojaEstilosNavbar = document.createElement("link");
hojaEstilosNavbar.rel = "stylesheet";
hojaEstilosNavbar.href = new URL("src/css/navbar.css", raizProyecto).href;
const estilosNavbarListos = new Promise((resolver, rechazar) => {
    hojaEstilosNavbar.addEventListener("load", resolver, { once: true });
    hojaEstilosNavbar.addEventListener("error", () => {
        rechazar(new Error("No se pudieron cargar los estilos del menú."));
    }, { once: true });
});
document.head.appendChild(hojaEstilosNavbar);

function leerUsuarioActivoNavbar() {
    try {
        const usuario = JSON.parse(localStorage.getItem("usuarioActivo"));
        return usuario && typeof usuario.nombre === "string" ? usuario : null;
    } catch (error) {
        return null;
    }
}

function actualizarUsuarioNavbar() {
    const navbarContainer = document.getElementById("navbar-container");
    const itemUsuario = navbarContainer && navbarContainer.querySelector(".navbar-usuario li");
    if (!itemUsuario) {
        return;
    }

    const usuario = leerUsuarioActivoNavbar();
    if (!usuario) {
        itemUsuario.className = "";
        itemUsuario.innerHTML =
            '<a class="usuario-login" href="' + URL_LOGIN_NAVBAR + '">' +
            '<img src="https://cdn-icons-png.flaticon.com/512/1077/1077063.png" alt="Usuario" class="nav-icon usuario-icono">' +
            ' Iniciar sesión</a>';
        return;
    }

    itemUsuario.className = "usuario-menu";
    itemUsuario.innerHTML =
        '<button type="button" class="usuario-menu-boton" aria-expanded="false" aria-haspopup="menu">' +
        '<img src="https://cdn-icons-png.flaticon.com/512/1077/1077063.png" alt="" class="nav-icon usuario-icono">' +
        '<span class="nombre-usuario-navbar"></span>' +
        '<span class="usuario-flecha" aria-hidden="true">&#9662;</span>' +
        '</button>' +
        '<div class="usuario-menu-desplegable" role="menu"></div>';

    itemUsuario.querySelector(".nombre-usuario-navbar").textContent = usuario.nombre;
    const menu = itemUsuario.querySelector(".usuario-menu-desplegable");

    if (usuario.rol === "admin") {
        const enlacePanelAdmin = document.createElement("a");
        enlacePanelAdmin.href = URL_PANEL_ADMIN_NAVBAR;
        enlacePanelAdmin.className = "panel-admin-boton";
        enlacePanelAdmin.setAttribute("role", "menuitem");
        enlacePanelAdmin.textContent = "Panel administrador";
        menu.appendChild(enlacePanelAdmin);
    }

    const botonCerrarSesion = document.createElement("button");
    botonCerrarSesion.type = "button";
    botonCerrarSesion.className = "cerrar-sesion-boton";
    botonCerrarSesion.setAttribute("role", "menuitem");
    botonCerrarSesion.textContent = "Cerrar sesión";
    menu.appendChild(botonCerrarSesion);

    const botonUsuario = itemUsuario.querySelector(".usuario-menu-boton");
    botonUsuario.addEventListener("click", evento => {
        evento.stopPropagation();
        const abierto = menu.classList.toggle("abierto");
        botonUsuario.setAttribute("aria-expanded", String(abierto));
    });
    botonCerrarSesion.addEventListener("click", () => {
        localStorage.removeItem("usuarioActivo");
        window.location.reload();
    });
}

// Resalta el enlace de la página en la que está el usuario
function marcarPaginaActual(navbarContainer) {
    const actual = window.location.pathname.replace(/\/$/, "/index.html");
    navbarContainer.querySelectorAll(".navbar-links a[href]").forEach(enlace => {
        const ruta = new URL(enlace.href).pathname.replace(/\/$/, "/index.html");
        if (ruta === actual) {
            enlace.setAttribute("aria-current", "page");
        }
    });
}

// En celular el menú se esconde detrás del botón de tres rayas
function activarHamburguesa(navbarContainer) {
    const boton = navbarContainer.querySelector(".navbar-hamburguesa");
    const menu = navbarContainer.querySelector(".navbar-menu");
    if (!boton || !menu) {
        return;
    }

    function cerrar() {
        menu.classList.remove("abierto");
        boton.classList.remove("abierto");
        boton.setAttribute("aria-expanded", "false");
        boton.setAttribute("aria-label", "Abrir menú");
    }

    boton.addEventListener("click", evento => {
        evento.stopPropagation();
        const abierto = menu.classList.toggle("abierto");
        boton.classList.toggle("abierto", abierto);
        boton.setAttribute("aria-expanded", String(abierto));
        boton.setAttribute("aria-label", abierto ? "Cerrar menú" : "Abrir menú");
    });

    menu.addEventListener("click", evento => {
        if (evento.target.closest("a")) {
            cerrar();
        }
    });

    document.addEventListener("click", evento => {
        if (!navbarContainer.contains(evento.target)) {
            cerrar();
        }
    });

    document.addEventListener("keydown", evento => {
        if (evento.key === "Escape" && menu.classList.contains("abierto")) {
            cerrar();
            boton.focus();
        }
    });

    // Si pasan de celular a pantalla grande con el menú abierto, se cierra solo
    window.matchMedia("(min-width: 769px)").addEventListener("change", cerrar);
}

document.addEventListener("DOMContentLoaded",() => {
    const navbarContainer = document.getElementById("navbar-container");

    if(navbarContainer) {
        actualizarUsuarioNavbar();
        Promise.all([
            estilosNavbarListos,
            fetch(new URL("src/components/navbar.html", raizProyecto))
        ])
        .then(resultados => {
            const response = resultados[1];
            if (!response.ok) {
                throw new Error("No se pudo cargar el menú.");
            }
            return response.text();
        })
        .then(htmlContent =>{
            // Las rutas de navbar.html están escritas desde la raíz del proyecto
            const plantilla = document.createElement("template");
            plantilla.innerHTML = htmlContent;
            plantilla.content.querySelectorAll("[href], [src]").forEach(elemento => {
                const atributo = elemento.hasAttribute("href") ? "href" : "src";
                const ruta = elemento.getAttribute(atributo);
                if (!/^(#|https?:|data:|mailto:)/.test(ruta)) {
                    elemento.setAttribute(atributo, new URL(ruta, raizProyecto).href);
                }
            });
            navbarContainer.replaceChildren(plantilla.content);
            marcarPaginaActual(navbarContainer);
            activarHamburguesa(navbarContainer);
            actualizarUsuarioNavbar();
        })
        .catch(error =>
            console.error("Error al cargar el navbar:", error));
    }
});

window.addEventListener("storage", evento => {
    if (evento.key === "usuarioActivo" || evento.key === null) {
        actualizarUsuarioNavbar();
    }
});
