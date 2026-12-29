/** Shapes of the System and Status endpoints of our own (`companion/`), read and written with `openui.ts`. */

export interface UpdateState {
  installed_version: string;
  branches: { name: string; description: string }[];
  branch: string;
  disable_check: boolean;
  git: boolean;
  gitsync: {
    synconupgrade: boolean; repositoryurl: string; branch: string; minimal: boolean; diff: boolean;
    show_files: boolean; show_command: boolean; dryrun: boolean;
  };
  check: null | { installed_version: string; version: string; update_available: boolean; busy: boolean; error: string };
}

export interface Patch {
  uniqid: string;
  descr: string;
  can_apply?: boolean;
  can_revert?: boolean;
}

export interface CustomPatch extends Patch {
  location: string;
  pathstrip: string;
  basedir: string;
  ignorewhitespace: boolean;
  autoapply: boolean;
  has_patch: boolean;
}

export interface RecommendedPatch extends Patch {
  links: { text: string; url: string }[];
  excluded: boolean;
}

export interface PatchState {
  installed: boolean;
  autoapply_recommended: boolean;
  custom: CustomPatch[];
  recommended: RecommendedPatch[];
  output?: string;
  message?: string;
}

export interface GraphView {
  left: string;
  right: string;
  period: string;
  resolution: string;
}

export interface GraphSeries {
  name: string;
  database: string;
  category: string;
  axis: 1 | 2;
  values: [time: number, value: number | null][];
}

export interface GraphState {
  enabled: boolean;
  databases: string[];
  default_view: GraphView;
  views: (GraphView & { title: string })[];
  graph: null | { series: GraphSeries[] };
}

export interface IpsecTables {
  mobile_enabled: boolean;
  pools: { name: string; base: string; online: string; offline: string; size: string; lease: { host: string; status: string; id: string }[] }[];
  sad: { src: string; dst: string; proto?: string; spi?: string; ealgo?: string; aalgo?: string; data?: string }[];
  spd: { srcid?: string; dstid?: string; dir?: string; proto?: string; src?: string; dst?: string; scope?: string; ifname?: string }[];
}

export interface WirelessState {
  interfaces: {
    name: string;
    description: string;
    networks: Record<string, string>[];
    peers: Record<string, string>[];
  }[];
}

export interface PackageLogState {
  packages: string[];
  log: null | { package: string; lines: string[] };
}
