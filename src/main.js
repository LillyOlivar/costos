export const CATEGORIAS = ['Comida', 'Transporte', 'Hogar', 'Ocio', 'Otros'];

const CLAVE_PRESUPUESTO = 'control-gastos:presupuesto';
const CLAVE_GASTOS = 'control-gastos:gastos';
const CLAVE_TEMA = 'control-gastos:tema';
const TEMA_CLARO = 'claro';
const TEMA_OSCURO = 'oscuro';

/* ------------------------------------------------------------------ */
/* Almacenamiento                                                      */
/* ------------------------------------------------------------------ */

function obtenerAlmacen() {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

function leer(clave) {
  try {
    return obtenerAlmacen()?.getItem(clave) ?? null;
  } catch {
    return null;
  }
}

function escribir(clave, valor) {
  try {
    obtenerAlmacen()?.setItem(clave, valor);
  } catch {
    /* El navegador puede bloquear el almacenamiento: la app sigue funcionando en memoria. */
  }
}

function leerPresupuesto() {
  const crudo = leer(CLAVE_PRESUPUESTO);
  if (crudo === null || crudo === '') return null;
  const numero = Number(crudo);
  return Number.isSafeInteger(numero) && numero >= 0 ? numero : null;
}

function leerGastos() {
  const crudo = leer(CLAVE_GASTOS);
  if (!crudo) return [];
  try {
    const datos = JSON.parse(crudo);
    if (!Array.isArray(datos)) return [];
    return datos.filter(
      (gasto) =>
        gasto &&
        typeof gasto.id === 'string' &&
        Number.isSafeInteger(gasto.monto) &&
        gasto.monto > 0 &&
        CATEGORIAS.includes(gasto.categoria) &&
        typeof gasto.fecha === 'string',
    );
  } catch {
    return [];
  }
}

/* ------------------------------------------------------------------ */
/* Formato y validación                                                */
/* ------------------------------------------------------------------ */

/** Formatea un monto en pesos colombianos: `$ 1.250.000`, `-$ 10.000`, `$ 0`. */
export function formatearMonto(valor) {
  const numero = Number(valor);
  const seguro = Number.isFinite(numero) ? numero : 0;
  const entero = Math.trunc(Math.abs(seguro));
  const agrupado = String(entero).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return seguro < 0 ? `-$ ${agrupado}` : `$ ${agrupado}`;
}

/** Convierte `2026-11-20` en `20 de noviembre de 2026`. */
export function formatearFecha(iso) {
  const [anio, mes, dia] = String(iso).split('-').map(Number);
  const fecha = new Date(Date.UTC(anio, mes - 1, dia));
  return new Intl.DateTimeFormat('es-CO', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(fecha);
}

/** Devuelve la fecha local de hoy en formato `YYYY-MM-DD`. */
export function fechaDeHoy() {
  const ahora = new Date();
  const mes = String(ahora.getMonth() + 1).padStart(2, '0');
  const dia = String(ahora.getDate()).padStart(2, '0');
  return `${ahora.getFullYear()}-${mes}-${dia}`;
}

export function validarMonto(valor) {
  const texto = String(valor ?? '').trim();
  if (texto === '') return 'Escribe el monto del gasto.';
  if (!/^\d+$/.test(texto)) {
    return 'El monto debe ser un número entero mayor que 0, sin decimales ni signos.';
  }
  const numero = Number(texto);
  if (!Number.isSafeInteger(numero) || numero <= 0) {
    return 'El monto debe ser un número entero mayor que 0.';
  }
  return null;
}

export function validarPresupuesto(valor) {
  const texto = String(valor ?? '').trim();
  if (texto === '') return 'Escribe el presupuesto mensual.';
  if (!/^\d+$/.test(texto)) {
    return 'El presupuesto debe ser un número entero, sin decimales ni signos.';
  }
  const numero = Number(texto);
  if (!Number.isSafeInteger(numero) || numero < 0) {
    return 'El presupuesto debe ser un número entero igual o mayor que 0.';
  }
  return null;
}

export function validarFecha(valor) {
  const texto = String(valor ?? '').trim();
  if (texto === '') return 'La fecha es obligatoria.';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(texto)) return 'La fecha no es válida.';

  const [anio, mes, dia] = texto.split('-').map(Number);
  const fecha = new Date(Date.UTC(anio, mes - 1, dia));
  const esFechaReal =
    fecha.getUTCFullYear() === anio &&
    fecha.getUTCMonth() === mes - 1 &&
    fecha.getUTCDate() === dia;
  if (!esFechaReal) return 'La fecha no es válida.';

  if (texto > fechaDeHoy()) return 'La fecha no puede ser futura.';
  return null;
}

export function validarGasto({ monto, categoria, fecha }) {
  const errorMonto = validarMonto(monto);
  if (errorMonto) return errorMonto;

  const errorFecha = validarFecha(fecha);
  if (errorFecha) return errorFecha;

  if (!CATEGORIAS.includes(categoria)) return 'Elige una de las categorías disponibles.';
  return null;
}

export function calcularTotal(gastos) {
  return gastos.reduce((suma, gasto) => suma + gasto.monto, 0);
}

/* ------------------------------------------------------------------ */
/* Utilidades de interfaz                                              */
/* ------------------------------------------------------------------ */

function generarId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `gasto-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function mostrarError(elemento, mensaje) {
  elemento.textContent = mensaje;
  elemento.hidden = false;
}

function ocultarError(elemento) {
  elemento.textContent = '';
  elemento.hidden = true;
}

function aplicarTema(tema, boton) {
  const oscuro = tema === TEMA_OSCURO;
  document.documentElement.setAttribute('data-tema', oscuro ? TEMA_OSCURO : TEMA_CLARO);
  boton.textContent = oscuro ? '☀️ Tema claro' : '🌙 Tema oscuro';
  boton.setAttribute('aria-pressed', String(oscuro));
}

/* ------------------------------------------------------------------ */
/* Aplicación                                                          */
/* ------------------------------------------------------------------ */

export function renderizarApp(contenedor) {
  const estado = {
    presupuesto: leerPresupuesto(),
    gastos: leerGastos(),
  };

  contenedor.innerHTML = `
    <div class="app">
      <header class="cabecera">
        <div class="cabecera-texto">
          <p class="eyebrow">Finanzas personales</p>
          <h1>Control de gastos</h1>
          <p class="subtitulo">Anota lo que gastas y mira cuánto te queda del mes.</p>
        </div>
        <button type="button" class="boton-tema" id="boton-tema" aria-pressed="false">
          🌙 Tema oscuro
        </button>
      </header>

      <section class="tarjeta" aria-labelledby="titulo-presupuesto">
        <div class="tarjeta-cabecera">
          <h2 id="titulo-presupuesto">Presupuesto mensual</h2>
          <p class="monto-presupuesto" id="presupuesto-valor">$ 0</p>
        </div>
        <form id="form-presupuesto" novalidate>
          <label for="presupuesto">Define tu presupuesto en pesos colombianos (COP)</label>
          <div class="fila">
            <input
              id="presupuesto"
              name="presupuesto"
              type="text"
              inputmode="numeric"
              autocomplete="off"
              placeholder="500000"
            />
            <button type="submit" class="boton primario">Guardar presupuesto</button>
          </div>
          <p class="mensaje-error" id="error-presupuesto" role="alert" hidden></p>
        </form>
      </section>

      <section class="resumen" aria-label="Resumen del mes">
        <article class="tarjeta indicador">
          <h2>Total gastado</h2>
          <p class="monto" id="total-gastado">$ 0</p>
        </article>
        <article class="tarjeta indicador">
          <h2>Lo que queda</h2>
          <p class="monto" id="lo-que-queda">$ 0</p>
        </article>
      </section>

      <section class="tarjeta" aria-labelledby="titulo-registro">
        <h2 id="titulo-registro">Registrar un gasto</h2>
        <form id="form-gasto" novalidate>
          <div class="rejilla">
            <div class="campo">
              <label for="monto">Monto (COP)</label>
              <input
                id="monto"
                name="monto"
                type="text"
                inputmode="numeric"
                autocomplete="off"
                placeholder="25000"
              />
            </div>
            <div class="campo">
              <label for="categoria">Categoría</label>
              <select id="categoria" name="categoria">
                ${CATEGORIAS.map(
                  (categoria) => `<option value="${categoria}">${categoria}</option>`,
                ).join('')}
              </select>
            </div>
            <div class="campo">
              <label for="fecha">Fecha</label>
              <input id="fecha" name="fecha" type="date" />
            </div>
            <div class="campo campo-ancho">
              <label for="descripcion">Descripción <span class="opcional">(opcional)</span></label>
              <input
                id="descripcion"
                name="descripcion"
                type="text"
                maxlength="120"
                autocomplete="off"
                placeholder="Almuerzo"
              />
            </div>
          </div>
          <p class="mensaje-error" id="error-gasto" role="alert" hidden></p>
          <button type="submit" class="boton primario">Agregar gasto</button>
        </form>
      </section>

      <section class="tarjeta" aria-labelledby="titulo-gastos">
        <h2 id="titulo-gastos">Gastos</h2>
        <p class="alerta" id="alerta-presupuesto" role="alert" hidden></p>
        <p class="vacio" id="estado-vacio">Todavía no hay gastos.</p>
        <ul class="lista-gastos" id="lista-gastos"></ul>
      </section>
    </div>

    <div class="modal-fondo" id="modal-eliminar" hidden>
      <div class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-titulo">
        <h2 id="modal-titulo">Eliminar gasto</h2>
        <p>¿Seguro que quieres eliminar este gasto? No se puede recuperar.</p>
        <div class="modal-acciones">
          <button type="button" class="boton secundario" id="cancelar-eliminar">Cancelar</button>
          <button type="button" class="boton peligro" id="confirmar-eliminar">Eliminar</button>
        </div>
      </div>
    </div>
  `;

  const botonTema = contenedor.querySelector('#boton-tema');
  const formPresupuesto = contenedor.querySelector('#form-presupuesto');
  const inputPresupuesto = contenedor.querySelector('#presupuesto');
  const presupuestoValor = contenedor.querySelector('#presupuesto-valor');
  const errorPresupuesto = contenedor.querySelector('#error-presupuesto');

  const formGasto = contenedor.querySelector('#form-gasto');
  const inputMonto = contenedor.querySelector('#monto');
  const selectCategoria = contenedor.querySelector('#categoria');
  const inputFecha = contenedor.querySelector('#fecha');
  const inputDescripcion = contenedor.querySelector('#descripcion');
  const errorGasto = contenedor.querySelector('#error-gasto');

  const totalGastado = contenedor.querySelector('#total-gastado');
  const loQueQueda = contenedor.querySelector('#lo-que-queda');
  const alertaPresupuesto = contenedor.querySelector('#alerta-presupuesto');
  const estadoVacio = contenedor.querySelector('#estado-vacio');
  const listaGastos = contenedor.querySelector('#lista-gastos');

  const modal = contenedor.querySelector('#modal-eliminar');
  const botonCancelar = contenedor.querySelector('#cancelar-eliminar');
  const botonConfirmar = contenedor.querySelector('#confirmar-eliminar');

  let gastoPendiente = null;

  inputFecha.max = fechaDeHoy();
  if (!inputFecha.value) inputFecha.value = fechaDeHoy();

  const temaGuardado = leer(CLAVE_TEMA) === TEMA_OSCURO ? TEMA_OSCURO : TEMA_CLARO;
  aplicarTema(temaGuardado, botonTema);

  /* --------------------------- Render --------------------------- */

  function crearNodoGasto(gasto) {
    const item = document.createElement('li');
    item.className = 'gasto';

    const info = document.createElement('div');
    info.className = 'gasto-info';

    const titulo = document.createElement('p');
    titulo.className = 'gasto-titulo';
    titulo.textContent = gasto.descripcion || gasto.categoria;

    const meta = document.createElement('p');
    meta.className = 'gasto-meta';

    const etiqueta = document.createElement('span');
    etiqueta.className = 'etiqueta-categoria';
    etiqueta.textContent = gasto.categoria;
    meta.appendChild(etiqueta);

    const fecha = document.createElement('span');
    fecha.textContent = formatearFecha(gasto.fecha);
    meta.appendChild(fecha);

    info.append(titulo, meta);

    const acciones = document.createElement('div');
    acciones.className = 'gasto-acciones';

    const monto = document.createElement('span');
    monto.className = 'gasto-monto';
    monto.textContent = formatearMonto(gasto.monto);

    const eliminar = document.createElement('button');
    eliminar.type = 'button';
    eliminar.className = 'boton eliminar';
    eliminar.dataset.id = gasto.id;
    eliminar.textContent = 'Eliminar';
    eliminar.setAttribute(
      'aria-label',
      `Eliminar gasto de ${gasto.descripcion || gasto.categoria} por ${formatearMonto(gasto.monto)}`,
    );

    acciones.append(monto, eliminar);
    item.append(info, acciones);
    return item;
  }

  function renderizarLista() {
    listaGastos.replaceChildren(...estado.gastos.map(crearNodoGasto));
    estadoVacio.hidden = estado.gastos.length > 0;
  }

  function actualizarResumen() {
    const total = calcularTotal(estado.gastos);
    const presupuesto = estado.presupuesto ?? 0;
    const restante = presupuesto - total;

    presupuestoValor.textContent = formatearMonto(presupuesto);
    totalGastado.textContent = formatearMonto(total);
    loQueQueda.textContent = formatearMonto(restante);
    loQueQueda.classList.toggle('negativo', restante < 0);

    const supera = estado.presupuesto !== null && total > estado.presupuesto;
    if (supera) {
      alertaPresupuesto.textContent =
        `¡Superaste el presupuesto! Llevas ${formatearMonto(total)} gastados ` +
        `de ${formatearMonto(estado.presupuesto)}.`;
      alertaPresupuesto.hidden = false;
    } else {
      alertaPresupuesto.hidden = true;
      alertaPresupuesto.textContent = '';
    }
  }

  function actualizarTodo() {
    actualizarResumen();
    renderizarLista();
  }

  /* ------------------------- Acciones ------------------------- */

  formPresupuesto.addEventListener('submit', (evento) => {
    evento.preventDefault();
    const error = validarPresupuesto(inputPresupuesto.value);
    if (error) {
      mostrarError(errorPresupuesto, error);
      return;
    }

    ocultarError(errorPresupuesto);
    estado.presupuesto = Number(inputPresupuesto.value.trim());
    escribir(CLAVE_PRESUPUESTO, String(estado.presupuesto));
    inputPresupuesto.value = '';
    actualizarResumen();
  });

  formGasto.addEventListener('submit', (evento) => {
    evento.preventDefault();
    const datos = {
      monto: inputMonto.value,
      categoria: selectCategoria.value,
      fecha: inputFecha.value,
    };
    const error = validarGasto(datos);
    if (error) {
      mostrarError(errorGasto, error);
      return;
    }

    ocultarError(errorGasto);
    estado.gastos.unshift({
      id: generarId(),
      monto: Number(String(datos.monto).trim()),
      categoria: datos.categoria,
      fecha: datos.fecha,
      descripcion: inputDescripcion.value.trim(),
    });
    escribir(CLAVE_GASTOS, JSON.stringify(estado.gastos));

    inputMonto.value = '';
    inputDescripcion.value = '';
    actualizarTodo();
  });

  listaGastos.addEventListener('click', (evento) => {
    const boton = evento.target.closest('.eliminar');
    if (!boton) return;
    gastoPendiente = boton.dataset.id;
    modal.hidden = false;
    botonConfirmar.focus();
  });

  botonCancelar.addEventListener('click', () => {
    gastoPendiente = null;
    modal.hidden = true;
  });

  botonConfirmar.addEventListener('click', () => {
    if (gastoPendiente !== null) {
      estado.gastos = estado.gastos.filter((gasto) => gasto.id !== gastoPendiente);
      escribir(CLAVE_GASTOS, JSON.stringify(estado.gastos));
      actualizarTodo();
    }
    gastoPendiente = null;
    modal.hidden = true;
  });

  document.addEventListener('keydown', (evento) => {
    if (evento.key === 'Escape' && !modal.hidden) {
      gastoPendiente = null;
      modal.hidden = true;
    }
  });

  botonTema.addEventListener('click', () => {
    const actual = document.documentElement.getAttribute('data-tema');
    const siguiente = actual === TEMA_OSCURO ? TEMA_CLARO : TEMA_OSCURO;
    aplicarTema(siguiente, botonTema);
    escribir(CLAVE_TEMA, siguiente);
  });

  actualizarTodo();
}

const contenedor = document.querySelector('#app');

if (contenedor) {
  renderizarApp(contenedor);
}
