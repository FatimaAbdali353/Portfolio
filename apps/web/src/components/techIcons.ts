import {
  AppWindow,
  ArrowLeftRight,
  Code,
  Database,
  DatabaseZap,
  File,
  HardDrive,
  Network,
  RadioTower,
} from 'lucide-react';
import type { ComponentType } from 'react';
import { DiVisualstudio } from 'react-icons/di';
import { FaAws, FaJava } from 'react-icons/fa';
import { GrOracle } from 'react-icons/gr';
import { RiOpenaiFill } from 'react-icons/ri';
import {
  SiAngular,
  SiBootstrap,
  SiCss,
  SiDocker,
  SiDotnet,
  SiFirebase,
  SiGithub,
  SiHtml5,
  SiJavascript,
  SiMysql,
  SiOdoo,
  SiPhp,
  SiPostgresql,
  SiPython,
  SiReact,
  SiSass,
  SiSharp,
  SiSwift,
  SiTailwindcss,
  SiTypescript,
  SiUnity,
  SiVite,
  SiXml,
} from 'react-icons/si';

export type IconComponent = ComponentType<{ className?: string; 'aria-hidden'?: boolean | 'true' }>;

const ICONS: Record<string, IconComponent> = {
  csharp: SiSharp,
  dotnet: SiDotnet,
  aspnet: SiDotnet,
  efcore: SiDotnet,
  java: FaJava,
  javascript: SiJavascript,
  typescript: SiTypescript,
  react: SiReact,
  php: SiPhp,
  python: SiPython,
  swift: SiSwift,
  angular: SiAngular,
  bootstrap: SiBootstrap,
  docker: SiDocker,
  firebase: SiFirebase,
  mysql: SiMysql,
  postgresql: SiPostgresql,
  sqlserver: Database, // the icon library has no SQL Server logo
  odoo: SiOdoo,
  openai: RiOpenaiFill,
  scss: SiSass,
  xml: SiXml,
  github: SiGithub,
  unity: SiUnity,
  html: SiHtml5,
  css: SiCss,
  aws: FaAws,
  oracle: GrOracle,
  // The icon libraries have no logo for these, so each gets a clear symbol of what it is.
  amazons3: HardDrive, // file storage
  sql: Database,
  plsql: DatabaseZap, // Oracle's database programming language
  winforms: AppWindow, // Windows desktop applications
  ajax: ArrowLeftRight, // the page exchanging data with the server
  signalr: RadioTower, // real-time messages
  tailwindcss: SiTailwindcss,
  vite: SiVite,
  visualstudio: DiVisualstudio,
  restapi: Network, // no logo exists: a network of connected points
  file: File, // file input and output
};

/** The logo for a technology key (see `slug` in the importer), or a neutral code icon when there is none. */
export function techIcon(key: string | undefined): IconComponent {
  return (key ? ICONS[key] : undefined) ?? Code;
}
