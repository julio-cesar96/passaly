import { describe, expect, it } from 'vitest';
import { usarBancoDeTestes } from '../testes/banco.js';
import {
  montarCenario,
  OUTRO_TELEFONE,
  TELEFONE,
  TELEFONE_DO_FUNDADOR,
} from '../testes/cenario.js';

const db = usarBancoDeTestes();

type Cenario = ReturnType<typeof montarCenario>;

describe('limite por número por hora', () => {
  it('a 4ª solicitação na mesma hora é recusada sem mandar SMS', async () => {
    const { relogio, sms, pedirCodigo } = montarCenario(db);
    for (const minutos of [0, 20, 20]) {
      relogio.avancar({ minutos });
      expect(await pedirCodigo()).toEqual({ ok: true });
    }
    relogio.avancar({ minutos: 5 });

    expect(await pedirCodigo()).toEqual({ ok: false, motivo: 'limite-da-hora', minutos: 15 });
    expect(sms.enviados).toHaveLength(3);
  });

  it('volta a funcionar uma hora depois da primeira solicitação', async () => {
    const { relogio, pedirCodigo } = montarCenario(db);
    for (let i = 0; i < 3; i++) await pedirCodigo();

    relogio.avancar({ minutos: 59 });
    expect(await pedirCodigo()).toMatchObject({ ok: false, motivo: 'limite-da-hora', minutos: 1 });
    relogio.avancar({ minutos: 1 });
    expect(await pedirCodigo()).toEqual({ ok: true });
  });

  it('solicitações simultâneas não furam o limite', async () => {
    const { sms, pedirCodigo } = montarCenario(db);

    const resultados = await Promise.all(Array.from({ length: 5 }, () => pedirCodigo()));

    expect(resultados.filter((r) => r.ok)).toHaveLength(3);
    expect(sms.enviados).toHaveLength(3);
  });

  it('solicitação em que o fornecedor falhou também conta', async () => {
    const { sms, pedirCodigo } = montarCenario(db);
    sms.foraDoAr = true;
    for (let i = 0; i < 3; i++) await pedirCodigo();
    sms.foraDoAr = false;

    expect(await pedirCodigo()).toMatchObject({ ok: false, motivo: 'limite-da-hora' });
  });

  it('o limite de um número não afeta outro', async () => {
    const { pedirCodigo } = montarCenario(db);
    for (let i = 0; i < 3; i++) await pedirCodigo(TELEFONE);

    expect(await pedirCodigo(OUTRO_TELEFONE)).toEqual({ ok: true });
  });
});

/** Cinco solicitações do mesmo número, sem bater o limite por hora. Termina às 11:00 de São Paulo. */
async function gastarODia(cenario: Cenario, telefone = TELEFONE) {
  for (let i = 0; i < 3; i++) await cenario.pedirCodigo(telefone);
  cenario.relogio.avancar({ horas: 1 });
  for (let i = 0; i < 2; i++) await cenario.pedirCodigo(telefone);
}

describe('limite por número por dia', () => {
  it('a 6ª solicitação no mesmo dia é recusada sem mandar SMS', async () => {
    const cenario = montarCenario(db);
    await gastarODia(cenario);
    cenario.relogio.avancar({ horas: 12, minutos: 59 });

    expect(await cenario.pedirCodigo()).toEqual({ ok: false, motivo: 'limite-do-dia' });
    expect(cenario.sms.enviados).toHaveLength(5);
  });

  it('volta à meia-noite de São Paulo', async () => {
    const cenario = montarCenario(db);
    await gastarODia(cenario);
    cenario.relogio.avancar({ horas: 13 });

    expect(await cenario.pedirCodigo()).toEqual({ ok: true });
  });
});

describe('só celular +55', () => {
  it.each([
    ['estrangeiro', '+14155550100'],
    ['fixo do Brasil', '+552133330000'],
    ['celular sem o 9', '+552188880000'],
  ])('%s é recusado sem mandar SMS', async (_, telefone) => {
    const { sms, pedirCodigo } = montarCenario(db);

    expect(await pedirCodigo(telefone)).toEqual({ ok: false, motivo: 'so-celular-brasileiro' });
    expect(sms.enviados).toHaveLength(0);
  });

  // Tem cara de celular brasileiro: o que corrigir é o DDD, não o tipo de número.
  it.each([
    ['DDD com zero', '+5501900000001'],
    ['DDD que não existe', '+5523900000001'],
    ['outro DDD que não existe', '+5552900000001'],
  ])('%s pede para conferir o número, sem mandar SMS', async (_, telefone) => {
    const { sms, pedirCodigo } = montarCenario(db);

    expect(await pedirCodigo(telefone)).toEqual({ ok: false, motivo: 'telefone-invalido' });
    expect(sms.enviados).toHaveLength(0);
  });
});

describe('teto global diário', () => {
  /** Celulares fictícios distintos, para o teto bater sem o limite por número. */
  const celular = (n: number) => `+55219000001${String(n).padStart(2, '0')}`;

  /** Mais 29 SMS para outros números, depois do cadastro do fundador: o 30º sai às 12:00. */
  async function completarOTeto(cenario: Cenario) {
    for (let n = 0; n < 29; n++) {
      expect(await cenario.pedirCodigo(celular(n % 10))).toEqual({ ok: true });
      if (n % 10 === 9) cenario.relogio.avancar({ horas: 1 });
    }
  }

  async function atingirOTeto(cenario: Cenario) {
    const sessaoDoFundador = await cenario.cadastrar(TELEFONE_DO_FUNDADOR);
    await completarOTeto(cenario);
    return sessaoDoFundador;
  }

  it('depois de 30 envios no dia, ninguém recebe SMS', async () => {
    const cenario = montarCenario(db);
    await atingirOTeto(cenario);

    expect(await cenario.pedirCodigo(TELEFONE)).toEqual({ ok: false, motivo: 'envio-pausado' });
    expect(cenario.sms.enviados).toHaveLength(30);
  });

  it('o fundador vê no app que o teto foi atingido', async () => {
    const cenario = montarCenario(db);
    const sessaoDoFundador = await cenario.cadastrar(TELEFONE_DO_FUNDADOR);
    expect(await cenario.passaly.tetoDeSms({ sessaoDoFundador })).toEqual({
      ok: true,
      ultimoAtingidoEm: null,
      envioPausado: false,
    });

    await completarOTeto(cenario);

    expect(await cenario.passaly.tetoDeSms({ sessaoDoFundador })).toEqual({
      ok: true,
      ultimoAtingidoEm: new Date('2026-12-01T12:00:00-03:00'),
      envioPausado: true,
    });
  });

  it('no dia seguinte o fundador vê que o envio voltou', async () => {
    const cenario = montarCenario(db);
    const sessaoDoFundador = await atingirOTeto(cenario);
    cenario.relogio.avancar({ horas: 12 });

    expect(await cenario.passaly.tetoDeSms({ sessaoDoFundador })).toEqual({
      ok: true,
      ultimoAtingidoEm: new Date('2026-12-01T12:00:00-03:00'),
      envioPausado: false,
    });
  });

  it('só o fundador vê o aviso do teto', async () => {
    const cenario = montarCenario(db);
    const sessao = await cenario.cadastrar(TELEFONE);

    expect(await cenario.passaly.tetoDeSms({ sessaoDoFundador: sessao })).toEqual({
      ok: false,
      motivo: 'sem-permissao',
    });
  });

  it('no dia seguinte o envio volta', async () => {
    const cenario = montarCenario(db);
    await atingirOTeto(cenario);
    cenario.relogio.avancar({ horas: 12 });

    expect(await cenario.pedirCodigo(TELEFONE)).toEqual({ ok: true });
  });
});
