CREATE TABLE "tetos_de_sms" (
	"dia" date PRIMARY KEY NOT NULL,
	"atingido_em" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE INDEX "pedidos_de_codigo_pedido_em" ON "pedidos_de_codigo" USING btree ("pedido_em");