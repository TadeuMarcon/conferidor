/* Motor de conferência do Fluxo de Caixa – Quiero Café
 * Este arquivo contém TODAS as regras. A versão hospedada online substitui a
 * versão embutida no HTML quando tem número de versão maior.
 */
(function () {
  var VERSAO = "0.7.1";
  // CONTRATO: formato do resultado que a tela entende. Só aumente junto com uma tela nova.
  // Resultado de conferir(): { corrigir:[item], confirmar:[item], analise:{positivos:[{texto,manual}],atencao:[{texto,manual}]},
  //   info:[texto], finalizado:bool, manualFinalizar:manual, avisos?:[texto], secoes?:[{titulo,subtitulo,cor:"r"|"a"|"n",itens:[item]}] }
  // item = { titulo, detalhe, linhas:[texto], manual:{fonte,secao,pag,texto} }
  var CONTRATO = 1;

  var MESES = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho",
    "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];

  // ---------- utilidades ----------
  function norm(s) {
    return String(s == null ? "" : s).normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .toLowerCase().replace(/\s+/g, " ").trim();
  }
  function brl(v) {
    return "R$ " + Number(v || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  function pct(v) { return (v * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + "%"; }
  function dataTxt(d) { return d ? String(d.d).padStart(2, "0") + "/" + String(d.m).padStart(2, "0") + "/" + d.y : "sem data"; }

  function serialParaData(n) {
    var ms = Date.UTC(1899, 11, 30) + Math.round(n) * 86400000;
    var dt = new Date(ms);
    return { y: dt.getUTCFullYear(), m: dt.getUTCMonth() + 1, d: dt.getUTCDate(), n: Math.round(n) };
  }
  function lerData(c) {
    if (!c) return null;
    if (c.t === "n" && typeof c.v === "number" && c.v > 20000 && c.v < 80000) return serialParaData(c.v);
    if (c.t === "d" && c.v instanceof Date) {
      var dt = c.v; return { y: dt.getFullYear(), m: dt.getMonth() + 1, d: dt.getDate(), n: Math.round((Date.UTC(dt.getFullYear(), dt.getMonth(), dt.getDate()) - Date.UTC(1899, 11, 30)) / 86400000) };
    }
    if (c.t === "s") {
      var mt = String(c.v).match(/^\s*(\d{1,2})\/(\d{1,2})\/(\d{2,4})\s*$/);
      if (mt) {
        var y = +mt[3]; if (y < 100) y += 2000;
        var n = Math.round((Date.UTC(y, +mt[2] - 1, +mt[1]) - Date.UTC(1899, 11, 30)) / 86400000);
        return { y: y, m: +mt[2], d: +mt[1], n: n, texto: true };
      }
    }
    return null;
  }

  // ---------- Referências aos Manuais de Gestão ----------
  var MPF = "Manual de Gestão – Planilha Financeira";
  var MANUAL = {
    finalizar: { fonte: MPF, secao: "Contextualização – Preenchimento da Planilha Financeira", pag: "2 e 3",
      texto: "Tudo o que é preenchido nas abas alimenta automaticamente a aba Indicadores. Depois de concluir o preenchimento e revisar os dados, o mês deve ser marcado como finalizado: só assim os resultados do mês entram corretamente no acumulado e na média do ano." },
    formulas: { fonte: MPF, secao: "Aba Saídas", pag: "20",
      texto: "Cada lançamento da aba Saídas impacta os indicadores conforme o grupo. Nunca preencha lançamentos com filtros ativos: isso faz as fórmulas se perderem. As colunas A a D calculam mês e ano de cada lançamento; sem elas, o valor não é somado em nenhum mês dos Indicadores." },
    grupos: { fonte: MPF, secao: "Aba Saídas e Aba Grupos", pag: "20 e 35",
      texto: "Os grupos válidos são Administrativo, Fornecedor Produto, Impostos, Limpeza, Pessoal, Royalties e Propaganda e Sócio Operador. A aba Grupos traz os fornecedores e funcionários cadastrados, que aparecem na coluna Para Quem. Manter o padrão nos registros facilita filtrar e consultar depois." },
    datas: { fonte: MPF, secao: "Aba Saídas – grupos e datas", pag: "21 a 29",
      texto: "Administrativo, Fornecedor de Produto e Limpeza são lançados pela data de vencimento. Pessoal é lançado pela competência (salário pago até o 5º dia útil entra com data do mês anterior). Em Impostos e Royalties e Propaganda a planilha ajusta sozinha para o mês de competência: lance pela data de vencimento da guia/boleto." },
    status: { fonte: MPF, secao: "Contextualização e Aba Saídas", pag: "3 e 20",
      texto: "Com o mês finalizado, os Indicadores consideram os lançamentos pagos. Revise o status de cada lançamento antes de finalizar o mês, para que os indicadores reflitam a realidade da loja." },
    duplicados: { fonte: MPF, secao: "Contextualização", pag: "2 e 3",
      texto: "Cada dado lançado impacta diretamente as análises mensais e o acumulado do ano. A constância e a acuracidade do preenchimento são o que tornam os indicadores confiáveis – um lançamento repetido infla a despesa do grupo." },
    fixas: { fonte: MPF, secao: "Aba Saídas – Administrativo, Impostos, Royalties e Pessoal", pag: "21 a 29",
      texto: "No Administrativo entram os custos de estrutura: aluguel, luz, água, condomínio, contador, telefone, sistemas, manutenções etc. Royalties e Fundo de Marketing e as guias de impostos são lançados pela data de vencimento e a planilha leva para o mês de competência. Em Pessoal entram salário líquido, adiantamento, FGTS, INSS, vale transporte, plano de saúde, freelancer e demais custos." },
    projecoes: { fonte: MPF, secao: "Aba Projeções", pag: "11 a 13",
      texto: "Para que as Entradas apareçam nos Indicadores, copie o quadro de Projeções e Realidade no rodapé da aba do mês e, na aba Projeções, no mês correspondente, clique com o botão direito e use Colar como vínculo. Assim qualquer ajuste na aba do mês é atualizado automaticamente." },
    entradas: { fonte: MPF, secao: "Aba Entradas", pag: "4 a 7",
      texto: "A aba do mês registra diariamente todo o faturamento por forma de pagamento, a partir do Relatório 4 – Resumo de Movimento do TOTVS (Tipo 3: Faturamento), respeitando o sinal de cada valor. A média de venda diária é usada para projetar o mês pelo número de dias de operação." },
    ifood: { fonte: MPF, secao: "Aba Entradas – taxa do iFood", pag: "8 e 9",
      texto: "As taxas das plataformas de delivery não são calculadas automaticamente. No Portal do Parceiro do iFood: Financeiro > mês > Ver detalhes > Taxas e comissões. O total aparece negativo no portal e deve ser lançado como POSITIVO no campo amarelo da linha do iFood." },
    cpv: { fonte: MPF + " (aprofundamento no Manual de Gestão – CPV)", secao: "Aba Saídas – Fornecedor de Produto e Limpeza", pag: "24, 26 a 28",
      texto: "Fornecedor de Produto recebe só o que impacta o CPV: insumos, embalagens de delivery, sacos de porcionamento, proteínas, hortifrúti etc., pela data de vencimento. Separe itens de uma mesma nota: limpeza vai para Limpeza e utensílios (UTE) da FJF vão para Administrativo; insumos da FJF (INS, EMB, LOJ, REF e CON) ficam em Fornecedor de Produto." },
    pessoal: { fonte: MPF + " (aprofundamento no Manual de Gestão – Despesa de Pessoal)", secao: "Aba Saídas – Pessoal", pag: "29 e 30",
      texto: "Pessoal é lançado pela competência: salários pagos até o 5º dia útil entram com data do mês anterior. Inclui salário líquido, consumo, vale transporte, plano de saúde, adiantamento, freelancer, taxa de serviço, FGTS, INSS, entre outros. A provisão do mês (aba Provisões) também compõe a despesa de Pessoal nos Indicadores." },
    provisoes: { fonte: MPF, secao: "Aba Provisões", pag: "14 a 20",
      texto: "A Base Cálculo de cada funcionário é o salário base do FGTS tirado da folha de pagamento (não o salário líquido), na linha do mês de competência; o Crédito é calculado automaticamente (22% ou 27% conforme o regime). 13º e férias pagos vão na coluna Débito com sinal negativo, com contrapartida em Saídas. Na rescisão, lance no Débito, negativo, o mesmo valor do Saldo final, para zerar o saldo – mesmo que a rescisão paga seja maior. Não edite os campos com fórmula." },
    socio: { fonte: MPF, secao: "Aba Saídas (grupo Sócio Operador) e Aba Sócios", pag: "20 e 34 a 35",
      texto: "O grupo Sócio Operador, na aba Saídas, recebe a remuneração do sócio que trabalha na operação. A distribuição de resultados entre os sócios é lançada na aba Sócios, respeitando a real geração de caixa da operação, e não entra nas despesas operacionais." },
    entrega: { fonte: MPF, secao: "Aba Saídas – Administrativo (logística própria no iFood)", pag: "25",
      texto: "Quando a loja usa logística própria no iFood, lança em Administrativo o valor pago pelo serviço de entrega e, com sinal negativo, o valor recebido dos clientes como taxa de entrega (Relatório 2 do TOTVS, opção Apenas Entrega). O custo final da entrega é a diferença entre os dois lançamentos." },
    emprestimo: { fonte: MPF, secao: "Aba Empréstimo", pag: "33 e 34",
      texto: "Na aba Empréstimo são lançados os valores pagos de empréstimos da loja, sempre com sinal negativo na coluna Valor. Esses lançamentos completam a visão das despesas operacionais e financeiras." },
    caixinha: { fonte: MPF + " (aprofundamento no Manual de Gestão – Despesa de Pessoal)", secao: "Aba Saídas – Impostos e Pessoal (taxa de serviço)", pag: "22, 29 a 31",
      texto: "Para lojas que pagam taxa de serviço, a retenção é dividida: metade com sinal negativo no grupo Impostos e metade com sinal negativo no grupo Pessoal. O Simples Nacional pode reter 20% e o Lucro Presumido/Real 33% do total arrecadado. Se a loja não considera a gorjeta na base dos impostos, não há retenção em Impostos e ela pode ser feita integralmente em Pessoal. A taxa de serviço do mês sai do Relatório 2 do TOTVS (Apenas Salão)." }
  };
  function refManual(t) {
    var k = norm(t);
    if (/provis/.test(k)) return MANUAL.provisoes;
    if (/formula|ocultas/.test(k)) return MANUAL.formulas;
    if (/data|ano fora/.test(k)) return MANUAL.datas;
    if (/grupo vazio|fora da lista/.test(k)) return MANUAL.grupos;
    if (/status|nao estao como pago|sem valor/.test(k)) return MANUAL.status;
    if (/duplicad/.test(k)) return MANUAL.duplicados;
    if (/regulares/.test(k)) return MANUAL.fixas;
    if (/taxa de entrega/.test(k)) return MANUAL.entrega;
    if (/emprestimo/.test(k)) return MANUAL.emprestimo;
    if (/dia sem venda/.test(k)) return MANUAL.entradas;
    if (/fora do padrao/.test(k)) return MANUAL.duplicados;
    if (/13|ferias|rescis/.test(k)) return MANUAL.provisoes;
    if (/socio operador/.test(k)) return MANUAL.socio;
    if (/^cpv/.test(k)) return MANUAL.cpv;
    if (/projecoes|vinculo|faturamento/.test(k)) return MANUAL.projecoes;
    if (/ifood/.test(k)) return MANUAL.ifood;
    if (/taxa de servico|retencao/.test(k)) return MANUAL.caixinha;
    if (/sem venda|dias trabalhados|sem entradas|nao encontrei a aba/.test(k)) return MANUAL.entradas;
    if (/^cpv/.test(k)) return MANUAL.cpv;
    if (/^pessoal/.test(k)) return MANUAL.pessoal;
    if (/provis|base/.test(k)) return MANUAL.provisoes;
    return null;
  }

  // aceita "Novembro", "Nov 26", "nov 2026", "NOVEMBRO"...
  function ehAbaMes(k, mes) {
    var nm = norm(MESES[mes - 1]);
    if (k === nm) return true;
    var m = k.match(/^([a-z]+)\.?\s*[-_/ ]?\s*(\d{2}|\d{4})?$/);
    return !!m && m[1].length >= 3 && nm.indexOf(m[1]) === 0;
  }

  function mesDaAba(k) { for (var i = 1; i <= 12; i++) if (ehAbaMes(k, i)) return i; return 0; }

  function criar(XLSX) {
    function cel(ws, r, c) { return ws ? ws[XLSX.utils.encode_cell({ r: r, c: c })] : null; }
    function val(ws, r, c) { var x = cel(ws, r, c); return x ? x.v : null; }
    function numTxt(v) {
      if (typeof v === "number") return v;
      if (v == null) return 0;
      var t = String(v).replace(/[R$\s]/g, "");
      if (t === "") return 0;
      if (/^-?[\d.]+,\d+$/.test(t)) t = t.replace(/\./g, "").replace(",", ".");
      else if (/^-?\d+,\d+$/.test(t)) t = t.replace(",", ".");
      return isNaN(+t) ? 0 : +t;
    }
    function num(ws, r, c) { return numTxt(val(ws, r, c)); }
    function ehTextoNumero(ws, r, c) { var x = cel(ws, r, c); return !!(x && x.t === "s" && /\d/.test(x.v) && numTxt(x.v) !== 0); }
    function vazio(x) { return !x || x.v == null || (typeof x.v === "string" && x.v.trim() === ""); }
    function acharAba(wb, teste) {
      for (var i = 0; i < wb.SheetNames.length; i++) if (teste(wb.SheetNames[i], norm(wb.SheetNames[i]))) return wb.SheetNames[i];
      return null;
    }

    // Abas que o motor precisa ler (usado para leitura parcial e mais rápida)
    function abasNecessarias(nomes, mes) {
      return nomes.filter(function (n) {
        var k = norm(n);
        return k === "saidas" || k === "indicadores" || k === "projecoes" || k === "grupos" ||
          k.indexOf("provis") === 0 || k.indexOf("emprestimo") === 0 || mesDaAba(k) > 0;
      });
    }

    function conferir(wb, op) {
      var M = op.mes, Y = op.ano, nomeMes = MESES[M - 1];
      var corrigir = [], confirmar = [], info = [];
      function add(lista, titulo, detalhe, linhas) { lista.push({ titulo: titulo, detalhe: detalhe || "", linhas: linhas || [], manual: refManual(titulo) }); }

      var nSai = acharAba(wb, function (n, k) { return k === "saidas"; });
      var nInd = acharAba(wb, function (n, k) { return k === "indicadores"; });
      var nPro = acharAba(wb, function (n, k) { return k === "projecoes"; });
      var nGru = acharAba(wb, function (n, k) { return k === "grupos"; });
      var nPrv = acharAba(wb, function (n, k) { return k.indexOf("provis") === 0; });
      var nMes = acharAba(wb, function (n, k) { return ehAbaMes(k, M); });
      var sai = wb.Sheets[nSai], ind = wb.Sheets[nInd], pro = wb.Sheets[nPro], gru = wb.Sheets[nGru], prv = wb.Sheets[nPrv], abaMes = wb.Sheets[nMes];

      if (!sai) { add(corrigir, "Não encontrei a aba Saídas", "Este arquivo não parece ser o Fluxo de Caixa padrão da Quiero Café."); return { corrigir: corrigir, confirmar: confirmar, info: info }; }

      // ---------- Grupos válidos ----------
      var gruposValidos = ["Impostos", "Fornecedor produtos", "Administrativo", "Limpeza", "Pessoal", "Royalties e Propaganda", "Sócio Operador"];
      if (gru) {
        var gl = [];
        for (var c = 1; c <= 7; c++) { var g = val(gru, 0, c); if (g) gl.push(String(g).trim()); }
        if (gl.length >= 5) gruposValidos = gl;
      }
      var gruposNorm = gruposValidos.map(norm);
      var statusValidos = ["pago", "a pagar", "projetado"];

      // ---------- Regime tributário ----------
      var regime = op.regime;
      if (!regime || regime === "auto") {
        regime = null; var porque = "";
      }

      // ---------- Leitura da aba Saídas (inteira) ----------
      var rg = XLSX.utils.decode_range(sai["!ref"]);
      var L = [];
      for (var r = 5; r <= rg.e.r; r++) {
        var cE = cel(sai, r, 4), cF = cel(sai, r, 5), cG = cel(sai, r, 6), cH = cel(sai, r, 7);
        if (vazio(cE) && vazio(cF) && vazio(cG) && vazio(cH)) continue;
        var d = lerData(cH);
        var grupo = vazio(cE) ? "" : String(cE.v).trim();
        var e = {
          linha: r + 1, grupo: grupo, gn: norm(grupo), para: vazio(cF) ? "" : String(cF.v).trim(),
          valor: cG && typeof cG.v === "number" ? cG.v : (cG && !isNaN(+cG.v) && cG.v !== "" ? +cG.v : null),
          venc: d, obs: val(sai, r, 8) == null ? "" : String(val(sai, r, 8)),
          status: val(sai, r, 9) == null ? "" : String(val(sai, r, 9)).trim(),
          fA: (cel(sai, r, 0) || {}).f || "", fB: (cel(sai, r, 1) || {}).f || "",
          fC: (cel(sai, r, 2) || {}).f || "", fD: (cel(sai, r, 3) || {}).f || ""
        };
        e.txt = norm(e.para + " " + e.obs);
        // competência: Impostos e Royalties contam no mês anterior ao vencimento
        if (d) {
          if (e.gn === "impostos" || e.gn === "royalties e propaganda") {
            e.cm = d.m === 1 ? 12 : d.m - 1; e.cy = d.m === 1 ? d.y - 1 : d.y;
          } else { e.cm = d.m; e.cy = d.y; }
        }
        L.push(e);
      }
      if (!regime) {
        var guias = L.filter(function (e) { return e.gn === "impostos" && e.valor > 0 && e.venc && e.venc.y >= Y - 1; });
        var temSimples = guias.some(function (e) { return /simples|\bdas\b/.test(e.txt); });
        var temPresumido = guias.some(function (e) { return /\bpis\b|cofins|irpj|csll|\bicms\b|\biss\b|darf/.test(e.txt); });
        var gruSimples = false;
        if (gru) for (var r0 = 2; r0 < 60; r0++) if (/simples/.test(norm(val(gru, r0, 1)))) gruSimples = true;
        if (temSimples && !temPresumido) { regime = "simples"; porque = "guias do Simples lançadas em Impostos"; }
        else if (temPresumido && !temSimples) { regime = "presumido"; porque = "guias de PIS/COFINS/IRPJ/CSLL lançadas em Impostos"; }
        else if (gruSimples) { regime = "simples"; porque = "Simples Nacional cadastrado na aba Grupos"; }
        else { regime = "presumido"; porque = "não encontrei guia do Simples"; }
        if (temSimples && temPresumido) porque += " (há guias dos dois regimes; se estiver errado, escolha o regime na tela)";
      } else porque = "escolhido na tela";
      function noMes(e) { return e.venc && e.cm === M && e.cy === Y; }
      function vencNoMes(e) { return e.venc && e.venc.m === M && e.venc.y === Y; }
      function desc(e) { return "Linha " + e.linha + " · " + (e.para || "(sem Para Quem)") + " · " + (e.valor == null ? "sem valor" : brl(e.valor)) + " · " + dataTxt(e.venc); }
      var LM = L.filter(noMes);
      var hoje = new Date(); var hojeN = Math.round((Date.UTC(hoje.getFullYear(), hoje.getMonth(), hoje.getDate()) - Date.UTC(1899, 11, 30)) / 86400000);

      info.push("Lançamentos lidos na aba Saídas: " + L.length.toLocaleString("pt-BR") + " (última linha usada: " + (L.length ? L[L.length - 1].linha.toLocaleString("pt-BR") : "-") + ")");
      info.push("Lançamentos de " + nomeMes + ": " + LM.length.toLocaleString("pt-BR"));
      info.push("Regime considerado: " + (regime === "simples" ? "Simples Nacional" : "Lucro Presumido / Real") + " (" + porque + ")");

      // ---------- 1. Fórmulas ocultas A–D (aba inteira, todos os meses) ----------
      // Compara cada fórmula com o padrão da própria planilha (o mais frequente), trocando o nº da linha por {r}.
      var padr = function (f, linha) { return f.replace(/(\$?[A-Z]{1,3}\$?)(\d+)/g, function (m0, c0, n0) { return c0 + (+n0 === linha ? "{r}" : n0); }); };
      var temDado = {}; L.forEach(function (e) { temDado[e.linha] = e; });
      var colNome = ["A", "B", "C", "D"];
      var problemas = {}; // linha -> [colunas]
      for (var cf = 0; cf < 4; cf++) {
        var cont = {}, porLinha = {};
        for (var rf = 5; rf <= rg.e.r; rf++) {
          var xf = cel(sai, rf, cf);
          if (xf && xf.f) { var k0 = padr(xf.f, rf + 1); cont[k0] = (cont[k0] || 0) + 1; porLinha[rf + 1] = k0; }
          else if (temDado[rf + 1]) porLinha[rf + 1] = null;
        }
        var canon = null, maxc = 0;
        Object.keys(cont).forEach(function (k1) { if (cont[k1] > maxc) { maxc = cont[k1]; canon = k1; } });
        Object.keys(porLinha).forEach(function (ln) { if (porLinha[ln] !== canon) (problemas[ln] = problemas[ln] || []).push(colNome[cf]); });
      }
      var comDado = [], semDado = [];
      Object.keys(problemas).map(Number).sort(function (a, b) { return a - b; }).forEach(function (ln) {
        var e = temDado[ln], cols = problemas[ln].join(", ");
        if (e) comDado.push(desc(e) + (e.venc ? " (" + MESES[e.venc.m - 1] + ")" : "") + " · coluna" + (problemas[ln].length > 1 ? "s " : " ") + cols + ": " +
          (cel(sai, ln - 1, colNome.indexOf(problemas[ln][0])) && cel(sai, ln - 1, colNome.indexOf(problemas[ln][0])).f ? "fórmula diferente do padrão" : "sem fórmula"));
        else semDado.push(ln);
      });
      if (comDado.length) add(corrigir, "Fórmulas das colunas ocultas A a D ausentes ou diferentes do padrão",
        "Esses lançamentos ficam fora dos Indicadores ou vão para o mês errado, inclusive em meses já finalizados. Reexiba as colunas A a D da aba Saídas, copie as fórmulas de uma linha correta e cole nestas linhas (sem filtro ativo).", comDado);
      if (semDado.length) {
        var faixas = [], ini = semDado[0], ant = semDado[0];
        for (var q = 1; q <= semDado.length; q++) { if (semDado[q] === ant + 1) { ant = semDado[q]; continue; } faixas.push(ini === ant ? "linha " + ini : "linhas " + ini + " a " + ant); ini = ant = semDado[q]; }
        add(corrigir, "Fórmulas ocultas com referência errada em linhas ainda vazias da aba Saídas",
          "Quando algo for lançado nessas linhas, o valor irá para o mês errado ou não entrará nos Indicadores. Isso costuma acontecer quando se usa Localizar e substituir (ex.: trocar 2025 por 2026) na aba inteira. Copie as fórmulas A–D de uma linha correta e cole nessas linhas.", faixas);
      }

      // ---------- 2. Grupo, status, valor e data ----------
      var semData = L.filter(function (e) { return !e.venc && (e.valor || e.para); });
      L.forEach(function (e) { if (e.venc && e.venc.n < 20000) { e.venc = null; } });
      var anoErrado = L.filter(function (e) { return e.venc && (e.venc.y < Y - 1 || e.venc.y > Y + 1); });
      var invalidas = semData.concat(anoErrado);
      if (invalidas.length) info.push("Lançamentos com data inválida, fora de qualquer mês (" + invalidas.length + "): linha " + invalidas.slice(0, 10).map(function (e) { return e.linha; }).join(", ") + (invalidas.length > 10 ? "…" : ""));

      var grupoInv = LM.filter(function (e) { return gruposNorm.indexOf(e.gn) < 0; });
      if (grupoInv.length) add(corrigir, "Grupo vazio ou fora da lista da aba Grupos",
        "Com grupo diferente da lista, o valor não entra em nenhum indicador.", grupoInv.map(function (e) { return desc(e) + " · grupo: \"" + (e.grupo || "vazio") + "\""; }));

      var semValor = LM.filter(function (e) { return e.valor == null || e.valor === 0; });
      if (semValor.length) add(corrigir, "Lançamentos sem valor", "Preencha o valor ou apague a linha, se o lançamento não existe.", semValor.map(desc));

      var statusInv = LM.filter(function (e) { return statusValidos.indexOf(norm(e.status)) < 0; });
      if (statusInv.length) add(corrigir, "Status vazio ou inválido", "Use Pago, A pagar ou Projetado.",
        statusInv.map(function (e) { return desc(e) + " · status: \"" + (e.status || "vazio") + "\""; }));

      var naoPago = LM.filter(function (e) {
        var s = norm(e.status);
        if (s === "pago" || statusValidos.indexOf(s) < 0) return false;
        return !(e.gn === "impostos" || e.gn === "royalties e propaganda");
      });
      if (naoPago.length) add(corrigir, "Lançamentos de " + nomeMes + " que não estão como Pago",
        "Com o mês finalizado, só entra nos Indicadores o que está como Pago. Se já foi pago, troque o status para Pago.",
        naoPago.map(function (e) { return desc(e) + " · " + e.status; }));

      // ---------- 4. Despesas que sempre existem ----------
      var proxMes = M === 12 ? "Janeiro" : MESES[M];
      var fixas = [
        { nome: "Aluguel", re: /alugu/ },
        { nome: "Energia elétrica (luz)", re: /\bluz\b|energia|\brge\b|ceee|cpfl|celesc|copel|equatorial|\benel\b|cemig|eletric|coprel|certel|creral|cooperluz/ },
        { nome: "Água", re: /\bagua\b|corsan|samae|casan|sanepar|dmae|semae|sabesp|aegea|saneamento/ },
        { nome: "Contador", re: /contad|contab|honorar/ },
        { nome: "Internet / telefone", re: /internet|\bclaro\b|\bvivo\b|\btim\b|\boi\b|telefon|fibra|banda larga|provedor/ },
        { nome: "Sistemas (TOTVS / TEF)", re: /totvs|\btef\b|olitecnica|qualita|sistema|software/ },
        { nome: "Royalties", re: /royalt/, grupo: "royalties e propaganda", prox: true },
        { nome: "Fundo de marketing", re: /fundo|marketing|\bfm\b/, grupo: "royalties e propaganda", prox: true },
        { nome: "Guia de impostos (" + (regime === "simples" ? "Simples Nacional" : "impostos do mês") + ")", grupo: "impostos", positivo: true, prox: true,
          re: regime === "simples" ? /simples|\bdas\b|imposto|guia/ : /./ },
        { nome: "FGTS", re: /fgts/ },
        { nome: "INSS", re: /inss|\bgps\b|dctf|previd|esocial/ },
        { nome: "Sócio operador", re: /./, grupo: "socio operador", soHist: true, multi: true }
      ];
      // Reconhecimento das despesas fixas:
      //  (a) pela palavra-chave no Para Quem / Observação;
      //  (b) pelo fornecedor já reconhecido em meses anteriores (ex.: "Empresa X Aluguel" em outubro
      //      faz "Empresa X" valer como aluguel em novembro). Nada é reconhecido por valor.
      var mesAnterior = function (mm, yy, n) { mm -= n; while (mm < 1) { mm += 12; yy--; } return { m: mm, y: yy }; };
      var casaChave = function (f, e) {
        if (f.grupo && e.gn !== f.grupo) return false;
        if (f.positivo && !(e.valor > 0)) return false;
        return f.re.test(e.txt) || (f.grupo && f.re.test(norm(e.para)));
      };
      var apelidosDe = {}; // nome da despesa -> { "fornecedor normalizado": grupo }
      fixas.forEach(function (f) {
        var ap = {};
        L.forEach(function (e) {
          if (!e.venc || !e.para || (e.cy > Y || (e.cy === Y && e.cm >= M))) return; // só meses anteriores
          if (!casaChave(f, e)) return;
          var completo = norm(e.para);
          var semChave = completo.split(" ").filter(function (w) { return !f.re.test(w); }).join(" ").replace(/[-–—:|/]+/g, " ").replace(/\s+/g, " ").trim();
          ap[completo] = e.gn;
          if (semChave.length >= 4 && semChave !== completo) ap[semChave] = e.gn;
          // nome que estava só na Observação (ex.: Para Quem "Aluguel", Observação "Land Haus")
          var obsSem = norm(e.obs).split(" ").filter(function (w) { return !f.re.test(w); }).join(" ").replace(/[-–—:|/]+/g, " ").replace(/\s+/g, " ").trim();
          if (obsSem.length >= 4 && !/^\d|referente|ref\b|mes\b|pagamento|parcela/.test(obsSem)) ap[obsSem] = e.gn;
        });
        apelidosDe[f.nome] = ap;
      });
      var reconhece = function (f, e) {
        if (casaChave(f, e)) return true;
        if (f.positivo && !(e.valor > 0)) return false;
        var ap = apelidosDe[f.nome], pn = norm(e.para);
        return !!(pn && ap[pn] && ap[pn] === e.gn);
      };
      var faltando = [];
      fixas.forEach(function (f) {
        if (LM.some(function (e) { return reconhece(f, e); })) return;
        if (f.soHist && ![1, 2, 3].some(function (b) { var mb0 = mesAnterior(M, Y, b); return L.some(function (e) { return e.venc && e.cm === mb0.m && e.cy === mb0.y && casaChave(f, e); }); })) return;
        var linha = f.nome + (f.prox ? " — vence em " + proxMes + "; se ainda não pagou, lance com status A pagar" : "");
        // último mês em que a despesa apareceu (até 3 meses antes)
        var ult = null;
        for (var b = 1; b <= 3 && !ult; b++) {
          var mb = mesAnterior(M, Y, b);
          var ach = L.filter(function (e) { return e.venc && e.cm === mb.m && e.cy === mb.y && reconhece(f, e); });
          if (ach.length) ult = { m: mb.m, lanc: ach };
        }
        if (ult && !f.prox) {
          var gruposUlt = {}; ult.lanc.forEach(function (e) { gruposUlt[e.gn] = e.grupo; });
          var vistos = {};
          for (var b2 = 1; b2 <= 3; b2++) { var mb2 = mesAnterior(M, Y, b2); L.forEach(function (e) { if (e.venc && e.cm === mb2.m && e.cy === mb2.y && e.para) vistos[norm(e.para)] = 1; }); }
          var ref = ult.lanc.reduce(function (a, e) { return a + (e.valor || 0); }, 0);
          var novos = LM.filter(function (e) { return gruposUlt[e.gn] && e.valor >= 50 && e.para && !vistos[norm(e.para)] && !fixas.some(function (g) { return g !== f && casaChave(g, e); }); })
            .sort(function (a, c) { return Math.abs(a.valor - ref) - Math.abs(c.valor - ref); }).slice(0, 3);
          linha = f.nome + ": em " + MESES[ult.m - 1] + " foi " + ult.lanc.map(function (e) { return "\"" + e.para + "\" " + brl(e.valor) + " (linha " + e.linha + ")"; }).join(" e ") + ". " +
            (novos.length ? "Lançamentos novos em " + Object.keys(gruposUlt).map(function (k) { return gruposUlt[k]; }).join("/") + " neste mês: " + novos.map(function (e) { return "\"" + e.para + "\" " + brl(e.valor) + " (linha " + e.linha + ")"; }).join(", ") + ". Algum deles é " + f.nome.toLowerCase() + "? Se for, escreva \"" + f.nome.split(" ")[0] + "\" na Observação." : "Não encontrei em " + nomeMes + ". Ficou faltando lançar?");
        }
        faltando.push(linha);
      });
      if (faltando.length) add(confirmar, "Despesas regulares que não encontrei em " + nomeMes,
        "Ficou faltando lançar ou foi lançado com outro nome? Dica: nas despesas fixas, escreva o tipo da despesa (Aluguel, Luz, Água, Contador…) na Observação.", faltando);

      // ---------- Possíveis duplicados ----------
      // Regra: mesmo grupo, mesmo fornecedor, mesmo valor e MESMA DATA. Em datas diferentes, só para
      // despesas que se pagam uma única vez no mês (aluguel, luz, água, internet, assinaturas…).
      var reUnica = /alugu|condom|luz|energia|rge|ceee|cpfl|celesc|copel|equatorial|enel|cemig|coprel|certel|agua|corsan|samae|casan|sanepar|dmae|semae|sabesp|aegea|saneamento|internet|claro|vivo|tim|oi|telefon|fibra|provedor|contad|contab|honorar|totvs|tef|sistema|software|spotify|deezer|netflix|youtube|globoplay|amazon prime|streaming|assinatura|mensalidade|plano de saude|unimed|seguro|iptu|alarme|monitoramento|royalt|fundo de marketing|simples|das/;
      var ehUnica = function (e) { return reUnica.test(e.txt) || fixas.some(function (f) { return !f.positivo && !f.prox && !f.multi && reconhece(f, e); }); };
      var mapa = {}, dups = [];
      LM.forEach(function (e) {
        if (e.valor == null || Math.abs(e.valor) < 20 || !e.venc) return;
        var k = e.gn + "|" + norm(e.para) + "|" + Math.round(e.valor * 100);
        (mapa[k] = mapa[k] || []).push(e);
      });
      Object.keys(mapa).forEach(function (k) {
        var g = mapa[k]; if (g.length < 2) return;
        g.sort(function (a, c) { return a.venc.n - c.venc.n || a.linha - c.linha; });
        var unica = g.some(ehUnica);
        if (unica) {
          dups.push("Linhas " + g.map(function (e) { return e.linha; }).join(" e ") + " · " + (g[0].para || "-") + " · " + brl(g[0].valor) + " · " +
            (g.every(function (e) { return e.venc.n === g[0].venc.n; }) ? g.length + " vezes em " + dataTxt(g[0].venc) : g.map(function (e) { return dataTxt(e.venc); }).join(", ")) + " · despesa que se paga uma vez por mês");
          return;
        }
        var porDia = {};
        g.forEach(function (e) { (porDia[e.venc.n] = porDia[e.venc.n] || []).push(e); });
        Object.keys(porDia).forEach(function (d) {
          var gd = porDia[d]; if (gd.length < 2) return;
          // mesma data, mas observações diferentes (ex.: freelancers diferentes) não contam
          var obsDif = {}; gd.forEach(function (e) { obsDif[norm(e.obs)] = 1; });
          if (Object.keys(obsDif).length === gd.length && gd.every(function (e) { return norm(e.obs); })) return;
          dups.push("Linhas " + gd.map(function (e) { return e.linha; }).join(" e ") + " · " + (gd[0].para || "-") + " · " + brl(gd[0].valor) + " · " + gd.length + " vezes em " + dataTxt(gd[0].venc));
        });
      });
      // Mesmo dia e mesmo grupo: valores quase iguais do mesmo fornecedor (ex.: 844,44 e 844,84)
      // ou valores iguais/quase iguais de fornecedores com nomes diferentes que compartilham uma
      // palavra própria (ex.: "Frigorífico Gallas" e "Abatedouro Gallas").
      var genericas = /^(ltda|eireli|me|epp|sa|cia|comercio|comercial|industria|distribuidora|distribuicao|distribuidor|atacado|atacadista|varejo|alimentos|alimento|bebidas|produtos|servicos|servico|frigorifico|abatedouro|mercado|supermercado|mercearia|padaria|fruteira|hortifruti|horti|laticinios|empresa|grupo|brasil|franqueadora|frete|transportes|transporte|loja|casa|central|nova|novo|sul|norte|para|pagamento|boleto|nota|fiscal)$/;
      var palavras = function (txt) { var o = {}; norm(txt).split(/[^a-z0-9]+/).forEach(function (w) { if (w.length >= 4 && !/^\d+$/.test(w) && !genericas.test(w)) o[w] = 1; }); return o; };
      var porGrupoDia = {};
      LM.forEach(function (e) { if (e.valor >= 100 && e.para && e.venc) { var k2 = e.gn + "|" + e.venc.n; (porGrupoDia[k2] = porGrupoDia[k2] || []).push(e); } });
      Object.keys(porGrupoDia).forEach(function (k2) {
        var g = porGrupoDia[k2];
        for (var i = 0; i < g.length; i++) for (var j = i + 1; j < g.length; j++) {
          var a = g[i], c = g[j];
          var mesmoValor = Math.round(a.valor * 100) === Math.round(c.valor * 100);
          var quase = Math.abs(a.valor - c.valor) <= Math.max(1, 0.001 * Math.max(a.valor, c.valor));
          if (!quase) continue;
          var mesmoNome = norm(a.para) === norm(c.para);
          if (mesmoNome && mesmoValor) continue; // já apontado acima
          var x = a.linha < c.linha ? a : c, y = a.linha < c.linha ? c : a;
          if (mesmoNome) { dups.push("Linhas " + x.linha + " e " + y.linha + " · " + x.para + " · " + brl(x.valor) + " e " + brl(y.valor) + " em " + dataTxt(x.venc) + " · valores quase iguais"); continue; }
          if (a.gn === "pessoal" || a.gn === "socio operador") continue; // nomes de pessoas: sobrenome igual não indica duplicidade
          var pa = palavras(a.para), pc = palavras(c.para);
          var comum = Object.keys(pa).filter(function (w) { return pc[w]; });
          if (comum.length) dups.push("Linhas " + x.linha + " e " + y.linha + " · \"" + x.para + "\" " + brl(x.valor) + " e \"" + y.para + "\" " + brl(y.valor) + " em " + dataTxt(x.venc) + " · mesmo fornecedor com nomes diferentes");
        }
      });
      if (dups.length) add(confirmar, "Possíveis lançamentos duplicados",
        "Mesmo fornecedor (ainda que com nomes diferentes) e mesmo valor na mesma data, ou despesa que se paga uma vez por mês lançada mais de uma vez. São lançamentos diferentes ou duplicados mesmo? Se duplicado, apague um deles.", dups);

      // ---------- 4b. Classificação de grupo (limpeza/utensílio em Fornecedor produtos) ----------
      var listaGrupo = {};
      if (gru) for (var cg = 1; cg <= 7; cg++) { var gnm = norm(val(gru, 0, cg)); listaGrupo[gnm] = {}; for (var rg2 = 2; rg2 < 200; rg2++) { var vv = val(gru, rg2, cg); if (vv) listaGrupo[gnm][norm(vv)] = 1; } }
      var soLimpeza = function (pn) { return listaGrupo["limpeza"] && listaGrupo["limpeza"][pn] && !(listaGrupo["fornecedor produtos"] || {})[pn]; };
      var malClass = [];
      LM.forEach(function (e) {
        if (e.gn !== "fornecedor produtos" || !(e.valor > 0)) return;
        var pn = norm(e.para);
        if (/limpeza|higien|descartav|sanitiz|detergen/.test(pn) || soLimpeza(pn)) malClass.push("Linha " + e.linha + " · " + e.para + " · " + brl(e.valor) + " · " + dataTxt(e.venc) + " → passar para Limpeza");
        else if (/utensil|\bute\b/.test(e.txt)) malClass.push("Linha " + e.linha + " · " + e.para + (e.obs ? " (" + e.obs + ")" : "") + " · " + brl(e.valor) + " · " + dataTxt(e.venc) + " → passar para Administrativo");
      });
      if (malClass.length) add(corrigir, "CPV: itens lançados em Fornecedor produtos que pertencem a outro grupo",
        "Fornecedor produtos é só o que entra no CPV (insumos e embalagens). Limpeza vai para Limpeza e utensílios vão para Administrativo; lançados aqui, eles inflam o CPV.", malClass);

      // ---------- 4c. Despesas regulares que caíram muito ----------
      var mesesAnt = [];
      for (var b1 = 1; b1 <= 3; b1++) { var mb = M - b1, yb = Y; if (mb < 1) { mb += 12; yb--; } mesesAnt.push({ m: mb, y: yb }); }
      var queda = [];
      fixas.forEach(function (f) {
        if (f.positivo || f.multi) return;
        var soma = function (mm, yy) { return L.filter(function (e) { return e.venc && e.cm === mm && e.cy === yy && e.valor > 0 && (!f.grupo || e.gn === f.grupo) && f.re.test(e.txt); }).reduce(function (a, e) { return a + e.valor; }, 0); };
        var atual = soma(M, Y);
        if (atual <= 0) return;
        var ant = mesesAnt.map(function (x) { return soma(x.m, x.y); }).filter(function (v) { return v > 0; });
        if (ant.length < 2) return;
        var refm = ant.slice().sort(function (a, b) { return a - b; })[Math.floor(ant.length / 2)];
        if (refm >= 300 && atual < 0.4 * refm) {
          var anterior = soma(mesesAnt[0].m, mesesAnt[0].y);
          queda.push(f.nome + ": só " + brl(atual) + " em " + nomeMes + ", contra " + brl(anterior) + " em " + MESES[mesesAnt[0].m - 1] + (f.prox ? " (pago em " + proxMes + ")" : ""));
        }
      });
      if (queda.length) add(confirmar, "Despesas regulares bem abaixo dos meses anteriores",
        "A conta principal do mês foi paga e lançada? Se foi lançada com outro nome ou em outra data, ajuste.", queda);

      // ---------- 4d. Sócio operador fora do padrão ----------
      var somaSO = function (mm, yy) { return L.filter(function (e) { return e.venc && e.gn === "socio operador" && e.venc.m === mm && e.venc.y === yy && e.valor > 0; }); };
      var soM = somaSO(M, Y), totSO = soM.reduce(function (a, e) { return a + e.valor; }, 0);
      var histSO = [];
      for (var k4 = 1; k4 <= 12; k4++) if (k4 !== M) histSO.push(somaSO(k4, Y).reduce(function (a, e) { return a + e.valor; }, 0));
      histSO = histSO.filter(function (v) { return v > 0; }).sort(function (a, b) { return a - b; });
      var medSO = histSO.length ? histSO[Math.floor(histSO.length / 2)] : 0;
      if (totSO >= 3000 && totSO > 2.5 * medSO) {
        var grandes = soM.filter(function (e) { return e.valor >= 1000; });
        add(confirmar, "Sócio operador: " + brl(totSO) + " em " + nomeMes + (medSO ? " (mediana da loja: " + brl(medSO) + ")" : ""),
          "É remuneração de sócio operador (pró-labore pelo trabalho na loja) ou retirada/distribuição de resultado? Distribuição entre sócios vai na aba Sócios, não em Saídas.",
          grandes.map(desc));
      }

      // ---------- 5. Projeções vinculadas (todos os meses) ----------
      var colReal = 2 * M; // B=Jan Projeção, C=Jan Realidade ...
      if (!abaMes) add(confirmar, "Não encontrei a aba de " + nomeMes, "Pelo manual, cada mês tem a sua aba de entradas, criada a partir da aba Modelo e com o nome do mês. Onde foram lançadas as entradas de " + nomeMes + "? Sem a aba, o conferidor não consegue checar dias de venda, taxa do iFood e taxa de serviço.");
      var fatMes = 0;
      var abaDoMes = {};
      wb.SheetNames.forEach(function (n) { var mm = mesDaAba(norm(n)); if (mm && !abaDoMes[mm]) abaDoMes[mm] = n; });
      var rodapeDe = function (ws) {
        if (!ws || !ws["!ref"]) return null;
        var rgx = XLSX.utils.decode_range(ws["!ref"]);
        for (var rr0 = 40; rr0 <= Math.min(rgx.e.r, 100); rr0++)
          for (var cc0 = 0; cc0 < 6; cc0++) if (/^dias trabalhados/.test(norm(val(ws, rr0, cc0)))) return rr0;
        return null;
      };
      var diasComVendaDe = function (ws, k) {
        if (!ws || !ws["!ref"]) return 0;
        var rgx = XLSX.utils.decode_range(ws["!ref"]), rt = -1;
        for (var rr = 0; rr <= Math.min(rgx.e.r, 120); rr++) if (/^total entradas/.test(norm(val(ws, rr, 0)))) { rt = rr; break; }
        if (rt < 0) return 0;
        var n = 0, ud = new Date(Date.UTC(Y, k, 0)).getUTCDate();
        for (var dd = 1; dd <= ud; dd++) if (num(ws, rt, dd + 1) > 0) n++;
        return n;
      };
      var fmt = function (v) { return typeof v === "number" ? v.toLocaleString("pt-BR", { maximumFractionDigits: 2 }) : String(v); };
      if (pro) {
        var rotulos = ["Dias trabalhados", "Média dia faturamento", "Média dia taxas de cartões", "Faturamento Mês", "Taxas Mês"];
        var probProj = [], digitIguais = [], digitDif = [];
        for (var k5 = 1; k5 <= 12; k5++) {
          var nAba = abaDoMes[k5], wsK = nAba ? wb.Sheets[nAba] : null, rod = rodapeDe(wsK);
          var tipos = {}; var exemplo = {};
          for (var lado = 0; lado < 2; lado++) {
            var col5 = 2 * k5 - 1 + lado; // Projeção, Realidade
            for (var i2 = 0; i2 < 5; i2++) {
              var cp = cel(pro, 2 + i2, col5);
              if (!cp) continue;
              var f5 = cp.f || "", fn = norm(f5);
              var ref = null;
              if (cp.t === "e" || /#ref/.test(fn)) ref = "ref";
              else if (f5) {
                var mRef = f5.match(/^'?([^'!]+)'?!/);
                if (mRef) { var mm2 = mesDaAba(norm(mRef[1])); if (mm2 && mm2 !== k5) ref = "outro:" + MESES[mm2 - 1] + "|" + mRef[1]; }
              } else if (typeof cp.v === "number") {
                var vAba = wsK && rod != null ? num(wsK, rod + i2, 6 + lado) : null;
                ref = "digitado";
                var igual = vAba != null && Math.abs(cp.v - vAba) <= Math.max(0.01, Math.abs(vAba) * 0.001);
                if (igual) ref = "igual";
                exemplo[ref + i2 + lado] = igual ? null : XLSX.utils.encode_cell({ r: 2 + i2, c: col5 }) + " digitado " + fmt(cp.v) + (vAba != null ? ", na aba " + fmt(vAba) : "");
              }
              if (ref) { tipos[ref] = tipos[ref] || []; tipos[ref].push(XLSX.utils.encode_cell({ r: 2 + i2, c: col5 })); if (!exemplo[ref + i2 + lado]) exemplo[ref + i2 + lado] = null; }
            }
          }
          Object.keys(tipos).forEach(function (t) {
            var cels = tipos[t], faixa = cels.length > 2 ? cels[0] + ":" + cels[cels.length - 1] : cels.join(", ");
            if (t === "ref") probProj.push(MESES[k5 - 1] + " (" + faixa + "): fórmula com #REF!, os Indicadores do mês ficam errados");
            else if (t === "igual") digitIguais.push(MESES[k5 - 1]);
            else if (t === "digitado") { var ex = Object.keys(exemplo).filter(function (x) { return x.indexOf("digitado") === 0 && exemplo[x]; }).map(function (x) { return exemplo[x]; }); probProj.push(MESES[k5 - 1] + ": valor digitado diferente da aba do mês (" + ex.slice(0, 2).join("; ") + (ex.length > 2 ? "; e mais " + (ex.length - 2) : "") + ")"); }
            else { var pr = t.split(":")[1].split("|"); probProj.push(MESES[k5 - 1] + " (" + faixa + "): puxa a aba " + pr[1] + " e repete os números de " + pr[0]); }
          });
          // dias trabalhados x dias com venda (meses já fechados)
          if (wsK && rod != null && k5 <= M) {
            var dInf = num(wsK, rod, 7), dVen = diasComVendaDe(wsK, k5);
            if (dVen > 3 && Math.abs(dInf - dVen) >= 3) probProj.push(MESES[k5 - 1] + ": a aba " + nAba + " informa " + fmt(dInf) + " dia(s) trabalhado(s), mas há venda lançada em " + dVen + " dias — corrija antes de refazer o vínculo");
          }
        }
        if (probProj.length) add(corrigir, "Aba Projeções: vínculos com as abas dos meses",
          "Refaça o Colar como vínculo a partir do rodapé da aba de cada mês listado.", probProj);
        if (digitIguais.length) {
          var faixaM = digitIguais.length > 2 && MESES.indexOf(digitIguais[digitIguais.length - 1]) - MESES.indexOf(digitIguais[0]) === digitIguais.length - 1 ? digitIguais[0] + " a " + digitIguais[digitIguais.length - 1] : digitIguais.join(", ");
          add(confirmar, "Aba Projeções com valores digitados (" + faixaM + ")",
            "Os valores batem com as abas dos meses, então não há erro hoje. Mas, digitados, eles não acompanham ajustes feitos depois na aba do mês. O ideal é refazer o Colar como vínculo.");
        }
        fatMes = num(pro, 5, colReal);
      }

      // ---------- 6. Aba do mês: dias, iFood, taxa de serviço ----------
      var arrecadado = 0, ifoodVendas = 0, ifoodTaxa = 0;
      if (abaMes) {
        var rgm = XLSX.utils.decode_range(abaMes["!ref"]);
        var linhaPorRotulo = function (re) {
          for (var rr = 0; rr <= Math.min(rgm.e.r, 120); rr++) if (re.test(norm(val(abaMes, rr, 0)))) return rr;
          return -1;
        };
        var somaLinha = function (rr) { var s = 0; for (var cc = 2; cc <= 32; cc++) { var x = cel(abaMes, rr, cc); if (x && typeof x.v === "number" && !x.f) s += x.v; } return s; };
        var rTot = linhaPorRotulo(/^total entradas/);
        var diasComVenda = 0, diasZerados = [];
        if (rTot >= 0) {
          var ultimoDia = new Date(Date.UTC(Y, M, 0)).getUTCDate();
          var primeiro = -1, ultimo = -1, temVenda = [];
          for (var dd = 1; dd <= ultimoDia; dd++) { var v = num(abaMes, rTot, dd + 1); temVenda[dd] = v > 0; if (v > 0) { diasComVenda++; if (primeiro < 0) primeiro = dd; ultimo = dd; } }
          var dsAbre = {}, dsTot = {}, dsVen = {};
          for (var d1 = 1; d1 <= ultimoDia; d1++) { var wd = new Date(Date.UTC(Y, M - 1, d1)).getUTCDay(); dsTot[wd] = (dsTot[wd] || 0) + 1; if (temVenda[d1]) dsVen[wd] = (dsVen[wd] || 0) + 1; }
          for (var wd2 = 0; wd2 < 7; wd2++) dsAbre[wd2] = (dsVen[wd2] || 0) > (dsTot[wd2] || 0) / 2;
          for (var d2 = primeiro; d2 > 0 && d2 <= ultimo; d2++) if (!temVenda[d2] && dsAbre[new Date(Date.UTC(Y, M - 1, d2)).getUTCDay()]) diasZerados.push(String(d2).padStart(2, "0") + "/" + String(M).padStart(2, "0"));
          if (diasComVenda === 0) add(corrigir, "Aba " + nomeMes + " sem entradas lançadas", "Lance o faturamento diário pelo Relatório 4 do TOTVS.");
          if (diasZerados.length) add(confirmar, "Dias sem venda lançada na aba " + nomeMes,
            "Neste dia da semana a loja costuma abrir. Ficou fechada (feriado, por exemplo) ou faltou lançar as entradas?", diasZerados);
          var rDias = linhaPorRotulo(/^dias trabalhados/);
          var rDiasR = -1, cDias = 7;
          for (var rr2 = 55; rr2 <= Math.min(rgm.e.r, 90); rr2++) for (var cc2 = 0; cc2 < 6; cc2++) if (/^dias trabalhados/.test(norm(val(abaMes, rr2, cc2)))) { rDiasR = rr2; }
          if (rDiasR >= 0) {
            var diasInf = num(abaMes, rDiasR, cDias);
            if (diasComVenda > 0 && Math.abs(diasInf - diasComVenda) >= 1)
              add(confirmar, "Dias trabalhados de " + nomeMes, "Na aba " + nomeMes + " (Realidade) estão " + diasInf + " dias, mas há venda lançada em " + diasComVenda + " dias. Qual é o número correto?");
          }
        }
        // Taxa lançada em dia sem venda: o rodapé calcula Taxas Mês = média das taxas por dia × dias trabalhados,
        // então um dia com taxa e sem venda entra na média e não nos dias, e as taxas do mês ficam subestimadas.
        var rFatD = linhaPorRotulo(/^total entradas/), rTaxD = linhaPorRotulo(/^somatorio das taxas/);
        if (rFatD >= 0 && rTaxD >= 0) {
          var somaT = 0, nT = 0, nDias = 0, diasSemVenda = [];
          for (var cc5 = 2; cc5 <= 32; cc5++) {
            var fv = num(abaMes, rFatD, cc5), tv = num(abaMes, rTaxD, cc5);
            if (fv > 0) nDias++;
            if (tv > 0) { somaT += tv; nT++; if (!(fv > 0)) diasSemVenda.push(cc5); }
          }
          if (diasSemVenda.length && nT && nDias) {
            var naPlanilha = somaT / nT * nDias, falta = somaT - naPlanilha;
            if (falta > Math.max(50, 0.01 * somaT)) {
              var linhasD = diasSemVenda.map(function (cc6) {
                var formas = [];
                for (var rr6 = 1; rr6 <= Math.min(rgm.e.r, 60); rr6++) {
                  if (norm(val(abaMes, rr6, 0)) !== "(taxa)") continue;
                  var xt6 = cel(abaMes, rr6, cc6); if (xt6 && typeof xt6.v === "number" && xt6.v !== 0) formas.push(String(val(abaMes, rr6 - 1, 0) || "").trim() + " " + brl(xt6.v));
                }
                return "Dia " + (cc6 - 1) + ": taxa lançada (" + (formas.join(", ") || brl(num(abaMes, rTaxD, cc6))) + ") sem venda nesse dia";
              });
              linhasD.push("Taxas do mês na planilha: " + brl(naPlanilha) + ", quando o total lançado é " + brl(somaT) + " (" + brl(falta) + " a menos nos Indicadores)");
              add(corrigir, "Aba " + nomeMes + ": taxa lançada em dia sem venda",
                "O rodapé da aba calcula as taxas do mês pela média por dia × dias trabalhados. Uma taxa lançada num dia sem venda entra na média, mas não nos dias trabalhados, e as taxas do mês ficam menores do que são. Passe a taxa para um dia que tenha venda (se o mês todo foi lançado num único dia, para a mesma coluna das vendas).", linhasD);
            }
          }
        }
        var rIf = linhaPorRotulo(/^ifood/);
        if (rIf >= 0) {
          var vendIf = somaLinha(rIf); ifoodVendas = vendIf;
          var rTx = rIf + 1;
          if (/taxa/.test(norm(val(abaMes, rTx, 0))) && vendIf > 0) {
            var tx = 0, temTx = false;
            for (var c3 = 1; c3 <= 34; c3++) { var x3 = cel(abaMes, rTx, c3); if (x3 && typeof x3.v === "number" && !x3.f && x3.v !== 0) { tx += x3.v; temTx = true; } }
            ifoodTaxa = tx;
            if (!temTx) add(corrigir, "Taxa do iFood de " + nomeMes + " não lançada", "Pegue o total de Taxas e comissões no Portal do Parceiro (Financeiro > " + nomeMes + ") e lance como valor POSITIVO no campo amarelo da linha (taxa) do iFood.");
            else if (tx < 0) add(corrigir, "Taxa do iFood de " + nomeMes + " lançada negativa (" + brl(tx) + ")", "No portal o valor aparece negativo, mas na planilha deve ser lançado como POSITIVO.");
          }
        }
        var rTs = linhaPorRotulo(/^taxa de servico/);
        if (rTs >= 0) arrecadado = Math.abs(somaLinha(rTs));
      }

      // ---------- 7. Leitura do mês (conta a conta, com cautela) ----------
      var analise = { positivos: [], atencao: [], contas: [] };
      function bom(t, m) { analise.positivos.push({ texto: t, manual: m || null }); }
      var mediana = function (a) { var b = a.slice().sort(function (x, y) { return x - y; }); if (!b.length) return 0; var h = Math.floor(b.length / 2); return b.length % 2 ? b[h] : (b[h - 1] + b[h]) / 2; };
      var media = function (a) { return a.length ? a.reduce(function (x, y) { return x + y; }, 0) / a.length : 0; };
      var R0 = function (v) { return "R$ " + Math.round(v).toLocaleString("pt-BR"); };
      var pp = function (v) { return (v * 100).toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + "%"; };
      // provisão do mês (coluna "Total provisionado": créditos + débitos do mês)
      var provDe = {};
      if (prv) for (var rp = 4; rp <= 15; rp++) { var dpv = lerData(cel(prv, rp, 2)); if (dpv && dpv.y === Y) provDe[dpv.m] = num(prv, rp, 4); }
      var provCredDeb = function (k) { // créditos e débitos do mês k, somando as colunas de cada funcionário
        var out = { cred: 0, deb: 0 }; if (!prv) return out;
        var rgq = XLSX.utils.decode_range(prv["!ref"]), rk = -1;
        for (var rq = 4; rq <= 15; rq++) { var dq = lerData(cel(prv, rq, 2)); if (dq && dq.m === k && dq.y === Y) rk = rq; }
        if (rk < 0) return out;
        for (var cq = 4; cq <= rgq.e.c; cq++) if (norm(val(prv, 2, cq)) === "base calculo") { out.cred += num(prv, rk, cq + 1); out.deb += num(prv, rk, cq + 2); }
        return out;
      };
      // classificação dos lançamentos de Pessoal
      var catPes = function (e) {
        var t = e.txt;
        if (/rescis|13|decimo|ferias/.test(t)) return "cobertos";
        if (/freela|free lanc|diaria|\bextra\b/.test(t)) return "freelancers";
        if (/fgts|inss|\bgps\b|dctf|esocial|sindic|contribui/.test(t)) return "encargos";
        if (/vale|\bvt\b|transp|plano|saude|odont|aliment|refei|consumo|cesta|exame|unimed|farmac/.test(t)) return "beneficios";
        if (/servi|reten|gorjet|caixinha|taxa/.test(t)) return "taxa";
        return "folha";
      };
      var nomesCat = { folha: "Salários e adiantamentos", encargos: "Encargos (FGTS, INSS)", beneficios: "Benefícios e consumo", freelancers: "Freelancers", taxa: "Taxa de serviço (repasse e retenção)", cobertos: "Rescisões, férias e 13º pagos" };
      var reschDe = function (k) { // primeiros nomes com rescisão lançada nas provisões no mês k
        var out = []; if (!prv) return out;
        var rgq = XLSX.utils.decode_range(prv["!ref"]), rk = -1;
        for (var rq = 4; rq <= 15; rq++) { var dq = lerData(cel(prv, rq, 2)); if (dq && dq.m === k && dq.y === Y) rk = rq; }
        if (rk >= 0) for (var cq = 4; cq <= rgq.e.c; cq++) if (norm(val(prv, 2, cq)) === "base calculo" && /rescis/.test(norm(val(prv, rk, cq + 3)))) out.push(norm(val(prv, 1, cq)).split(" ")[0]);
        return out;
      };
      var dadosMes = function (k) {
        var fat = pro ? num(pro, 5, 2 * k) : 0, tax = pro ? num(pro, 6, 2 * k) : 0;
        var d = { k: k, fat: fat, tax: tax, imp: 0, cpv: 0, adm: 0, pes: 0, lim: 0, roy: 0, so: 0, prov: provDe[k] || 0, pesCat: {}, forn: {}, admItens: {} };
        var resc = reschDe(k);
        L.forEach(function (e) {
          if (!e.venc || e.valor == null) return;
          var noK = e.venc.m === k && e.venc.y === Y, compK = e.cm === k && e.cy === Y;
          if (e.gn === "impostos" && compK) d.imp += e.valor;
          if (e.gn === "royalties e propaganda" && compK) d.roy += e.valor;
          if (!noK) return;
          if (e.gn === "fornecedor produtos") { d.cpv += e.valor; var f = e.para || "(sem nome)"; d.forn[f] = (d.forn[f] || 0) + e.valor; }
          if (e.gn === "administrativo") { d.adm += e.valor; var a = e.para || "(sem nome)"; d.admItens[a] = (d.admItens[a] || 0) + e.valor; }
          if (e.gn === "limpeza") d.lim += e.valor;
          if (e.gn === "socio operador") d.so += e.valor;
          if (e.gn === "pessoal") {
            d.pes += e.valor;
            var c = catPes(e); var pn = norm(e.para).split(" ")[0];
            if (c === "folha" && pn && resc.indexOf(pn) >= 0) c = "cobertos";
            d.pesCat[c] = (d.pesCat[c] || 0) + e.valor;
          }
        });
        d.pesTot = d.pes + d.prov;
        d.res = d.fat - d.tax - d.imp - d.cpv - d.adm - d.pesTot - d.lim - d.roy;
        return d;
      };
      var atual = null;
      fatMes = pro ? num(pro, 5, colReal) : 0;
      if (fatMes > 0) { atual = dadosMes(M); info.push("Faturamento de " + nomeMes + " (Projeções/Realidade): " + brl(fatMes)); }
      else if (pro && abaMes) add(corrigir, "Faturamento de " + nomeMes + " zerado na aba Projeções", "Verifique o vínculo da aba Projeções com a aba " + nomeMes + ".");
      // meses de comparação: finalizados, antes do mês conferido, sem meses parciais
      var hist = [];
      if (ind && atual) {
        for (var k = 1; k < M; k++) if (norm(val(ind, 4, 1 + 2 * (k - 1))) === "mes finalizado") { var dk = dadosMes(k); if (dk.fat > 0) hist.push(dk); }
        var mf = mediana(hist.map(function (h) { return h.fat; }));
        hist = hist.filter(function (h) { return h.fat >= 0.5 * mf; });
      }
      var tri = hist.slice(-3);
      if (atual && hist.length >= 3) {
        var nomesTri = tri.map(function (h) { return MESES[h.k - 1].slice(0, 3).toLowerCase(); }).join(", ");
        info.push("Leitura do mês comparada com o trimestre anterior (" + nomesTri + ") e com a mediana de " + hist.length + " meses finalizados do ano.");
        // tendência de faturamento
        var fT = media(tri.map(function (h) { return h.fat; })), fA = mediana(hist.map(function (h) { return h.fat; }));
        var caindo = tri.length === 3 && tri[2].fat < tri[1].fat && tri[1].fat < tri[0].fat;
        var subindo = tri.length === 3 && tri[2].fat > tri[1].fat && tri[1].fat > tri[0].fat;
        var conta = function (id, nome, valor, pctA, pctT, pctAno, menorMelhor, destaques, man) {
          var acima = pctA - Math.max(pctT, pctAno), abaixo = Math.min(pctT, pctAno) - pctA;
          var st = "neutro";
          var refMin = Math.min(pctT, pctAno), refMax = Math.max(pctT, pctAno);
          if (menorMelhor && refMin > 0.02 && pctA < 0.6 * refMin) {
            st = "atencao"; destaques = ["Muito abaixo do padrão da loja (" + pp(pctA) + " contra " + pp(pctT) + " no trimestre). Antes de comemorar, confira se falta lançar algo no mês" + (id === "pes" ? " (folha, adiantamentos, FGTS, INSS, benefícios)" : id === "cpv" ? " (compras e boletos de fornecedores)" : "") + "."];
          } else if (!menorMelhor && refMax > 0 && pctA > refMax + 0.12) {
            st = "atencao"; destaques = ["Muito acima do padrão da loja (" + pp(pctA) + " contra " + pp(pctT) + " no trimestre). Pode faltar lançamento de despesas no mês; confira antes de considerar o resultado."];
          } else if (menorMelhor) { if (pctA > pctT + 0.015 && pctA > pctAno + 0.015) st = "atencao"; else if (pctA <= refMin * 1.03 + 0.0005) st = "bem"; }
          else { if (pctA < pctT - 0.03 && pctA < pctAno - 0.03) st = "atencao"; else if (pctA >= refMax - 0.005) st = "bem"; }
          analise.contas.push({ id: id, conta: nome, valor: valor, pct: pctA, trimestre: pctT, ano: pctAno, status: st, destaques: st === "atencao" ? destaques : [], manual: man || null });
          return st;
        };
        // Faturamento
        var dTri = atual.fat / fT - 1;
        var stF = "neutro", destF = [];
        if (atual.fat >= Math.max(fT, fA) * 0.98) stF = "bem";
        if (atual.fat < fT * 0.92 && atual.fat < fA * 0.92) { stF = "atencao"; }
        if (caindo) destF.push("O faturamento vem caindo nos últimos meses: " + tri.map(function (h) { return MESES[h.k - 1].slice(0, 3).toLowerCase() + " " + R0(h.fat); }).join(" → ") + " → " + nomeMes.slice(0, 3).toLowerCase() + " " + R0(atual.fat) + ".");
        if (subindo) destF.push("O faturamento vem subindo nos últimos meses: " + tri.map(function (h) { return MESES[h.k - 1].slice(0, 3).toLowerCase() + " " + R0(h.fat); }).join(" → ") + ".");
        if (atual.fat > fA * 1.25) destF.push("Mês bem acima do padrão da loja. Vale entender o que puxou (evento, sazonalidade, ação comercial) para repetir.");
        if (stF === "atencao") destF.unshift("Abaixo do trimestre anterior e da mediana do ano. O que explica a queda?");
        analise.contas.push({ id: "fat", conta: "Faturamento", valor: atual.fat, pct: null, trimestre: fT, ano: fA, status: stF, destaques: destF, manual: null, emReais: true });
        if (stF === "bem") bom("Faturamento de " + R0(atual.fat) + ", acima ou em linha com o trimestre anterior (" + R0(fT) + ") e com a mediana do ano (" + R0(fA) + ").");
        // contas de despesa (% do faturamento)
        var pctDe = function (key) { return { a: atual[key] / atual.fat, t: media(tri.map(function (h) { return h[key] / h.fat; })), y: mediana(hist.map(function (h) { return h[key] / h.fat; })) }; };
        // CPV: fornecedores que mais subiram contra o trimestre
        var varItens = function (campo, n) {
          var base = {}; tri.forEach(function (h) { Object.keys(h[campo]).forEach(function (f) { base[f] = (base[f] || 0) + h[campo][f] / tri.length; }); });
          var nomesF = {}; Object.keys(atual[campo]).concat(Object.keys(base)).forEach(function (f) { nomesF[f] = 1; });
          return Object.keys(nomesF).map(function (f) { return { f: f, a: atual[campo][f] || 0, b: base[f] || 0, d: (atual[campo][f] || 0) - (base[f] || 0) }; })
            .filter(function (x) { return x.b >= 0 && x.d > Math.max(300, 0.003 * atual.fat); }).sort(function (x, y) { return y.d - x.d; }).slice(0, n);
        };
        var c1 = pctDe("cpv");
        var dC = varItens("forn", 3).map(function (x) { return x.f + ": " + R0(x.a) + " (média do trimestre " + R0(x.b) + ")"; });
        var cpvTri = media(tri.map(function (h) { return h.cpv; }));
        if (atual.cpv <= cpvTri * 1.02 && atual.fat < fT) dC = ["As compras não subiram (" + R0(atual.cpv) + " contra " + R0(cpvTri) + " em média no trimestre): o CPV subiu em % porque o faturamento caiu. Vale ajustar as compras ao novo ritmo de vendas."].concat(dC.length ? ["Mesmo assim, estes fornecedores subiram:"].concat(dC) : []);
        else if (dC.length) dC.unshift("Compras do mês: " + R0(atual.cpv) + " contra " + R0(cpvTri) + " em média no trimestre. Fornecedores que mais subiram:");
        var stC = conta("cpv", "CPV", atual.cpv, c1.a, c1.t, c1.y, true, dC.length ? dC.concat(["Confira se há compra de outro mês, item de outro grupo ou estoque acima do normal."]) : ["Confira se há compra de outro mês, item de outro grupo ou estoque acima do normal."], MANUAL.cpv);
        // Pessoal: por tipo de gasto, separando o que é coberto pela provisão
        var c2 = pctDe("pesTot");
        var dP = [];
        var cats = ["folha", "encargos", "beneficios", "freelancers", "taxa"];
        cats.forEach(function (c) {
          var a = atual.pesCat[c] || 0, b = media(tri.map(function (h) { return h.pesCat[c] || 0; }));
          if (a - b > Math.max(500, 0.004 * atual.fat)) {
            if (c === "taxa" && b < 0) dP.push("Taxa de serviço: " + (a < 0 ? "retenção de " + R0(a) : "sem retenção lançada no mês") + ", contra " + R0(b) + " em média no trimestre. A retenção menor aumenta o Pessoal");
            else dP.push(nomesCat[c] + ": " + R0(a) + " (média do trimestre " + R0(b) + (b > 0 ? ", +" + Math.round((a / b - 1) * 100) + "%" : "") + ")");
          }
        });
        var cob = atual.pesCat.cobertos || 0, cd = provCredDeb(M);
        if (cob > 0) {
          var dif = cob + cd.deb; // débitos são negativos
          dP.push("Rescisões, férias e 13º pagos: " + R0(cob) + ", com " + R0(-cd.deb) + " de débito nas provisões. " +
            (Math.abs(dif) <= Math.max(500, 0.15 * cob) ? "Esses pagamentos são compensados pela provisão e não pesam no resultado." :
              dif > 0 ? "O que passou do provisionado (" + R0(dif) + ") pesa no mês; confira se todos os débitos foram lançados nas provisões." :
                "O débito nas provisões está maior que o pago (" + R0(-dif) + "); confira os valores."));
        }
        var stP = conta("pes", "Pessoal", atual.pesTot, c2.a, c2.t, c2.y, true, dP.length ? dP : ["Nenhum tipo de gasto subiu de forma isolada; o aumento vem do conjunto da folha ou do faturamento menor."], MANUAL.pessoal);
        // Administrativo
        var c3 = pctDe("adm");
        var dA = varItens("admItens", 3).map(function (x) { return x.f + ": " + R0(x.a) + " (média do trimestre " + R0(x.b) + ")"; });
        var stA = conta("adm", "Administrativo", atual.adm, c3.a, c3.t, c3.y, true, dA.length ? ["Itens que mais subiram:"].concat(dA) : ["Confira manutenções, reformas ou compras pontuais lançadas no mês."], MANUAL.fixas);
        var c4 = pctDe("lim"); conta("lim", "Limpeza", atual.lim, c4.a, c4.t, c4.y, true, ["Confira se há item de limpeza de outro mês ou estoque acima do normal."], MANUAL.cpv);
        // Resultado operacional
        var c5 = pctDe("res");
        var dR = [];
        [["cpv", "CPV"], ["pesTot", "Pessoal"], ["adm", "Administrativo"], ["lim", "Limpeza"], ["roy", "Royalties e FM"], ["imp", "Impostos"]].forEach(function (g) {
          var esp = media(tri.map(function (h) { return h[g[0]] / h.fat; })) * atual.fat, d = atual[g[0]] - esp;
          if (d > 0.01 * atual.fat) dR.push(g[1] + ": " + R0(d) + " acima do padrão do trimestre");
        });
        var soT = media(tri.map(function (h) { return h.so; }));
        if (atual.so - soT > 0.01 * atual.fat) dR.push("Sócio operador: " + R0(atual.so) + " (média do trimestre " + R0(soT) + ")");
        if (atual.fat < fT * 0.95) dR.push("Faturamento " + Math.round((1 - atual.fat / fT) * 100) + "% abaixo do trimestre, o que aumenta o peso dos custos fixos");
        conta("res", "Resultado operacional", atual.res, c5.a, c5.t, c5.y, false, dR.length ? ["O que mais pesou:"].concat(dR) : [], null);
        // positivos
        analise.contas.forEach(function (c) {
          if (c.status === "bem" && c.id !== "fat") bom(c.conta + " em " + pp(c.pct) + (c.id === "res" ? "" : " do faturamento") + ", em linha ou melhor que o trimestre anterior (" + pp(c.trimestre) + ") e a mediana do ano (" + pp(c.ano) + ").");
        });
        // freelancers e royalties (sinais isolados, mesmo sem a conta estar em atenção)
        var frA = atual.pesCat.freelancers || 0, frMax = Math.max.apply(null, hist.map(function (h) { return h.pesCat.freelancers || 0; }).concat([0]));
        if (frA > 1000 && frA > 1.5 * frMax && stP !== "atencao") analise.contas.push({ id: "free", conta: "Freelancers", valor: frA, pct: frA / atual.fat, trimestre: media(tri.map(function (h) { return (h.pesCat.freelancers || 0) / h.fat; })), ano: mediana(hist.map(function (h) { return (h.pesCat.freelancers || 0) / h.fat; })), status: "atencao", destaques: ["Maior valor do ano (antes, no máximo " + R0(frMax) + "). Foi pelo movimento maior ou por falta de escala fixa?"], manual: MANUAL.pessoal });
        var r1 = pctDe("roy");
        if (r1.y > 0.02 && r1.a < 0.7 * Math.min(r1.t, r1.y)) analise.contas.push({ id: "roy", conta: "Royalties e FM", valor: atual.roy, pct: r1.a, trimestre: r1.t, ano: r1.y, status: "atencao", destaques: ["Pagos em " + proxMes + ". Falta lançar algum boleto ou houve abatimento?"], manual: MANUAL.fixas });
        // textos curtos (compatibilidade com telas antigas)
        analise.contas.forEach(function (c) {
          if (c.status !== "atencao") return;
          var cab = c.emReais ? c.conta + ": " + R0(c.valor) + " (trimestre " + R0(c.trimestre) + ", ano " + R0(c.ano) + ")." : c.conta + ": " + pp(c.pct) + (c.id === "res" ? "" : " do faturamento") + " (trimestre " + pp(c.trimestre) + ", ano " + pp(c.ano) + ").";
          analise.atencao.push({ texto: cab + (c.destaques.length ? " " + c.destaques.join(" ") : ""), manual: c.manual });
        });
      } else if (atual) {
        info.push("Leitura do mês não feita: são necessários pelo menos 3 meses finalizados para comparar.");
      }
      // Lançamentos já feitos do mês seguinte
      var mN = M === 12 ? 1 : M + 1, yN = M === 12 ? Y + 1 : Y;
      var LN = L.filter(function (e) { return e.venc && e.venc.m === mN && e.venc.y === yN; });
      var pagoFuturo = L.filter(function (e) { return e.venc && norm(e.status) === "pago" && e.venc.n > hojeN && e.valor >= 100; });
      var mapaN = {}, dupN = [];
      LN.forEach(function (e) { if (!(e.valor >= 300)) return; var kk = e.gn + "|" + norm(e.para) + "|" + Math.round(e.valor * 100); (mapaN[kk] = mapaN[kk] || []).push(e); });
      Object.keys(mapaN).forEach(function (kk) { var g = mapaN[kk]; if (g.length === 2 && (g[0].venc.n === g[1].venc.n || ehUnica(g[0]))) dupN.push(g[0].para + " " + brl(g[0].valor) + " (linhas " + g[0].linha + " e " + g[1].linha + ")"); });
      if (pagoFuturo.length || dupN.length) {
        var dst = [];
        if (pagoFuturo.length) dst.push("Vencimento futuro já marcado como Pago (se ainda não pagou, deixe A pagar): " + pagoFuturo.slice(0, 5).map(function (e) { return "linha " + e.linha + " " + e.para + " " + brl(e.valor) + " (" + dataTxt(e.venc) + ")"; }).join("; ") + (pagoFuturo.length > 5 ? " e mais " + (pagoFuturo.length - 5) : "") + ".");
        if (dupN.length) dst.push("Possíveis duplicados já em " + MESES[mN - 1] + ": " + dupN.join("; ") + ".");
        analise.contas.push({ id: "prox", conta: "Já lançado de " + MESES[mN - 1], valor: null, status: "atencao", destaques: dst, manual: MANUAL.status });
        analise.atencao.push({ texto: dst.join(" "), manual: MANUAL.status });
      }

      // ---------- 7b. Contas muito fora do padrão da loja ----------
      if (atual && hist && hist.length >= 2) {
        var tri7 = hist.slice(-3), foraP = [];
        [["tax", "Taxas (cartões e apps)", "confira se a taxa de cada forma de pagamento está na mesma coluna (dia) das vendas e se a taxa do iFood foi lançada"],
         ["cpv", "CPV", "confira se falta lançar compras, se há compra de outro mês ou duplicada"],
         ["pesTot", "Pessoal", "confira se falta lançar folha, adiantamentos, FGTS, INSS ou benefícios, ou se há folha de outro mês"],
         ["adm", "Administrativo", "confira se falta lançar aluguel, contas ou contador, ou se há despesa duplicada ou de outro mês"],
         ["lim", "Limpeza", "confira se há compra de limpeza faltando, duplicada ou de outro mês"],
         ["roy", "Royalties e FM", "confira se os boletos de royalties e fundo de marketing foram lançados (vencimento no mês seguinte)"]].forEach(function (g) {
          var pa = atual[g[0]] / atual.fat, pt = tri7.reduce(function (a, h) { return a + h[g[0]] / h.fat; }, 0) / tri7.length;
          if (!(pt > 0.005)) return;
          if ((pa < 0.6 * pt || pa > 1.5 * pt) && Math.abs(pa - pt) >= 0.008)
            foraP.push(g[1] + ": " + pct(pa) + " do faturamento em " + nomeMes + ", contra " + pct(pt) + " em média no trimestre anterior (" + (pa < pt ? "bem abaixo" : "bem acima") + "): " + g[2] + ".");
        });
        if (foraP.length) add(confirmar, "Contas muito fora do padrão da loja em " + nomeMes,
          "Uma variação tão grande em relação aos meses anteriores costuma indicar lançamento faltando, duplicado ou no mês errado.", foraP);
      }

      // ---------- 8. Provisões ----------
      if (prv) {
        var rgp = XLSX.utils.decode_range(prv["!ref"]);
        var linhaMes = {};
        for (var rp2 = 4; rp2 <= 15; rp2++) { var dd2 = lerData(cel(prv, rp2, 2)); if (dd2) linhaMes[dd2.m] = rp2; }
        var desligadosAbertos = [], semBase = [], baseBaixa = [], saldoNeg = [], totaisDigitados = [], saldoMaoDeslig = [], saldoMaoAtivo = [], saldoAntTexto = [];
        var totalBaseMes = 0, tem13NoMes = false;
        var emps = [];
        for (var cc4 = 4; cc4 <= rgp.e.c; cc4++) {
          if (norm(val(prv, 2, cc4)) !== "base calculo") continue;
          var nome = String(val(prv, 1, cc4) || "").trim();
          if (!nome || /^funcion/.test(norm(nome))) continue;
          emps.push({ nome: nome, c: cc4 });
        }
        // primeiro nome (ou dois, se repetido) para casar com a coluna Para Quem
        var cont1 = {};
        emps.forEach(function (p) { var t = norm(p.nome).split(" ")[0]; cont1[t] = (cont1[t] || 0) + 1; });
        emps.forEach(function (p) {
          var cc4 = p.c, nome = p.nome;
          var temResc = false, ultBase = 0, baseM = 0, deb13M = 0, debM = 0, cred = 0, deb = 0;
          var saldoIni = num(prv, 3, cc4);
          if (ehTextoNumero(prv, 3, cc4)) saldoAntTexto.push(nome);
          for (var m = 1; m <= 12; m++) {
            var rr4 = linhaMes[m]; if (rr4 == null) continue;
            var b = num(prv, rr4, cc4), cCred = cel(prv, rr4, cc4 + 1);
            var pctProv = 0.22;
            if (cCred && cCred.f) { var mp = cCred.f.match(/\*\s*(\d+(?:[.,]\d+)?)\s*%/); if (mp) pctProv = parseFloat(mp[1].replace(",", ".")) / 100; }
            cred += cCred && cCred.f ? b * pctProv : num(prv, rr4, cc4 + 1);
            var dv = num(prv, rr4, cc4 + 2); deb += dv;
            var mot = norm(val(prv, rr4, cc4 + 3));
            if (b > 0) ultBase = m;
            if (m === M) { baseM = b; if (dv < 0) debM += dv; if (/13|decimo/.test(mot) && dv < 0) { deb13M += -dv; tem13NoMes = true; } }
            if (m <= M && /rescis|deslig|demiss/.test(mot)) temResc = true;
          }
          // saldo recalculado (não confia em totais digitados)
          var saldo = saldoIni + cred + deb;
          var cSaldo = cel(prv, 17, cc4);
          var saldoNaMao = cSaldo && !cSaldo.f && Math.abs(numTxt(cSaldo.v) - saldo) > 1;
          [[16, cc4 + 1, "total de Crédito", cred], [16, cc4 + 2, "total de Débito", deb]].forEach(function (t) {
            var x = cel(prv, t[0], t[1]);
            if (x && !x.f && typeof x.v === "number" && Math.abs(x.v - t[3]) > 1) totaisDigitados.push(nome + " · " + t[2] + " digitado (" + brl(x.v) + ") em vez de fórmula · saldo real " + brl(saldo));
          });
          totalBaseMes += baseM;
          var ultTxt = ultBase ? MESES[ultBase - 1] : "nenhum";
          var desligadoSemResc = !temResc && ((ultBase > 0 && ultBase < M - 1) || (ultBase === 0 && saldoIni > 0 && M > 1));
          if (Math.abs(saldo) > 1) {
            if (temResc) (saldoNaMao ? saldoMaoDeslig : desligadosAbertos).push(nome + ": " + brl(saldo) + (saldoNaMao ? " (Saldo final digitado " + brl(numTxt(cSaldo.v)) + ")" : " · último mês com base: " + ultTxt));
            else if (saldoNaMao) saldoMaoAtivo.push(nome + ": saldo real " + brl(saldo) + ", Saldo final digitado " + brl(numTxt(cSaldo.v)) + " · último mês com base: " + ultTxt);
            else if (desligadoSemResc) saldoMaoAtivo.push(nome + ": " + brl(saldo) + " · sem base desde " + ultTxt);
            else if (saldo < -1) saldoNeg.push(nome + " · saldo " + brl(saldo));
          }
          if (!temResc && !desligadoSemResc && ultBase === M - 1 && M > 1 && debM === 0 && Math.abs(saldo) > 1) semBase.push(nome + " · tem base em " + MESES[M - 2] + ", mas não em " + nomeMes);
          // base x valor pago em Saídas (o pago é o líquido; a base FGTS tem de ser maior)
          if (baseM > 0) {
            var tk = norm(nome).split(" "), alvo = cont1[tk[0]] > 1 && tk[1] ? tk[0] + " " + tk[1] : tk[0];
            var pagos = LM.filter(function (e) {
              if (e.gn !== "pessoal" || !(e.valor > 0)) return false;
              var pn = norm(e.para);
              if (!(pn === alvo || pn.indexOf(alvo + " ") === 0)) return false;
              return /salari|folha|liquid/.test(norm(e.obs)) && !/ferias|rescis/.test(norm(e.obs));
            });
            var pago = pagos.reduce(function (s2, e) { return s2 + e.valor; }, 0);
            var tem13 = pagos.some(function (e) { return /13|decimo/.test(e.txt); });
            var pagoAj = pago - (tem13 ? deb13M : 0);
            if (pagos.length && baseM < pagoAj - 1)
              baseBaixa.push(nome + " · base " + brl(baseM) + " abaixo do valor pago em Saídas (" + pagos.map(function (e) { return "linha " + e.linha + ": " + brl(e.valor); }).join(", ") +
                (tem13 && deb13M ? ", incluindo a 1ª parcela do 13º de cerca de " + brl(deb13M) : "") + ")");
          }
        });
        if (saldoMaoDeslig.length) add(corrigir, "Provisões: Saldo final digitado no lugar da fórmula",
          "Na linha 18 (Saldo final) há valor digitado no lugar da fórmula, o que esconde o saldo real. Restaure a fórmula e zere, com um lançamento de Débito (negativo) no mês da rescisão, os saldos de quem já saiu:", saldoMaoDeslig);
        if (desligadosAbertos.length) add(corrigir, "Provisões de funcionários desligados sem zerar",
          "Lance na coluna Débito (negativo), no mês da rescisão, o valor que zera o saldo de cada um:", desligadosAbertos);
        if (saldoMaoAtivo.length) add(confirmar, "Provisões com saldo em aberto de quem pode ter saído",
          "Estas pessoas têm saldo de provisão, mas sem rescisão lançada (ou com o Saldo final zerado na mão). Saíram da loja? Se sim, lance a rescisão no Débito e zere o saldo; se não, restaure a fórmula do Saldo final.", saldoMaoAtivo);
        if (saldoAntTexto.length) info.push("Provisões: Saldo anterior digitado como texto (lido como número): " + saldoAntTexto.join(", ") + ". Convém redigitar como número.");
        if (totaisDigitados.length) add(corrigir, "Totais da provisão digitados (sem fórmula)",
          "As linhas de total e de Saldo final precisam da fórmula da planilha. Com valor digitado, o saldo mostrado não confere com os lançamentos.", totaisDigitados);
        if (saldoNeg.length) add(corrigir, "Provisões com saldo negativo", "Débitos maiores que o provisionado. Confira os valores de 13º e férias lançados.", saldoNeg);
        if (baseBaixa.length) add(corrigir, "Base de provisão abaixo do salário pago",
          "A base de cálculo é o salário base do FGTS (da folha de pagamento), que é maior que o líquido lançado em Saídas. Ajuste para o salário base do FGTS.", baseBaixa);
        if (semBase.length) add(confirmar, "Funcionários sem base de provisão em " + nomeMes,
          "Foi desligado? Se sim, lance o débito da rescisão e zere o saldo. Se não, lance a base de cálculo de " + nomeMes + ".", semBase);
        var fgts = LM.filter(function (e) { return /fgts/.test(e.txt) && e.valor > 0 && !/rescis|multa/.test(e.txt); })
          .reduce(function (s3, e) { return s3 + e.valor; }, 0);
        if (!tem13NoMes && fgts > 0 && totalBaseMes > 0 && totalBaseMes < 0.7 * (fgts / 0.08))
          add(confirmar, "Bases de provisão de " + nomeMes + " abaixo do que o FGTS indica",
            "As bases somam " + brl(totalBaseMes) + ", mas o FGTS lançado (" + brl(fgts) + ") indica bases de cerca de " + brl(fgts / 0.08) + ". Confira se todos os funcionários foram lançados com o salário base do FGTS.");
        if (fgts > 0 && totalBaseMes === 0)
          add(corrigir, "Nenhuma base de provisão lançada em " + nomeMes, "Lance a Base Cálculo (salário base FGTS) de cada funcionário na linha de " + nomeMes + " da aba Provisões.");
      }

      // ---------- 8b. Provisões cruzadas com as Saídas: 13º, férias e rescisão ----------
      if (prv && emps && emps.length) {
        var tipoDe = function (t) { t = norm(t); if (/decimo|13\s*[ºo°]|13\s*sal|\b13\b(?!\/)|parcela/.test(t)) return "13"; if (/ferias/.test(t)) return "ferias"; if (/rescis|acerto|demiss|deslig/.test(t)) return "rescisao"; return null; };
        var nomeTipo = { "13": "13º salário", ferias: "Férias", rescisao: "Rescisão" };
        var rM8 = linhaMes[M];
        var primeiro = function (n) { return norm(n).split(" ")[0]; };
        var cont8 = {}; emps.forEach(function (p0) { var t0 = primeiro(p0.nome); cont8[t0] = (cont8[t0] || 0) + 1; });
        var chaveEmp = function (nome) { var tk = norm(nome).split(" "); return cont8[tk[0]] > 1 && tk[1] ? tk[0] + " " + tk[1] : tk[0]; };
        var debitos = {}; // tipo -> [{nome, valor}]
        var ativos = [];
        emps.forEach(function (p0) {
          if (rM8 == null) return;
          var b0 = num(prv, rM8, p0.c), dv0 = num(prv, rM8, p0.c + 2), mot = String(val(prv, rM8, p0.c + 3) || "");
          var bAnt = linhaMes[M - 1] != null ? num(prv, linhaMes[M - 1], p0.c) : 0;
          if (b0 > 0 || bAnt > 0) ativos.push(p0);
          if (dv0 < 0) { var tp = tipoDe(mot) || "indef"; (debitos[tp] = debitos[tp] || []).push({ nome: p0.nome, valor: dv0, chave: chaveEmp(p0.nome) }); }
        });
        var pagos = {}; // tipo -> [lançamentos de Saídas]
        LM.forEach(function (e) {
          if (e.gn !== "pessoal" || !(e.valor > 0)) return;
          var tp = tipoDe(e.para + " " + e.obs);
          if (!tp) { // pagamento a funcionário com rescisão lançada nas provisões
            var pn = norm(e.para);
            if ((debitos.rescisao || []).some(function (d) { return pn === d.chave || pn.indexOf(d.chave + " ") === 0; }) && !/salari|adiant|vale|transp|consumo/.test(e.txt)) tp = "rescisao";
          }
          if (tp) (pagos[tp] = pagos[tp] || []).push(e);
        });
        var temDeb = function (tp, chave) { return (debitos[tp] || []).concat(debitos.indef || []).some(function (d) { return !chave || d.chave === chave; }); };
        ["13", "ferias", "rescisao"].forEach(function (tp) {
          var pg = pagos[tp] || [], db = debitos[tp] || [];
          if (pg.length) {
            var semDeb = pg.filter(function (e) {
              if (!temDeb(tp)) return true;
              var pn = norm(e.para), emp = emps.filter(function (p0) { var ch = chaveEmp(p0.nome); return pn === ch || pn.indexOf(ch + " ") === 0; })[0];
              return emp ? !temDeb(tp, chaveEmp(emp.nome)) : false;
            });
            if (semDeb.length) add(corrigir, nomeTipo[tp] + " pago em Saídas sem débito nas Provisões",
              "Todo pagamento de " + nomeTipo[tp].toLowerCase() + " precisa da contrapartida na aba Provisões: lance o mesmo valor, negativo, na coluna Débito do funcionário, na linha de " + nomeMes + ". Sem isso, o custo entra duas vezes no Pessoal (no pagamento e na provisão).", semDeb.map(desc));
          }
          if (db.length && !pg.length) add(corrigir, nomeTipo[tp] + ": débito nas Provisões sem o pagamento em Saídas",
            "Há débito de " + nomeTipo[tp].toLowerCase() + " nas Provisões em " + nomeMes + ", mas não encontrei o pagamento em Saídas. Se foi pago junto com o salário, escreva \"" + (tp === "13" ? "13º" : nomeTipo[tp]) + "\" na Observação do lançamento; se ainda não foi pago, confira o débito.",
            db.map(function (d) { return d.nome + ": débito de " + brl(d.valor); }));
        });
        // 13º em novembro e dezembro
        if ((M === 11 || M === 12) && ativos.length) {
          var com13 = {};
          [11, 12].forEach(function (mm) { if (mm > M || linhaMes[mm] == null) return; emps.forEach(function (p0) { var dv = num(prv, linhaMes[mm], p0.c + 2), mot = String(val(prv, linhaMes[mm], p0.c + 3) || ""); if (dv < 0 && (tipoDe(mot) === "13" || (!tipoDe(mot) && mm === M && (pagos["13"] || []).length))) com13[p0.nome] = 1; }); });
          var algum = Object.keys(com13).length > 0;
          var sem13 = ativos.filter(function (p0) { return !com13[p0.nome]; });
          if (!algum) add(corrigir, "Nenhum débito de 13º salário nas Provisões em " + nomeMes,
            "A 1ª parcela do 13º vence até 30/11 e a 2ª até 20/12. Lance o 13º pago de cada funcionário, negativo, na coluna Débito da aba Provisões, no mês do pagamento (com o pagamento correspondente em Saídas). Se o 13º ainda não foi pago, fale com a contabilidade.",
            sem13.slice(0, 30).map(function (p0) { return p0.nome; }));
          else if (M === 12 && sem13.length) add(corrigir, "Funcionários sem débito de 13º salário nas Provisões (novembro/dezembro)",
            "Lance o 13º pago de cada um, negativo, na coluna Débito da aba Provisões, no mês do pagamento. Se o funcionário foi admitido há pouco, o 13º é proporcional.", sem13.map(function (p0) { return p0.nome; }));
        }
        // virada do ano (janeiro)
        if (M === 1) {
          var semAnterior = [], transferidos = [];
          emps.forEach(function (p0) {
            var b1 = linhaMes[1] != null ? num(prv, linhaMes[1], p0.c) : 0, d1 = linhaMes[1] != null ? num(prv, linhaMes[1], p0.c + 2) : 0, sa = num(prv, 3, p0.c);
            if (b1 > 0 && !sa) semAnterior.push(p0.nome);
            if (sa > 0 && !b1 && !d1) transferidos.push(p0.nome + " · saldo anterior " + brl(sa));
          });
          if (semAnterior.length) add(confirmar, "Provisões: funcionários sem Saldo anterior",
            "É funcionário novo? Se já trabalhava na loja em dezembro, lance o saldo final da planilha do ano anterior no Saldo anterior.", semAnterior);
          if (transferidos.length) add(confirmar, "Provisões: Saldo anterior de quem não tem base em janeiro",
            "Pelo manual, quem foi desligado não é transferido para a planilha do ano novo. Se a pessoa saiu da loja, retire-a; se continua, lance a base de janeiro.", transferidos);
        }
      }

      // ---------- 8c. Aba Empréstimo: valores devem ser negativos ----------
      var nEmp = acharAba(wb, function (n, k) { return k.indexOf("emprestimo") === 0; });
      if (nEmp && wb.Sheets[nEmp] && wb.Sheets[nEmp]["!ref"]) {
        var we = wb.Sheets[nEmp], rge = XLSX.utils.decode_range(we["!ref"]), cV = 5, cD = 6;
        for (var ch = 0; ch <= Math.min(rge.e.c, 12); ch++) { var hv = norm(val(we, 1, ch)); if (hv === "valor") cV = ch; if (hv === "data") cD = ch; }
        var posM = [], posOut = 0;
        for (var re2 = 2; re2 <= rge.e.r; re2++) {
          var xv2 = cel(we, re2, cV), dd3 = lerData(cel(we, re2, cD));
          if (!xv2 || typeof xv2.v !== "number" || !(xv2.v > 0)) continue;
          if (dd3 && dd3.m === M && dd3.y === Y) posM.push("Linha " + (re2 + 1) + " · " + (val(we, re2, 2) || val(we, re2, 3) || "") + " · " + brl(xv2.v) + " · " + dataTxt(dd3));
          else posOut++;
        }
        if (posM.length || posOut) add(corrigir, "Aba Empréstimo com valor positivo",
          "Pelo manual, os pagamentos de empréstimo são lançados com sinal negativo na coluna Valor." + (posOut ? " Há também " + posOut + " lançamento(s) positivo(s) em outros meses." : ""), posM);
      }

      // ---------- 9a. Logística de entrega ----------
      var reMoto = /motoboy|moto boy|entregador|\bentregas?\b|logistic|tele ?entrega|delivery|lalamove|loggi|uber flash|99 ?entrega/;
      var motoboy = LM.filter(function (e) { return e.gn === "administrativo" && e.valor > 0 && reMoto.test(e.txt) && !(/frete/.test(e.txt) && !/entrega/.test(e.txt)); });
      var entregaNeg = LM.filter(function (e) { return e.gn === "administrativo" && e.valor < 0 && /entrega|delivery|motoboy|frete/.test(e.txt); });
      var totMoto = motoboy.reduce(function (a, e) { return a + e.valor; }, 0), totEntregaNeg = -entregaNeg.reduce(function (a, e) { return a + e.valor; }, 0);
      var razaoIfood = ifoodVendas > 0 && ifoodTaxa > 0 ? ifoodTaxa / ifoodVendas : null;
      var logistica = motoboy.length ? "propria" : (razaoIfood != null && razaoIfood > 0.20 ? "ifood" : "indefinida");
      info.push("Logística de entrega: " + (logistica === "propria" ? "própria (pagamentos de entrega/motoboy em Administrativo: " + brl(totMoto) + ")" : logistica === "ifood" ? "do iFood" : "não identificada") +
        (razaoIfood != null ? "; taxa do iFood em " + pct(razaoIfood) + " das vendas do iFood" : "") + ".");
      if (logistica === "propria" && !entregaNeg.length)
        add(confirmar, "Taxa de entrega recebida não lançada em Administrativo",
          "Há pagamentos de entrega/motoboy em " + nomeMes + " (" + brl(totMoto) + "), mas não encontrei a taxa de entrega recebida dos clientes lançada como valor negativo em Administrativo. Pegue o valor no Relatório 2 do TOTVS (opção Apenas Entrega) e lance negativo, para fazer a contrapartida dos gastos com entrega.",
          motoboy.slice(0, 5).map(desc));

      // ---------- 9b. Taxa de serviço (caixinha) ----------
      // Retenção: só linhas que dizem gorjeta/caixinha/taxa de serviço/retenção, nunca "serviço" ou "taxa" sozinhos
      // (ICMS = "...Mercadorias e Serviços", ISS, taxas municipais). Repasse aos funcionários (distribuição) não é retenção.
      var reImpNome = /\bicms\b|\biss\b|issqn|simples|\bdas\b|fundo social|fumdes|fgts|inss|\bgps\b|iptu|alvara|municipal|lixo|coleta|bombeiro|sanitari|darf|irrf|irpj|csll|\bpis\b|cofins/;
      var reGorj = /gorjet|caixinha|taxa (de )?servic|tx\.? (de )?servic/;
      var ehRet = function (e) {
        var t = e.txt;
        if (/distribui|repasse/.test(t)) return false;
        if (e.gn === "impostos") return (reGorj.test(t) || /reten/.test(t)) && !reImpNome.test(t);
        if (e.gn === "pessoal") return reGorj.test(t) || /reten/.test(t);
        if (e.gn === "administrativo") return reGorj.test(t); // "retenção de perdas/quebras" não é taxa de serviço
        return false;
      };
      var gruposRet = { pessoal: 1, impostos: 1, administrativo: 1 };
      var antes = function (e) { return e.cy < Y || (e.cy === Y && e.cm < M); };
      var histRet = L.filter(function (e) { return gruposRet[e.gn] && e.valor < 0 && e.venc && antes(e) && ehRet(e); });
      // modelo da loja: grupo usado em pelo menos 2 dos 3 meses anteriores (um lançamento isolado não define o modelo)
      var usaGrupo = function (g) {
        var meses = {};
        histRet.forEach(function (e) { var dif = (Y - e.cy) * 12 + (M - e.cm); if (e.gn === g && dif >= 1 && dif <= 3) meses[dif] = 1; });
        return Object.keys(meses).length >= 2;
      };
      var histImp = usaGrupo("impostos");
      var histAdm = usaGrupo("administrativo");
      if (!histRet.length) info.push("Taxa de serviço: não conferida, porque a loja não tem retenção de taxa de serviço lançada nos meses anteriores (loja sem taxa de serviço).");
      else {
        var gruposTxt = ["Pessoal"].concat(histImp ? ["Impostos"] : []).concat(histAdm ? ["Administrativo"] : []);
        info.push("Taxa de serviço: a loja lança a retenção em " + gruposTxt.join(", ").replace(/, ([^,]*)$/, " e $1") + " (conforme os meses anteriores).");
        var pctGrupo = regime === "simples" ? 0.10 : 0.165;
        var modo = "semvalor", base = 0;
        // valor de referência só no modelo do manual (Pessoal + Impostos); com parte em Administrativo, a loja usa outro rateio
        if (!histAdm) {
          if (logistica === "ifood" && arrecadado > 100) { modo = "exato"; base = arrecadado; }
          else if (logistica === "propria" && entregaNeg.length && arrecadado - totEntregaNeg > 100) { modo = "estimativa"; base = arrecadado - totEntregaNeg; }
        }
        var esperado = modo === "semvalor" ? 0 : Math.round(base * pctGrupo * 100) / 100;
        var perto = function (v, alvo) { return alvo > 0 && Math.abs(Math.abs(v) - alvo) <= Math.max(2, alvo * 0.03); };
        var retMes = LM.filter(function (e) { return gruposRet[e.gn] && e.valor != null && e.valor !== 0 && ehRet(e); });
        var retImp = retMes.filter(function (e) { return e.gn === "impostos"; });
        var retPes = retMes.filter(function (e) { return e.gn === "pessoal"; });
        var regTxt = regime === "simples" ? "Simples Nacional (retenção de 20%)" : "Lucro Presumido/Real (retenção de 33%)";
        var relat = "Relatório 2 do TOTVS (opção Apenas Salão)";
        var cab = modo === "exato" ? "Arrecadado em " + nomeMes + ": " + brl(arrecadado) + ". No " + regTxt + ", o correto é " + brl(-esperado) + " em Pessoal e " + brl(-esperado) + " em Impostos, sempre negativo."
          : modo === "estimativa" ? "ESTIMATIVA: a linha \"Taxa de serviço + entrega + repique\" (" + brl(arrecadado) + ") menos a taxa de entrega lançada em Administrativo (" + brl(totEntregaNeg) + ") dá cerca de " + brl(base) + " de taxa de serviço. No " + regTxt + ", seriam cerca de " + brl(-esperado) + " em Pessoal e " + brl(-esperado) + " em Impostos, negativos. Confira o valor no " + relat + " antes de lançar: a linha pode incluir repique."
          : "";
        // 1) sinal: retenção é sempre negativa
        var positivas = retMes.filter(function (e) { return e.valor > 0 && (e.gn === "impostos" || /reten/.test(e.txt)); }); // em Pessoal, "taxa de serviço" positiva é o pagamento à equipe
        if (positivas.length) add(corrigir, "Retenção da taxa de serviço lançada positiva",
          "A retenção da taxa de serviço é sempre lançada negativa, porque reduz a despesa do grupo." + (cab ? " " + cab : ""),
          positivas.map(function (e) { return "Linha " + e.linha + " (" + e.grupo + ", " + dataTxt(e.venc) + "): " + brl(e.valor) + " lançado positivo"; }));
        var negMes = retMes.filter(function (e) { return e.valor < 0; });
        var negPes = negMes.filter(function (e) { return e.gn === "pessoal"; }), negImp = negMes.filter(function (e) { return e.gn === "impostos"; });
        // 2) valor (só quando há referência)
        if (modo !== "semvalor" && (negPes.length || negImp.length)) {
          var erradas = [], diferentes = [];
          var soPes = !negImp.length && negPes.length === 1 && perto(negPes[0].valor, 2 * esperado);
          if (!soPes) negPes.concat(negImp).forEach(function (e) {
            if (modo === "exato" && perto(e.valor, 2 * esperado) && negImp.length) erradas.push("Linha " + e.linha + " (" + e.grupo + ", " + dataTxt(e.venc) + "): de " + brl(e.valor) + " para " + brl(-esperado) + " (a retenção é dividida entre Pessoal e Impostos)");
            else if (!perto(e.valor, esperado)) diferentes.push("Linha " + e.linha + " (" + e.grupo + ", " + dataTxt(e.venc) + "): lançado " + brl(e.valor) + ", " + (modo === "estimativa" ? "estimativa" : "esperado") + " " + brl(-esperado));
          });
          if (erradas.length) add(corrigir, "Retenção da taxa de serviço com divisão errada", cab, erradas);
          if (diferentes.length) add(confirmar, "Retenção da taxa de serviço com valor diferente " + (modo === "estimativa" ? "da estimativa" : "do esperado"),
            cab + " Se o valor inclui outras retenções (faltas, quebras), confirme que só a parte legal está em Impostos.", diferentes);
          if (modo === "exato" && !erradas.length && !diferentes.length && !positivas.length)
            analise.positivos.push({ texto: "Retenção da taxa de serviço lançada corretamente (" + brl(arrecadado) + " arrecadados).", manual: MANUAL.caixinha });
        }
        // 3) par Pessoal x Impostos (modelo do manual, sem valor de referência)
        if (modo === "semvalor" && histImp && negImp.length) {
          var semPar = negImp.filter(function (i) { return !negPes.some(function (e) { return Math.abs(e.valor - i.valor) < 1; }); });
          if (semPar.length) add(confirmar, "Retenção da taxa de serviço em Impostos sem a mesma retenção em Pessoal", "A retenção é dividida em partes iguais entre Pessoal e Impostos, as duas negativas.", semPar.map(desc));
        }
        // 4) data em Impostos (conta no mês anterior ao vencimento)
        var impDataErrada = !negImp.length ? L.filter(function (e) { return e.gn === "impostos" && vencNoMes(e) && e.valor < 0 && ehRet(e) && (modo === "semvalor" || perto(e.valor, esperado)); }) : [];
        if (impDataErrada.length) add(confirmar, "Retenção da taxa de serviço em Impostos com vencimento em " + nomeMes,
          "Em Impostos a planilha leva o lançamento para o mês anterior ao vencimento. Lançada com data de " + nomeMes + ", a retenção de " + nomeMes + " conta em " + MESES[(M + 10) % 12] + ". Se ela é de " + nomeMes + ", use vencimento em " + proxMes + ".", impDataErrada.map(desc));
        // 5) faltando: cobra só os grupos em que a loja já lançava
        var soPessoal = negPes.some(function (e) { return perto(e.valor, 2 * esperado); });
        var faltaPes = !negPes.length;
        var faltaImp = histImp && !retImp.length && !soPessoal && !impDataErrada.length;
        var faltaAdm = histAdm && !retMes.some(function (e) { return e.gn === "administrativo"; });
        if (faltaPes || faltaImp || faltaAdm) {
          var faltam = [].concat(faltaPes ? ["Pessoal"] : []).concat(faltaImp ? ["Impostos"] : []).concat(faltaAdm ? ["Administrativo"] : []);
          var orient = modo !== "semvalor" ? cab
            : histImp && !histAdm ? "Use o valor de taxa de serviço do " + relat + " e lance " + (regime === "simples" ? "10% em Pessoal e 10% em Impostos" : "16,5% em Pessoal e 16,5% em Impostos") + ", negativos."
            : "Nos meses anteriores a loja lançou a retenção em " + gruposTxt.join(", ").replace(/, ([^,]*)$/, " e $1") + ". Use o valor de taxa de serviço do " + relat + " e lance a retenção de " + nomeMes + " do mesmo jeito, negativa.";
          add(confirmar, "Retenção da taxa de serviço não encontrada em " + faltam.join(", ").replace(/, ([^,]*)$/, " e $1"), orient,
            faltam.map(function (g) { return g + ": lançar " + (g === "Pessoal" && modo !== "semvalor" ? (modo === "estimativa" ? "cerca de " : "") + brl(-esperado) + " " : g === "Impostos" && modo !== "semvalor" ? (modo === "estimativa" ? "cerca de " : "") + brl(-esperado) + " " : "a retenção ") + (g === "Impostos" ? "com vencimento em " + proxMes : "com data de " + nomeMes); }));
        }
      }

      // ---------- 10. Mês finalizado ----------
      var finalizado = false;
      if (ind) finalizado = norm(val(ind, 4, 1 + 2 * (M - 1))) === "mes finalizado";
      info.push(nomeMes + " na aba Indicadores: " + (finalizado ? "Mês finalizado" : "Mês em aberto"));

      // ---------- 11. Mês em andamento ou recém-fechado ----------
      var serial = function (y, m, d) { return Math.round((Date.UTC(y, m - 1, d) - Date.UTC(1899, 11, 30)) / 86400000); };
      var ultimoDiaN = serial(Y, M + 1, 0);
      // 5º dia útil do mês seguinte (prazo da folha): sábado conta; domingo e feriados nacionais não
      var quintoDiaUtil = function (y, m) {
        var pascoa = (function (a) { var b = a % 19, c = Math.floor(a / 100), d = a % 100, e = Math.floor(c / 4), f = c % 4, g = Math.floor((c + 8) / 25), h = Math.floor((c - g + 1) / 3), i = (19 * b + c - e - h + 15) % 30, k = Math.floor(d / 4), l = d % 4, mm = (32 + 2 * f + 2 * k - i - l) % 7, n = Math.floor((b + 11 * i + 22 * mm) / 451), mes = Math.floor((i + mm - 7 * n + 114) / 31), dia = ((i + mm - 7 * n + 114) % 31) + 1; return serial(a, mes, dia); })(y);
        var feriados = ["1/1", "21/4", "1/5", "7/9", "12/10", "2/11", "15/11", "20/11", "25/12"];
        var uteis = 0;
        for (var d = 1; d <= 31; d++) {
          var n = serial(y, m, d), wd = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
          if (wd === 0 || feriados.indexOf(d + "/" + m) >= 0 || n === pascoa - 2) continue; // domingo, feriado fixo, Sexta-feira Santa
          if (++uteis === 5) return n;
        }
        return serial(y, m, 7);
      };
      var prazoFolhaN = quintoDiaUtil(M === 12 ? Y + 1 : Y, M === 12 ? 1 : M + 1);
      var emAndamento = hojeN <= ultimoDiaN;
      // folha do mês muito abaixo do padrão dos 3 meses anteriores = folha provavelmente ainda não lançada
      var pesDe = function (mm, yy) { return L.filter(function (e) { return e.gn === "pessoal" && e.valor > 0 && e.venc && e.venc.m === mm && e.venc.y === yy; }).reduce(function (a, e) { return a + e.valor; }, 0); };
      var pesAnt = [1, 2, 3].map(function (b) { var mm = M - b, yy = Y; while (mm < 1) { mm += 12; yy--; } return pesDe(mm, yy); }).filter(function (v) { return v > 0; });
      var folhaIncompleta = pesAnt.length >= 2 && pesDe(M, Y) < 0.5 * (pesAnt.reduce(function (a, v) { return a + v; }, 0) / pesAnt.length);
      var emFechamento = !emAndamento && hojeN <= prazoFolhaN && folhaIncompleta;
      var avisos = [];
      if (emAndamento || emFechamento) {
        var dHoje = serialParaData(hojeN);
        avisos.push(emAndamento
          ? nomeMes + " ainda está em andamento (hoje é " + dataTxt(dHoje) + "). A conferência considera só o que já foi lançado: os pontos de formato e fórmulas valem desde já, e os lembretes de fechamento aparecem no fim da lista. A Leitura do mês será feita quando o mês terminar."
          : nomeMes + " terminou há poucos dias e a folha de pagamento ainda parece não estar lançada (Pessoal bem abaixo dos meses anteriores; o prazo da folha vai até " + dataTxt(serialParaData(prazoFolhaN)) + ", 5º dia útil). Os lembretes de fechamento aparecem no fim da lista, e a Leitura do mês será feita quando os lançamentos estiverem completos.");
        if (finalizado) avisos.push(nomeMes + " já está marcado como Mês finalizado na aba Indicadores, mas " + (emAndamento ? "o mês ainda não terminou" : "os lançamentos parecem incompletos") + ". Volte o campo Planilha atualizada até para o mês anterior e finalize só depois de lançar tudo, senão os Indicadores e a média do ano ficam distorcidos.");
        // pendências naturais de um mês aberto viram um lembrete só (não são erro ainda)
        var reNatural = /nao estao como pago|despesas regulares que nao encontrei|despesas regulares bem abaixo|sem base de provisao|nenhuma base de provisao|retencao da taxa de servico nao encontrada|taxa do ifood .* nao lancada|dias sem venda|dias trabalhados|sem entradas lancadas|bases de provisao de|fora do padrao|taxa de entrega recebida|ja lancado/;
        var lembretes = [];
        var separa = function (lista) { return lista.filter(function (it) { if (reNatural.test(norm(it.titulo))) { lembretes.push(it.titulo + (it.linhas && it.linhas.length ? " (" + it.linhas.length + ")" : "")); return false; } return true; }); };
        corrigir = separa(corrigir); confirmar = separa(confirmar);
        if (lembretes.length) confirmar.push({ titulo: "Lembretes para fechar " + nomeMes, detalhe: "Ainda não são erros, porque o mês está " + (emAndamento ? "em andamento" : "em fechamento") + ". Confira estes pontos quando lançar tudo e rode o conferidor de novo antes de finalizar.", linhas: lembretes, manual: MANUAL.finalizar });
        analise = { positivos: [], atencao: [], contas: [] };
        info.push("Leitura do mês suspensa: mês " + (emAndamento ? "em andamento" : "com lançamentos incompletos") + ".");
      }

      return { corrigir: corrigir, confirmar: confirmar, analise: analise, info: info, avisos: avisos, finalizado: finalizado, regime: regime, manualFinalizar: MANUAL.finalizar };
    }

    return { versao: VERSAO, meses: MESES, abasNecessarias: abasNecessarias, conferir: conferir };
  }

  var motor = { versao: VERSAO, contrato: CONTRATO, criar: criar };
  if (typeof window !== "undefined") {
    if (window.__CARREGANDO_REMOTO__) window.MOTOR_REMOTO = motor; else window.MOTOR_LOCAL = motor;
  }
  if (typeof module !== "undefined") module.exports = motor;
})();
