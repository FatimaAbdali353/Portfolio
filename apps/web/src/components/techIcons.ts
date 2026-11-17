import { Code, Database } from 'lucide-react';
import type { ComponentType } from 'react';
import { FaJava } from 'react-icons/fa';
import { RiOpenaiFill } from 'react-icons/ri';
import {
  SiAngular,
  SiBootstrap,
  SiDocker,
  SiDotnet,
  SiFirebase,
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
  SiTypescript,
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
};

/** The logo for a technology key (see `slug` in the importer), or a neutral code icon when there is none. */
export function techIcon(key: string | undefined): IconComponent {
  return (key ? ICONS[key] : undefined) ?? Code;
}
