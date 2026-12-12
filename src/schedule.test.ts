import { test } from "node:test";
import assert from "node:assert/strict";

import { estaAbierto } from "./schedule.js";
import type { Horario } from "./business.js";

const semana = { abre: "07:00", cierra: "19:00" };
const horario: Horario = {
  lunes: semana,
  martes: semana,
  miercoles: semana,
  jueves: semana,
  viernes: semana,
  sabado: { abre: "08:00", cierra: "14:00" },
  domingo: null,
};

// Bogotá es UTC-5: las fechas van en UTC para que el test no dependa de la máquina
test("estaAbierto usa la hora de Bogotá", () => {
  assert.equal(estaAbierto(horario, new Date("2026-12-14T15:00Z")), true); // lunes 10:00
  assert.equal(estaAbierto(horario, new Date("2026-12-14T11:59Z")), false); // lunes 06:59
  assert.equal(estaAbierto(horario, new Date("2026-12-14T12:00Z")), true); // lunes 07:00 abre
  assert.equal(estaAbierto(horario, new Date("2026-12-15T00:00Z")), false); // lunes 19:00 cierra (martes en UTC)
  assert.equal(estaAbierto(horario, new Date("2026-12-12T18:59Z")), true); // sábado 13:59
  assert.equal(estaAbierto(horario, new Date("2026-12-12T19:00Z")), false); // sábado 14:00
  assert.equal(estaAbierto(horario, new Date("2026-12-13T15:00Z")), false); // domingo
});
