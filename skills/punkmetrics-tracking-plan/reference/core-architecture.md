# Core de analytics: código de referência

Os trechos abaixo são o padrão que este skill recomenda, em TypeScript. Adapte a linguagem e a stack, mas mantenha as regras. A estrutura é esta:
- cliente (web ou app): `lib/analytics/`;
- servidor: um pacote ou módulo `server-analytics`;
- testes: um teste de cobertura do catálogo.

Os exemplos usam um produto com contas. Em produto sem contas (B2C), tire `account_*` do contexto, do `group` e do servidor, e marque o tráfego interno com `is_internal`. O resto não muda.

## 1. Entrada do catálogo

O tipo vive no genérico e a prioridade em runtime, para o teste listar o catálogo sem ler o fonte. O JSDoc é a descrição oficial do evento: ele vai para o export, para qualquer ferramenta externa e para a documentação.

```ts
// catalog/define.ts
export type PropValue = string | number | boolean | null | readonly string[]; // nunca objeto livre
export type EventProps = { readonly [key: string]: PropValue | undefined };
export type Priority = "P0" | "P1" | "P2";
export type EventSpec<P extends EventProps> = { readonly priority: Priority; readonly __props?: P };
export function event<P extends EventProps = Record<never, never>>(priority: Priority): EventSpec<P> {
  return { priority };
}

// catalog/project.ts: um arquivo por área, para cada frente editar só o seu
export const PROJECT_EVENTS = {
  /**
   * Projeto excluído, depois que a API confirma. Recusa e erro não contam aqui: saem em `project_delete_failed`.
   */
  project_deleted: event<{ project_id: string }>("P1"),
  /** Exclusão de projeto falhou. `error_kind` = `has_children` quando a hierarquia trava a exclusão. */
  project_delete_failed: event<{ project_id: string; error_kind: "has_children" | "other" }>("P2"),
};
```

O JSDoc responde três perguntas: **o que aconteceu**, **quando dispara** (e quando não) e **a nuance de leitura**.

## 2. `track` e contexto

```ts
export function track<E extends EventName>(event: E, ...[props]: PropsArgs<E>): void {
  const payload = { ...contextProperties(), ...props };   // a prop do evento vence a da sessão
  each((d) => d.track(event, payload));                    // cada destino roda em try/catch
}
```

O contexto é capturado **na hora do `track`**. Página fora do layout autenticado, como o checkout ou o callback de auth, precisa declarar a conta antes de rastrear (um hook de escopo de analytics, por exemplo). Sem isso o evento sai sem `account_id`.

Em frameworks com efeitos de componente, como React, quem declara a conta é o efeito do pai, e o efeito do filho roda antes dele. Evento que depende da conta e sai no mount de um filho deve ser disparado do componente que declara a conta, depois dela.

## 3. Interface de destino

```ts
export type AnalyticsDestination = {
  readonly name: string;
  readonly local?: boolean;              // console: continua recebendo com o rastreamento desligado
  track(event: string, props: Record<string, unknown>): void;
  identify?(userId: string): void;
  group?(accountId: string, traits?: { account_kind: "internal" | "customer" }): void;   // traits só enums
  reset?(): void;
  setTrackingAllowed?(allowed: boolean): void;  // opt-in/out e parada da gravação de sessão
};
```

- **Destino com nomes próprios:** traduza dentro do destino. No GTM, por exemplo: `dataLayer.push({ event: ga4Name ?? event, ...props })`, com o mapa `user_signed_up -> sign_up`, `user_logged_in -> login`, `checkout_started -> begin_checkout`, `checkout_completed -> purchase`, `page_viewed -> page_view`.
- **Alias legado:** `legacyName(event)` dentro do destino que tinha o nome antigo, com a data de remoção num comentário e no plano.

## 4. Ambientes e consentimento

```ts
// `env` é a forma de ler o ambiente da sua stack: import.meta.env, process.env ou a configuração de build do app.
export function realDestinationsEnabled(env) {
  if (env.ANALYTICS_IN_DEV === "true") return true;              // religar em dev para conferir um destino
  return env.IS_PRODUCTION_BUILD === true && env.USE_MOCKS !== "true";  // dev, mocks e testes nunca vão para produção
}
export function debugDestinationEnabled(env) {
  return env.ANALYTICS_DEBUG === "true";                         // destino console: imprime `[analytics] track <evento> {…}`
}
```

A decisão (consentimento, opt-out) tem três estados: `null`, `true` e `false`.
- Com `null`, os destinos reais esperam numa fila curta (por exemplo, 100 chamadas).
- Com `true`, a fila sai na ordem.
- Com `false`, a fila é descartada.

Os SDKs só são criados depois do `true`.

## 5. Servidor

```ts
serverTrack("subscription_started", { accountId, userId }, { plan_id, plan_kind });
```

- Só enfileira e **nunca lança**: está no caminho do request.
- O flush roda em intervalo, em lote, com fila máxima (descarta o mais antigo).
- Antes de enviar, consulta o opt-out e o `account_kind` das contas do lote. Se a consulta falhar, **não envia**: mandar dado de quem desligou o rastreamento é pior que perder o lote.
- Só liga em produção (`NODE_ENV=production` ou uma flag explícita). Sem configuração, é no-op.
- Todo evento sai com `account_id`, `account_kind` e `source: "server"`. O `distinct_id` é o usuário ou `account:<id>`.
- Uso de alto volume (API pública) vai agregado: um evento por combinação a cada N minutos, com contagens.
- Webhook de pagamento e afins só conta quando o banco muda de fato. Use `UPDATE ... WHERE` com a condição da mudança e `RETURNING`, ou o equivalente da sua stack; reenvio do provedor não conta.

## 6. Testes de varredura

```ts
const calls = files.flatMap(({ path, text }) =>
  [...text.matchAll(/\b(?:track|serverTrack)\(\s*"([a-z0-9_]+)"/g)].map((m) => ({ event: m[1], file: path })));
// todo nome do catálogo: exatamente 1 call; toda call: nome conhecido; nada de import de SDK fora do core;
// nenhuma prop chamada email|name|message|title|description|query|error no catálogo.
```

Inclua no mesmo arquivo o teste que reprova o export do catálogo (CSV ou JSON) desatualizado.

## 7. Onde fica cada peça

| Peça | Fica em |
|---|---|
| Catálogo tipado + JSDoc | `lib/analytics/catalog/<area>.ts` |
| Core (`track`, contexto, fila) | `lib/analytics/index.ts`, `context.ts` |
| Destinos | `lib/analytics/destinations/*.ts` |
| Page view ou screen view | assinatura do router, com o template da rota ou o nome da tela |
| Identidade | o contexto de auth chama `identify`; o logout chama `reset` |
| Grupo da conta | o layout autenticado declara a conta e o `account_kind` ativos |
| Servidor | pacote próprio com catálogo próprio e o mesmo vocabulário |
