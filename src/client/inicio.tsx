import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { Navigate } from '@tanstack/react-router';
import { api } from './api.js';
import { consultaDaSessao, sair } from './sessao.js';
import { AvisoDeErro, SEM_CONEXAO, Tela } from './tela.js';
import { Button } from './ui/button.js';

const formatoDataHora = new Intl.DateTimeFormat('pt-BR', {
  dateStyle: 'short',
  timeStyle: 'short',
  timeZone: 'America/Sao_Paulo',
});

function textoDoTeto({
  ultimoAtingidoEm,
  envioPausado,
}: {
  ultimoAtingidoEm: string | null;
  envioPausado: boolean;
}): string {
  if (!ultimoAtingidoEm) return 'nunca atingido.';
  const quando = formatoDataHora.format(new Date(ultimoAtingidoEm));
  return envioPausado
    ? `atingido hoje, ${quando}. Ninguém recebe código até a meia-noite.`
    : `envio normal. Atingido pela última vez em ${quando}.`;
}

/** Provisória: a lista de Posts e a landing vêm em outros tickets. */
export function Inicio() {
  const queryClient = useQueryClient();
  const { data: sessao } = useSuspenseQuery(consultaDaSessao);
  const tique = useQuery({
    queryKey: ['tique'],
    queryFn: async () => {
      const resposta = await api.tique.$get();
      if (!resposta.ok) throw new Error('Não foi possível consultar o tique');
      return resposta.json();
    },
  });
  const ehFundador = sessao.estado === 'sessao' && sessao.conta.papel === 'fundador';
  // Até o painel do fundador (#22): uma linha aqui avisa que o teto de SMS foi atingido (#8).
  const teto = useQuery({
    queryKey: ['teto-de-sms'],
    enabled: ehFundador,
    queryFn: async () => {
      const resposta = await api.fundador['teto-de-sms'].$get();
      if (!resposta.ok) throw new Error('Não foi possível consultar o teto de SMS');
      return resposta.json();
    },
  });
  const saida = useMutation({
    mutationFn: sair,
    onSuccess: async () => {
      await queryClient.fetchQuery({ ...consultaDaSessao, staleTime: 0 });
      queryClient.removeQueries({ queryKey: ['tique'] });
      queryClient.removeQueries({ queryKey: ['teto-de-sms'] });
    },
  });

  // Sair em outra aba ou sessão revogada.
  if (sessao.estado !== 'sessao') return <Navigate to="/entrar" replace />;
  const { apelido, bairro, papel } = sessao.conta;
  return (
    <Tela titulo={`Olá, ${apelido}`}>
      <p>
        Você entrou. Bairro: {bairro}.{papel === 'fundador' && ' Conta do fundador.'}
      </p>
      <p>
        Último tique:{' '}
        {tique.isPending
          ? 'carregando…'
          : tique.isError
            ? 'não foi possível consultar'
            : tique.data.ultimaExecucao
              ? formatoDataHora.format(new Date(tique.data.ultimaExecucao))
              : 'ainda não rodou'}
      </p>
      {ehFundador && (
        <p>
          Teto de SMS:{' '}
          {teto.isPending
            ? 'carregando…'
            : teto.isError
              ? 'não foi possível consultar. Recarregue a página.'
              : textoDoTeto(teto.data)}
        </p>
      )}
      <AvisoDeErro>{saida.isError && SEM_CONEXAO}</AvisoDeErro>
      <Button
        variant="outline"
        onClick={() => saida.mutate()}
        disabled={saida.isPending}
        focusableWhenDisabled
      >
        Sair
      </Button>
    </Tela>
  );
}
