/**
 * Les icônes de CLUB XI, façon Apple (D90).
 *
 * Le SEUL fichier qui importe la bibliothèque Phosphor (licence MIT) : ses
 * dessins sont les plus proches des SF Symbols d'Apple, qu'on n'a pas le droit
 * d'utiliser hors des apps Apple. Chaque dessin existe en traits (`regular`,
 * `bold`) et en plein (`fill`), comme sur un iPhone.
 *
 * Les noms exportés sont ceux qu'utilisaient les écrans avant D90 : changer
 * de bibliothèque n'a demandé que de changer l'import.
 *
 * Le poids suit la taille, comme les SF Symbols : en dessous de 20 px, le trait
 * fin devient illisible, on passe en `bold`. Un écran peut toujours imposer son
 * `weight` (par exemple `fill` pour l'élément sélectionné).
 *
 * Les tracés sont dans `pictos-dessins.ts`, généré depuis Phosphor par
 * `npm run pictos` avec les seules épaisseurs `regular`, `bold` et `fill` : la
 * bibliothèque entière embarquait 6 épaisseurs par icône vers le téléphone.
 * Ajouter une icône : l'importer ici par son nom Phosphor dans `DESSINS` (son nom Phosphor sans « Icon »),
 * puis relancer `npm run pictos`.
 */
import type { IconProps, IconWeight } from "@phosphor-icons/react";
import type { ComponentType } from "react";

import { DESSINS, type Dessin } from "./pictos-dessins";

/** Une icône de l'application : un composant qui reçoit `className`, `weight`… */
export type Icone = ComponentType<IconProps>;

/** Les tailles Tailwind de 16 px et moins : le trait passe en `bold`. */
const PETITE_TAILLE = /(?:^|\s)size-(?:2|2\.5|3|3\.5|4)(?:\s|$)/u;

/** Le poids par défaut d'un dessin, d'après sa taille (comme les SF Symbols). */
export function poidsSelonTaille(className: string | undefined): IconWeight {
  return className !== undefined && PETITE_TAILLE.test(className) ? "bold" : "regular";
}

function facon(dessin: Dessin, nom: string): Icone {
  // Le même `<svg>` que Phosphor (taille 1em, couleur du texte, grille 256),
  // avec seulement les trois épaisseurs de l'application.
  function IconeCLUBXI({
    weight,
    className,
    alt,
    color = "currentColor",
    size = "1em",
    mirrored = false,
    children,
    ...reste
  }: IconProps) {
    const poids = weight ?? poidsSelonTaille(className);
    const traces = poids === "bold" || poids === "fill" ? dessin[poids] : dessin.regular;
    return (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        width={size}
        height={size}
        fill={color}
        viewBox="0 0 256 256"
        transform={mirrored ? "scale(-1, 1)" : undefined}
        className={className}
        {...reste}
      >
        {alt ? <title>{alt}</title> : null}
        {children}
        {traces.map((d) => (
          <path key={d} d={d} />
        ))}
      </svg>
    );
  }
  IconeCLUBXI.displayName = nom;
  return IconeCLUBXI;
}

// `#__PURE__` : un dessin qu'aucun écran n'utilise n'est pas envoyé au téléphone.
// --- Les dessins utilisés par les écrans (noms d'avant D90). ---
export const Activity = /*#__PURE__*/ facon(DESSINS.Pulse, "Activity");
export const ArrowLeft = /*#__PURE__*/ facon(DESSINS.ArrowLeft, "ArrowLeft");
export const ArrowUpRight = /*#__PURE__*/ facon(DESSINS.ArrowUpRight, "ArrowUpRight");
export const Award = /*#__PURE__*/ facon(DESSINS.SealCheck, "Award");
export const BedDouble = /*#__PURE__*/ facon(DESSINS.Bed, "BedDouble");
export const BookOpen = /*#__PURE__*/ facon(DESSINS.BookOpen, "BookOpen");
export const CalendarCheck = /*#__PURE__*/ facon(DESSINS.CalendarCheck, "CalendarCheck");
export const CalendarClock = /*#__PURE__*/ facon(DESSINS.Calendar, "CalendarClock");
export const CalendarDays = /*#__PURE__*/ facon(DESSINS.CalendarDots, "CalendarDays");
export const CalendarRange = /*#__PURE__*/ facon(DESSINS.CalendarBlank, "CalendarRange");
export const Camera = /*#__PURE__*/ facon(DESSINS.Camera, "Camera");
export const ChartColumn = /*#__PURE__*/ facon(DESSINS.ChartBar, "ChartColumn");
export const ChartLine = /*#__PURE__*/ facon(DESSINS.ChartLine, "ChartLine");
export const ChartNoAxesColumnIncreasing = /*#__PURE__*/ facon(DESSINS.Ranking, "ChartNoAxesColumnIncreasing");
export const Check = /*#__PURE__*/ facon(DESSINS.Check, "Check");
export const ChevronLeft = /*#__PURE__*/ facon(DESSINS.CaretLeft, "ChevronLeft");
export const ChevronRight = /*#__PURE__*/ facon(DESSINS.CaretRight, "ChevronRight");
export const CircleCheckBig = /*#__PURE__*/ facon(DESSINS.CheckCircle, "CircleCheckBig");
export const Clapperboard = /*#__PURE__*/ facon(DESSINS.FilmSlate, "Clapperboard");
export const ClipboardList = /*#__PURE__*/ facon(DESSINS.ClipboardText, "ClipboardList");
export const Clock = /*#__PURE__*/ facon(DESSINS.Clock, "Clock");
export const Compass = /*#__PURE__*/ facon(DESSINS.Compass, "Compass");
export const Droplet = /*#__PURE__*/ facon(DESSINS.Drop, "Droplet");
export const Dumbbell = /*#__PURE__*/ facon(DESSINS.Barbell, "Dumbbell");
export const Eye = /*#__PURE__*/ facon(DESSINS.Eye, "Eye");
export const EyeOff = /*#__PURE__*/ facon(DESSINS.EyeSlash, "EyeOff");
export const Flame = /*#__PURE__*/ facon(DESSINS.Fire, "Flame");
export const Footprints = /*#__PURE__*/ facon(DESSINS.Footprints, "Footprints");
export const Gauge = /*#__PURE__*/ facon(DESSINS.Gauge, "Gauge");
export const Goal = /*#__PURE__*/ facon(DESSINS.SoccerBall, "Goal");
export const Heart = /*#__PURE__*/ facon(DESSINS.Heart, "Heart");
export const HeartPulse = /*#__PURE__*/ facon(DESSINS.Heartbeat, "HeartPulse");
export const History = /*#__PURE__*/ facon(DESSINS.ClockCounterClockwise, "History");
export const House = /*#__PURE__*/ facon(DESSINS.House, "House");
export const IdCard = /*#__PURE__*/ facon(DESSINS.IdentificationCard, "IdCard");
export const Layers = /*#__PURE__*/ facon(DESSINS.Stack, "Layers");
export const ListChecks = /*#__PURE__*/ facon(DESSINS.ListChecks, "ListChecks");
export const ListOrdered = /*#__PURE__*/ facon(DESSINS.ListNumbers, "ListOrdered");
export const Lock = /*#__PURE__*/ facon(DESSINS.Lock, "Lock");
export const MailPlus = /*#__PURE__*/ facon(DESSINS.EnvelopeSimple, "MailPlus");
export const MapPin = /*#__PURE__*/ facon(DESSINS.MapPin, "MapPin");
export const Medal = /*#__PURE__*/ facon(DESSINS.Medal, "Medal");
export const Megaphone = /*#__PURE__*/ facon(DESSINS.Megaphone, "Megaphone");
export const Moon = /*#__PURE__*/ facon(DESSINS.Moon, "Moon");
export const Newspaper = /*#__PURE__*/ facon(DESSINS.Newspaper, "Newspaper");
export const NotebookPen = /*#__PURE__*/ facon(DESSINS.NotePencil, "NotebookPen");
export const PencilLine = /*#__PURE__*/ facon(DESSINS.PencilSimpleLine, "PencilLine");
export const Play = /*#__PURE__*/ facon(DESSINS.Play, "Play");
// --- La course à pied de la Quête (D131) : les dessins de l'app Forme de l'iPhone.
export const PauseCourse = /*#__PURE__*/ facon(DESSINS.Pause, "PauseCourse");
export const Arreter = /*#__PURE__*/ facon(DESSINS.Stop, "Arreter");
export const Coureur = /*#__PURE__*/ facon(DESSINS.PersonSimpleRun, "Coureur");
export const Trace = /*#__PURE__*/ facon(DESSINS.Path, "Trace");
export const Denivele = /*#__PURE__*/ facon(DESSINS.Mountains, "Denivele");
export const Recentrer = /*#__PURE__*/ facon(DESSINS.NavigationArrow, "Recentrer");
export const RefreshCw = /*#__PURE__*/ facon(DESSINS.ArrowsClockwise, "RefreshCw");
export const Scale = /*#__PURE__*/ facon(DESSINS.Scales, "Scale");
export const ScrollText = /*#__PURE__*/ facon(DESSINS.Scroll, "ScrollText");
export const Search = /*#__PURE__*/ facon(DESSINS.MagnifyingGlass, "Search");
/** Partager : la boîte et sa flèche vers le haut, comme sur iPhone. */
export const Share2 = /*#__PURE__*/ facon(DESSINS.Export, "Share2");
export const Shield = /*#__PURE__*/ facon(DESSINS.Shield, "Shield");
export const ShieldCheck = /*#__PURE__*/ facon(DESSINS.ShieldCheck, "ShieldCheck");
export const Shirt = /*#__PURE__*/ facon(DESSINS.TShirt, "Shirt");
export const Sigma = /*#__PURE__*/ facon(DESSINS.Sigma, "Sigma");
export const Siren = /*#__PURE__*/ facon(DESSINS.Siren, "Siren");
export const Smartphone = /*#__PURE__*/ facon(DESSINS.DeviceMobile, "Smartphone");
export const Sparkles = /*#__PURE__*/ facon(DESSINS.Sparkle, "Sparkles");
export const Swords = /*#__PURE__*/ facon(DESSINS.Sword, "Swords");
export const Target = /*#__PURE__*/ facon(DESSINS.Target, "Target");
export const ThumbsUp = /*#__PURE__*/ facon(DESSINS.ThumbsUp, "ThumbsUp");
export const Timer = /*#__PURE__*/ facon(DESSINS.Timer, "Timer");
export const TrafficCone = /*#__PURE__*/ facon(DESSINS.TrafficCone, "TrafficCone");
export const Trash2 = /*#__PURE__*/ facon(DESSINS.Trash, "Trash2");
export const TrendingUp = /*#__PURE__*/ facon(DESSINS.TrendUp, "TrendingUp");
export const TriangleAlert = /*#__PURE__*/ facon(DESSINS.Warning, "TriangleAlert");
export const Trophy = /*#__PURE__*/ facon(DESSINS.Trophy, "Trophy");
export const Undo2 = /*#__PURE__*/ facon(DESSINS.ArrowUUpLeft, "Undo2");
export const Upload = /*#__PURE__*/ facon(DESSINS.UploadSimple, "Upload");
export const UserCog = /*#__PURE__*/ facon(DESSINS.UserGear, "UserCog");
export const UserRound = /*#__PURE__*/ facon(DESSINS.User, "UserRound");
export const Users = /*#__PURE__*/ facon(DESSINS.Users, "Users");
export const UsersRound = /*#__PURE__*/ facon(DESSINS.UsersThree, "UsersRound");
export const Utensils = /*#__PURE__*/ facon(DESSINS.ForkKnife, "Utensils");
export const VolumeX = /*#__PURE__*/ facon(DESSINS.SpeakerSlash, "VolumeX");
export const Archiver = /*#__PURE__*/ facon(DESSINS.Archive, "Archiver");
export const Liste = /*#__PURE__*/ facon(DESSINS.ListBullets, "Liste");
export const Strategie = /*#__PURE__*/ facon(DESSINS.Strategy, "Strategie");
export const Baguette = /*#__PURE__*/ facon(DESSINS.MagicWand, "Baguette");
export const Filtres = /*#__PURE__*/ facon(DESSINS.FadersHorizontal, "Filtres");
export const ArrowLeftRight = /*#__PURE__*/ facon(DESSINS.ArrowsLeftRight, "ArrowLeftRight");
export const Bot = /*#__PURE__*/ facon(DESSINS.Robot, "Bot");
export const ChartNoAxesColumn = /*#__PURE__*/ facon(DESSINS.ChartBar, "ChartNoAxesColumn");
export const Circle = /*#__PURE__*/ facon(DESSINS.Circle, "Circle");
export const CircleCheck = /*#__PURE__*/ facon(DESSINS.CheckCircle, "CircleCheck");
export const Crosshair = /*#__PURE__*/ facon(DESSINS.Crosshair, "Crosshair");
export const Ellipsis = /*#__PURE__*/ facon(DESSINS.DotsThree, "Ellipsis");
export const ExternalLink = /*#__PURE__*/ facon(DESSINS.ArrowSquareOut, "ExternalLink");
export const Gift = /*#__PURE__*/ facon(DESSINS.Gift, "Gift");
export const Map = /*#__PURE__*/ facon(DESSINS.MapTrifold, "Map");
export const Plus = /*#__PURE__*/ facon(DESSINS.Plus, "Plus");
export const Star = /*#__PURE__*/ facon(DESSINS.Star, "Star");
export const X = /*#__PURE__*/ facon(DESSINS.X, "X");
export const XCircle = /*#__PURE__*/ facon(DESSINS.XCircle, "XCircle");

// --- Les dessins du menu du cercle XI (D90). ---
export const Reglages = /*#__PURE__*/ facon(DESSINS.GearSix, "Reglages");
export const Video = /*#__PURE__*/ facon(DESSINS.VideoCamera, "Video");
export const Shorts = /*#__PURE__*/ facon(DESSINS.FilmSlate, "Shorts");
export const AjouterClub = /*#__PURE__*/ facon(DESSINS.PlusCircle, "AjouterClub");
export const Compte = /*#__PURE__*/ facon(DESSINS.UserCircle, "Compte");
export const Deconnexion = /*#__PURE__*/ facon(DESSINS.SignOut, "Deconnexion");
export const Ballon = /*#__PURE__*/ facon(DESSINS.SoccerBall, "Ballon");

// --- La bulle ⓘ des indicateurs (D106) : un « i » dans un cercle. ---
export const InfoIcon = /*#__PURE__*/ facon(DESSINS.Info, "InfoIcon");

// --- Météo de l'accueil (D109) : les dessins de l'app Météo de l'iPhone. ---
export const MeteoSoleil = /*#__PURE__*/ facon(DESSINS.Sun, "MeteoSoleil");
export const MeteoEclaircies = /*#__PURE__*/ facon(DESSINS.CloudSun, "MeteoEclaircies");
export const MeteoNuages = /*#__PURE__*/ facon(DESSINS.Cloud, "MeteoNuages");
export const MeteoBrouillard = /*#__PURE__*/ facon(DESSINS.CloudFog, "MeteoBrouillard");
export const MeteoPluie = /*#__PURE__*/ facon(DESSINS.CloudRain, "MeteoPluie");
export const MeteoNeige = /*#__PURE__*/ facon(DESSINS.CloudSnow, "MeteoNeige");
export const MeteoOrage = /*#__PURE__*/ facon(DESSINS.CloudLightning, "MeteoOrage");
