// src/lib/face.ts

export async function getFaceDescriptor(video: HTMLVideoElement) {
  const faceapi = await import('face-api.js');

  const detection = await faceapi
    .detectSingleFace(
      video,
      new faceapi.TinyFaceDetectorOptions()
    )
    .withFaceLandmarks()
    .withFaceDescriptor();

  return detection?.descriptor || null;
}

export function faceDistance(a: number[], b: number[]) {
  return Math.sqrt(
    a.reduce((sum, val, i) => sum + (val - b[i]) ** 2, 0)
  );
}
