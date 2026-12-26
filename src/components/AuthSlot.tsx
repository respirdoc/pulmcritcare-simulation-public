import { Link } from "@tanstack/react-router";
import { UserButton } from "@/lib/auth/gates";
import { useCurrentUserState } from "@/lib/auth/use-current-user";

export function AuthSlot() {
  const { user, isPending } = useCurrentUserState();
  if (isPending) {
    return <div className="h-8 w-24 animate-pulse rounded-sm bg-elevated" aria-hidden />;
  }
  if (user) return <UserButton />;
  return (
    <Link
      to="/login"
      className="pressable inline-flex h-10 items-center whitespace-nowrap rounded-full px-3 text-sm font-medium text-ink-muted hover:bg-primary-25 hover:text-primary-700 sm:px-4"
    >
      Sign in
    </Link>
  );
}
