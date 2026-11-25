// Donne l'adresse à ouvrir depuis un téléphone du même réseau que l'ordinateur.
//
// Lancer :  npm run adresse
//
// Pourquoi : l'adresse de l'ordinateur change selon le réseau (Wi-Fi de la maison,
// partage de connexion du téléphone…). La taper de mémoire est la première cause
// d'échec. Cette commande l'affiche, à jour.

import { networkInterfaces } from "node:os";

const port = process.argv[2] ?? "3000";

const adresses = Object.entries(networkInterfaces())
  .flatMap(([nom, cartes]) => (cartes ?? []).map((carte) => ({ nom, ...carte })))
  .filter((carte) => carte.family === "IPv4" && !carte.internal);

console.log("");
console.log("  CLUB XI — où ouvrir l'application");
console.log("  ---------------------------------");
console.log("");
console.log("  Sur cet ordinateur :");
console.log(`     http://localhost:${port}`);
console.log("");

if (adresses.length === 0) {
  console.log("  Depuis un téléphone : aucune adresse réseau trouvée.");
  console.log("  L'ordinateur n'est connecté à aucun réseau.");
} else {
  console.log("  Depuis un téléphone du MÊME réseau :");
  for (const adresse of adresses) {
    console.log(`     http://${adresse.address}:${port}     (via ${adresse.nom})`);
  }
}

console.log("");
console.log("  Si le téléphone n'y arrive pas :");
console.log("");
console.log("  1. Vérifie que les deux appareils ont une adresse qui commence pareil.");
console.log("     Sur l'iPhone : Réglages > Wi-Fi > le (i) bleu > Adresse IP.");
console.log("     192.168.0.x et 192.168.1.x sont DEUX réseaux différents : ils ne se");
console.log("     voient pas. Un répéteur Wi-Fi ou une deuxième box suffit à créer ça.");
console.log("");
console.log("  2. Solution qui marche toujours : active le partage de connexion sur le");
console.log("     téléphone, connecte l'ORDINATEUR à ce réseau, puis relance cette");
console.log("     commande — elle donnera la nouvelle adresse.");
console.log("");
console.log("  3. Tape l'adresse en entier, avec http:// et avec :" + port + " à la fin.");
console.log("     Sans le port, le téléphone frappe à la porte de la box, pas du Mac.");
console.log("");
