'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useVerifyClientPin } from '@/lib/trading';

/** Sub-admin profile access: the client's 4-digit PIN (last 4 digits of the mobile) opens the profile. */
export function ClientPinDialog({ client, onClose }: { client: { userId: string; name: string } | null; onClose: () => void }) {
  const [pin, setPin] = useState('');
  const verify = useVerifyClientPin();
  const router = useRouter();
  useEffect(() => {
    if (client) setPin('');
  }, [client]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!client) return;
    verify.mutate(
      { userId: client.userId, pin },
      {
        onSuccess: () => {
          onClose();
          router.push(`/master/client?id=${client.userId}`);
        },
        onError: (err) => toast.error(err.message),
      },
    );
  };

  return (
    <Dialog open={!!client} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-sm">
        <form onSubmit={submit} className="grid gap-4">
          <DialogHeader>
            <DialogTitle>Open profile · {client?.name}</DialogTitle>
            <DialogDescription>Enter the 4-digit PIN (last 4 digits of the client&apos;s mobile number).</DialogDescription>
          </DialogHeader>
          <div className="grid gap-1.5">
            <Label htmlFor="client-pin">PIN</Label>
            <Input
              id="client-pin"
              inputMode="numeric"
              autoComplete="off"
              maxLength={4}
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
              required
              autoFocus
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={pin.length !== 4 || verify.isPending}>
              Open profile
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
