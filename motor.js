/* Motor de conferência do Fluxo de Caixa – Quiero Café
 * Este arquivo contém TODAS as regras. A versão hospedada online substitui a
 * versão embutida no HTML quando tem número de versão maior.
 */
(function () {
  var VERSAO = "0.5.0";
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
          k.indexOf("provis") === 0 || mesDaAba(k) > 0;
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

      // ---------- 3. Possíveis duplicados ----------
      var mapa = {};
      LM.forEach(function (e) {
        if (e.valor == null || e.valor === 0) return;
        var k = e.gn + "|" + norm(e.para) + "|" + Math.round(e.valor * 100) + "|" + norm(e.obs);
        (mapa[k] = mapa[k] || []).push(e);
      });
      var dups = [];
      Object.keys(mapa).forEach(function (k) {
        var g = mapa[k]; if (g.length < 2) return;
        g.sort(function (a, b) { return a.venc.n - b.venc.n; });
        var v0 = Math.abs(g[0].valor), rotina = /freelanc|free lanc|diaria|motoboy|tele entrega|uber|gelo|pao\b|extra\b/.test(norm(g[0].para + " " + g[0].obs));
        var janela = v0 < 20 ? -1 : (v0 < 100 || rotina) ? 0 : v0 < 300 ? 3 : 31;
        if (g.length >= 3 && janela > 3) janela = 3; // mesmo valor 3+ vezes no mês = pagamento recorrente (ex.: frete semanal)
        for (var i = 1; i < g.length; i++) if (g[i].venc.n - g[i - 1].venc.n <= janela) {
          dups.push("Linhas " + g[i - 1].linha + " e " + g[i].linha + " · " + (g[i].para || "-") + " · " + brl(g[i].valor) + " · " + (g[i].venc.n === g[i - 1].venc.n ? "duas vezes em " + dataTxt(g[i].venc) : dataTxt(g[i - 1].venc) + " e " + dataTxt(g[i].venc)));
        }
      });
      // quase-duplicados: mesmo fornecedor, valor quase igual (erro de digitação) ou mesmo serviço repetido
      var porPara = {};
      LM.forEach(function (e) { if (e.valor > 0 && e.para) (porPara[e.gn + "|" + norm(e.para)] = porPara[e.gn + "|" + norm(e.para)] || []).push(e); });
      var vistos = {};
      dups.forEach(function (t) { vistos[t.split(" · ")[0]] = 1; });
      Object.keys(porPara).forEach(function (k) {
        var g = porPara[k]; if (g.length < 2) return;
        for (var i = 0; i < g.length; i++) for (var j = i + 1; j < g.length; j++) {
          var a = g[i], b = g[j];
          if (Math.round(a.valor * 100) === Math.round(b.valor * 100)) continue;
          if (/freelanc|free lanc|diaria|motoboy|tele entrega|uber|extra\b/.test(a.txt)) continue;
          var dias = Math.abs(a.venc.n - b.venc.n);
          var quaseIgual = dias <= 3 && Math.abs(a.valor - b.valor) <= Math.max(1, 0.01 * Math.max(a.valor, b.valor)) && Math.max(a.valor, b.valor) >= 100;
          var mesmoServico = dias <= 7 && a.gn === "administrativo" && norm(a.obs) && norm(a.obs) === norm(b.obs) && Math.min(a.valor, b.valor) >= 300 &&
            !/alugu|condom|luz|energia|agua|contad|internet|sistema|totvs|tef/.test(a.txt);
          if (!(quaseIgual || mesmoServico)) continue;
          var x = a.linha < b.linha ? a : b, y = a.linha < b.linha ? b : a;
          var chave = "Linhas " + x.linha + " e " + y.linha; if (vistos[chave]) continue; vistos[chave] = 1;
          dups.push(chave + " · " + (x.obs ? x.para + " (" + x.obs + ")" : x.para) + " · " + brl(x.valor) + " em " + dataTxt(x.venc) + " e " + brl(y.valor) + " em " + dataTxt(y.venc) +
            (quaseIgual ? " · valores quase iguais" : " · mesmo serviço"));
        }
      });
      if (dups.length) add(confirmar, "Possíveis lançamentos duplicados",
        "Mesmo fornecedor com o mesmo valor no mês (ou valores quase iguais), ou o mesmo serviço lançado duas vezes. São lançamentos diferentes ou duplicados mesmo? Se duplicado, apague um deles.", dups);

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
        { nome: "INSS", re: /inss|\bgps\b|dctf|previd|esocial/ }
      ];
      var faltando = [];
      fixas.forEach(function (f) {
        var ok = LM.some(function (e) {
          if (f.grupo && e.gn !== f.grupo) return false;
          if (f.positivo && !(e.valor > 0)) return false;
          return f.re.test(e.txt) || (f.grupo && f.re.test(norm(e.para)));
        });
        if (!ok) faltando.push(f.nome + (f.prox ? " — vence em " + proxMes + "; se ainda não pagou, lance com status A pagar" : ""));
      });
      if (faltando.length) add(confirmar, "Despesas regulares que não encontrei em " + nomeMes,
        "Ficou faltando lançar ou foi lançado com outro nome/observação?", faltando);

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
        if (f.positivo) return;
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
            if (dVen > 0 && dVen <= 3 && dInf <= 3) probProj.push(MESES[k5 - 1] + ": a aba " + nAba + " tem venda lançada em só " + dVen + " dia(s) e " + fmt(dInf) + " dia(s) trabalhado(s) — parece o faturamento do mês inteiro num único dia, o que distorce a média diária. Lance as vendas dia a dia (Relatório 4 do TOTVS) antes de refazer o vínculo");
            else if (dVen > 0 && Math.abs(dInf - dVen) >= 3) probProj.push(MESES[k5 - 1] + ": a aba " + nAba + " informa " + fmt(dInf) + " dia(s) trabalhado(s), mas há venda lançada em " + dVen + " dias — corrija antes de refazer o vínculo");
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
      var arrecadado = 0;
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
        var rIf = linhaPorRotulo(/^ifood/);
        if (rIf >= 0) {
          var vendIf = somaLinha(rIf);
          var rTx = rIf + 1;
          if (/taxa/.test(norm(val(abaMes, rTx, 0))) && vendIf > 0) {
            var tx = 0, temTx = false;
            for (var c3 = 1; c3 <= 34; c3++) { var x3 = cel(abaMes, rTx, c3); if (x3 && typeof x3.v === "number" && !x3.f && x3.v !== 0) { tx += x3.v; temTx = true; } }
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
          if (menorMelhor) { if (pctA > pctT + 0.015 && pctA > pctAno + 0.015) st = "atencao"; else if (pctA <= Math.min(pctT, pctAno) * 1.03 + 0.0005) st = "bem"; }
          else { if (pctA < pctT - 0.03 && pctA < pctAno - 0.03) st = "atencao"; else if (pctA >= Math.max(pctT, pctAno) - 0.005) st = "bem"; }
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
      Object.keys(mapaN).forEach(function (kk) { var g = mapaN[kk]; if (g.length === 2 && Math.abs(g[0].venc.n - g[1].venc.n) <= 7) dupN.push(g[0].para + " " + brl(g[0].valor) + " (linhas " + g[0].linha + " e " + g[1].linha + ")"); });
      if (pagoFuturo.length || dupN.length) {
        var dst = [];
        if (pagoFuturo.length) dst.push("Vencimento futuro já marcado como Pago (se ainda não pagou, deixe A pagar): " + pagoFuturo.slice(0, 5).map(function (e) { return "linha " + e.linha + " " + e.para + " " + brl(e.valor) + " (" + dataTxt(e.venc) + ")"; }).join("; ") + (pagoFuturo.length > 5 ? " e mais " + (pagoFuturo.length - 5) : "") + ".");
        if (dupN.length) dst.push("Possíveis duplicados já em " + MESES[mN - 1] + ": " + dupN.join("; ") + ".");
        analise.contas.push({ id: "prox", conta: "Já lançado de " + MESES[mN - 1], valor: null, status: "atencao", destaques: dst, manual: MANUAL.status });
        analise.atencao.push({ texto: dst.join(" "), manual: MANUAL.status });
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

      // ---------- 9. Taxa de serviço (caixinha) ----------
      if (arrecadado > 100) {
        var pctGrupo = regime === "simples" ? 0.10 : 0.165;
        var esperado = Math.round(arrecadado * pctGrupo * 100) / 100;
        var reTs = /servi|reten|gorjet|caixinha|taxa/;
        var perto = function (v, alvo) { return Math.abs(Math.abs(v) - alvo) <= Math.max(2, alvo * 0.03); };
        var retImp = LM.filter(function (e) { return e.gn === "impostos" && e.valor != null && reTs.test(e.txt) && !/simples|\bdas\b/.test(e.txt); });
        var retPes = LM.filter(function (e) { return e.gn === "pessoal" && e.valor != null && reTs.test(e.txt) &&
          (perto(e.valor, esperado) || perto(e.valor, 2 * esperado) || retImp.some(function (i) { return Math.abs(Math.abs(i.valor) - Math.abs(e.valor)) < 1; })); });
        var pctTxt = regime === "simples" ? "10% em Pessoal + 10% em Impostos" : "16,5% em Pessoal + 16,5% em Impostos";
        var cab = "Arrecadado em " + nomeMes + ": " + brl(arrecadado) + ". No " + (regime === "simples" ? "Simples Nacional (retenção de 20%)" : "Lucro Presumido/Real (retenção de 33%)") + ", o correto é " + brl(-esperado) + " em Pessoal e " + brl(-esperado) + " em Impostos, sempre negativo.";
        var erradas = [], diferentes = [];
        retPes.concat(retImp).forEach(function (e) {
          var lin = "Linha " + e.linha + " (" + e.grupo + ", " + dataTxt(e.venc) + "): de " + brl(e.valor) + " para " + brl(-esperado);
          var integralPessoal = e.gn === "pessoal" && !retImp.length && e.valor < 0 && perto(e.valor, 2 * esperado);
          if (integralPessoal) return;
          if (e.valor > 0 || perto(e.valor, 2 * esperado)) erradas.push(lin);
          else if (!perto(e.valor, esperado)) diferentes.push("Linha " + e.linha + " (" + e.grupo + ", " + dataTxt(e.venc) + "): lançado " + brl(e.valor) + ", esperado " + brl(-esperado));
        });
        if (erradas.length) add(corrigir, "Retenção da taxa de serviço lançada positiva ou com divisão errada", cab, erradas);
        if (!erradas.length && !diferentes.length && retPes.length && (retImp.length || retPes.some(function (e) { return perto(e.valor, 2 * esperado); })))
          analise.positivos.push({ texto: "Retenção da taxa de serviço lançada corretamente (" + brl(arrecadado) + " arrecadados).", manual: MANUAL.caixinha });
        if (diferentes.length) add(confirmar, "Retenção da taxa de serviço com valor diferente do esperado",
          cab + " Se o valor inclui outras retenções (faltas, quebras), confirme que só a parte legal está em Impostos.", diferentes);
        var faltaPes = !retPes.length;
        var soPessoal = retPes.some(function (e) { return e.valor < 0 && perto(e.valor, 2 * esperado); });
        var impDataErrada = !retImp.length ? L.filter(function (e) { return e.gn === "impostos" && vencNoMes(e) && e.valor < 0 && reTs.test(e.txt) && perto(e.valor, esperado); }) : [];
        if (impDataErrada.length) add(confirmar, "Retenção da taxa de serviço em Impostos com vencimento em " + nomeMes,
          "Em Impostos a planilha leva o lançamento para o mês anterior ao vencimento. Lançada com data de " + nomeMes + ", a retenção de " + nomeMes + " conta em " + MESES[(M + 10) % 12] + ". Se ela é de " + nomeMes + ", use vencimento em " + proxMes + ".", impDataErrada.map(desc));
        var faltaImp = !retImp.length && !soPessoal && !impDataErrada.length;
        if (faltaPes || faltaImp) add(confirmar, "Retenção da taxa de serviço não encontrada" + (faltaPes && faltaImp ? "" : faltaPes ? " em Pessoal" : " em Impostos"), cab,
          [].concat(faltaPes ? ["Pessoal: lançar " + brl(-esperado) + " com data de " + nomeMes] : [])
            .concat(faltaImp ? ["Impostos: lançar " + brl(-esperado) + " com vencimento em " + proxMes + " (se a loja não considera a gorjeta na base dos impostos, a retenção pode ficar toda em Pessoal)"] : []));
      }

      // ---------- 10. Mês finalizado ----------
      var finalizado = false;
      if (ind) finalizado = norm(val(ind, 4, 1 + 2 * (M - 1))) === "mes finalizado";
      info.push(nomeMes + " na aba Indicadores: " + (finalizado ? "Mês finalizado" : "Mês em aberto"));

      return { corrigir: corrigir, confirmar: confirmar, analise: analise, info: info, finalizado: finalizado, regime: regime, manualFinalizar: MANUAL.finalizar };
    }

    return { versao: VERSAO, meses: MESES, abasNecessarias: abasNecessarias, conferir: conferir };
  }

  var motor = { versao: VERSAO, contrato: CONTRATO, criar: criar };
  if (typeof window !== "undefined") {
    if (window.__CARREGANDO_REMOTO__) window.MOTOR_REMOTO = motor; else window.MOTOR_LOCAL = motor;
  }
  if (typeof module !== "undefined") module.exports = motor;
})();
