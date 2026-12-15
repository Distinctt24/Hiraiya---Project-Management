"use client";

import { useFormStatus } from "react-dom";
import { LogOut } from "lucide-react";
import { signOutAction } from "@/actions/auth";
import { Button, type ButtonProps } from "@/components/ui/Button";

function SubmitButton({ variant = "ghost", size = "sm", className }: Partial<ButtonProps>) {
  const { pending } = useFormStatus();
  return (
    <Button
      type="submit"
      variant={variant}
      size={size}
      isLoading={pending}
      className={className}
    >
      <LogOut className="h-4 w-4" aria-hidden="true" />
      <span>{pending ? "Signing out..." : "Sign out"}</span>
    </Button>
  );
}

export function SignOutButton(props: Partial<ButtonProps>) {
  return (
    <form action={signOutAction}>
      <SubmitButton {...props} />
    </form>
  );
}
