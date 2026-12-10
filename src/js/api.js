// api.js
// Dirección del backend y peticiones con el token del usuario que inició sesión.
// Para probar con el backend en tu PC, en la consola del navegador:
//   localStorage.setItem('zonaDrsApi', 'http://localhost:8080')
// y para volver a Render: localStorage.removeItem('zonaDrsApi')
const ZonaApi = (function () {
  const URL_RENDER = 'https://backend-tiendaformula1.onrender.com';
  const URL_LOGIN = new URL('../../pages/auth/login.html', document.currentScript.src).href;

  function leerBase() {
    try {
      return localStorage.getItem('zonaDrsApi') || URL_RENDER;
    } catch (error) {
      return URL_RENDER;
    }
  }

  function usuarioActivo() {
    try {
      return JSON.parse(localStorage.getItem('usuarioActivo'));
    } catch (error) {
      return null;
    }
  }

  // El token dura una hora. Si el backend lo rechaza, se cierra la sesión y se manda al login
  function sesionVencida() {
    localStorage.removeItem('usuarioActivo');
    sessionStorage.setItem('volverDespuesLogin', window.location.href);
    window.location.href = URL_LOGIN;
  }

  // Hace la petición y devuelve el JSON. Si algo sale mal lanza un Error con el mensaje del backend
  function pedir(ruta, opciones) {
    const ajustes = opciones || {};
    const usuario = usuarioActivo();
    const cabeceras = Object.assign({ 'Content-Type': 'application/json' }, ajustes.headers);
    if (usuario && usuario.token) {
      cabeceras.Authorization = 'Bearer ' + usuario.token;
    }

    return fetch(leerBase() + ruta, Object.assign({}, ajustes, { headers: cabeceras }))
      .catch(function () {
        // Render duerme el servidor si nadie lo usa; la primera petición puede fallar
        throw new Error('No se pudo conectar con el servidor. Espera unos segundos e intenta de nuevo.');
      })
      .then(function (respuesta) {
        if (respuesta.status === 401 && usuario && usuario.token) {
          sesionVencida();
          throw new Error('Tu sesión venció. Inicia sesión otra vez.');
        }
        if (respuesta.status === 204) {
          return null;
        }
        return respuesta.json()
          .catch(function () { return null; })
          .then(function (datos) {
            if (!respuesta.ok) {
              const error = new Error(mensajeDeError(respuesta.status, datos));
              error.status = respuesta.status;
              throw error;
            }
            return datos;
          });
      });
  }

  function mensajeDeError(status, datos) {
    if (datos && datos.message) {
      return datos.message;
    }
    if (status === 403) {
      return 'No tienes permiso para hacer esto.';
    }
    if (datos && datos.error && datos.status === undefined) {
      return datos.error;
    }
    return 'El servidor respondió con un error (' + status + ').';
  }

  return { pedir: pedir, usuarioActivo: usuarioActivo };
})();
