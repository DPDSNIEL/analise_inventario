# Comparador de Inventário SAP x WMS

Página web que compara o saldo do SAP com o inventário contado no WMS e indica as entradas e saídas necessárias no SAP.

Os arquivos são processados no navegador, sem envio para um servidor.

## Como usar

1. Abra o `index.html` no navegador.
2. Selecione os arquivos Excel do SAP e do WMS.
3. Clique em **Comparar inventário**.
4. Confira o resultado e clique em **Baixar relatório Excel**.

Não é preciso instalar nada, mas é necessário ter internet: a biblioteca que lê o Excel (SheetJS) é carregada de um CDN.

## Formato dos arquivos

Arquivos `.xlsx` ou `.xls`:

| Arquivo | Colunas |
| --- | --- |
| SAP | `Código`, `Lote`, `Quantidade` |
| WMS | `Código do Produto`, `Lote Indústria`, `Qtde. Inventário` |

Linhas repetidas com o mesmo código e lote são somadas. Linhas sem código ou lote, ou com quantidade inválida, precisam ser corrigidas antes.

## Regra da comparação

`Diferença = Inventário WMS - Saldo SAP`

| Resultado | Ajuste no SAP |
| --- | --- |
| Maior que zero | Entrada |
| Menor que zero | Saída |
| Zero | Nenhum |

A acuracidade é o percentual de posições (código + lote) sem diferença.

## Relatório gerado

O arquivo `resultado_inventario.xlsx` tem três abas: **Entradas**, **Saídas** e **Resumo por SKU**.

## Organização dos arquivos

| Arquivo | Finalidade |
| --- | --- |
| `index.html` | Estrutura da página |
| `style.css` | Aparência |
| `script.js` | Interação e exibição dos resultados |
| `core.js` | Regras da comparação |
| `excelService.js` | Leitura e geração do Excel |
| `utils.js` | Funções auxiliares |
