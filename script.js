const estado = {
  processando: false,
  processado: false,
  resultado: null
};

const elementos = {
  form: document.getElementById('form-comparacao'),
  inputSAP: document.getElementById('inputSAP'),
  inputWMS: document.getElementById('inputWMS'),
  cardSAP: document.getElementById('card-sap'),
  cardWMS: document.getElementById('card-wms'),
  arquivoSAP: document.getElementById('sap-arquivo'),
  arquivoWMS: document.getElementById('wms-arquivo'),
  processar: document.getElementById('btn-processar'),
  baixar: document.getElementById('btn-baixar'),
  status: document.getElementById('status'),
  resultado: document.getElementById('resultado'),
  etapas: [
    document.getElementById('etapa-importar'),
    document.getElementById('etapa-comparar'),
    document.getElementById('etapa-exportar')
  ]
};

const formatadorNumero = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 3 });

function obterArquivos() {
  return {
    fileSAP: elementos.inputSAP.files?.[0],
    fileWMS: elementos.inputWMS.files?.[0]
  };
}

function escaparHTML(valor) {
  return String(valor ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function formatarNumero(numero) {
  return formatadorNumero.format(numero);
}

function definirStatus(mensagem, tipo = 'info') {
  elementos.status.className = `status is-${tipo}`;
  elementos.status.textContent = mensagem;
}

function bloquearArquivos(bloquear) {
  elementos.inputSAP.disabled = bloquear;
  elementos.inputWMS.disabled = bloquear;
  elementos.cardSAP.classList.toggle('is-disabled', bloquear);
  elementos.cardWMS.classList.toggle('is-disabled', bloquear);
}

function definirEtapa(indiceAtivo) {
  elementos.etapas.forEach((etapa, indice) => {
    etapa.classList.toggle('is-complete', indice < indiceAtivo);
    etapa.classList.toggle('is-active', indice === indiceAtivo);
  });
}

function invalidarResultado() {
  estado.processado = false;
  estado.resultado = null;
  elementos.baixar.disabled = true;
  elementos.resultado.hidden = true;
  elementos.resultado.innerHTML = '';
  definirEtapa(0);
}

function atualizarArquivo(input, card, texto) {
  const arquivo = input.files?.[0];
  card.classList.toggle('has-file', Boolean(arquivo));
  texto.textContent = arquivo ? arquivo.name : 'Nenhum arquivo selecionado';
}

function atualizarDisponibilidade() {
  const { fileSAP, fileWMS } = obterArquivos();
  const prontos = Boolean(fileSAP && fileWMS);
  elementos.processar.disabled = !prontos || estado.processando;

  if (!estado.processando) {
    definirStatus(
      prontos ? 'Arquivos selecionados. Compare os saldos para gerar o relatório.' : 'Selecione os arquivos SAP e WMS para iniciar.',
      'info'
    );
  }
}

function aoSelecionarArquivo() {
  invalidarResultado();
  atualizarArquivo(elementos.inputSAP, elementos.cardSAP, elementos.arquivoSAP);
  atualizarArquivo(elementos.inputWMS, elementos.cardWMS, elementos.arquivoWMS);
  atualizarDisponibilidade();
}

function gerarTabelaHTML(dados, colunas, mensagemVazia) {
  if (!dados.length) {
    return `<p class="empty-state">${escaparHTML(mensagemVazia)}</p>`;
  }

  const cabecalho = colunas.map(coluna => {
    const classe = coluna.numero ? ' class="number"' : '';
    return `<th${classe} scope="col">${escaparHTML(coluna.rotulo)}</th>`;
  }).join('');
  const linhas = dados.map(linha => {
    const celulas = colunas.map(coluna => {
      const valor = coluna.numero ? formatarNumero(linha[coluna.campo]) : linha[coluna.campo];
      const classe = coluna.numero ? ' class="number"' : '';
      return `<td${classe}>${escaparHTML(valor)}</td>`;
    }).join('');
    return `<tr>${celulas}</tr>`;
  }).join('');

  return `<div class="table-wrapper"><table><thead><tr>${cabecalho}</tr></thead><tbody>${linhas}</tbody></table></div>`;
}

function exibirResultados(resultado) {
  const ganho = resultado.entradas.reduce((total, item) => total + item.Quantidade, 0);
  const perda = resultado.saidas.reduce((total, item) => total + item.Quantidade, 0);
  const acuracidade = resultado.totalPosicoes
    ? (resultado.totalCorretos / resultado.totalPosicoes) * 100
    : 0;
  const colunasAjuste = [
    { campo: 'Codigo', rotulo: 'Código' },
    { campo: 'Descricao', rotulo: 'Descrição' },
    { campo: 'Lote', rotulo: 'Lote' },
    { campo: 'Quantidade', rotulo: 'Quantidade', numero: true }
  ];
  const colunasResumo = [
    { campo: 'Codigo', rotulo: 'Código' },
    { campo: 'Descricao', rotulo: 'Descrição' },
    { campo: 'SaldoSAP', rotulo: 'Saldo SAP', numero: true },
    { campo: 'SaldoInventario', rotulo: 'Saldo inventário', numero: true },
    { campo: 'Diferenca', rotulo: 'Diferença', numero: true }
  ];

  elementos.resultado.innerHTML = `
    <div class="results-header">
      <div>
        <h2>Resultado da comparação</h2>
        <p>${formatarNumero(resultado.totalPosicoes)} posição(ões) por código e lote analisada(s).</p>
      </div>
      <span class="badge">Pronto para exportar</span>
    </div>
    <div class="metrics" aria-label="Indicadores do resultado">
      <div class="metric">
        <span class="metric-label">Acuracidade por posição</span>
        <span class="metric-value">${formatarNumero(acuracidade)}%</span>
      </div>
      <div class="metric">
        <span class="metric-label">SKUs analisados</span>
        <span class="metric-value">${formatarNumero(resultado.totalSku)}</span>
      </div>
      <div class="metric is-positive">
        <span class="metric-label">Entrada total</span>
        <span class="metric-value">${formatarNumero(ganho)}</span>
      </div>
      <div class="metric is-negative">
        <span class="metric-label">Saída total</span>
        <span class="metric-value">${formatarNumero(perda)}</span>
      </div>
    </div>
    <section class="result-group" aria-labelledby="titulo-entradas">
      <h3 id="titulo-entradas">Entradas no SAP <span>(${resultado.entradas.length} ajuste(s))</span></h3>
      ${gerarTabelaHTML(resultado.entradas, colunasAjuste, 'Nenhuma entrada necessária.')}
    </section>
    <section class="result-group" aria-labelledby="titulo-saidas">
      <h3 id="titulo-saidas">Saídas no SAP <span>(${resultado.saidas.length} ajuste(s))</span></h3>
      ${gerarTabelaHTML(resultado.saidas, colunasAjuste, 'Nenhuma saída necessária.')}
    </section>
    <section class="result-group" aria-labelledby="titulo-resumo">
      <h3 id="titulo-resumo">Resumo por SKU</h3>
      ${gerarTabelaHTML(resultado.resumoSku, colunasResumo, 'Nenhum SKU encontrado.')}
    </section>
  `;
  elementos.resultado.hidden = false;
}

async function processarRelatorios(event) {
  event.preventDefault();
  const { fileSAP, fileWMS } = obterArquivos();

  if (!fileSAP || !fileWMS) {
    definirStatus('Selecione os arquivos SAP e WMS antes de comparar.', 'error');
    return;
  }

  invalidarResultado();
  estado.processando = true;
  bloquearArquivos(true);
  elementos.processar.disabled = true;
  elementos.baixar.disabled = true;
  elementos.processar.textContent = 'Comparando...';
  definirEtapa(1);
  definirStatus('Lendo planilhas e comparando os saldos...', 'loading');

  try {
    const { sapSheet, invSheet } = await carregarPlanilhas(fileSAP, fileWMS);
    const { sapMap, totalSku } = processarDadosSAP(sapSheet);
    const resultado = processarDadosWMS(invSheet, sapMap, totalSku);

    estado.processado = true;
    estado.resultado = resultado;
    exibirResultados(resultado);
    elementos.baixar.disabled = false;
    definirEtapa(2);

    const divergencias = resultado.entradas.length + resultado.saidas.length;
    definirStatus(
      `Comparação concluída. ${divergencias} ajuste(s) encontrado(s); baixe o relatório para executar as correções.`,
      'success'
    );
  } catch (erro) {
    invalidarResultado();
    definirStatus(erro.message || 'Não foi possível processar os arquivos selecionados.', 'error');
  } finally {
    estado.processando = false;
    bloquearArquivos(false);
    elementos.processar.textContent = 'Comparar inventário';
    elementos.processar.disabled = !(fileSAP && fileWMS);
  }
}

function baixarRelatorio() {
  if (!estado.processado || !estado.resultado) {
    definirStatus('Compare os arquivos antes de baixar o relatório.', 'error');
    return;
  }

  try {
    baixarExcel(estado.resultado.entradas, estado.resultado.saidas, estado.resultado.resumoSku);
    definirEtapa(3);
    definirStatus('Relatório Excel gerado com sucesso.', 'success');
  } catch (erro) {
    definirStatus(erro.message || 'Não foi possível gerar o relatório Excel.', 'error');
  }
}

elementos.inputSAP.addEventListener('change', aoSelecionarArquivo);
elementos.inputWMS.addEventListener('change', aoSelecionarArquivo);
elementos.form.addEventListener('submit', processarRelatorios);
elementos.baixar.addEventListener('click', baixarRelatorio);
