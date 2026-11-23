import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog';

export function ConfirmDialog({
  aberto,
  onFechar,
  titulo,
  descricao,
  confirmar,
  destrutivo,
  pendente,
  onConfirmar,
}: {
  aberto: boolean;
  onFechar: () => void;
  titulo: string;
  descricao: string;
  confirmar: string;
  destrutivo?: boolean;
  pendente?: boolean;
  onConfirmar: () => void;
}) {
  return (
    <Dialog open={aberto} onOpenChange={(o) => !o && onFechar()}>
      <DialogContent>
        <div className="flex flex-col gap-1.5">
          <DialogTitle>{titulo}</DialogTitle>
          <DialogDescription>{descricao}</DialogDescription>
        </div>
        <div className="flex justify-end gap-2">
          <DialogClose asChild>
            <Button variant="outline">Voltar</Button>
          </DialogClose>
          <Button
            variant={destrutivo ? 'destructive' : 'default'}
            disabled={pendente}
            onClick={onConfirmar}
          >
            {pendente ? 'Aguarde…' : confirmar}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
