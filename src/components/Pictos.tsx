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
 * L'entrée `/ssr` marche côté serveur ET côté navigateur (pas de contexte React).
 */
import type { IconProps, IconWeight } from "@phosphor-icons/react";
import {
  ArrowLeftIcon,
  ArrowUUpLeftIcon,
  ArrowUpRightIcon,
  ArrowsClockwiseIcon,
  BarbellIcon,
  BedIcon,
  BookOpenIcon,
  CalendarBlankIcon,
  CalendarCheckIcon,
  CalendarDotsIcon,
  CalendarIcon,
  CameraIcon,
  CaretLeftIcon,
  CaretRightIcon,
  ChartBarIcon,
  ChartLineIcon,
  DropIcon,
  CheckCircleIcon,
  CheckIcon,
  ClipboardTextIcon,
  ClockCounterClockwiseIcon,
  ClockIcon,
  CompassIcon,
  DeviceMobileIcon,
  EnvelopeSimpleIcon,
  ExportIcon,
  EyeIcon,
  EyeSlashIcon,
  FilmSlateIcon,
  FireIcon,
  FootprintsIcon,
  ForkKnifeIcon,
  GaugeIcon,
  GearSixIcon,
  HeartIcon,
  HeartbeatIcon,
  HouseIcon,
  InfoIcon as InfoPhosphor,
  IdentificationCardIcon,
  ListChecksIcon,
  ListNumbersIcon,
  LockIcon,
  MagnifyingGlassIcon,
  MapPinIcon,
  MedalIcon,
  MegaphoneIcon,
  MoonIcon,
  NewspaperIcon,
  NotePencilIcon,
  PencilSimpleLineIcon,
  ArchiveIcon,
  ListBulletsIcon,
  PlayIcon,
  PauseIcon,
  StopIcon,
  PersonSimpleRunIcon,
  PathIcon,
  MountainsIcon,
  NavigationArrowIcon,
  StrategyIcon,
  MagicWandIcon,
  FadersHorizontalIcon,
  PlusCircleIcon,
  PulseIcon,
  RankingIcon,
  ScalesIcon,
  ScrollIcon,
  SealCheckIcon,
  ShieldCheckIcon,
  ShieldIcon,
  SigmaIcon,
  SignOutIcon,
  SirenIcon,
  SoccerBallIcon,
  SparkleIcon,
  SpeakerSlashIcon,
  StackIcon,
  SwordIcon,
  TShirtIcon,
  TargetIcon,
  ThumbsUpIcon,
  TimerIcon,
  TrafficConeIcon,
  TrashIcon,
  TrendUpIcon,
  TrophyIcon,
  UploadSimpleIcon,
  UserCircleIcon,
  UserGearIcon,
  UserIcon,
  UsersIcon,
  UsersThreeIcon,
  VideoCameraIcon,
  WarningIcon,
  ArrowsLeftRightIcon,
  ArrowSquareOutIcon,
  XCircleIcon,
  PlusIcon,
  DotsThreeIcon,
  RobotIcon,
  CircleIcon,
  CrosshairIcon,
  GiftIcon,
  MapTrifoldIcon,
  StarIcon,
  XIcon,
  SunIcon,
  CloudSunIcon,
  CloudIcon,
  CloudFogIcon,
  CloudRainIcon,
  CloudSnowIcon,
  CloudLightningIcon,
} from "@phosphor-icons/react/ssr";
import type { ComponentType, ForwardRefExoticComponent } from "react";

/** Une icône de l'application : un composant qui reçoit `className`, `weight`… */
export type Icone = ComponentType<IconProps>;

/** Les tailles Tailwind de 16 px et moins : le trait passe en `bold`. */
const PETITE_TAILLE = /(?:^|\s)size-(?:2|2\.5|3|3\.5|4)(?:\s|$)/u;

/** Le poids par défaut d'un dessin, d'après sa taille (comme les SF Symbols). */
export function poidsSelonTaille(className: string | undefined): IconWeight {
  return className !== undefined && PETITE_TAILLE.test(className) ? "bold" : "regular";
}

function facon(Dessin: ForwardRefExoticComponent<IconProps>, nom: string): Icone {
  function IconeCLUBXI({ weight, className, ...reste }: IconProps) {
    return (
      <Dessin weight={weight ?? poidsSelonTaille(className)} className={className} {...reste} />
    );
  }
  IconeCLUBXI.displayName = nom;
  return IconeCLUBXI;
}

// `#__PURE__` : un dessin qu'aucun écran n'utilise n'est pas envoyé au téléphone.
// --- Les dessins utilisés par les écrans (noms d'avant D90). ---
export const Activity = /*#__PURE__*/ facon(PulseIcon, "Activity");
export const ArrowLeft = /*#__PURE__*/ facon(ArrowLeftIcon, "ArrowLeft");
export const ArrowUpRight = /*#__PURE__*/ facon(ArrowUpRightIcon, "ArrowUpRight");
export const Award = /*#__PURE__*/ facon(SealCheckIcon, "Award");
export const BedDouble = /*#__PURE__*/ facon(BedIcon, "BedDouble");
export const BookOpen = /*#__PURE__*/ facon(BookOpenIcon, "BookOpen");
export const CalendarCheck = /*#__PURE__*/ facon(CalendarCheckIcon, "CalendarCheck");
export const CalendarClock = /*#__PURE__*/ facon(CalendarIcon, "CalendarClock");
export const CalendarDays = /*#__PURE__*/ facon(CalendarDotsIcon, "CalendarDays");
export const CalendarRange = /*#__PURE__*/ facon(CalendarBlankIcon, "CalendarRange");
export const Camera = /*#__PURE__*/ facon(CameraIcon, "Camera");
export const ChartColumn = /*#__PURE__*/ facon(ChartBarIcon, "ChartColumn");
export const ChartLine = /*#__PURE__*/ facon(ChartLineIcon, "ChartLine");
export const ChartNoAxesColumnIncreasing = /*#__PURE__*/ facon(RankingIcon, "ChartNoAxesColumnIncreasing");
export const Check = /*#__PURE__*/ facon(CheckIcon, "Check");
export const ChevronLeft = /*#__PURE__*/ facon(CaretLeftIcon, "ChevronLeft");
export const ChevronRight = /*#__PURE__*/ facon(CaretRightIcon, "ChevronRight");
export const CircleCheckBig = /*#__PURE__*/ facon(CheckCircleIcon, "CircleCheckBig");
export const Clapperboard = /*#__PURE__*/ facon(FilmSlateIcon, "Clapperboard");
export const ClipboardList = /*#__PURE__*/ facon(ClipboardTextIcon, "ClipboardList");
export const Clock = /*#__PURE__*/ facon(ClockIcon, "Clock");
export const Compass = /*#__PURE__*/ facon(CompassIcon, "Compass");
export const Droplet = /*#__PURE__*/ facon(DropIcon, "Droplet");
export const Dumbbell = /*#__PURE__*/ facon(BarbellIcon, "Dumbbell");
export const Eye = /*#__PURE__*/ facon(EyeIcon, "Eye");
export const EyeOff = /*#__PURE__*/ facon(EyeSlashIcon, "EyeOff");
export const Flame = /*#__PURE__*/ facon(FireIcon, "Flame");
export const Footprints = /*#__PURE__*/ facon(FootprintsIcon, "Footprints");
export const Gauge = /*#__PURE__*/ facon(GaugeIcon, "Gauge");
export const Goal = /*#__PURE__*/ facon(SoccerBallIcon, "Goal");
export const Heart = /*#__PURE__*/ facon(HeartIcon, "Heart");
export const HeartPulse = /*#__PURE__*/ facon(HeartbeatIcon, "HeartPulse");
export const History = /*#__PURE__*/ facon(ClockCounterClockwiseIcon, "History");
export const House = /*#__PURE__*/ facon(HouseIcon, "House");
export const IdCard = /*#__PURE__*/ facon(IdentificationCardIcon, "IdCard");
export const Layers = /*#__PURE__*/ facon(StackIcon, "Layers");
export const ListChecks = /*#__PURE__*/ facon(ListChecksIcon, "ListChecks");
export const ListOrdered = /*#__PURE__*/ facon(ListNumbersIcon, "ListOrdered");
export const Lock = /*#__PURE__*/ facon(LockIcon, "Lock");
export const MailPlus = /*#__PURE__*/ facon(EnvelopeSimpleIcon, "MailPlus");
export const MapPin = /*#__PURE__*/ facon(MapPinIcon, "MapPin");
export const Medal = /*#__PURE__*/ facon(MedalIcon, "Medal");
export const Megaphone = /*#__PURE__*/ facon(MegaphoneIcon, "Megaphone");
export const Moon = /*#__PURE__*/ facon(MoonIcon, "Moon");
export const Newspaper = /*#__PURE__*/ facon(NewspaperIcon, "Newspaper");
export const NotebookPen = /*#__PURE__*/ facon(NotePencilIcon, "NotebookPen");
export const PencilLine = /*#__PURE__*/ facon(PencilSimpleLineIcon, "PencilLine");
export const Play = /*#__PURE__*/ facon(PlayIcon, "Play");
// --- La course à pied de la Quête (D131) : les dessins de l'app Forme de l'iPhone.
export const PauseCourse = /*#__PURE__*/ facon(PauseIcon, "PauseCourse");
export const Arreter = /*#__PURE__*/ facon(StopIcon, "Arreter");
export const Coureur = /*#__PURE__*/ facon(PersonSimpleRunIcon, "Coureur");
export const Trace = /*#__PURE__*/ facon(PathIcon, "Trace");
export const Denivele = /*#__PURE__*/ facon(MountainsIcon, "Denivele");
export const Recentrer = /*#__PURE__*/ facon(NavigationArrowIcon, "Recentrer");
export const RefreshCw = /*#__PURE__*/ facon(ArrowsClockwiseIcon, "RefreshCw");
export const Scale = /*#__PURE__*/ facon(ScalesIcon, "Scale");
export const ScrollText = /*#__PURE__*/ facon(ScrollIcon, "ScrollText");
export const Search = /*#__PURE__*/ facon(MagnifyingGlassIcon, "Search");
/** Partager : la boîte et sa flèche vers le haut, comme sur iPhone. */
export const Share2 = /*#__PURE__*/ facon(ExportIcon, "Share2");
export const Shield = /*#__PURE__*/ facon(ShieldIcon, "Shield");
export const ShieldCheck = /*#__PURE__*/ facon(ShieldCheckIcon, "ShieldCheck");
export const Shirt = /*#__PURE__*/ facon(TShirtIcon, "Shirt");
export const Sigma = /*#__PURE__*/ facon(SigmaIcon, "Sigma");
export const Siren = /*#__PURE__*/ facon(SirenIcon, "Siren");
export const Smartphone = /*#__PURE__*/ facon(DeviceMobileIcon, "Smartphone");
export const Sparkles = /*#__PURE__*/ facon(SparkleIcon, "Sparkles");
export const Swords = /*#__PURE__*/ facon(SwordIcon, "Swords");
export const Target = /*#__PURE__*/ facon(TargetIcon, "Target");
export const ThumbsUp = /*#__PURE__*/ facon(ThumbsUpIcon, "ThumbsUp");
export const Timer = /*#__PURE__*/ facon(TimerIcon, "Timer");
export const TrafficCone = /*#__PURE__*/ facon(TrafficConeIcon, "TrafficCone");
export const Trash2 = /*#__PURE__*/ facon(TrashIcon, "Trash2");
export const TrendingUp = /*#__PURE__*/ facon(TrendUpIcon, "TrendingUp");
export const TriangleAlert = /*#__PURE__*/ facon(WarningIcon, "TriangleAlert");
export const Trophy = /*#__PURE__*/ facon(TrophyIcon, "Trophy");
export const Undo2 = /*#__PURE__*/ facon(ArrowUUpLeftIcon, "Undo2");
export const Upload = /*#__PURE__*/ facon(UploadSimpleIcon, "Upload");
export const UserCog = /*#__PURE__*/ facon(UserGearIcon, "UserCog");
export const UserRound = /*#__PURE__*/ facon(UserIcon, "UserRound");
export const Users = /*#__PURE__*/ facon(UsersIcon, "Users");
export const UsersRound = /*#__PURE__*/ facon(UsersThreeIcon, "UsersRound");
export const Utensils = /*#__PURE__*/ facon(ForkKnifeIcon, "Utensils");
export const VolumeX = /*#__PURE__*/ facon(SpeakerSlashIcon, "VolumeX");
export const Archiver = /*#__PURE__*/ facon(ArchiveIcon, "Archiver");
export const Liste = /*#__PURE__*/ facon(ListBulletsIcon, "Liste");
export const Strategie = /*#__PURE__*/ facon(StrategyIcon, "Strategie");
export const Baguette = /*#__PURE__*/ facon(MagicWandIcon, "Baguette");
export const Filtres = /*#__PURE__*/ facon(FadersHorizontalIcon, "Filtres");
export const ArrowLeftRight = /*#__PURE__*/ facon(ArrowsLeftRightIcon, "ArrowLeftRight");
export const Bot = /*#__PURE__*/ facon(RobotIcon, "Bot");
export const ChartNoAxesColumn = /*#__PURE__*/ facon(ChartBarIcon, "ChartNoAxesColumn");
export const Circle = /*#__PURE__*/ facon(CircleIcon, "Circle");
export const CircleCheck = /*#__PURE__*/ facon(CheckCircleIcon, "CircleCheck");
export const Crosshair = /*#__PURE__*/ facon(CrosshairIcon, "Crosshair");
export const Ellipsis = /*#__PURE__*/ facon(DotsThreeIcon, "Ellipsis");
export const ExternalLink = /*#__PURE__*/ facon(ArrowSquareOutIcon, "ExternalLink");
export const Gift = /*#__PURE__*/ facon(GiftIcon, "Gift");
export const Map = /*#__PURE__*/ facon(MapTrifoldIcon, "Map");
export const Plus = /*#__PURE__*/ facon(PlusIcon, "Plus");
export const Star = /*#__PURE__*/ facon(StarIcon, "Star");
export const X = /*#__PURE__*/ facon(XIcon, "X");
export const XCircle = /*#__PURE__*/ facon(XCircleIcon, "XCircle");

// --- Les dessins du menu du cercle XI (D90). ---
export const Reglages = /*#__PURE__*/ facon(GearSixIcon, "Reglages");
export const Video = /*#__PURE__*/ facon(VideoCameraIcon, "Video");
export const Shorts = /*#__PURE__*/ facon(FilmSlateIcon, "Shorts");
export const AjouterClub = /*#__PURE__*/ facon(PlusCircleIcon, "AjouterClub");
export const Compte = /*#__PURE__*/ facon(UserCircleIcon, "Compte");
export const Deconnexion = /*#__PURE__*/ facon(SignOutIcon, "Deconnexion");
export const Ballon = /*#__PURE__*/ facon(SoccerBallIcon, "Ballon");

// --- La bulle ⓘ des indicateurs (D106) : un « i » dans un cercle. ---
export const InfoIcon = /*#__PURE__*/ facon(InfoPhosphor, "InfoIcon");

// --- Météo de l'accueil (D109) : les dessins de l'app Météo de l'iPhone. ---
export const MeteoSoleil = /*#__PURE__*/ facon(SunIcon, "MeteoSoleil");
export const MeteoEclaircies = /*#__PURE__*/ facon(CloudSunIcon, "MeteoEclaircies");
export const MeteoNuages = /*#__PURE__*/ facon(CloudIcon, "MeteoNuages");
export const MeteoBrouillard = /*#__PURE__*/ facon(CloudFogIcon, "MeteoBrouillard");
export const MeteoPluie = /*#__PURE__*/ facon(CloudRainIcon, "MeteoPluie");
export const MeteoNeige = /*#__PURE__*/ facon(CloudSnowIcon, "MeteoNeige");
export const MeteoOrage = /*#__PURE__*/ facon(CloudLightningIcon, "MeteoOrage");
