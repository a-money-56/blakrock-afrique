// src/lib/firebase.js
import { initializeApp } from "firebase/app";
import { getMessaging, getToken, onMessage } from "firebase/messaging";

const firebaseConfig = {
  apiKey: "AIzaSyBZBr86ZOYk9kdXT7dZtEGkU2vWV4znqS0",
  authDomain: "blakrock-50d02.firebaseapp.com",
  projectId: "blakrock-50d02",
  storageBucket: "blakrock-50d02.firebasestorage.app",
  messagingSenderId: "174912168503",
  appId: "1:174912168503:web:de170e6966db3bb61215b2",
  measurementId: "G-S6GQH2S7CE"
};

// Initialiser Firebase
const app = initializeApp(firebaseConfig);

// Initialiser Messaging
let messaging = null;
if (typeof window !== "undefined") {
  messaging = getMessaging(app);
}

export { app, messaging, getToken, onMessage };