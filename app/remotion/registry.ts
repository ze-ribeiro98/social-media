// Mapa id da composition → componente React, para o <Player> do editor de
// clips (preview ao vivo no browser). Espelha os ids registados em Root.tsx.
// Carregado via dynamic import (code-split) — só entra no bundle quando o
// editor abre o preview.
import type React from "react";
// Carrega as fontes curadas no browser (side-effect).
import "./utils/brand-fonts";
import { withBrand } from "./utils/brand-theme";

import { Blank } from "./compositions/Blank";
import { IconGrid } from "./compositions/IconGrid";
import { KineticTitle } from "./compositions/KineticTitle";
import { LowerThird } from "./compositions/LowerThird";
import { NotificationChip } from "./compositions/NotificationChip";
import { ProgressBar } from "./compositions/ProgressBar";
import { SplitReveal } from "./compositions/SplitReveal";
import { StatCard } from "./compositions/StatCard";

import { AIImageOnGrid } from "./templates/AIImageOnGrid";
import { AgentAvatarBurst } from "./templates/AgentAvatarBurst";
import { AnnotatedScreenshot } from "./templates/AnnotatedScreenshot";
import { BarChart } from "./templates/BarChart";
import { BarOverlay } from "./templates/BarOverlay";
import { BulletBurst } from "./templates/BulletBurst";
import { BulletedList } from "./templates/BulletedList";
import { CalendarMonths } from "./templates/CalendarMonths";
import { Callout } from "./templates/Callout";
import { Captions } from "./templates/Captions";
import { ChapterBar } from "./templates/ChapterBar";
import { ChatMessage } from "./templates/ChatMessage";
import { CinematicTitle } from "./templates/CinematicTitle";
import { ClaudeCodeTerminal } from "./templates/ClaudeCodeTerminal";
import { ColorGrade } from "./templates/ColorGrade";
import { CommandDeck } from "./templates/CommandDeck";
import { ComparisonGrid } from "./templates/ComparisonGrid";
import { ConceptBuild } from "./templates/ConceptBuild";
import { CornerStat } from "./templates/CornerStat";
import { DashboardCard } from "./templates/DashboardCard";
import { DrawDiagram } from "./templates/DrawDiagram";
import { FlowDiagram } from "./templates/FlowDiagram";
import { HeadlineCard } from "./templates/HeadlineCard";
import { HookTitle } from "./templates/HookTitle";
import { HorizontalTimeline } from "./templates/HorizontalTimeline";
import { ImageCard } from "./templates/ImageCard";
import { InlineChart } from "./templates/InlineChart";
import { KeywordChips } from "./templates/KeywordChips";
import { KineticStatement } from "./templates/KineticStatement";
import { LayerStack } from "./templates/LayerStack";
import { LowerThird as LowerThirdSkill } from "./templates/LowerThird";
import { MetricReveal } from "./templates/MetricReveal";
import { NetworkDiagram } from "./templates/NetworkDiagram";
import { NetworkSpread } from "./templates/NetworkSpread";
import { NotificationToast } from "./templates/NotificationToast";
import { Orbit3D } from "./templates/Orbit3D";
import { OrgDiagram } from "./templates/OrgDiagram";
import { PortraitBurst } from "./templates/PortraitBurst";
import { ProgressSteps } from "./templates/ProgressSteps";
import { QuotePull } from "./templates/QuotePull";
import { RatioDots } from "./templates/RatioDots";
import { SequenceReveal } from "./templates/SequenceReveal";
import { SidePanel } from "./templates/SidePanel";
import { SplitReveal as SplitRevealSkill } from "./templates/SplitReveal";
import { StatGrid } from "./templates/StatGrid";
import { StatPunch } from "./templates/StatPunch";
import { SubscribeButton } from "./templates/SubscribeButton";
import { TickerFeed } from "./templates/TickerFeed";
import { TitleCard } from "./templates/TitleCard";
import { ToolLogoBurst } from "./templates/ToolLogoBurst";
import { VerticalTimeline } from "./templates/VerticalTimeline";
import { VsSplit } from "./templates/VsSplit";
import { WordPop } from "./templates/WordPop";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyComp = React.ComponentType<any>;

const RAW_COMPONENTS: Record<string, AnyComp> = {
  // App compositions
  KineticTitle,
  StatCard,
  NotificationChip,
  ProgressBar,
  SplitReveal,
  LowerThird,
  IconGrid,
  Blank,
  // Skill templates
  HookTitle,
  WordPop,
  TitleCard,
  Callout,
  StatPunch,
  MetricReveal,
  QuotePull,
  VsSplit,
  KeywordChips,
  ProgressSteps,
  ChapterBar,
  VerticalTimeline,
  HorizontalTimeline,
  StatGrid,
  FlowDiagram,
  NetworkDiagram,
  NetworkSpread,
  BulletedList,
  ComparisonGrid,
  BarChart,
  NotificationToast,
  ChatMessage,
  TickerFeed,
  CinematicTitle,
  ConceptBuild,
  // ── Avançados (3D / paths / transições) ──
  Orbit3D,
  DrawDiagram,
  SequenceReveal,
  SplitRevealWipe: SplitRevealSkill,
  AnnotatedScreenshot,
  AIImageOnGrid,
  ImageCard,
  HeadlineCard,
  KineticStatement,
  CornerStat,
  LowerThirdStrip: LowerThirdSkill,
  DashboardCard,
  InlineChart,
  BarOverlay,
  CommandDeck,
  ClaudeCodeTerminal,
  LayerStack,
  SidePanel,
  OrgDiagram,
  AgentAvatarBurst,
  PortraitBurst,
  ToolLogoBurst,
  BulletBurst,
  CalendarMonths,
  RatioDots,
  SubscribeButton,
  ColorGrade,
  Captions,
};

// Envolvidos com withBrand para o <Player>: o tema (accent/fonte/textScale)
// é resolvido dos inputProps e disponibilizado via contexto (getInputProps()
// é proibido dentro do Player).
export const COMPOSITION_COMPONENTS: Record<string, AnyComp> = Object.fromEntries(
  Object.entries(RAW_COMPONENTS).map(([id, C]) => [id, withBrand(C)]),
);
