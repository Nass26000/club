import type { NextConfig } from "next";

const config: NextConfig = {
  reactStrictMode: true,

  /**
   * En développement, Next bloque par défaut les ressources demandées depuis une
   * autre adresse que `localhost`. Sans cette liste, ouvrir CLUB XI depuis un
   * téléphone du même Wi-Fi (http://192.168.x.x:3000) afficherait la page sans
   * son JavaScript : les boutons ne répondraient pas.
   * On autorise donc le réseau local privé, et lui seul.
   */
  allowedDevOrigins: [
    "localhost",
    "127.0.0.1",
    "192.168.*.*",
    "10.*.*.*",
    "172.16.*.*",
    "172.17.*.*",
    "172.18.*.*",
    "172.19.*.*",
    "172.20.*.*",
    "172.21.*.*",
    "172.22.*.*",
    "172.23.*.*",
    "172.24.*.*",
    "172.25.*.*",
    "172.26.*.*",
    "172.27.*.*",
    "172.28.*.*",
    "172.29.*.*",
    "172.30.*.*",
    "172.31.*.*",
  ],

  /**
   * Les anciennes adresses, remplacées par un simple renvoi (D102, D97) : la
   * chaîne de requête suit (`?suite=…` n'est pas perdu). Temporaires
   * (`permanent: false`) : un navigateur ne les garde pas en mémoire.
   *  - `/` : l'accueil ;
   *  - `/supporter/connexion` : une seule page de connexion, `/connexion` ;
   *  - `/evaluations` et `/evaluations/nouvelle` : l'écran ne garde que les tests.
   */
  async redirects() {
    return [
      // La racine mène à l'accueil, qui renvoie vers la connexion si personne n'est connecté.
      { source: "/", destination: "/accueil", permanent: false },
      {
        source: "/supporter/connexion",
        destination: "/connexion?espace=supporter",
        permanent: false,
      },
      { source: "/evaluations", destination: "/evaluations/tests", permanent: false },
      { source: "/evaluations/nouvelle", destination: "/evaluations/tests", permanent: false },
    ];
  },
};

export default config;
