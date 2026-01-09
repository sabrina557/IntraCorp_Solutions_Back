# 🏢 IntraCorp Solutions – Intranet MERN

## 📌 À propos
IntraCorp Solutions est une **société de services numériques** spécialisée dans le développement logiciel, la gestion interne et le support client. L’entreprise s’appuie sur cette application **intranet MERN** (MongoDB, Express, React, Node.js) pour centraliser la communication, la gestion des collaborateurs et l’ensemble des opérations internes.

L’outil offre un suivi unifié des **employés**, des **rôles**, des **demandes** et des **documents**, tout en garantissant une expérience sécurisée pour les trois départements clés :

- Département Informatique (IT)
- Département Service Client
- Département Ressources Humaines (RH)

---

## 👥 Rôles utilisateurs

### 👑 Administrateur
- Gérer les utilisateurs et leurs profils
- Attribuer les rôles et permissions
- Publier les actualités internes
- Consulter les statistiques et journaux d’activité

### 🛡️ Modérateur (Manager)
- Superviser son équipe et les départements
- Valider ou rejeter les demandes internes
- Suivre les tickets et les documents partagés

### 👤 Employé
- Mettre à jour son profil
- Soumettre des demandes (IT, Service Client, RH…)
- Consulter ses notifications et documents partagés

---

## 🧠 Fonctionnalités principales
- Authentification et autorisation JWT avec contrôle d’accès basé sur les rôles (RBAC)
- Tableaux de bord dynamiques adaptés au rôle connecté
- Gestion des demandes internes avec suivi des statuts et commentaires
- Annuaire des employés avec filtres (département, poste)
- Publication d’actualités et de documents internes
- Notifications en temps réel (in-app) et audit des actions sensibles

---

## 🛠️ Technologies
- Frontend : React + Redux Toolkit + Vite
- Backend : Node.js + Express
- Base de données : MongoDB & Mongoose
- Authentification : JSON Web Tokens (JWT)

---

## 🚀 Installation

### 1. Cloner le dépôt
```bash
git clone <repository-url>
cd gestionMern
```

### 2. Variables d’environnement
Créer les fichiers `.env` (backend et frontend) en se basant sur les exemples `.env.example` s’ils existent, ou en ajoutant au minimum :

Backend
```
MONGO_URI=<votre_url_mongo>
JWT_SECRET=<clé_secrète>
PORT=5000
```

Frontend
```
VITE_API_URL=http://localhost:5173/api
```

### 3. Installation des dépendances
```bash
# Backend
cd backend
npm install

# Frontend
cd ../frontend
npm install
```

### 4. Lancement en développement
```bash
# Backend
cd backend
npm run dev

# Frontend
cd ../frontend
npm run dev
```

---

## 📂 Structure du projet
- backend : API Node.js/Express, modèles, contrôleurs et routes
- frontend : application React, pages, composants et store Redux
- uploads : stockage des fichiers envoyés par les utilisateurs
- util : helpers et services partagés (multer, suppression d’images…)

---

## ✅ Scripts utiles
- Backend : `npm run dev`, `npm run seed`, `npm run lint`
- Frontend : `npm run dev`, `npm run build`, `npm run preview`

---

## 🧪 Tests & Qualité
- Ajouter des tests unitaires (Jest) pour les services et contrôleurs
- Prévoir des tests end-to-end (Cypress/Playwright) pour les parcours critiques
- Configurer ESLint/Prettier pour assurer la cohérence du code

---

## 📄 Licence
Projet interne d’entreprise. Adapter la licence selon les besoins (privée, MIT, etc.).


