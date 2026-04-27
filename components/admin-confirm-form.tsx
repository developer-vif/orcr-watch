"use client";

import type { ComponentProps, FormEvent } from "react";

type AdminConfirmFormProps = Omit<ComponentProps<"form">, "onSubmit"> & {
  message: string;
};

export function AdminConfirmForm({
  message,
  ...props
}: AdminConfirmFormProps) {
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    if (!window.confirm(message)) {
      event.preventDefault();
    }
  }

  return <form {...props} onSubmit={handleSubmit} />;
}
