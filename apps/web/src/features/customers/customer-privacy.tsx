import { useState } from 'react';
import { Download, ShieldCheck, UserX } from 'lucide-react';
import { toast } from 'sonner';
import type { Customer } from '@orders/shared';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { downloadFile } from '@/lib/api';
import { useAnonymizeCustomer } from './queries';

/** LGPD tools for one customer: copy of the data (access request) and anonymization. */
export function CustomerPrivacy({ customer }: { customer: Customer }) {
  const anonymize = useAnonymizeCustomer(customer.id);
  const [confirming, setConfirming] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const alreadyAnonymized = !customer.active && customer.name.startsWith('Cliente anonimizado');

  async function download() {
    setDownloading(true);
    try {
      await downloadFile(`/customers/${customer.id}/personal-data`, 'dados-do-cliente.json');
      toast.success('Arquivo gerado');
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Não foi possível gerar o arquivo');
    } finally {
      setDownloading(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <ShieldCheck className="text-primary size-4" /> Privacidade (LGPD)
        </CardTitle>
        <CardDescription>
          Atende os pedidos do titular dos dados: uma cópia de tudo que o sistema guarda dele, ou a
          anonimização. Toda ação fica registrada na Auditoria.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={download} disabled={downloading}>
            <Download /> {downloading ? 'Gerando…' : 'Baixar dados do cliente'}
          </Button>
          <Button
            variant="outline"
            className="text-destructive"
            onClick={() => setConfirming(true)}
            disabled={alreadyAnonymized}
          >
            <UserX /> Anonimizar cliente
          </Button>
        </div>
        <p className="text-muted-foreground text-xs">
          {alreadyAnonymized
            ? 'Este cliente já foi anonimizado.'
            : 'A anonimização apaga nome, telefone, endereço e observações. Os pedidos e pagamentos continuam registrados (a empresa precisa guardar o financeiro), mas sem identificar a pessoa.'}
        </p>
        {anonymize.error && <p className="text-destructive text-sm">{anonymize.error.message}</p>}
      </CardContent>

      <ConfirmDialog
        open={confirming}
        onClose={() => setConfirming(false)}
        title="Anonimizar este cliente?"
        description={`Isto apaga o nome, o telefone, o endereço e as observações de "${customer.name}" e de todos os pedidos e pagamentos dele, e desativa o cadastro. Os valores continuam registrados, sem identificar ninguém. Esta ação não pode ser desfeita.`}
        confirmLabel="Sim, anonimizar"
        destructive
        pending={anonymize.isPending}
        onConfirm={() =>
          anonymize.mutate(undefined, {
            onSuccess: () => {
              toast.success('Cliente anonimizado');
              setConfirming(false);
            },
            onError: () => setConfirming(false),
          })
        }
      />
    </Card>
  );
}
