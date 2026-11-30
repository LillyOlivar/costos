import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  CATEGORIAS,
  formatearMonto,
  renderizarApp,
  validarFecha,
} from './main.js';

let contenedor;

function montar({ conservar = false } = {}) {
  if (!conservar) localStorage.clear();
  document.documentElement.removeAttribute('data-tema');
  document.body.innerHTML = '';
  contenedor = document.createElement('div');
  document.body.appendChild(contenedor);
  renderizarApp(contenedor);
  return contenedor;
}

const $ = (selector) => contenedor.querySelector(selector);

function definirPresupuesto(valor) {
  $('#presupuesto').value = valor;
  $('#form-presupuesto').dispatchEvent(
    new Event('submit', { bubbles: true, cancelable: true }),
  );
}

function registrarGasto({
  monto = '25000',
  categoria = 'Comida',
  fecha = '2026-11-20',
  descripcion = '',
} = {}) {
  $('#monto').value = monto;
  $('#categoria').value = categoria;
  $('#fecha').value = fecha;
  $('#descripcion').value = descripcion;
  $('#form-gasto').dispatchEvent(
    new Event('submit', { bubbles: true, cancelable: true }),
  );
}

function gastosVisibles() {
  return [...contenedor.querySelectorAll('#lista-gastos .gasto')];
}

function totalGastado() {
  return $('#total-gastado').textContent.trim();
}

function loQueQueda() {
  return $('#lo-que-queda').textContent.trim();
}

function errorGastoVisible() {
  return !$('#error-gasto').hidden && $('#error-gasto').textContent.trim() !== '';
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 10, 26, 10, 0, 0)); // 26 de noviembre de 2026
});

afterEach(() => {
  vi.useRealTimers();
  localStorage.clear();
});

describe('formato de moneda', () => {
  it('muestra los miles con punto y sin decimales (CA-12)', () => {
    expect(formatearMonto(1250000)).toBe('$ 1.250.000');
    expect(formatearMonto(0)).toBe('$ 0');
    expect(formatearMonto(-10000)).toBe('-$ 10.000');
  });
});

describe('validación de fecha', () => {
  it('acepta hoy y rechaza el futuro', () => {
    expect(validarFecha('2026-11-26')).toBeNull();
    expect(validarFecha('2026-11-27')).not.toBeNull();
    expect(validarFecha('')).not.toBeNull();
    expect(validarFecha('2026-02-30')).not.toBeNull();
  });
});

describe('registrar un gasto válido (CA-01)', () => {
  it('muestra el gasto, el total y lo que queda', () => {
    montar();
    definirPresupuesto('500000');
    registrarGasto({ descripcion: 'Almuerzo' });

    const [gasto] = gastosVisibles();
    expect(gastosVisibles()).toHaveLength(1);
    expect(gasto.textContent).toContain('Almuerzo');
    expect(gasto.textContent).toContain('Comida');
    expect(gasto.textContent).toContain('$ 25.000');
    expect(gasto.textContent).toContain('20 de noviembre de 2026');
    expect(totalGastado()).toBe('$ 25.000');
    expect(loQueQueda()).toBe('$ 475.000');
  });
});

describe('montos inválidos', () => {
  it('rechaza el monto cero (CA-02)', () => {
    montar();
    definirPresupuesto('500000');
    registrarGasto({ monto: '0' });

    expect(errorGastoVisible()).toBe(true);
    expect(gastosVisibles()).toHaveLength(0);
    expect(totalGastado()).toBe('$ 0');
  });

  it('rechaza un monto negativo (CA-03)', () => {
    montar();
    definirPresupuesto('500000');
    registrarGasto({ monto: '-5000', categoria: 'Transporte' });

    expect(errorGastoVisible()).toBe(true);
    expect(gastosVisibles()).toHaveLength(0);
    expect(totalGastado()).toBe('$ 0');
  });

  it('rechaza un monto con decimales (CA-04)', () => {
    montar();
    definirPresupuesto('500000');
    registrarGasto({ monto: '20,5', categoria: 'Ocio' });

    expect(errorGastoVisible()).toBe(true);
    expect(gastosVisibles()).toHaveLength(0);
    expect(totalGastado()).toBe('$ 0');
  });
});

describe('fechas', () => {
  it('rechaza un gasto sin fecha (CA-05)', () => {
    montar();
    definirPresupuesto('500000');
    registrarGasto({ fecha: '' });

    expect(errorGastoVisible()).toBe(true);
    expect(gastosVisibles()).toHaveLength(0);
    expect(totalGastado()).toBe('$ 0');
  });

  it('rechaza una fecha futura (CA-06)', () => {
    montar();
    definirPresupuesto('500000');
    registrarGasto({ monto: '10000', categoria: 'Otros', fecha: '2026-11-27' });

    expect(errorGastoVisible()).toBe(true);
    expect(gastosVisibles()).toHaveLength(0);
    expect(totalGastado()).toBe('$ 0');
  });

  it('acepta la fecha del día (CA-07)', () => {
    montar();
    definirPresupuesto('500000');
    registrarGasto({ monto: '10000', categoria: 'Otros', fecha: '2026-11-26' });

    expect(errorGastoVisible()).toBe(false);
    expect(gastosVisibles()).toHaveLength(1);
    expect(totalGastado()).toBe('$ 10.000');
  });
});

describe('presupuesto', () => {
  it('avisa al superar el presupuesto y guarda el gasto (CA-08)', () => {
    montar();
    definirPresupuesto('100000');
    registrarGasto({ monto: '50000', categoria: 'Comida', fecha: '2026-11-10' });
    registrarGasto({
      monto: '40000',
      categoria: 'Transporte',
      fecha: '2026-11-10',
    });
    registrarGasto({ monto: '20000', categoria: 'Ocio', fecha: '2026-11-20' });

    const alerta = $('#alerta-presupuesto');
    expect(alerta.hidden).toBe(false);
    expect(alerta.textContent).toContain('Superaste el presupuesto');
    expect(gastosVisibles()).toHaveLength(3);
    expect(gastosVisibles()[0].textContent).toContain('$ 20.000');
    expect(totalGastado()).toBe('$ 110.000');
    expect(loQueQueda()).toBe('-$ 10.000');
  });

  it('conserva presupuesto y gastos al recargar (CA-09)', () => {
    montar();
    definirPresupuesto('500000');
    registrarGasto({ descripcion: 'Almuerzo' });

    montar({ conservar: true });

    expect($('#presupuesto-valor').textContent.trim()).toBe('$ 500.000');
    expect(gastosVisibles()).toHaveLength(1);
    expect(gastosVisibles()[0].textContent).toContain('Almuerzo');
    expect(totalGastado()).toBe('$ 25.000');
    expect(loQueQueda()).toBe('$ 475.000');
  });
});

describe('eliminar gastos', () => {
  function montarDosGastos() {
    montar();
    definirPresupuesto('200000');
    registrarGasto({
      monto: '30000',
      categoria: 'Ocio',
      fecha: '2026-11-18',
      descripcion: 'Cine',
    });
    registrarGasto({
      monto: '10000',
      categoria: 'Transporte',
      fecha: '2026-11-18',
    });
    return gastosVisibles().find((gasto) => gasto.textContent.includes('Cine'));
  }

  it('elimina al confirmar y no vuelve al recargar (CA-10)', () => {
    const item = montarDosGastos();
    expect(totalGastado()).toBe('$ 40.000');
    expect(loQueQueda()).toBe('$ 160.000');

    item.querySelector('.eliminar').click();
    expect($('#modal-eliminar').hidden).toBe(false);
    $('#confirmar-eliminar').click();

    expect(gastosVisibles()).toHaveLength(1);
    expect(contenedor.textContent).not.toContain('Cine');
    expect(totalGastado()).toBe('$ 10.000');
    expect(loQueQueda()).toBe('$ 190.000');

    montar({ conservar: true });
    expect(gastosVisibles()).toHaveLength(1);
    expect(contenedor.textContent).not.toContain('Cine');
  });

  it('no elimina si no se confirma (CA-11)', () => {
    const item = montarDosGastos();

    item.querySelector('.eliminar').click();
    $('#cancelar-eliminar').click();

    expect($('#modal-eliminar').hidden).toBe(true);
    expect(gastosVisibles()).toHaveLength(2);
    expect(totalGastado()).toBe('$ 40.000');
  });
});

describe('contenido de la lista', () => {
  it('muestra el presupuesto, el gasto y el total como $ 1.250.000 (CA-12)', () => {
    montar();
    definirPresupuesto('1250000');
    registrarGasto({
      monto: '1250000',
      categoria: 'Hogar',
      fecha: '2026-11-20',
    });

    expect($('#presupuesto-valor').textContent.trim()).toBe('$ 1.250.000');
    expect(gastosVisibles()[0].textContent).toContain('$ 1.250.000');
    expect(totalGastado()).toBe('$ 1.250.000');
  });

  it('muestra la descripción cuando existe (CA-13)', () => {
    montar();
    definirPresupuesto('500000');
    registrarGasto({
      monto: '18000',
      categoria: 'Comida',
      descripcion: 'Almuerzo en la cafetería',
    });

    expect(gastosVisibles()[0].textContent).toContain('Almuerzo en la cafetería');
  });

  it('guarda un gasto sin descripción (CA-14)', () => {
    montar();
    definirPresupuesto('500000');
    registrarGasto({
      monto: '8000',
      categoria: 'Transporte',
      descripcion: '',
    });

    expect(gastosVisibles()).toHaveLength(1);
    expect(gastosVisibles()[0].querySelector('.gasto-titulo').textContent).toBe(
      'Transporte',
    );
    expect(totalGastado()).toBe('$ 8.000');
  });

  it('muestra el estado vacío (CA-15)', () => {
    montar();

    expect($('#estado-vacio').hidden).toBe(false);
    expect($('#estado-vacio').textContent.trim()).toBe('Todavía no hay gastos.');
    expect(totalGastado()).toBe('$ 0');
    expect(gastosVisibles()).toHaveLength(0);
  });

  it('ofrece solo las categorías definidas (CA-16)', () => {
    montar();
    const opciones = [...$('#categoria').options].map((opcion) => opcion.value);
    expect(opciones).toEqual(CATEGORIAS);

    definirPresupuesto('500000');
    registrarGasto({ monto: '12000', categoria: 'Hogar', fecha: '2026-11-20' });

    expect(gastosVisibles()[0].textContent).toContain('Hogar');
  });
});

describe('interfaz', () => {
  it('muestra las secciones principales en español (CA-17)', () => {
    montar();

    const texto = contenedor.textContent;
    expect($('h1').textContent).toBe('Control de gastos');
    expect(texto).toContain('Presupuesto mensual');
    expect(texto).toContain('Registrar un gasto');
    expect(texto).toContain('Total gastado');
    expect(texto).toContain('Lo que queda');
    expect(texto).toContain('Gastos');
    expect(texto).toContain('Todavía no hay gastos.');
  });

  it('mantiene visibles las secciones clave en cualquier ancho (CA-18)', () => {
    montar();

    for (const selector of [
      '#presupuesto',
      '#form-gasto',
      '#total-gastado',
      '#lo-que-queda',
      '#lista-gastos',
    ]) {
      expect($(selector)).not.toBeNull();
      expect($(selector).closest('[hidden]')).toBeNull();
    }
  });

  it('cambia entre tema claro y oscuro, y lo recuerda (CA-19)', () => {
    montar();
    const boton = $('#boton-tema');

    expect(document.documentElement.getAttribute('data-tema')).toBe('claro');
    expect(boton.textContent).toContain('Tema oscuro');

    boton.click();
    expect(document.documentElement.getAttribute('data-tema')).toBe('oscuro');
    expect(boton.textContent).toContain('Tema claro');

    boton.click();
    expect(document.documentElement.getAttribute('data-tema')).toBe('claro');

    boton.click();
    montar({ conservar: true });
    expect(document.documentElement.getAttribute('data-tema')).toBe('oscuro');
  });
});
