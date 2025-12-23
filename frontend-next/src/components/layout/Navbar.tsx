'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Home, Bell, Settings, LogOut, User, Wifi, WifiOff, Shield } from 'lucide-react';
import { cn } from '@/lib/utils';
import { usePermissions } from '@/hooks/usePermissions';

interface NavbarProps {
  user: { username: string; role: string } | null;
  connected: boolean;
  onLogout: () => void;
}

export function Navbar({ user, connected, onLogout }: NavbarProps) {
  const router = useRouter();
  const { isAdmin } = usePermissions();

  const handleLogout = () => {
    onLogout();
    router.push('/login');
  };

  return (
    <nav className="sticky top-0 z-40 border-b border-border bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/60">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Logo */}
        <Link href="/" className="flex items-center gap-3 group">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary transition-transform group-hover:scale-105">
            <Home className="h-5 w-5 text-primary-foreground" />
          </div>
          <div className="hidden sm:block">
            <span className="text-lg font-bold">SmartHome</span>
            <p className="text-xs text-muted-foreground">Bảng điều khiển</p>
          </div>
        </Link>

        {/* Nav Links */}
        <div className="hidden md:flex items-center gap-1">
          <Link
            href="/"
            className="flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium hover:bg-muted transition-colors"
          >
            <Home className="h-4 w-4" />
            Tổng quan
          </Link>
          <Link
            href="/alerts"
            className="flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium hover:bg-muted transition-colors"
          >
            <Bell className="h-4 w-4" />
            Cảnh báo
          </Link>
          {isAdmin && (
            <Link
              href="/settings"
              className="flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium hover:bg-muted transition-colors"
            >
              <Shield className="h-4 w-4" />
              Bảo mật
            </Link>
          )}
        </div>

        {/* Right side */}
        <div className="flex items-center gap-3">
          {/* Connection status */}
          <div
            className={cn(
              'flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-medium transition-colors',
              connected
                ? 'bg-success/10 text-success'
                : 'bg-danger/10 text-danger'
            )}
          >
            {connected ? (
              <Wifi className="h-3.5 w-3.5" />
            ) : (
              <WifiOff className="h-3.5 w-3.5" />
            )}
            <span className="hidden sm:inline">
              {connected ? 'Đã kết nối' : 'Mất kết nối'}
            </span>
          </div>

          {/* User info */}
          {user && (
            <div className="flex items-center gap-2">
              <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-lg bg-muted">
                <User className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm font-medium">{user.username}</span>
                <span
                  className={cn(
                    'text-xs px-2 py-0.5 rounded-full',
                    user.role === 'ADMIN'
                      ? 'bg-primary/10 text-primary'
                      : 'bg-muted-foreground/10 text-muted-foreground'
                  )}
                >
                  {user.role === 'ADMIN' ? 'Quản trị' : 'Người dùng'}
                </span>
              </div>
              <button
                onClick={handleLogout}
                className="flex h-9 w-9 items-center justify-center rounded-lg hover:bg-muted transition-colors"
                aria-label="Đăng xuất"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      </div>
    </nav>
  );
}
