'use client';

import { Flame, Wind, Sun, Moon, CloudRain, CloudSun, Activity } from 'lucide-react';
import { cn } from '@/lib/utils';
import { SensorData } from '@/types';

interface SensorPanelProps {
  sensors: SensorData;
}

/**
 * Sensor data display panel with lucide-react icons
 * Icons reflect sensor state with appropriate colors
 */
export function SensorPanel({ sensors }: SensorPanelProps) {
  const gasLevel = sensors.gas?.level ?? 0;
  const gasThreshold = sensors.gas?.threshold ?? 2000;
  const gasPercent = Math.min((gasLevel / gasThreshold) * 100, 100);
  const isGasDanger = gasLevel > gasThreshold;
  const isGasWarning = gasLevel > gasThreshold * 0.7;

  const fireDetected = sensors.fire?.detected ?? false;
  const isBright = sensors.light?.bright ?? false;
  const isRaining = sensors.rain?.raining ?? false;

  return (
    <div className="rounded-2xl border bg-card p-6" role="region" aria-label="Cảm biến môi trường">
      <div className="flex items-center gap-3 mb-5">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-muted">
          <Activity className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
        </div>
        <h2 className="text-lg font-semibold">Cảm biến môi trường</h2>
      </div>
      
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Gas sensor */}
        <div
          className={cn(
            'rounded-xl p-4 transition-all duration-300',
            isGasDanger && 'bg-danger/10 ring-2 ring-danger',
            isGasWarning && !isGasDanger && 'bg-warning/10 ring-1 ring-warning',
            !isGasWarning && 'bg-muted/50'
          )}
          role="status"
          aria-label={`Nồng độ gas: ${gasLevel} ppm`}
        >
          <div className="flex items-center gap-2 mb-2">
            <Wind 
              className={cn(
                'h-5 w-5 transition-colors',
                isGasDanger ? 'text-danger' : isGasWarning ? 'text-warning' : 'text-muted-foreground'
              )} 
              aria-hidden="true"
            />
            <span className="text-sm font-medium">Gas</span>
          </div>
          <p className={cn('text-2xl font-bold', isGasDanger && 'text-danger', isGasWarning && !isGasDanger && 'text-warning')}>
            {gasLevel} <span className="text-sm font-normal text-muted-foreground">ppm</span>
          </p>
          <div className="mt-2 h-2 rounded-full bg-muted overflow-hidden">
            <div
              className={cn(
                'h-full rounded-full transition-all duration-500',
                gasPercent > 80 ? 'bg-danger' : gasPercent > 50 ? 'bg-warning' : 'bg-success'
              )}
              style={{ width: `${gasPercent}%` }}
              role="progressbar"
              aria-valuenow={gasLevel}
              aria-valuemax={gasThreshold}
            />
          </div>
        </div>

        {/* Fire sensor */}
        <div
          className={cn(
            'rounded-xl p-4 transition-all duration-300',
            fireDetected ? 'bg-danger/10 ring-2 ring-danger animate-pulse' : 'bg-muted/50'
          )}
          role="status"
          aria-label={fireDetected ? 'Phát hiện lửa!' : 'Không phát hiện lửa'}
        >
          <div className="flex items-center gap-2 mb-2">
            <Flame 
              className={cn(
                'h-5 w-5 transition-colors',
                fireDetected ? 'text-danger animate-bounce' : 'text-muted-foreground'
              )} 
              aria-hidden="true"
            />
            <span className="text-sm font-medium">Lửa</span>
          </div>
          <p className={cn('text-lg font-bold', fireDetected && 'text-danger')}>
            {fireDetected ? 'PHÁT HIỆN!' : 'An toàn'}
          </p>
          <p className="text-xs text-muted-foreground mt-1">
            Giá trị: {sensors.fire?.value ?? '--'}
          </p>
        </div>

        {/* Light sensor */}
        <div 
          className="rounded-xl p-4 bg-muted/50"
          role="status"
          aria-label={isBright ? 'Trời sáng' : 'Trời tối'}
        >
          <div className="flex items-center gap-2 mb-2">
            {isBright ? (
              <Sun className="h-5 w-5 text-warning" aria-hidden="true" />
            ) : (
              <Moon className="h-5 w-5 text-primary" aria-hidden="true" />
            )}
            <span className="text-sm font-medium">Ánh sáng</span>
          </div>
          <p className="text-lg font-bold">
            {isBright ? 'Sáng' : 'Tối'}
          </p>
          <p className="text-xs text-muted-foreground mt-1">
            Đèn ngoài: {isBright ? 'Tự động tắt' : 'Tự động bật'}
          </p>
        </div>

        {/* Rain sensor */}
        <div
          className={cn(
            'rounded-xl p-4 transition-all duration-300',
            isRaining ? 'bg-primary/10' : 'bg-muted/50'
          )}
          role="status"
          aria-label={isRaining ? 'Đang mưa' : 'Trời khô'}
        >
          <div className="flex items-center gap-2 mb-2">
            {isRaining ? (
              <CloudRain className="h-5 w-5 text-primary" aria-hidden="true" />
            ) : (
              <CloudSun className="h-5 w-5 text-warning" aria-hidden="true" />
            )}
            <span className="text-sm font-medium">Mưa</span>
          </div>
          <p className="text-lg font-bold">
            {isRaining ? 'Đang mưa' : 'Khô ráo'}
          </p>
          <p className="text-xs text-muted-foreground mt-1">
            Giàn phơi: {isRaining ? 'Đã thu vào' : 'Đã mở ra'}
          </p>
        </div>
      </div>
    </div>
  );
}
