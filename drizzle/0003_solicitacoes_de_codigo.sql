-- "Pedido" é termo do glossário (o "quero" num Post). O registro do SMS pedido vira "Solicitação de código". Só renomeia: nenhum dado se perde.
ALTER TABLE "pedidos_de_codigo" RENAME TO "solicitacoes_de_codigo";--> statement-breakpoint
ALTER TABLE "solicitacoes_de_codigo" RENAME COLUMN "pedido_em" TO "solicitada_em";--> statement-breakpoint
ALTER INDEX "pedidos_de_codigo_telefone_pedido_em" RENAME TO "solicitacoes_de_codigo_telefone_solicitada_em";--> statement-breakpoint
ALTER INDEX "pedidos_de_codigo_pedido_em" RENAME TO "solicitacoes_de_codigo_solicitada_em";--> statement-breakpoint
ALTER TABLE "solicitacoes_de_codigo" RENAME CONSTRAINT "pedidos_de_codigo_pkey" TO "solicitacoes_de_codigo_pkey";
