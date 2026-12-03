import { useState } from 'react';
import { Banknote } from 'lucide-react';
import type { Customer } from '@orders/shared';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { CustomerSelect } from '@/features/customers/customer-select';
import { PaymentDialog } from './payment-dialog';

/**
 * "Novo pagamento" for screens that are not about one customer (Painel): first asks who paid,
 * then opens the same payment dialog used on the customer pages.
 */
export function NewPaymentButton() {
  const [choosing, setChoosing] = useState(false);
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [paying, setPaying] = useState<Customer | null>(null);

  return (
    <>
      <Button
        variant="outline"
        onClick={() => {
          setCustomer(null);
          setChoosing(true);
        }}
      >
        <Banknote /> Novo pagamento
      </Button>

      <Dialog open={choosing} onOpenChange={(o) => !o && setChoosing(false)}>
        <DialogContent className="max-w-md">
          <DialogTitle>Novo pagamento</DialogTitle>
          <DialogDescription>De qual cliente é o pagamento?</DialogDescription>
          <CustomerSelect value={customer} onChange={setCustomer} />
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setChoosing(false)}>
              Cancelar
            </Button>
            <Button
              disabled={!customer}
              onClick={() => {
                setPaying(customer);
                setChoosing(false);
              }}
            >
              Continuar
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <PaymentDialog
        open={paying !== null}
        onClose={() => setPaying(null)}
        customerId={paying?.id ?? ''}
        customerName={paying?.name}
      />
    </>
  );
}
