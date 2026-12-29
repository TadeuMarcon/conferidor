# Conferidor da Planilha Financeira · Quiero Café

Ferramenta da Consultoria de Resultados que confere o Fluxo de Caixa das lojas antes do envio para a Análise Financeira. O franqueado abre um arquivo HTML no próprio computador e arrasta a planilha para dentro. As regras ficam neste repositório, no arquivo `motor.js`, e se atualizam sozinhas para toda a rede.

**Links principais**
- Repositório no GitHub (onde se publica o motor): **https://github.com/TadeuMarcon/conferidor**
- Motor no ar (o que os franqueados baixam): https://tadeumarcon.github.io/conferidor/motor.js
- Histórico de publicações: https://github.com/TadeuMarcon/conferidor/commits/main

> **Regra de ouro:** neste repositório, o arquivo das regras se chama sempre **`motor.js`**. Não renomeie, não crie outro nome e não mude de pasta. É esse nome exato que o conferidor dos franqueados procura.

---

## 1. Onde está cada coisa

| O quê | Onde | Observação |
|---|---|---|
| **Motor no ar** (as regras que os franqueados usam) | Repositório https://github.com/TadeuMarcon/conferidor, arquivo `motor.js` | Endereço público: https://tadeumarcon.github.io/conferidor/motor.js |
| **Logo e fonte da tela** | Este repositório: pasta `assets/` | `logo-oficial-horizontal.webp` e `QuieroSerif-Semi-Bold.woff2` |
| **Arquivo de cada versão do motor** | SharePoint: `FRANQUEADORA-ADM\Financeiro\Consultoria de Resultado\Conferidor` | Um arquivo por versão: `motor 0.6.0.js`, `motor 0.7.0.js`… |
| **Ferramenta dos franqueados** | Mesma pasta do SharePoint: `Conferidor Fluxo de Caixa.html` | É o arquivo enviado pelo informe do Yungas. Leva uma cópia do motor embutida, usada só sem internet. |
| **Registro de uso** | Formulário Google "Uso do Conferidor" e a planilha vinculada a ele | Uma linha por conferência, sem valores em R$. |
| **Este guia** | Este repositório (`README.md`) e a pasta do SharePoint (`LEIA-ME.md`) | Mesmo conteúdo nos dois lugares. |

---

## 2. Nomes e números de versão

- **No SharePoint**, cada versão fica guardada com o número no nome: `motor 0.6.0.js`. Assim existe o histórico completo, e qualquer versão pode ser recuperada.
- **No GitHub**, o arquivo se chama sempre **`motor.js`**, sem número. O GitHub também guarda o histórico de cada publicação.
- **O número que vale** é o que está dentro do arquivo, logo no início: `var VERSAO = "0.6.0";`. É por ele que o conferidor decide se a versão do GitHub é mais nova que a que já está no computador do franqueado.
- **Cada versão publicada precisa ter um número maior** que a anterior (0.6.0 → 0.6.1 → 0.7.0). Se o número for igual ou menor, os franqueados que já têm a versão anterior **não** recebem a nova.

---

## 3. Como publicar um motor novo (passo a passo)

Leva uns 2 minutos.

### Antes de subir
1. Pegue o arquivo novo. Ele vem de duas formas:
   - **Da conversa com o Claude:** o arquivo já se chama `motor.js`. Use esse.
   - **Da pasta do SharePoint:** o arquivo se chama `motor X.Y.Z.js`. **Faça uma cópia e renomeie a cópia para `motor.js`** antes de subir: clique com o botão direito > Copiar, Colar e, na cópia, botão direito > Renomear.
2. Abra o arquivo no Bloco de Notas e confira, na linha `var VERSAO = "…"`, que o número é **maior** que o da versão no ar. Para ver a versão no ar, abra https://tadeumarcon.github.io/conferidor/motor.js e procure `VERSAO` com Ctrl+F.

### Subir no GitHub
3. Abra **https://github.com/TadeuMarcon/conferidor** e entre com a conta TadeuMarcon.
4. Clique em **Add file** (acima da lista de arquivos) > **Upload files**.
5. Arraste o `motor.js` para a área "Drag files here". O GitHub substitui o arquivo anterior porque o nome é o mesmo.
   - Se aparecer um arquivo novo na lista, como `motor 0.7.0.js`, o nome estava errado: volte e renomeie para `motor.js`.
6. Role até o fim e, em "Commit changes", escreva o que mudou. Exemplo: `Motor 0.7.0 – nova regra de duplicados`.
7. Clique no botão verde **Commit changes**.

### Conferir se entrou no ar
8. Espere de 1 a 10 minutos e abra https://tadeumarcon.github.io/conferidor/motor.js. Com **Ctrl+F**, procure `VERSAO`: tem de aparecer o número novo. Se ainda aparecer o antigo, espere mais um pouco e recarregue com **Ctrl+F5**.
9. Abra o `Conferidor Fluxo de Caixa.html` no Chrome. Na barra lateral deve aparecer **"Regras vX.Y.Z · atualizadas"** com o ponto verde.
10. Faça uma conferência de teste com uma planilha qualquer.

Pronto: os franqueados recebem a versão nova na próxima vez que abrirem o conferidor com internet. Não é preciso reenviar o HTML.

### Guardar a versão
11. Garanta que a pasta do SharePoint tem o arquivo `motor X.Y.Z.js` dessa versão. Quando o Claude prepara o motor, ele já salva o arquivo lá.

---

## 4. Como voltar para uma versão anterior

Se uma versão nova trouxer um problema:

1. Na pasta do SharePoint, pegue o arquivo da última versão boa, por exemplo `motor 0.6.0.js`.
2. Faça uma cópia, renomeie para `motor.js` e abra no Bloco de Notas.
3. **Aumente o número da versão** para um número maior que o da versão com problema. Se a 0.7.0 deu problema, mude `var VERSAO = "0.6.0";` para `var VERSAO = "0.7.1";` e salve.
   - Sem esse passo, a volta não funciona: quem já baixou a 0.7.0 continua com ela, porque o conferidor sempre fica com o número mais alto.
4. Suba esse `motor.js` no GitHub como no passo a passo acima, com a descrição `Volta para as regras da 0.6.0`.

Enquanto isso, o próprio conferidor se protege. Se uma versão falhar ao conferir uma planilha, ele refaz a conferência com a última versão que funcionou naquele computador, mostra um aviso pedindo para avisar a Consultoria e não usa mais a versão defeituosa.

---

## 5. Como o conferidor escolhe a versão das regras

- Usa sempre a **mais nova** entre três: a do GitHub, a última baixada naquele computador e a embutida no arquivo HTML.
- **Sem internet ou com o GitHub fora do ar:** usa a última baixada naquele computador. Num computador que nunca baixou, usa a embutida.
- **GitHub lento:** espera até 8 segundos e segue com a última baixada.
- **Motor com erro de digitação, que nem abre:** é ignorado, e o conferidor continua com a versão anterior.
- **Motor que abre, mas falha ao conferir:** a conferência é refeita na hora com a última versão boa, e essa versão fica marcada como defeituosa naquele computador.
- **Contrato:** o motor declara `CONTRATO = 1`. Enquanto esse número não mudar, toda mudança de regra vai só pelo `motor.js`. Se um dia a tela precisar mudar para mostrar algo novo, o motor passa a declarar 2, e as telas antigas o ignoram sem quebrar. Só nesse caso é preciso reenviar o HTML aos franqueados.

---

## 6. Registro de uso

O formulário Google **Uso do Conferidor** recebe uma resposta a cada conferência, que cai na planilha vinculada (no formulário: aba Respostas > Ver no Planilhas). São registrados: loja, mês/ano, nome de quem conferiu, quantidade de pontos de Corrigir, Confirmar e Atenção, se o mês estava finalizado, versão das regras e da tela, um código do computador e os títulos dos pontos. **Nenhum valor em R$ é enviado.**

Cuidados:
- Não apague, não renomeie e não reordene as perguntas do formulário. Cada uma tem um código fixo que o conferidor usa.
- O formulário precisa continuar **publicado** e sem exigir login.

---

## 7. Para o franqueado (resumo do informe do Yungas)

1. Salvar o arquivo `Conferidor Fluxo de Caixa.html` no computador e abrir com **Chrome ou Edge**.
2. Salvar o Fluxo de Caixa no Excel, escolher o mês, digitar o nome e arrastar a planilha.
3. Ver o resultado: **Corrigir**, **Confirmar**, **Leitura do mês** e **Próximo passo**. Cada ponto tem o botão "Ver no manual".
4. Ajustar, conferir de novo até zerar o Corrigir, finalizar o mês e enviar para a Análise Financeira.

A planilha é lida no próprio computador. O conferidor não altera o arquivo e não envia valores para a internet.

---

## 8. Configuração dentro do HTML (só para referência)

No início do `Conferidor Fluxo de Caixa.html`, aberto no Bloco de Notas, fica o bloco `CONFIG`:
- `URL_MOTOR`: endereço do `motor.js` neste repositório. Não mude.
- `FORM_USO`: endereço e códigos do formulário de uso. Só mude se o formulário for recriado, gerando de novo o link pré-preenchido.
- `LINKS_MANUAIS`: links opcionais para os Manuais de Gestão (SharePoint ou Yungas), que aparecem em "Ver no manual".

Mexer no HTML exige reenviar o arquivo a todos os franqueados. Mudanças de regra vão sempre pelo `motor.js`.

---

## 9. Histórico de versões do motor

| Versão | O que mudou |
|---|---|
| 0.6.0 | Despesas fixas reconhecidas pelo fornecedor já usado nos meses anteriores. Quando não encontra, pergunta mostrando o mês anterior e os lançamentos novos. Duplicados: mesma data, ou datas diferentes só em despesas pagas uma vez por mês. Mesmo fornecedor com nomes diferentes (ex.: "Frigorífico Gallas" e "Abatedouro Gallas"). Mês em andamento ou em fechamento até o 5º dia útil: aviso, lembretes e Leitura do mês suspensa. Custo muito abaixo do padrão não sai mais como "Bem". |
| 0.5.0 | Leitura do mês por conta, comparada com o trimestre anterior e a mediana do ano. Rescisões e 13º comparados com as provisões. Projeções digitadas, mas iguais às abas dos meses, viram um item só em Confirmar. Regime tributário identificado pelas guias. |
| 0.4.1 | Contrato entre motor e tela, base do mecanismo de atualização segura. |
