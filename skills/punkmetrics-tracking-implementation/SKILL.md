---
name: punkmetrics-tracking-implementation
description: Use when implementing an approved tracking plan or event catalog in code, adding or fixing analytics events, writing tests that prove event counts, or loading, updating or reading events, descriptions and properties in an external tracking-plan tool (spreadsheet, Avo, Amplitude Data, Segment Protocols or similar), including cross-checking that code, export and that tool agree.
---

# Implementar o tracking e sincronizar o catálogo (método PunkMetrics)

## Visão geral

**Uma fonte, vários espelhos.** O catálogo no código, com tipo e JSDoc, é a fonte. O export (CSV/JSON), a documentação e qualquer ferramenta externa que guarde o catálogo são espelhos gerados dele, e um cross-check prova que todos concordam. Se o time governa o plano numa ferramenta, os nomes e as propriedades nascem lá e o catálogo no código espelha esse contrato. O cross-check é o mesmo.

Nada é dado como pronto sem quatro provas:
- um teste com o payload real;
- esse mesmo teste reprovando no código antigo;
- o evento visto no destino console;
- se o catálogo vive também numa ferramenta externa, o diff com ela vazio.

**REQUIRED BACKGROUND:** as convenções e a arquitetura do core estão no skill `punkmetrics-tracking-plan`. Sem plano aprovado, comece por ele.

## Pré-voo

1. Leia o plano e o catálogo. Localize o core, os testes de varredura e o comando de export.
2. Rode `git status` e confira a branch. Siga as regras do repo para branch, PR e commit. Na dúvida, trabalhe na branch atual e peça antes de criar outra.
3. Se o catálogo vive também numa ferramenta externa, confirme com o usuário qual é, como acessá-la (API, CLI, MCP, export ou só a interface) e se a credencial pode **escrever**. Comece por uma chamada de leitura.
4. **A ferramenta externa costuma estar em produção:** o time lê de lá, e validações ou painéis podem depender dela. Ler é livre. Toda escrita pede o OK do usuário, por etapa: mostre antes o que vai ser criado ou alterado.

## Ordem de implementação

1. **Fase A, fundação.** Core e destinos, migração dos eventos existentes com aliases, `page_viewed` ou `screen_viewed` no router, testes de varredura e gating por ambiente. Nenhum evento novo entra antes disso.
2. **Fase B, P0.** Cada P0 vem com o refactor de ponto único que ele pede: a mutação sobe para um lib compartilhado e recebe `source`. Os P0 de servidor entram aqui também, como a receita pelo webhook.
3. **Fase C, P1**, módulo a módulo.
4. **Fase D, P2** sob demanda, e o resto dos eventos do servidor.

## Cada evento, do mesmo jeito

1. **Entrada no catálogo.** `nome: event<Props>("P1")`, com o JSDoc dizendo o que aconteceu, quando dispara (e quando não) e a nuance de leitura.
2. **Um `track` só**, depois do `await` de sucesso, dentro da função de mutação.
3. **Falha**, quando é métrica de produto, em evento próprio `*_failed{error_kind}` com enum.
4. **Contexto certo no disparo.** Em produto com contas, a página fora do layout autenticado declara a conta antes de rastrear.
5. **Contagem única.** Pense em reload, voltar, remount, reenvio, reabrir link e sair e entrar. Use um id da transação (`session_id`) ou uma marca "uma vez por aparelho" (`claimOnce(key, id)` no armazenamento local, com fallback em memória).
   - A trava do cliente não cobre outro aparelho nem storage limpo. Quando a contagem exata importa (receita), a fonte é o evento do servidor, e o do cliente é confirmação de tela.
   - Corrigir a contagem não muda o significado, então o nome fica. Registre a data da correção no plano e na documentação: o dado de antes dela tem a armadilha antiga.

## Testes que provam

- **Payload real.** Renderize a tela de verdade, faça o clique de verdade e mocke a API com a resposta real. Confira que o evento saiu **uma vez** e com as props. Teste que "arruma" o payload não cobre nada.
- **Reprova no código antigo.** Faça uma cópia do arquivo corrigido, volte a versão anterior (`cp <arquivo> /tmp/novo && git show HEAD:<arquivo> > <arquivo>`), rode o teste e devolva a cópia (`cp /tmp/novo <arquivo>`). Teste novo que passa nas duas versões não testa a correção.
- **Contagem única.** Desmonte e monte de novo, recarregue com o mesmo id, saia e entre, e confira que não houve segundo evento.
- **Varredura e privacidade** verdes. Se o export ficou desatualizado, regenere-o com o comando do repo. O export gera o CSV (importação e docs) e o JSON (cross-check).
- **Navegador ou app:** suba com o destino console (a flag de debug do core, em mocks) e confira a linha `[analytics] track <evento> {…}`, com o contexto e as props. Confirme pelo console e pela URL ou tela, não pelo print.
- **Banco:** teste que toca um banco de produção não roda local, fica para o CI. Os testes rodam só num ambiente de teste, nunca com dado de cliente.
- **Em escala** (centenas de eventos):
  - todo evento tem um teste de disparo, agrupado por tela, e passa na varredura;
  - "reprova no código antigo" é obrigatório em toda correção e em todo refactor de evento que já existia;
  - no navegador ou no app, confira todos os P0 e uma amostra por módulo.

## Ferramenta externa: ler, escrever, conferir

Vale quando o catálogo vive também fora do código. Sem ferramenta externa, pule esta seção: o catálogo no código basta. O formato do export, as perguntas sobre a ferramenta e o script de cross-check estão em `reference/catalog-sync.md`.

**1. Ler antes de escrever:**
- Ache o projeto ou catálogo certo **pelo id**. Nunca crie um que já existe.
- Baixe os eventos e as propriedades atuais.
- Leia a regra de nomes, se houver. Algumas ferramentas recusam ou reescrevem nomes na criação: confira o nome que voltou.
- Responda às perguntas de `reference/catalog-sync.md`: em que escopo o nome é único, onde fica cada dado, o que o import faz com o que já existe.
- **Regra de nomes:** antes de gravar, passe os nomes do catálogo pela regra. Se ela recusaria ou reescreveria algum, **pare** e decida com o usuário entre ajustar a regra e ajustar o catálogo. Nome divergente quebra o cross-check.
- **Registre o que está implementado.** Um evento planejado e ainda sem `track` parece quebrado para quem monitora o catálogo. Se o usuário quiser o catálogo inteiro mesmo assim, prefixe a descrição com "Planejado (sem disparo ainda):" e avise. O cross-check vai acusar a diferença até o evento ser implementado, de propósito.

**2. Diff:** monte a lista de eventos novos, iguais e existentes-mas-diferentes. Compare a descrição, a prioridade e a área, o tipo, a conversão e as props (nome, tipo, obrigatória, valores). Mostre o resumo ao usuário e peça o OK.

**3. Escrever pelo caminho certo:**
- **Lote novo:** o import da ferramenta, com prévia, se houver. Faça antes um piloto com 1 a 3 eventos e releia, para ver o que o import fez com os tipos e com o que já existia.
- **Existentes-mas-diferentes:** edição evento a evento, porque um import pode pular o que já existe.
  - Antes de remover uma prop, veja se um painel, o contrato de dados ou o codegen usa ela.
  - **Renomear prop:** adicione a nova antes de tirar a antiga.
  - **Trocar o tipo** da mesma prop: remova e adicione de novo com o tipo certo, se a ferramenta não editar no lugar.
- **Descontinuar:** use o status da ferramenta. Sem status, prefixe a descrição com "Descontinuado até <data>: use `novo_nome`". Apague, com OK, depois do prazo do alias.
- **Escrita em volume sem lote, dry-run ou rollback:**
  1. Faça um piloto com 1 a 3 eventos e releia.
  2. Depois rode um script em sequência, que grava cada id criado num arquivo (a lista para desfazer) e para no primeiro erro.

**4. Conferir:** releia da ferramenta e refaça o diff, que tem que vir **vazio**.

## Quando o plano estiver errado

- Classifique como **bug** ou **desenho** (a revisão dos disparos está no skill de plano). Leve a lista ao usuário antes de corrigir.
- Não sobrecarregue um evento existente. Prefira um evento novo (`*_failed`, ou um `entry_point` novo) a mudar o que ele significa.
- A correção atualiza, juntos:
  - o código;
  - o JSDoc;
  - o export;
  - o plano ("Decisões");
  - a ferramenta externa, se houver;
  - a documentação externa (skill `punkmetrics-tracking-docs`).

  Os passos que gravam fora do repo pedem OK.
- Evento já publicado não é renomeado no lugar: crie o novo e deprecie o antigo, com alias no destino.

## Antes de dizer "pronto"

- Rode o suite inteiro do pacote e o typecheck.
- Faça a revisão dos disparos (passo 6 do `punkmetrics-tracking-plan`) nos eventos novos e alterados.
- Confira o estado real do PR antes de falar dele: `gh pr view <n> --json state,headRefOid`, ou o equivalente da sua forja. Um PR já mergeado não recebe commits novos, e eles precisam de outro PR.
- Depois do deploy, compare o catálogo com o que chega no destino, em 24h e em 7 dias: o que está definido e não chega, e o que chega sem estar no catálogo.
- Relate o que **não** foi verificado: o fluxo real no provedor de pagamento, o CI e o deploy.

## Erros comuns

| Erro | Correção |
|---|---|
| Teste que só passa (não reprova no código antigo) | Reverter temporariamente e ver falhar |
| Contar no estado ("plano já é X") | Contar por id da transação |
| Recusa no evento de sucesso | `*_failed` separado |
| Criar na ferramenta sem ler | Listar, achar pelo id, diff e OK |
| Achar que o import atualiza a descrição ou preserva os tipos | Piloto com 1 a 3 eventos, reler e editar evento a evento |
| Ignorar a regra de nomes | O nome gravado pode mudar; confira o retorno |
| Afirmar o estado do PR de memória | Consultar o estado real antes de falar |
