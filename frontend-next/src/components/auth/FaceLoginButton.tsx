'use client';

let faceapi: any;

import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { getFaceDescriptor } from '@/lib/face';
import { faceDistance } from '@/lib/face';

export function FaceLoginButton({
    onSuccess,
}: {
    onSuccess: () => void;
}) {
    const videoRef = useRef<HTMLVideoElement>(null);
    const [open, setOpen] = useState(false);
    const [loading, setLoading] = useState(false);
    const [ready, setReady] = useState(false);

    // Load face-api models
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

    // Open camera
    const openCamera = async () => {
        try {
            setOpen(true);
            setTimeout(async () => {
                const stream = await navigator.mediaDevices.getUserMedia({
                    video: { facingMode: 'user' },
                });
                if (videoRef.current) {
                    videoRef.current.srcObject = stream;
                    await videoRef.current.play();
                }
            }, 200);
        } catch {
            toast.error('Không thể mở camera');
        }
    };

    // 🔐 LOGIN BY FACE (DEMO)
    const recognize = async () => {
        if (!videoRef.current) return;
        setLoading(true);

        const descriptor = await getFaceDescriptor(videoRef.current);
        if (!descriptor) {
            toast.error('Không phát hiện khuôn mặt');
            setLoading(false);
            return;
        }

        const saved = localStorage.getItem('face_descriptor');
        if (!saved) {
            toast.error('Chưa đăng ký khuôn mặt');
            setLoading(false);
            return;
        }

        const dist = faceDistance(
            Array.from(descriptor),
            JSON.parse(saved)
        );

        if (dist < 0.6) {
            toast.success('Đăng nhập bằng khuôn mặt thành công (demo)');
            onSuccess();
            setOpen(false);
        } else {
            toast.error('Khuôn mặt không khớp');
        }

        setLoading(false);
    };

    // 📸 ENROLL FACE (DEMO)
    const enrollFace = async () => {
        if (!videoRef.current) return;

        const descriptor = await getFaceDescriptor(videoRef.current);
        if (!descriptor) {
            toast.error('Không phát hiện khuôn mặt');
            return;
        }

        localStorage.setItem(
            'face_descriptor',
            JSON.stringify(Array.from(descriptor))
        );

        toast.success('Đã đăng ký khuôn mặt. Vui lòng xác nhận để đăng nhập.');
    };
    const stopCamera = () => {
        const stream = videoRef.current?.srcObject as MediaStream | null;
        stream?.getTracks().forEach(track => track.stop());
    };


    return (
        <>
            <button
                type="button"
                disabled={!ready}
                title={!ready ? 'Đang tải mô hình AI...' : ''}
                onClick={openCamera}
                className="w-full rounded-xl border py-3 font-medium hover:bg-muted transition"
            >
                👤 Đăng nhập bằng khuôn mặt
            </button>

            {open && (
                <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center">
                    <div className="bg-card rounded-xl p-4 space-y-3 w-80">
                        <h3 className="text-center font-semibold">
                            Nhận diện khuôn mặt (Demo)
                        </h3>

                        <video
                            ref={videoRef}
                            autoPlay
                            playsInline
                            muted
                            className="w-full h-48 bg-black rounded"
                        />

                        <button
                            onClick={recognize}
                            disabled={loading}
                            className="w-full rounded-lg bg-primary py-2 text-primary-foreground"
                        >
                            {loading ? 'Đang xác thực...' : 'Xác nhận'}
                        </button>

                        <button
                            onClick={enrollFace}
                            className="w-full rounded-lg border py-2"
                        >
                            📸 Đăng ký khuôn mặt
                        </button>

                        <button
                            onClick={() => {
                                stopCamera();
                                setOpen(false);
                            }}
                            className="w-full text-sm text-muted-foreground"
                        >
                            Hủy
                        </button>

                    </div>
                </div>
            )}
        </>
    );
}
