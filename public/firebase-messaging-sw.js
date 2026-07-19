// public/firebase-messaging-sw.js
importScripts("https://www.gstatic.com/firebasejs/9.0.0/firebase-app-compat.js");
importScripts("https://www.gstatic.com/firebasejs/9.0.0/firebase-messaging-compat.js");

// Initialiser Firebase dans le Service Worker
firebase.initializeApp({
  apiKey: "AIzaSyBZBr86ZOYk9kdXT7dZtEGkU2vWV4znqS0",
  authDomain: "blakrock-50d02.firebaseapp.com",
  projectId: "blakrock-50d02",
  storageBucket: "blakrock-50d02.firebasestorage.app",
  messagingSenderId: "174912168503",
  appId: "1:174912168503:web:de170e6966db3bb61215b2",
});

const messaging = firebase.messaging();

// Gérer les notifications en arrière-plan
messaging.onBackgroundMessage((payload) => {
  console.log("Message reçu en arrière-plan : ", payload);
  
  const notificationTitle = payload.notification.title || "BlakRock";
  const notificationOptions = {
    body: payload.notification.body || "Vous avez une nouvelle notification.",
    icon: "/logo.png", // Assure-toi d'avoir une icône nommée logo.png dans le dossier public, ou supprime cette ligne
    badge: "/logo.png",
    data: payload.data, // Permet de cliquer sur la notif pour ouvrir une page spécifique
  };

  self.registration.showNotification(notificationTitle, notificationOptions);
});