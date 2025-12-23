'use client';

import { Shield, Key, CreditCard, Lock } from 'lucide-react';
import { usePermissions } from '@/hooks/usePermissions';
import { cn } from '@/lib/utils';

/**
 * Security Settings Page - Admin Only
 * RFID and Keypad configuration
 */
export default function SettingsPage() {
  const { can, isAdmin } = usePermissions();

  // Access denied for non-admins
  if (!can('security:manage')) {
    return (
      <div className="flex flex-col items-center justify-center py-20">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-danger/10 mb-4">
          <Lock className="h-8 w-8 text-danger" />
        </div>
        <h1 className="text-xl font-bold mb-2">Truy cập bị từ chối</h1>
        <p className="text-muted-foreground text-center max-w-md">
          Bạn không có quyền truy cập trang này. Chỉ quản trị viên mới có thể
          quản lý cài đặt bảo mật.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Page Header */}
      <div>
        <h1 className="text-3xl font-bold">Cài đặt bảo mật</h1>
        <p className="mt-1 text-muted-foreground">
          Quản lý RFID, mã PIN và cấu hình bảo mật
        </p>
      </div>

      {/* Settings Cards */}
      <div className="grid gap-6 md:grid-cols-2">
        {/* RFID Configuration */}
        <div className="rounded-2xl border bg-card p-6">
          <div className="flex items-center gap-3 mb-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10">
              <CreditCard className="h-6 w-6 text-primary" />
            </div>
            <div>
              <h2 className="text-lg font-semibold">Thẻ RFID</h2>
              <p className="text-sm text-muted-foreground">
                Quản lý thẻ truy cập cửa
              </p>
            </div>
          </div>
          <div className="space-y-3">
            <div className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
              <div>
                <p className="font-medium">Thẻ chính</p>
                <p className="text-xs text-muted-foreground">UID: 3A:4D:32:16</p>
              </div>
              <span className="text-xs px-2 py-1 rounded-full bg-success/10 text-success">
                Hoạt động
              </span>
            </div>
            <button className="w-full py-2 rounded-lg border border-dashed border-border hover:bg-muted transition-colors text-sm text-muted-foreground">
              + Thêm thẻ mới
            </button>
          </div>
        </div>

        {/* Keypad Configuration */}
        <div className="rounded-2xl border bg-card p-6">
          <div className="flex items-center gap-3 mb-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-warning/10">
              <Key className="h-6 w-6 text-warning" />
            </div>
            <div>
              <h2 className="text-lg font-semibold">Mã PIN</h2>
              <p className="text-sm text-muted-foreground">
                Cấu hình bàn phím số
              </p>
            </div>
          </div>
          <div className="space-y-3">
            <div className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
              <div>
                <p className="font-medium">Mật khẩu cửa</p>
                <p className="text-xs text-muted-foreground">••••</p>
              </div>
              <button className="text-xs px-3 py-1 rounded-lg bg-primary/10 text-primary hover:bg-primary/20 transition-colors">
                Đổi mật khẩu
              </button>
            </div>
            <p className="text-xs text-muted-foreground">
              💡 Nhấn phím A trên bàn phím để đổi mật khẩu trực tiếp
            </p>
          </div>
        </div>

        {/* Security Mode */}
        <div className="rounded-2xl border bg-card p-6 md:col-span-2">
          <div className="flex items-center gap-3 mb-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-danger/10">
              <Shield className="h-6 w-6 text-danger" />
            </div>
            <div>
              <h2 className="text-lg font-semibold">Chế độ bảo mật</h2>
              <p className="text-sm text-muted-foreground">
                Kích hoạt hoặc vô hiệu hóa hệ thống bảo mật
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-3">
            <button className="px-6 py-3 rounded-xl bg-danger text-white font-medium hover:bg-danger/90 transition-colors">
              🚨 Kích hoạt cảnh báo
            </button>
            <button className="px-6 py-3 rounded-xl bg-muted font-medium hover:bg-muted/80 transition-colors">
              Vô hiệu hóa
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
