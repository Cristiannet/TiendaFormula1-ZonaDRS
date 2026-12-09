const API_URL = "https://backend-tiendaformula1.onrender.com";

// La cuenta de administrador vive en la base de datos; aquí solo queda el correo
// para que nadie lo use en el registro.
const CUENTA_ADMINISTRADOR = {
  correo: "admin@zonadrs.com"
};

// Este código solo se ejecuta si la página tiene el formulario de registro.
let formularioRegistro = document.getElementById("form-registro");

if (formularioRegistro !== null) {
  formularioRegistro.addEventListener("submit", function (evento) {
    // Evita que el formulario recargue la página antes de validar los datos.
    evento.preventDefault();

    // Lee los valores de todos los campos del formulario de registro.
    let nombre = document.getElementById("reg-nombre").value;
    let correo = document.getElementById("reg-correo").value.trim().toLowerCase();
    let telefono = document.getElementById("reg-telefono").value;
    let direccion = document.getElementById("reg-direccion").value.trim();
    let selectEquipo = document.getElementById("reg-equipo");
    let equipo = selectEquipo.value;
    let password = document.getElementById("reg-password").value;
    let confirmar = document.getElementById("reg-confirmar").value;

    // Comprueba que ningún campo esté vacío antes de continuar.
    if (nombre === "" || correo === "" || telefono === "" || direccion === "" || equipo === "" || password === "" || confirmar === "") {
      Avisos.toast("Complete todos los campos", { tipo: 'error' });
      return;
    }

    if (correo === CUENTA_ADMINISTRADOR.correo) {
      Avisos.toast("Este correo está reservado", { tipo: 'error' });
      return;
    }

    // Comprueba que la contraseña tenga por lo menos ocho caracteres.
    if (password.length < 8) {
      Avisos.toast("La contraseña debe tener mínimo 8 caracteres", { tipo: 'error' });
      return;
    }

    // Revisa con un ciclo si la contraseña tiene una mayúscula y un carácter especial.
    let tieneMayuscula = false;
    let tieneEspecial = false;
    let mayusculas = "ABCDEFGHIJKLMNÑOPQRSTUVWXYZ";
    let caracteresEspeciales = "*!@#$%&._-";

    for (let i = 0; i < password.length; i++) {
      if (mayusculas.includes(password[i])) {
        tieneMayuscula = true;
      }

      if (caracteresEspeciales.includes(password[i])) {
        tieneEspecial = true;
      }
    }

    // Detiene el registro y explica cuál requisito de contraseña falta.
    if (tieneMayuscula === false) {
      Avisos.toast("La contraseña debe incluir al menos una letra mayúscula", { tipo: 'error' });
      return;
    } else if (tieneEspecial === false) {
      Avisos.toast("La contraseña debe incluir al menos un carácter especial", { tipo: 'error' });
      return;
    }

    // Comprueba que la contraseña escrita dos veces sea la misma.
    if (password !== confirmar) {
      Avisos.toast("Las contraseñas no coinciden", { tipo: 'error' });
      return;
    }

    // El backend guarda el equipo favorito por id, así que primero se busca
    // el id del equipo que tiene el mismo nombre que la opción elegida.
    let nombreEquipo = selectEquipo.options[selectEquipo.selectedIndex].text;

    fetch(API_URL + "/api/equipos")
      .then(function (respuesta) {
        if (!respuesta.ok) throw new Error("HTTP " + respuesta.status);
        return respuesta.json();
      })
      .then(function (equipos) {
        let equipoFavorito = null;

        for (let i = 0; i < equipos.length; i++) {
          if (equipos[i].nombre.toLowerCase() === nombreEquipo.toLowerCase()) {
            equipoFavorito = equipos[i].id;
            break;
          }
        }

        return fetch(API_URL + "/registro", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            nombre: nombre,
            correo: correo,
            contrasena: password,
            direccion: direccion,
            telefono: telefono,
            equipoFavorito: equipoFavorito
          })
        });
      })
      .then(function (respuesta) {
        if (respuesta.status === 409) throw new Error("repetido");
        if (!respuesta.ok) throw new Error("HTTP " + respuesta.status);

        // Confirma el registro y abre el inicio de sesión.
        Avisos.toast("Registro exitoso", { tipo: 'exito' });
        setTimeout(function () {
          window.location.href = "login.html";
        }, 1500);
      })
      .catch(function (error) {
        if (error.message === "repetido") {
          Avisos.toast("Este correo ya está registrado", { tipo: 'error' });
        } else {
          Avisos.toast("No se pudo conectar con el servidor, intente de nuevo", { tipo: 'error' });
        }
      });
  });
}

// Este código solo se ejecuta si la página tiene el formulario de inicio de sesión.
let formularioLogin = document.getElementById("form-login");

if (formularioLogin !== null) {
  let avisoCompra = document.getElementById("login-aviso-compra");

  if (avisoCompra !== null && sessionStorage.getItem("volverDespuesLogin") !== null) {
    avisoCompra.hidden = false;
  }

  formularioLogin.addEventListener("submit", function (evento) {
    // Evita que el formulario recargue la página antes de validar los datos.
    evento.preventDefault();

    // Lee el correo y la contraseña que se escribieron en el formulario.
    let correo = document.getElementById("login-correo").value.trim().toLowerCase();
    let password = document.getElementById("login-password").value;

    // Comprueba que el correo y la contraseña no estén vacíos.
    if (correo === "" || password === "") {
      Avisos.toast("Ingrese su correo y contraseña", { tipo: 'error' });
      return;
    }

    // El backend revisa el correo y la contraseña y devuelve un token si son correctos.
    fetch(API_URL + "/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ correo: correo, contrasena: password })
    })
      .then(function (respuesta) {
        if (respuesta.status === 401) throw new Error("credenciales");
        if (!respuesta.ok) throw new Error("HTTP " + respuesta.status);
        return respuesta.json();
      })
      .then(function (datos) {
        // Se guarda con la misma forma de antes para que el navbar, el carrito
        // y admin-guard.js sigan funcionando; el token se usa en los pedidos.
        let usuarioEncontrado = {
          id: datos.usuario.id,
          nombre: datos.usuario.nombre,
          correo: datos.usuario.correo,
          telefono: datos.usuario.telefono,
          equipoId: datos.usuario.equipoFavorito,
          rol: datos.usuario.roles.toUpperCase().includes("ADMIN") ? "admin" : "usuario",
          token: datos.accessToken
        };

        localStorage.setItem("usuarioActivo", JSON.stringify(usuarioEncontrado));
        Avisos.toast("Bienvenido", { tipo: 'exito' });

        let volverA = sessionStorage.getItem("volverDespuesLogin");

        setTimeout(function () {
          if (volverA !== null) {
            sessionStorage.removeItem("volverDespuesLogin");
            window.location.href = volverA;
          } else if (usuarioEncontrado.rol === "admin") {
            window.location.href = "../../pages/admin/dashboard.html";
          } else {
            window.location.href = "../../index.html";
          }
        }, 1500);
      })
      .catch(function (error) {
        if (error.message === "credenciales") {
          Avisos.toast("Correo o contraseña incorrectos", { tipo: 'error' });
        } else {
          // Render apaga el servidor si nadie lo usa; la primera petición puede tardar o fallar.
          Avisos.toast("No se pudo conectar con el servidor, intente de nuevo", { tipo: 'error' });
        }
      });
  });
}

// Este botón permite mostrar u ocultar la contraseña del inicio de sesión.
let botonVerLoginPassword = document.getElementById("btn-ver-login-password");

if (botonVerLoginPassword !== null) {
  botonVerLoginPassword.addEventListener("click", function () {
    let campoPasswordLogin = document.getElementById("login-password");

    if (campoPasswordLogin.type === "password") {
      campoPasswordLogin.type = "text";
      botonVerLoginPassword.setAttribute("aria-label", "Ocultar contraseña");
      botonVerLoginPassword.setAttribute("aria-pressed", "true");
    } else {
      campoPasswordLogin.type = "password";
      botonVerLoginPassword.setAttribute("aria-label", "Mostrar contraseña");
      botonVerLoginPassword.setAttribute("aria-pressed", "false");
    }
  });
}

// Este botón permite mostrar u ocultar la contraseña nueva del registro.
let botonVerRegistroPassword = document.getElementById("btn-ver-reg-password");

if (botonVerRegistroPassword !== null) {
  botonVerRegistroPassword.addEventListener("click", function () {
    let campoPasswordRegistro = document.getElementById("reg-password");

    if (campoPasswordRegistro.type === "password") {
      campoPasswordRegistro.type = "text";
      botonVerRegistroPassword.setAttribute("aria-label", "Ocultar contraseña");
      botonVerRegistroPassword.setAttribute("aria-pressed", "true");
    } else {
      campoPasswordRegistro.type = "password";
      botonVerRegistroPassword.setAttribute("aria-label", "Mostrar contraseña");
      botonVerRegistroPassword.setAttribute("aria-pressed", "false");
    }
  });
}

// Este botón permite mostrar u ocultar la confirmación de contraseña.
let botonVerConfirmacionPassword = document.getElementById("btn-ver-reg-confirmar");

if (botonVerConfirmacionPassword !== null) {
  botonVerConfirmacionPassword.addEventListener("click", function () {
    let campoConfirmarPassword = document.getElementById("reg-confirmar");

    if (campoConfirmarPassword.type === "password") {
      campoConfirmarPassword.type = "text";
      botonVerConfirmacionPassword.setAttribute("aria-label", "Ocultar confirmación de contraseña");
      botonVerConfirmacionPassword.setAttribute("aria-pressed", "true");
    } else {
      campoConfirmarPassword.type = "password";
      botonVerConfirmacionPassword.setAttribute("aria-label", "Mostrar confirmación de contraseña");
      botonVerConfirmacionPassword.setAttribute("aria-pressed", "false");
    }
  });
}
