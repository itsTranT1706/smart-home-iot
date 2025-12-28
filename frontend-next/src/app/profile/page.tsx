'use client';

import { useRef, useState, useEffect } from 'react';
import { toast } from 'sonner';
import { getFaceDescriptor } from '@/lib/face';
import { api } from '@/lib/api';

let faceapi: any;

export default function ProfilePage() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    async function load() {
      faceapi = await import('face-api.js');
      const MODEL_URL = '/models';
      await faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL);
      await faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URL);
      await faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_URL);
      setReady(true);
    }
    load();
  }, []);

  const openCamera = async () => {
    const stream = await navigator.mediaDevices.getUserMedia({ video: true });
    if (videoRef.current) {
      videoRef.current.srcObject = stream;
      await videoRef.current.play();
    }
  };

  const enrollFace = async () => {
    if (!videoRef.current) return;

    const descriptor = await getFaceDescriptor(videoRef.current);
    if (!descriptor) {
      toast.error('Không phát hiện khuôn mặt');
      return;
    }

    await api.enrollFace(Array.from(descriptor));
    toast.success('Đăng ký khuôn mặt thành công');
  };

  return (
    <div className="p-6 space-y-4">
      <h1 className="text-xl font-bold">Hồ sơ cá nhân</h1>

      <video ref={videoRef} className="w-64 h-48 bg-black rounded" />

      <button onClick={openCamera} className="border px-4 py-2 rounded">
        Mở camera
      </button>

      <button
        disabled={!ready}
        onClick={enrollFace}
        className="bg-primary text-primary-foreground px-4 py-2 rounded"
      >
        📸 Đăng ký khuôn mặt
      </button>
    </div>
  );
}
