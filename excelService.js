function nomeArquivo(tipo) {
  return tipo === 'sap' ? 'SAP' : 'WMS';
}

function validarEstrutura(linhas, tipo) {
  const validacao = validarColunas(linhas, tipo);
  if (validacao.valida) {
    return;
  }

  const encontradas = validacao.encontradas.join(', ') || 'nenhuma coluna reconhecida';
  throw new Error(
    `Arquivo ${nomeArquivo(tipo)} inválido. Colunas ausentes: ${validacao.faltantes.join(', ')}. `
    + `Colunas encontradas: ${encontradas}.`
  );
}

function impedirLinhasInvalidas(resultado, tipo) {
  if (!resultado.rejeitadas.length) {
    return;
  }

  const exemplos = resultado.rejeitadas
    .slice(0, 3)
    .map(item => `linha ${item.linha} (${item.motivo})`)
    .join('; ');
  const restantes = resultado.rejeitadas.length > 3 ? ' e outras linhas' : '';

  throw new Error(
    `Arquivo ${nomeArquivo(tipo)} possui ${resultado.rejeitadas.length} linha(s) inválida(s): `
    + `${exemplos}${restantes}. Corrija o arquivo antes de processar.`
  );
}

async function carregarPlanilhas(fileSAP, fileWMS) {
  if (!window.XLSX) {
    throw new Error('Não foi possível carregar o leitor de Excel. Verifique sua conexão e tente novamente.');
  }

  const [dataSAP, dataWMS] = await Promise.all([fileSAP.arrayBuffer(), fileWMS.arrayBuffer()]);
  const wbSAP = window.XLSX.read(dataSAP);
  const wbWMS = window.XLSX.read(dataWMS);

  const sapBruto = window.XLSX.utils.sheet_to_json(wbSAP.Sheets[wbSAP.SheetNames[0]] || {}, { defval: '' });
  const wmsBruto = window.XLSX.utils.sheet_to_json(wbWMS.Sheets[wbWMS.SheetNames[0]] || {}, { defval: '' });

  validarEstrutura(sapBruto, 'sap');
  validarEstrutura(wmsBruto, 'wms');

  const sap = normalizarPlanilha(sapBruto, 'sap');
  const wms = normalizarPlanilha(wmsBruto, 'wms');
  impedirLinhasInvalidas(sap, 'sap');
  impedirLinhasInvalidas(wms, 'wms');

  if (!sap.linhas.length || !wms.linhas.length) {
    throw new Error('Os dois arquivos precisam conter ao menos uma linha válida para comparação.');
  }

  return { sapSheet: sap.linhas, invSheet: wms.linhas };
}

function ajustarLarguras(planilha, linhas, cabecalhos) {
  const colunas = cabecalhos.reduce((resultado, coluna) => {
    resultado[coluna] = coluna.length;
    return resultado;
  }, {});

  linhas.forEach(linha => {
    Object.entries(linha).forEach(([coluna, valor]) => {
      colunas[coluna] = Math.max(colunas[coluna] || coluna.length, String(valor ?? '').length);
    });
  });

  planilha['!cols'] = Object.values(colunas).map(tamanho => ({ wch: Math.min(Math.max(tamanho + 2, 12), 42) }));
}

function criarAba(linhas, cabecalhos) {
  const planilha = window.XLSX.utils.json_to_sheet(linhas, { header: cabecalhos });
  ajustarLarguras(planilha, linhas, cabecalhos);
  return planilha;
}

function baixarExcel(entradas, saidas, resumoSku) {
  if (!Array.isArray(resumoSku) || !resumoSku.length) {
    throw new Error('Processe os arquivos antes de exportar o relatório.');
  }

  const ajustes = linhas => linhas.map(item => ({
    Código: item.Codigo,
    Descrição: item.Descricao,
    Lote: item.Lote,
    Quantidade: item.Quantidade
  }));
  const resumo = resumoSku.map(item => ({
    Código: item.Codigo,
    Descrição: item.Descricao,
    'Saldo SAP': item.SaldoSAP,
    'Saldo Inventário': item.SaldoInventario,
    Diferença: item.Diferenca
  }));
  const wb = window.XLSX.utils.book_new();

  window.XLSX.utils.book_append_sheet(wb, criarAba(ajustes(entradas), ['Código', 'Descrição', 'Lote', 'Quantidade']), 'Entradas');
  window.XLSX.utils.book_append_sheet(wb, criarAba(ajustes(saidas), ['Código', 'Descrição', 'Lote', 'Quantidade']), 'Saídas');
  window.XLSX.utils.book_append_sheet(
    wb,
    criarAba(resumo, ['Código', 'Descrição', 'Saldo SAP', 'Saldo Inventário', 'Diferença']),
    'Resumo por SKU'
  );
  window.XLSX.writeFile(wb, 'resultado_inventario.xlsx');
}

window.carregarPlanilhas = carregarPlanilhas;
window.baixarExcel = baixarExcel;
