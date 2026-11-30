import { LIMITES_DO_SMS } from '../../compartilhado/limites-do-sms.js';
import { AVISO_DO_SMS } from '../../compartilhado/textos.js';
import { api } from '../api.js';

/** Pede o código mandando a versão do aviso que está na tela. */
export async function pedirCodigo(telefone: string) {
  const resposta = await api.codigo.$post({
    json: { telefone, avisoVersao: AVISO_DO_SMS.versao },
  });
  if (resposta.status !== 200 && resposta.status !== 422)
    throw new Error('solicitação não atendida');
  return resposta.json();
}

type Recusa = Exclude<Awaited<ReturnType<typeof pedirCodigo>>, { ok: true }>;

const emMinutos = (minutos: number) => `${minutos} ${minutos === 1 ? 'minuto' : 'minutos'}`;

export function textoDaRecusa(recusa: Recusa): string {
  switch (recusa.motivo) {
    case 'telefone-invalido':
      return 'Confira o número. Use o DDD e o celular, como (21) 99999-9999.';
    case 'aguarde':
      return `Muitas tentativas. Peça outro código em ${emMinutos(recusa.minutos)}.`;
    case 'limite-da-hora':
      return `Você já pediu ${LIMITES_DO_SMS.porHora} códigos na última hora para este número. Peça outro em ${emMinutos(recusa.minutos)}.`;
    case 'so-celular-brasileiro':
      return 'Só aceitamos celular do Brasil (+55). Número fixo ou de outro país não recebe o código.';
    case 'limite-do-dia':
      return `Você já pediu ${LIMITES_DO_SMS.porDia} códigos hoje para este número. Tente de novo amanhã.`;
    case 'envio-pausado':
      return 'O envio de códigos está pausado por hoje. Tente de novo amanhã.';
    case 'envio-falhou':
      return 'Não conseguimos mandar o SMS. Tente de novo em alguns minutos.';
    case 'aviso-desatualizado':
      return 'O aviso desta tela mudou. Recarregue a página para ler a versão nova.';
  }
}
