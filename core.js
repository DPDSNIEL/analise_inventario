const SEPARADOR_CHAVE = '\u001f';

function criarChave(dados, campos) {
  return campos.map(campo => valorParaChave(dados[campo])).join(SEPARADOR_CHAVE);
}

function agruparPorChave(dados, camposChave, campoQuantidade) {
  const resultado = new Map();

  dados.forEach(linha => {
    const chave = criarChave(linha, camposChave);
    const quantidade = converterQuantidade(linha[campoQuantidade]);

    if (!Number.isFinite(quantidade)) {
      throw new Error('Foi encontrada uma quantidade inválida durante a consolidação.');
    }

    if (!resultado.has(chave)) {
      resultado.set(chave, { ...linha, [campoQuantidade]: quantidade });
      return;
    }

    const agrupada = resultado.get(chave);
    agrupada[campoQuantidade] += quantidade;
  });

  return resultado;
}

function processarDadosSAP(sapSheet) {
  const sapMap = new Map();
  const totalSku = new Set();
  const agrupadoSAP = agruparPorChave(sapSheet, ['codigo', 'lote'], 'quantidade');

  agrupadoSAP.forEach((linha, chave) => {
    const codigo = linha.codigo;
    const lote = linha.lote;

    sapMap.set(chave, {
      codigo,
      descricao: linha.descricao || '',
      lote,
      quantidade: linha.quantidade
    });
    totalSku.add(valorParaChave(codigo));
  });

  return { sapMap, totalSku };
}

function ordenarAjustes(ajustes) {
  return ajustes.sort((a, b) => {
    return a.Codigo.localeCompare(b.Codigo, 'pt-BR', { numeric: true })
      || a.Lote.localeCompare(b.Lote, 'pt-BR', { numeric: true });
  });
}

function processarDadosWMS(invSheet, sapMap, totalSku) {
  const entradas = [];
  const saidas = [];
  const resumoPorSku = new Map();
  let totalCorretos = 0;

  const agrupadoWMS = agruparPorChave(
    invSheet,
    ['codigo do produto', 'lote industria'],
    'qtde. inventario'
  );
  const todasAsChaves = new Set([...sapMap.keys(), ...agrupadoWMS.keys()]);

  todasAsChaves.forEach(chave => {
    const sap = sapMap.get(chave);
    const wms = agrupadoWMS.get(chave);
    const codigo = sap?.codigo || wms['codigo do produto'];
    const lote = sap?.lote || wms['lote industria'];
    const descricao = wms?.produto || wms?.descricao || sap?.descricao || '';
    const saldoSAP = sap?.quantidade ?? 0;
    const saldoInventario = wms?.['qtde. inventario'] ?? 0;
    const diferenca = saldoInventario - saldoSAP;
    const chaveSku = valorParaChave(codigo);

    totalSku.add(chaveSku);

    if (!resumoPorSku.has(chaveSku)) {
      resumoPorSku.set(chaveSku, {
        Codigo: codigo,
        Descricao: descricao,
        SaldoSAP: 0,
        SaldoInventario: 0,
        Diferenca: 0
      });
    }

    const resumo = resumoPorSku.get(chaveSku);
    if (!resumo.Descricao && descricao) {
      resumo.Descricao = descricao;
    }
    resumo.SaldoSAP += saldoSAP;
    resumo.SaldoInventario += saldoInventario;
    resumo.Diferenca += diferenca;

    if (diferenca === 0) {
      totalCorretos += 1;
    } else if (diferenca > 0) {
      entradas.push({ Codigo: codigo, Descricao: descricao, Lote: lote, Quantidade: diferenca });
    } else {
      saidas.push({ Codigo: codigo, Descricao: descricao, Lote: lote, Quantidade: Math.abs(diferenca) });
    }
  });

  const resumoSku = Array.from(resumoPorSku.values()).sort((a, b) => {
    return a.Codigo.localeCompare(b.Codigo, 'pt-BR', { numeric: true });
  });

  return {
    entradas: ordenarAjustes(entradas),
    saidas: ordenarAjustes(saidas),
    resumoSku,
    totalCorretos,
    totalPosicoes: todasAsChaves.size,
    totalSku: totalSku.size
  };
}

window.agruparPorChave = agruparPorChave;
window.processarDadosSAP = processarDadosSAP;
window.processarDadosWMS = processarDadosWMS;
