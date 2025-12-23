'use client';

import { Shield, Key, CreditCard } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { AdminOnly } from '@/components/auth/RoleGuard';

export function SecuritySettings() {
  return (
    <AdminOnly
      fallback={
        <Card className="border-warning/50 bg-warning/5">
          <CardContent className="p-6">
            <p className="text-sm text-muted-foreground">
              You don't have permission to access security settings.
            </p>
          </CardContent>
        </Card>
      }
    >
      <div className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CreditCard className="h-5 w-5" />
              RFID Configuration
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Manage authorized RFID cards for door access.
            </p>
            <div className="flex gap-2">
              <Button variant="secondary" size="sm">View Cards</Button>
              <Button size="sm">Add New Card</Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Key className="h-5 w-5" />
              Keypad Settings
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Configure keypad PIN codes and access rules.
            </p>
            <div className="flex gap-2">
              <Button variant="secondary" size="sm">View PINs</Button>
              <Button size="sm">Change Master PIN</Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Shield className="h-5 w-5" />
              Security Mode
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Enable or disable security features.
            </p>
            <div className="flex gap-2">
              <Button variant="danger" size="sm">Arm System</Button>
              <Button variant="secondary" size="sm">Disarm</Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </AdminOnly>
  );
}
