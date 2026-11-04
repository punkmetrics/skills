# Catálogo fora do código: formato, perguntas e cross-check

O formato do export vale para todo projeto. O resto vale quando o catálogo vive também numa ferramenta externa: planilha, Avo, Amplitude Data, Segment Protocols ou uma plataforma do time. O método é o mesmo em qualquer uma. O que muda é o acesso e o nome dos campos.

## Formato do export

Gere os dois arquivos do catálogo com um script (`analytics:export`) e trave-os com um teste que reprova export desatualizado.

**CSV do tracking plan.** Serve para importar em planilhas e ferramentas, e é a entrada do gerador de documentação (`punkmetrics-tracking-docs`). Uma linha por evento:

```csv
"Event","Description","Context","Type","Conversion","Parameters"
"checkout_canceled","Pessoa voltou do checkout sem pagar…","P1 · web · billing","action","no","plan_kind: string
entry_point: ""landing"" | ""upgrade_dialog"""
```

- **Description:** o JSDoc do catálogo, uma linha.
- **Context:** `P · superfície · área`, com as três partes. Superfície: `web`, `mobile` ou `server`.
- **Type:** `screenview` para page view e screen view, `action` para o resto.
- **Conversion:** `yes` nos eventos marcados como conversão no plano, `no` nos outros.
- **Parameters:** `nome: tipo` por linha. Enum entre aspas, `(opcional)` para prop opcional.

**JSON do cross-check.** Os mesmos dados, com o tipo das props:

```json
[
  {
    "name": "checkout_canceled",
    "description": "Pessoa voltou do checkout sem pagar…",
    "context": "P1 · web · billing",
    "type": "action",
    "conversion": false,
    "params": [{ "name": "plan_kind", "type": "string", "required": true }]
  }
]
```

## Conectar à ferramenta

- Use o que ela oferece: MCP ou CLI já configurados na sessão, a API, ou um export que o usuário sobe. Sem API, a escrita vira uma lista de alterações para o usuário aplicar na interface.
- Credencial em variável de ambiente, num arquivo fora do repo com `chmod 600`. Nunca em chat nem em commit.
- Antes de escrever, confirme por uma chamada de leitura quem é a credencial e se ela pode gravar. Erro 401 ou 403 na escrita costuma ser escopo da chave; 402 costuma ser limite do plano. Leve ao usuário, não contorne.

## Perguntas a responder antes da primeira escrita

| Pergunta | Por que importa | Como descobrir |
|---|---|---|
| Em que escopo o nome é único (projeto, ambiente, conta)? | Um nome que existe em outro escopo pode contar como existente | Documentação da ferramenta e leitura do estado atual |
| Existe regra de nomes? Ela recusa ou reescreve o nome na criação? | Nome divergente quebra o cross-check | Prévia, ou piloto com 1 evento |
| Onde fica cada dado: descrição, prioridade, área, tipo, conversão? | Campo sem lugar precisa de uma decisão | Documentação; registre o mapa no plano |
| O que o import faz com um evento que já existe? | Pode pular, sobrescrever ou duplicar | Piloto com 1 a 3 eventos e releitura |
| O import preserva o tipo e a obrigatoriedade das props? | Um import pode gravar tudo como `string` opcional | Piloto e releitura |
| Há status (ativo, descontinuado)? | Sem status, a descontinuação vai na descrição | Documentação |
| Há lote, dry-run e rollback? | Sem eles, a escrita em volume precisa de script com lista para desfazer | Documentação |
| Quais os limites de tamanho de nome, descrição e prop? | O catálogo tem que caber | Documentação |

Campo do catálogo sem lugar na ferramenta tem duas saídas: vai para um campo livre (a prioridade e a área na descrição, por exemplo) ou fica fora do cross-check. Decida com o usuário.

Antes de importar um CSV, confira o arquivo com a prévia da ferramenta, se houver: N eventos, 6 colunas e **0 descartados**.

## Cross-check (código, export e ferramenta)

**1. Baixe o estado da ferramenta** e normalize para o mesmo schema do JSON do export, num `external.json`. O adapter é um script pequeno, próprio de cada ferramenta. Traga os eventos com nome no catálogo, em qualquer escopo, e os do projeto que o catálogo não tem. Confira uma chamada antes de rodar em lote, porque o formato de saída pode mudar.

**2. Compare:**

```bash
node <dir do skill>/reference/cross-check.mjs catalog.json external.json
```

O script sai com 0 quando não há diferença e com 1 quando há, listando evento, campo e os dois valores. Duas opções:
- `--fields=description,conversion`: compara só esses campos do evento (o padrão é `description,context,type,conversion`). Use quando a ferramenta não guarda algum deles;
- `--prop-names-only`: compara só os nomes das props, sem tipo nem obrigatoriedade.

A comparação é pelo nome. Ela só vale depois de confirmar que a regra de nomes não reescreveu nenhum: se reescreveu, resolva antes.

**Depois de um import que achata os tipos**, o cross-check acusa tipo e obrigatoriedade em todas as props. Decida com o usuário:
- se o tipo importa, corrija prop a prop, com OK;
- se não importa, use `--prop-names-only`.
