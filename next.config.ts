import type { NextConfig } from "next";

const config: NextConfig = {
  reactStrictMode: true,

  experimental: {
    /**
     * Le cache sur disque du serveur de développement : coupé (D111). Arrivé à
     * 2 Go, il faisait recharger les pages quatre fois par seconde, et seul son
     * effacement a réglé le problème. Le premier affichage d'un écran après un
     * redémarrage est un peu plus long ; la version en ligne n'est pas concernée.
     */
    turbopackFileSystemCacheForDev: false,
  },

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
   * Les protections que le navigateur applique pour nous, sur chaque réponse :
   *  - personne d'autre ne peut afficher CLUB XI dans un cadre de son site
   *    (`self`, pas `none` : l'écran d'iPhone de l'ordinateur est un cadre, D107) ;
   *  - un fichier est lu pour ce qu'il est, jamais deviné ;
   *  - un site ouvert depuis l'application ne reçoit pas l'adresse de la page
   *    (elle contient l'identifiant d'un joueur ou d'un match) ;
   *  - caméra pour les photos, les vidéos et le pouls ; le micro fermé ; la position fermée partout, sauf
   *    sur les deux pages de la course à pied de la Quête (D131) et l'écran
   *    d'iPhone de l'ordinateur qui les contient (D107) : CLUB XI seul, jamais un
   *    cadre d'un autre site, et le navigateur demande toujours l'accord du
   *    joueur. Une règle plus bas remplace la valeur d'une règle plus haut.
   *    Les liens vers ces pages et depuis elles chargent une page entière
   *    (`<a>`, pas `<Link>`) : la règle est celle de la page chargée.
   */
  async headers() {
    return [
      {
        source: "/:chemin*",
        headers: [
          {
            // Une seconde barrière si un jour un texte passait sans échappement :
            // ni plugin, ni `<base>` détourné, ni formulaire envoyé à un autre site
            // (audit du 18 déc. 2026). `frame-ancestors` : l'écran d'iPhone (D107).
            key: "Content-Security-Policy",
            value: "frame-ancestors 'self'; object-src 'none'; base-uri 'self'; form-action 'self'",
          },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            // Le micro : aucune page ne l'utilise (le pouls, D137, filme sans son ;
            // les vidéos se choisissent dans l'appareil photo du téléphone).
            value: "camera=(self), microphone=(), geolocation=()",
          },
        ],
      },
      ...["/quete/course", "/demo/quete/course", "/apercu-iphone"].map((source) => ({
        source,
        headers: [
          {
            key: "Permissions-Policy",
            value: "camera=(self), microphone=(), geolocation=(self)",
          },
        ],
      })),
    ];
  },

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
