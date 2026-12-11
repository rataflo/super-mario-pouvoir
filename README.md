# 🍄 Super Mario Pouvoir

Jeu de plateforme 3D dans le navigateur, fait avec **three.js** et **Vite**.
Inspiré de *Super Mario Bros. Wonder* : on se transforme en touchant des fleurs MERVEILLE !

## 🌍 Les 3 mondes

| # | Monde | Particularités |
|---|-------|----------------|
| 1 | **Plaine des Tuyaux** | Tuyaux, plateformes, briques et blocs `?`, kart rouge |
| 2 | **Roule Rourle Roulipou** | Collines, tremplins, boules Roulipou géantes, boule montable |
| 3 | **Château de Bowser** | Lave, bulles de lave, Bowser boss à écraser 3 fois, princesse à sauver |

## ✨ Transformations (fleurs MERVEILLE)

- 🐘 **Éléphant** — défonce les briques, attaque de trompe longue portée
- 🟠 **Foreuse** — dash de foreuse, traverse les blocs sombres
- 💨 **Prout** — double saut, prout propulsé en l'air, nuage de gaz qui étourdit

## 🎮 Contrôles

| Action | Clavier | Manette Xbox 360 |
|--------|---------|------------------|
| Bouger | ZQSD / WASD / flèches | Stick gauche / croix |
| Sauter | Espace | A |
| Attaquer | J ou clic gauche | X / B / RB |
| Courir | Maj | RT / LB |
| Véhicule (monter/descendre) | E | SELECT |
| Retour à Mario | X | Y / START |
| Caméra | Souris (glisser) / molette | Stick droit |

Saute sur les ennemis pour les éliminer (+1 pièce) !

## 🚀 Lancer le jeu

```bash
npm install
npm run dev
```

Puis ouvre http://localhost:5173/ (appuie une fois sur un bouton de la manette
pour que le navigateur la détecte).

## 📁 Structure

- `src/main.js` — boucle de jeu, caméra, entrées (clavier + manette), ennemis, Bowser, véhicules, effets, sons
- `src/world.js` — construction des 3 niveaux (tuyaux, collines, lave, boss...)
- `src/player.js` — le héros, ses 4 formes, physique et attaques
- `index.html` — interface (HUD : cœurs, pièces, forme)

## 🛠️ Tech

- [three.js](https://threejs.org/) — rendu 3D
- [Vite](https://vite.dev/) — serveur de dev et build
- API Gamepad pour la manette Xbox 360, WebAudio pour les sons rétro