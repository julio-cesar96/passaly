/** E.164: "+", país sem zero à esquerda e até 15 dígitos no total. */
const E164 = /^\+[1-9]\d{7,14}$/;

/**
 * Os 67 DDDs em uso no Brasil, conferidos em 2026-11-30 em
 * https://www.ddi-ddd.com.br/Codigos-Telefone-Brasil/ (que cita a Anatel). DDD novo entra aqui.
 */
const DDDS = new Set(
  [
    '11 12 13 14 15 16 17 18 19',
    '21 22 24 27 28',
    '31 32 33 34 35 37 38',
    '41 42 43 44 45 46 47 48 49',
    '51 53 54 55',
    '61 62 63 64 65 66 67 68 69',
    '71 73 74 75 77 79',
    '81 82 83 84 85 86 87 88 89',
    '91 92 93 94 95 96 97 98 99',
  ].flatMap((linha) => linha.split(' ')),
);

/** Celular do Brasil em E.164: +55, DDD e 9 dígitos começando por 9. Fixo tem 8 e fica de fora. */
const CELULAR_BRASILEIRO = /^\+55(\d{2})9\d{8}$/;

export function telefoneEmE164(texto: string): boolean {
  return E164.test(texto);
}

/** Só para celular +55 sai SMS: fixo, número de outro país e DDD que não existe não recebem o código. */
export function celularBrasileiro(e164: string): boolean {
  const ddd = dddDoCelular(e164);
  return ddd !== undefined && DDDS.has(ddd);
}

/** Tem o formato de celular +55, mas o DDD não existe: engano de digitação, não outro tipo de número. */
export function dddInexistente(e164: string): boolean {
  const ddd = dddDoCelular(e164);
  return ddd !== undefined && !DDDS.has(ddd);
}

/** O DDD, se o número tem formato de celular +55 (exista o DDD ou não). */
function dddDoCelular(e164: string): string | undefined {
  return CELULAR_BRASILEIRO.exec(e164)?.[1];
}

/**
 * O que a pessoa digita vira E.164: "(21) 99999-9999" → "+5521999999999". Quem digita "+" informa o
 * país. Serve à tela; o servidor só aceita E.164 pronto.
 */
export function paraE164(digitado: string): string | null {
  const limpo = digitado.replace(/[\s().-]/g, '');
  const candidato = limpo.startsWith('+') ? limpo : `+55${limpo.replace(/^0/, '')}`;
  const nacionalCompleto = limpo.startsWith('+') || /^\+55\d{10,11}$/.test(candidato);
  return nacionalCompleto && telefoneEmE164(candidato) ? candidato : null;
}

/**
 * Máscara para digitar e para mostrar: "21999999999" ou "+5521999999999" → "(21) 99999-9999". Número
 * de outro país, com 0 na frente ou comprido demais fica como está, para a pessoa ver o que digitou.
 */
export function mascararTelefone(texto: string): string {
  const digitos = texto.replace(/\D/g, '');
  const comPais = texto.trimStart().startsWith('+');
  const brasileiro = comPais
    ? /^55(\d{10,11})$/.exec(digitos)?.[1]
    : (/^(?:55|0)(\d{11})$/.exec(digitos)?.[1] ?? digitos);
  if (brasileiro === undefined) return `+${digitos}`;
  if (brasileiro.length > 11 || brasileiro.startsWith('0')) return brasileiro;

  const ddd = brasileiro.slice(0, 2);
  const numero = brasileiro.slice(2);
  if (!numero) return ddd && `(${ddd}`;
  const corte = numero.startsWith('9') || numero.length > 8 ? 5 : 4;
  const resto = numero.slice(corte);
  return `(${ddd}) ${numero.slice(0, corte)}${resto && `-${resto}`}`;
}
