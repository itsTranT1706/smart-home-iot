'use client';

import { useState, useEffect } from 'react';
import { AlertTriangle, CheckCircle, Clock, Bell } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '@/lib/api';
import { Alert } from '@/types';
import { cn } from '@/lib/utils';

const LEVEL_CONFIG = {
  CRITICAL: { color: 'danger', icon: AlertTriangle, label: 'Nghiêm trọng' },
  WARNING: { color: 'warning', icon: AlertTriangle, label: 'Cảnh báo' },
  INFO: { color: 'primary', icon: Clock, label: 'Thông tin' },
} as const;

const TYPE_LABELS = {
  fire: '🔥 Cháy',
  gas: '💨 Gas',
  door: '🚪 Cửa',
} as const;

export default function AlertsPage() {
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    fetchAlerts();
  }, []);

  const fetchAlerts = async () => {
    try {
      const data = await api.getAlerts({ limit: 50 });
      setAlerts(data.alerts);
    } catch (error) {
      toast.error('Không thể tải danh sách cảnh báo');
    } finally {
      setIsLoading(false);
    }
  };

  const handleAcknowledge = async (id: number) => {
    try {
      await api.acknowledgeAlert(id);
      toast.success('Đã xác nhận cảnh báo');
      fetchAlerts();
    } catch (error) {
      toast.error('Không thể xác nhận cảnh báo');
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="flex flex-col items-center gap-4">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-primary border-t-transparent" />
          <p className="text-sm text-muted-foreground">Đang tải...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Lịch sử cảnh báo</h1>
          <p className="mt-1 text-muted-foreground">
            Xem và quản lý các cảnh báo hệ thống
          </p>
        </div>
        <div className="flex items-center gap-2 px-4 py-2 rounded-lg bg-muted">
          <Bell className="h-4 w-4 text-muted-foreground" />
          <span className="text-sm font-medium">{alerts.length} cảnh báo</span>
        </div>
      </div>

      {/* Alerts List */}
      {alerts.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 rounded-2xl border bg-card">
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-success/10 mb-4">
            <CheckCircle className="h-8 w-8 text-success" />
          </div>
          <h2 className="text-xl font-semibold mb-2">Không có cảnh báo</h2>
          <p className="text-muted-foreground">Hệ thống đang hoạt động bình thường</p>
        </div>
      ) : (
        <div className="space-y-3">
          {alerts.map((alert) => {
            const config = LEVEL_CONFIG[alert.level];
            const Icon = config.icon;
            const typeLabel = TYPE_LABELS[alert.type] || alert.type;

            return (
              <div
                key={alert.id}
                className={cn(
                  'flex items-center justify-between p-4 rounded-2xl border bg-card transition-all',
                  alert.level === 'CRITICAL' && 'border-danger/50 bg-danger/5',
                  alert.level === 'WARNING' && 'border-warning/50 bg-warning/5'
                )}
              >
                <div className="flex items-center gap-4">
                  <div
                    className={cn(
                      'flex h-12 w-12 items-center justify-center rounded-xl',
                      alert.level === 'CRITICAL' && 'bg-danger/10 text-danger',
                      alert.level === 'WARNING' && 'bg-warning/10 text-warning',
                      alert.level === 'INFO' && 'bg-primary/10 text-primary'
                    )}
                  >
                    <Icon className="h-6 w-6" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-semibold">{typeLabel}</span>
                      <span
                        className={cn(
                          'text-xs px-2 py-0.5 rounded-full',
                          alert.level === 'CRITICAL' && 'bg-danger/10 text-danger',
                          alert.level === 'WARNING' && 'bg-warning/10 text-warning',
                          alert.level === 'INFO' && 'bg-primary/10 text-primary'
                        )}
                      >
                        {config.label}
                      </span>
                    </div>
                    <p className="text-sm text-muted-foreground">{alert.message}</p>
                    <p className="text-xs text-muted-foreground mt-1">
                      {new Date(alert.createdAt).toLocaleString('vi-VN')}
                    </p>
                  </div>
                </div>

                <div>
                  {alert.acknowledgedBy ? (
                    <div className="flex items-center gap-2 text-success">
                      <CheckCircle className="h-4 w-4" />
                      <span className="text-sm">{alert.acknowledgedBy.username}</span>
                    </div>
                  ) : (
                    <button
                      onClick={() => handleAcknowledge(alert.id)}
                      className="px-4 py-2 rounded-xl bg-primary text-white text-sm font-medium hover:bg-primary/90 transition-colors"
                    >
                      Xác nhận
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
