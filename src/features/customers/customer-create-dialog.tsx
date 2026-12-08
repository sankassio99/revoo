"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { CustomerForm } from "@/features/customers/customer-form";
import { useLanguage } from "@/features/i18n/language-provider";
import { translate } from "@/lib/i18n/messages";

export function CustomerCreateDialog({ tenantId }: { tenantId: string }) {
  const { locale } = useLanguage();
  const [open, setOpen] = useState(false);

  return (
    <Dialog onOpenChange={setOpen} open={open}>
      <DialogTrigger render={<Button size="sm" type="button" variant="accent" />}>
        {translate(locale, "Add customer")}
      </DialogTrigger>
      {open && (
        <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{translate(locale, "Add customer")}</DialogTitle>
            <DialogDescription>
              {translate(locale, "Possible duplicates are flagged, never merged automatically.")}
            </DialogDescription>
          </DialogHeader>
          <CustomerForm
            mode="full"
            onCancel={() => setOpen(false)}
            onSaved={() => setOpen(false)}
            tenantId={tenantId}
          />
        </DialogContent>
      )}
    </Dialog>
  );
}
