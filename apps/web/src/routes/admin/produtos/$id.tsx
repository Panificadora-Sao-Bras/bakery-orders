import { createFileRoute } from '@tanstack/react-router';
import { useState } from 'react';
import { History, Tag } from 'lucide-react';
import { toast } from 'sonner';
import { MoneyInput } from '@/components/shared/money-input';
import { PageHeader } from '@/components/shared/page-header';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Field, FieldError } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, Td, Th, Thead, Tr } from '@/components/ui/table';
import { ProdutoForm } from '@/features/produtos/produto-form';
import {
  useAlterarPreco,
  useAtualizarProduto,
  useHistoricoPrecos,
  useProduto,
} from '@/features/produtos/queries';
import { brl, dataHoraBR } from '@/lib/format';

export const Route = createFileRoute('/admin/produtos/$id')({ component: ProdutoDetalhe });

function ProdutoDetalhe() {
  const { id } = Route.useParams();
  const { data, isPending, error } = useProduto(id);
  const atualizar = useAtualizarProduto(id);
  const alterarPreco = useAlterarPreco(id);
  const historico = useHistoricoPrecos(id, true);
  const [novoPreco, setNovoPreco] = useState(0);

  const semMudanca = data ? novoPreco === data.precoAtualCentavos : true;

  return (
    <>
      <PageHeader
        titulo={data?.nome ?? 'Produto'}
        descricao={
          data ? `Preço atual: ${brl(data.precoAtualCentavos)} por ${data.unidade}` : undefined
        }
        voltar={{ to: '/admin/produtos', label: 'Produtos' }}
      />
      {isPending && <Skeleton className="h-72" />}
      {error && <p className="text-destructive text-sm">{error.message}</p>}
      {data && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="flex flex-col gap-6">
            <ProdutoForm
              produto={data}
              pending={atualizar.isPending}
              erro={atualizar.error?.message}
              onSubmit={({ ativo, nome, descricao, unidade }) =>
                atualizar.mutate(
                  { ativo, nome, descricao, unidade },
                  { onSuccess: () => toast.success('Produto atualizado') },
                )
              }
            />
          </div>
          <div className="flex flex-col gap-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Tag className="text-primary size-4" /> Alterar preço
                </CardTitle>
                <CardDescription>
                  Pedidos já feitos mantêm o preço da época; a mudança vale só para os próximos.
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-4">
                <Field label="Novo preço" htmlFor="novo-preco">
                  <MoneyInput id="novo-preco" value={novoPreco} onChange={setNovoPreco} />
                </Field>
                <FieldError message={alterarPreco.error?.message} />
                <div className="flex justify-end">
                  <Button
                    disabled={alterarPreco.isPending || semMudanca || novoPreco <= 0}
                    onClick={() =>
                      alterarPreco.mutate(
                        { precoCentavos: novoPreco },
                        {
                          onSuccess: () => {
                            toast.success('Preço atualizado');
                            setNovoPreco(0);
                          },
                        },
                      )
                    }
                  >
                    {alterarPreco.isPending ? 'Salvando…' : 'Registrar novo preço'}
                  </Button>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <History className="text-primary size-4" /> Histórico de preços
                </CardTitle>
              </CardHeader>
              <div className="pt-3">
                {historico.isPending && <Skeleton className="mx-5 mb-5 h-24" />}
                {historico.data && (
                  <Table>
                    <Thead>
                      <tr>
                        <Th>Vigente desde</Th>
                        <Th className="text-right">Preço</Th>
                        <Th>Alterado por</Th>
                      </tr>
                    </Thead>
                    <tbody>
                      {historico.data.map((h, i) => (
                        <Tr key={h.id}>
                          <Td className="text-muted-foreground">
                            {dataHoraBR(h.vigenteDesde)}
                            {i === 0 && (
                              <span className="text-primary ml-2 text-xs font-medium">atual</span>
                            )}
                          </Td>
                          <Td className="text-right font-medium tabular-nums">
                            {brl(h.precoCentavos)}
                          </Td>
                          <Td>{h.alteradoPor.nome}</Td>
                        </Tr>
                      ))}
                    </tbody>
                  </Table>
                )}
              </div>
            </Card>
          </div>
        </div>
      )}
    </>
  );
}
