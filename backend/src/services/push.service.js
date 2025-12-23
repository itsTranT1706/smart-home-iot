const admin = require('firebase-admin');
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

// Initialize Firebase Admin (lazy init)
let firebaseInitialized = false;

function initFirebase() {
  if (firebaseInitialized) return;
  
  if (process.env.FIREBASE_PROJECT_ID) {
    admin.initializeApp({
      credential: admin.credential.cert({
        projectId: process.env.FIREBASE_PROJECT_ID,
        privateKey: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n'),
        clientEmail: process.env.FIREBASE_CLIENT_EMAIL
      })
    });
    firebaseInitialized = true;
  }
}

async function registerToken(userId, token, platform) {
  return prisma.pushToken.upsert({
    where: { token },
    update: { userId, platform },
    create: { userId, token, platform }
  });
}

async function removeToken(token) {
  return prisma.pushToken.delete({ where: { token } }).catch(() => null);
}

async function sendToUser(userId, title, body) {
  initFirebase();
  if (!firebaseInitialized) return;

  const tokens = await prisma.pushToken.findMany({
    where: { userId },
    select: { token: true }
  });

  if (tokens.length === 0) return;

  const message = {
    notification: { title, body },
    tokens: tokens.map(t => t.token)
  };

  try {
    await admin.messaging().sendEachForMulticast(message);
  } catch (error) {
    console.error('FCM send error:', error);
  }
}

async function sendToAll(title, body) {
  initFirebase();
  if (!firebaseInitialized) return;

  const tokens = await prisma.pushToken.findMany({ select: { token: true } });
  if (tokens.length === 0) return;

  const message = {
    notification: { title, body },
    tokens: tokens.map(t => t.token)
  };

  try {
    const response = await admin.messaging().sendEachForMulticast(message);
    console.log(`FCM sent: ${response.successCount} success, ${response.failureCount} failed`);
  } catch (error) {
    console.error('FCM send error:', error);
  }
}

module.exports = { registerToken, removeToken, sendToUser, sendToAll };
