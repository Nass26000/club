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
  NewspaperIcon,
  NotePencilIcon,
  PencilSimpleLineIcon,
  PlayIcon,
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

// --- Les dessins utilisés par les écrans (noms d'avant D90). ---
export const Activity = facon(PulseIcon, "Activity");
export const ArrowLeft = facon(ArrowLeftIcon, "ArrowLeft");
export const ArrowUpRight = facon(ArrowUpRightIcon, "ArrowUpRight");
export const Award = facon(SealCheckIcon, "Award");
export const BedDouble = facon(BedIcon, "BedDouble");
export const BookOpen = facon(BookOpenIcon, "BookOpen");
export const CalendarCheck = facon(CalendarCheckIcon, "CalendarCheck");
export const CalendarClock = facon(CalendarIcon, "CalendarClock");
export const CalendarDays = facon(CalendarDotsIcon, "CalendarDays");
export const CalendarRange = facon(CalendarBlankIcon, "CalendarRange");
export const Camera = facon(CameraIcon, "Camera");
export const ChartColumn = facon(ChartBarIcon, "ChartColumn");
export const ChartLine = facon(ChartLineIcon, "ChartLine");
export const ChartNoAxesColumnIncreasing = facon(RankingIcon, "ChartNoAxesColumnIncreasing");
export const Check = facon(CheckIcon, "Check");
export const ChevronLeft = facon(CaretLeftIcon, "ChevronLeft");
export const ChevronRight = facon(CaretRightIcon, "ChevronRight");
export const CircleCheckBig = facon(CheckCircleIcon, "CircleCheckBig");
export const Clapperboard = facon(FilmSlateIcon, "Clapperboard");
export const ClipboardList = facon(ClipboardTextIcon, "ClipboardList");
export const Clock = facon(ClockIcon, "Clock");
export const Compass = facon(CompassIcon, "Compass");
export const Dumbbell = facon(BarbellIcon, "Dumbbell");
export const Eye = facon(EyeIcon, "Eye");
export const EyeOff = facon(EyeSlashIcon, "EyeOff");
export const Flame = facon(FireIcon, "Flame");
export const Footprints = facon(FootprintsIcon, "Footprints");
export const Gauge = facon(GaugeIcon, "Gauge");
export const Goal = facon(SoccerBallIcon, "Goal");
export const Heart = facon(HeartIcon, "Heart");
export const HeartPulse = facon(HeartbeatIcon, "HeartPulse");
export const History = facon(ClockCounterClockwiseIcon, "History");
export const House = facon(HouseIcon, "House");
export const IdCard = facon(IdentificationCardIcon, "IdCard");
export const Layers = facon(StackIcon, "Layers");
export const ListChecks = facon(ListChecksIcon, "ListChecks");
export const ListOrdered = facon(ListNumbersIcon, "ListOrdered");
export const Lock = facon(LockIcon, "Lock");
export const MailPlus = facon(EnvelopeSimpleIcon, "MailPlus");
export const MapPin = facon(MapPinIcon, "MapPin");
export const Medal = facon(MedalIcon, "Medal");
export const Megaphone = facon(MegaphoneIcon, "Megaphone");
export const Newspaper = facon(NewspaperIcon, "Newspaper");
export const NotebookPen = facon(NotePencilIcon, "NotebookPen");
export const PencilLine = facon(PencilSimpleLineIcon, "PencilLine");
export const Play = facon(PlayIcon, "Play");
export const RefreshCw = facon(ArrowsClockwiseIcon, "RefreshCw");
export const Scale = facon(ScalesIcon, "Scale");
export const ScrollText = facon(ScrollIcon, "ScrollText");
export const Search = facon(MagnifyingGlassIcon, "Search");
/** Partager : la boîte et sa flèche vers le haut, comme sur iPhone. */
export const Share2 = facon(ExportIcon, "Share2");
export const Shield = facon(ShieldIcon, "Shield");
export const ShieldCheck = facon(ShieldCheckIcon, "ShieldCheck");
export const Shirt = facon(TShirtIcon, "Shirt");
export const Sigma = facon(SigmaIcon, "Sigma");
export const Siren = facon(SirenIcon, "Siren");
export const Smartphone = facon(DeviceMobileIcon, "Smartphone");
export const Sparkles = facon(SparkleIcon, "Sparkles");
export const Swords = facon(SwordIcon, "Swords");
export const Target = facon(TargetIcon, "Target");
export const ThumbsUp = facon(ThumbsUpIcon, "ThumbsUp");
export const Timer = facon(TimerIcon, "Timer");
export const TrafficCone = facon(TrafficConeIcon, "TrafficCone");
export const Trash2 = facon(TrashIcon, "Trash2");
export const TrendingUp = facon(TrendUpIcon, "TrendingUp");
export const TriangleAlert = facon(WarningIcon, "TriangleAlert");
export const Trophy = facon(TrophyIcon, "Trophy");
export const Undo2 = facon(ArrowUUpLeftIcon, "Undo2");
export const Upload = facon(UploadSimpleIcon, "Upload");
export const UserCog = facon(UserGearIcon, "UserCog");
export const UserRound = facon(UserIcon, "UserRound");
export const Users = facon(UsersIcon, "Users");
export const UsersRound = facon(UsersThreeIcon, "UsersRound");
export const Utensils = facon(ForkKnifeIcon, "Utensils");
export const VolumeX = facon(SpeakerSlashIcon, "VolumeX");
export const ArrowLeftRight = facon(ArrowsLeftRightIcon, "ArrowLeftRight");
export const Bot = facon(RobotIcon, "Bot");
export const ChartNoAxesColumn = facon(ChartBarIcon, "ChartNoAxesColumn");
export const Circle = facon(CircleIcon, "Circle");
export const CircleCheck = facon(CheckCircleIcon, "CircleCheck");
export const Crosshair = facon(CrosshairIcon, "Crosshair");
export const Ellipsis = facon(DotsThreeIcon, "Ellipsis");
export const ExternalLink = facon(ArrowSquareOutIcon, "ExternalLink");
export const Gift = facon(GiftIcon, "Gift");
export const Map = facon(MapTrifoldIcon, "Map");
export const Plus = facon(PlusIcon, "Plus");
export const Star = facon(StarIcon, "Star");
export const X = facon(XIcon, "X");
export const XCircle = facon(XCircleIcon, "XCircle");

// --- Les dessins du menu du cercle XI (D90). ---
export const Reglages = facon(GearSixIcon, "Reglages");
export const Video = facon(VideoCameraIcon, "Video");
export const Shorts = facon(FilmSlateIcon, "Shorts");
export const AjouterClub = facon(PlusCircleIcon, "AjouterClub");
export const Compte = facon(UserCircleIcon, "Compte");
export const Deconnexion = facon(SignOutIcon, "Deconnexion");
export const Ballon = facon(SoccerBallIcon, "Ballon");

// --- La bulle ⓘ des indicateurs (D106) : un « i » dans un cercle. ---
export const InfoIcon = facon(InfoPhosphor, "InfoIcon");

// --- Météo de l'accueil (D109) : les dessins de l'app Météo de l'iPhone. ---
export const MeteoSoleil = facon(SunIcon, "MeteoSoleil");
export const MeteoEclaircies = facon(CloudSunIcon, "MeteoEclaircies");
export const MeteoNuages = facon(CloudIcon, "MeteoNuages");
export const MeteoBrouillard = facon(CloudFogIcon, "MeteoBrouillard");
export const MeteoPluie = facon(CloudRainIcon, "MeteoPluie");
export const MeteoNeige = facon(CloudSnowIcon, "MeteoNeige");
export const MeteoOrage = facon(CloudLightningIcon, "MeteoOrage");
