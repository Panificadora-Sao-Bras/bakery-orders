import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import ExcelJS from 'exceljs';
import type { Dashboard, FiltrosRelatorio } from '@pedidos/shared';
import { deData, diasEntre, hojeMaceio, paraData } from '../../common/datas';
import { PrismaService } from '../../prisma/prisma.service';

const FORMA: Record<string, string> = {
  DINHEIRO: 'Dinheiro',
  PIX: 'PIX',
  CARTAO: 'Cartão',
  A_PRAZO: 'A prazo',
};
const ENTREGA: Record<string, string> = {
  PENDENTE: 'Pendente',
  ENTREGUE: 'Entregue',
  CANCELADO: 'Cancelado',
};
const PAGAMENTO: Record<string, string> = { PENDENTE: 'Pendente', PAGO: 'Pago' };
const dataHoraMaceio = (d: Date) =>
  new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'America/Maceio',
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(d);
const BRL = '"R$" #,##0.00';

@Injectable()
export class RelatoriosService {
  constructor(private readonly prisma: PrismaService) {}

  private where(f: FiltrosRelatorio): Prisma.PedidoWhereInput {
    return {
      dataEntrega: { gte: paraData(f.de), lte: paraData(f.ate) },
      ...(f.clienteIds.length ? { clienteId: { in: f.clienteIds } } : {}),
    };
  }

  async dashboard(f: FiltrosRelatorio): Promise<Dashboard> {
    // Cancelados ficam fora de tudo. Volume é pequeno: agrega em memória
    // sobre colunas mínimas (soma de Int em JS, sem risco de BigInt).
    const pedidos = await this.prisma.pedido.findMany({
      where: { ...this.where(f), statusEntrega: { not: 'CANCELADO' } },
      select: {
        clienteId: true,
        dataEntrega: true,
        dataVencimento: true,
        formaPagamento: true,
        statusPagamento: true,
        totalCentavos: true,
        cliente: { select: { nome: true } },
      },
    });

    const hoje = hojeMaceio();
    let faturado = 0;
    let recebido = 0;
    let vencido = 0;
    const porDia = new Map(diasEntre(f.de, f.ate).map((d) => [d, { faturado: 0, recebido: 0 }]));
    const porForma = new Map<string, { total: number; qtd: number }>();
    const porCliente = new Map<string, { nome: string; faturado: number; aReceber: number }>();

    for (const p of pedidos) {
      const pago = p.statusPagamento === 'PAGO';
      faturado += p.totalCentavos;
      if (pago) recebido += p.totalCentavos;
      if (
        !pago &&
        p.formaPagamento === 'A_PRAZO' &&
        p.dataVencimento &&
        deData(p.dataVencimento) < hoje
      ) {
        vencido += p.totalCentavos;
      }

      const dia = porDia.get(deData(p.dataEntrega));
      if (dia) {
        dia.faturado += p.totalCentavos;
        if (pago) dia.recebido += p.totalCentavos;
      }

      const forma = porForma.get(p.formaPagamento) ?? { total: 0, qtd: 0 };
      forma.total += p.totalCentavos;
      forma.qtd += 1;
      porForma.set(p.formaPagamento, forma);

      const cli = porCliente.get(p.clienteId) ?? { nome: p.cliente.nome, faturado: 0, aReceber: 0 };
      cli.faturado += p.totalCentavos;
      if (!pago) cli.aReceber += p.totalCentavos;
      porCliente.set(p.clienteId, cli);
    }

    return {
      periodo: { de: f.de, ate: f.ate },
      totais: {
        faturadoCentavos: faturado,
        recebidoCentavos: recebido,
        aReceberCentavos: faturado - recebido,
        vencidoCentavos: vencido,
        qtdPedidos: pedidos.length,
      },
      porDia: [...porDia].map(([data, v]) => ({
        data,
        faturadoCentavos: v.faturado,
        recebidoCentavos: v.recebido,
      })),
      porFormaPagamento: [...porForma]
        .map(([forma, v]) => ({
          forma: forma as Dashboard['porFormaPagamento'][number]['forma'],
          totalCentavos: v.total,
          qtd: v.qtd,
        }))
        .sort((a, b) => b.totalCentavos - a.totalCentavos),
      topClientes: [...porCliente]
        .map(([clienteId, v]) => ({
          clienteId,
          nome: v.nome,
          faturadoCentavos: v.faturado,
          aReceberCentavos: v.aReceber,
        }))
        .sort((a, b) => b.faturadoCentavos - a.faturadoCentavos)
        .slice(0, 10),
    };
  }

  async exportar(f: FiltrosRelatorio): Promise<{ nome: string; buffer: Buffer }> {
    const pedidos = await this.prisma.pedido.findMany({
      where: this.where(f),
      orderBy: [{ dataEntrega: 'asc' }, { criadoEm: 'asc' }],
      include: {
        cliente: { select: { nome: true, documento: true } },
        itens: { include: { produto: { select: { nome: true } } } },
      },
    });

    const wb = new ExcelJS.Workbook();
    const reais = (centavos: number) => centavos / 100; // só na exportação
    const cabecalho = (ws: ExcelJS.Worksheet) => {
      ws.getRow(1).font = { bold: true };
      ws.views = [{ state: 'frozen', ySplit: 1 }];
    };

    const wsPed = wb.addWorksheet('Pedidos');
    wsPed.columns = [
      { header: 'Pedido', key: 'id', width: 10 },
      { header: 'Data de entrega', key: 'data', width: 16 },
      { header: 'Cliente', key: 'cliente', width: 30 },
      { header: 'Documento', key: 'doc', width: 18 },
      { header: 'Forma de pagamento', key: 'forma', width: 20 },
      { header: 'Vencimento', key: 'venc', width: 14 },
      { header: 'Status da entrega', key: 'ent', width: 18 },
      { header: 'Status do pagamento', key: 'pag', width: 20 },
      { header: 'Pago em', key: 'pagoEm', width: 18 },
      { header: 'Total', key: 'total', width: 14, style: { numFmt: BRL } },
    ];
    cabecalho(wsPed);

    const wsIt = wb.addWorksheet('Itens');
    wsIt.columns = [
      { header: 'Pedido', key: 'id', width: 10 },
      { header: 'Data de entrega', key: 'data', width: 16 },
      { header: 'Cliente', key: 'cliente', width: 30 },
      { header: 'Produto', key: 'produto', width: 28 },
      { header: 'Quantidade', key: 'qtd', width: 12 },
      { header: 'Preço unitário', key: 'preco', width: 16, style: { numFmt: BRL } },
      { header: 'Subtotal', key: 'sub', width: 14, style: { numFmt: BRL } },
    ];
    cabecalho(wsIt);

    let faturado = 0;
    let recebido = 0;
    const porCliente = new Map<string, { faturado: number; recebido: number }>();

    for (const p of pedidos) {
      const codigo = p.id.slice(0, 8);
      wsPed.addRow({
        id: codigo,
        data: deData(p.dataEntrega),
        cliente: p.cliente.nome,
        doc: p.cliente.documento ?? '',
        forma: FORMA[p.formaPagamento],
        venc: p.dataVencimento ? deData(p.dataVencimento) : '',
        ent: ENTREGA[p.statusEntrega],
        pag: PAGAMENTO[p.statusPagamento],
        pagoEm: p.pagoEm ? dataHoraMaceio(p.pagoEm) : '',
        total: reais(p.totalCentavos),
      });
      for (const i of p.itens) {
        wsIt.addRow({
          id: codigo,
          data: deData(p.dataEntrega),
          cliente: p.cliente.nome,
          produto: i.produto.nome,
          qtd: i.quantidade,
          preco: reais(i.precoUnitarioCentavos),
          sub: reais(i.quantidade * i.precoUnitarioCentavos),
        });
      }
      if (p.statusEntrega !== 'CANCELADO') {
        const pago = p.statusPagamento === 'PAGO';
        faturado += p.totalCentavos;
        if (pago) recebido += p.totalCentavos;
        const c = porCliente.get(p.cliente.nome) ?? { faturado: 0, recebido: 0 };
        c.faturado += p.totalCentavos;
        if (pago) c.recebido += p.totalCentavos;
        porCliente.set(p.cliente.nome, c);
      }
    }

    const wsRes = wb.addWorksheet('Resumo');
    wsRes.columns = [
      { header: 'Item', key: 'k', width: 32 },
      { header: 'Faturado', key: 'f', width: 16, style: { numFmt: BRL } },
      { header: 'Recebido', key: 'r', width: 16, style: { numFmt: BRL } },
      { header: 'A receber', key: 'a', width: 16, style: { numFmt: BRL } },
    ];
    cabecalho(wsRes);
    wsRes.addRow({
      k: `Total (${f.de} a ${f.ate})`,
      f: reais(faturado),
      r: reais(recebido),
      a: reais(faturado - recebido),
    }).font = { bold: true };
    wsRes.addRow({});
    for (const [nome, v] of [...porCliente].sort((a, b) => b[1].faturado - a[1].faturado)) {
      wsRes.addRow({
        k: nome,
        f: reais(v.faturado),
        r: reais(v.recebido),
        a: reais(v.faturado - v.recebido),
      });
    }
    wsRes.addRow({});
    wsRes.addRow({ k: 'Pedidos cancelados não entram nos totais.' }).font = { italic: true };

    const buffer = Buffer.from(await wb.xlsx.writeBuffer());
    return { nome: `pedidos_${f.de}_${f.ate}.xlsx`, buffer };
  }
}
