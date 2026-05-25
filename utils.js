const CONFIGURACAO_PLANILHAS = {
  sap: {
    quantidade: 'quantidade',
    obrigatorios: ['codigo', 'lote', 'quantidade']
  },
  wms: {
    quantidade: 'qtde. inventario',
    obrigatorios: ['codigo do produto', 'lote industria', 'qtde. inventario']
  }
};

const ALIASES_COLUNAS = {
  codigo: 'codigo',
  'codigo produto': 'codigo do produto',
  'codigo do produto': 'codigo do produto',
  lote: 'lote',
  'lote industria': 'lote industria',
  quantidade: 'quantidade',
  'qtd inventario': 'qtde. inventario',
  'qtde inventario': 'qtde. inventario',
  'qtde. inventario': 'qtde. inventario',
  descricao: 'descricao',
  produto: 'produto'
};

function normalizarTexto(texto) {
  return String(texto ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizarNomeColuna(nome) {
  const normalizado = normalizarTexto(nome);
  return ALIASES_COLUNAS[normalizado] || normalizado;
}

function normalizarIdentificador(valor) {
  return String(valor ?? '').trim();
}

function valorParaChave(valor) {
  return normalizarIdentificador(valor).toUpperCase();
}

function converterQuantidade(valor) {
  if (typeof valor === 'number') {
    return Number.isFinite(valor) ? valor : NaN;
  }

  let texto = String(valor ?? '').replace(/\s/g, '').trim();
  if (!texto) {
    return NaN;
  }

  if (/^-?\d{1,3}(\.\d{3})*(,\d+)?$/.test(texto)) {
    texto = texto.replace(/\./g, '').replace(',', '.');
  } else if (/^-?\d+(,\d+)?$/.test(texto)) {
    texto = texto.replace(',', '.');
  }

  const numero = Number(texto);
  return Number.isFinite(numero) ? numero : NaN;
}

function mapearLinha(linha) {
  return Object.entries(linha).reduce((normalizada, [coluna, valor]) => {
    normalizada[normalizarNomeColuna(coluna)] = valor;
    return normalizada;
  }, {});
}

function obterColunasNormalizadas(linhas) {
  const colunas = new Set();
  linhas.forEach(linha => {
    Object.keys(linha).forEach(coluna => colunas.add(normalizarNomeColuna(coluna)));
  });
  return Array.from(colunas);
}

function validarColunas(linhas, tipo) {
  const configuracao = CONFIGURACAO_PLANILHAS[tipo];
  const encontradas = obterColunasNormalizadas(linhas);
  const faltantes = configuracao.obrigatorios.filter(coluna => !encontradas.includes(coluna));

  return {
    valida: faltantes.length === 0,
    encontradas,
    faltantes,
    obrigatorias: configuracao.obrigatorios
  };
}

function normalizarPlanilha(linhas, tipo) {
  const configuracao = CONFIGURACAO_PLANILHAS[tipo];
  const validas = [];
  const rejeitadas = [];

  linhas.forEach((linha, indice) => {
    const normalizada = mapearLinha(linha);
    const ausentes = configuracao.obrigatorios.filter(coluna => {
      const valor = normalizada[coluna];
      return valor === undefined || valor === null || String(valor).trim() === '';
    });

    if (ausentes.length) {
      rejeitadas.push({ linha: indice + 2, motivo: `campos vazios: ${ausentes.join(', ')}` });
      return;
    }

    const quantidade = converterQuantidade(normalizada[configuracao.quantidade]);
    if (!Number.isFinite(quantidade)) {
      rejeitadas.push({ linha: indice + 2, motivo: 'quantidade inválida' });
      return;
    }

    if (tipo === 'sap') {
      normalizada.codigo = normalizarIdentificador(normalizada.codigo);
      normalizada.lote = normalizarIdentificador(normalizada.lote);
    } else {
      normalizada['codigo do produto'] = normalizarIdentificador(normalizada['codigo do produto']);
      normalizada['lote industria'] = normalizarIdentificador(normalizada['lote industria']);
    }

    normalizada[configuracao.quantidade] = quantidade;
    validas.push(normalizada);
  });

  return { linhas: validas, rejeitadas };
}

function limparNomesDasColunas(linhas, tipo) {
  return normalizarPlanilha(linhas, tipo).linhas;
}

window.normalizarTexto = normalizarTexto;
window.valorParaChave = valorParaChave;
window.converterQuantidade = converterQuantidade;
window.validarColunas = validarColunas;
window.normalizarPlanilha = normalizarPlanilha;
window.limparNomesDasColunas = limparNomesDasColunas;
