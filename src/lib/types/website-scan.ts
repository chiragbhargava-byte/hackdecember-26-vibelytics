export type ScanSeverity = 'critical' | 'high' | 'medium' | 'low' | 'info';
export type ScanConfidence = 'high' | 'medium' | 'low';
export type FindingVerificationStatus = 'confirmed' | 'candidate';
export type AnalysisCategory = 'frontend' | 'backend' | 'database' | 'security' | 'seo';

export type WebsiteScanStage =
  | 'validating_target'
  | 'fetching_homepage'
  | 'discovering_pages'
  | 'crawling_website'
  | 'launching_browser'
  | 'inspecting_pages'
  | 'collecting_network'
  | 'running_engines'
  | 'generating_ai'
  | 'validating_findings'
  | 'building_report'
  | 'completed'
  | 'partial'
  | 'failed';

export type WebsiteScanStatus = 'queued' | 'running' | 'completed' | 'partial' | 'failed';

export interface StageLogEntry {
  stage: WebsiteScanStage;
  label: string;
  status: 'running' | 'completed' | 'skipped' | 'failed';
  detail?: string;
  startedAt: string;
  finishedAt?: string;
}

export interface RedirectHop {
  fromUrl: string;
  toUrl: string;
  statusCode: number;
}

export interface CrawledLink {
  href: string;
  text: string;
  isInternal: boolean;
  statusCode?: number;
}

export interface CrawledForm {
  action: string;
  method: string;
  inputCount: number;
  inputsMissingLabel: number;
}

export interface CrawledImage {
  src: string;
  hasAlt: boolean;
  altText: string;
}

export interface CrawledPage {
  url: string;
  finalUrl: string;
  depth: number;
  statusCode: number;
  contentType: string;
  responseTimeMs: number;
  sizeBytes: number;
  redirectChain: RedirectHop[];
  headers: Record<string, string>;
  title: string;
  metaDescription: string;
  canonical: string | null;
  viewport: string | null;
  ogTitle: string | null;
  ogDescription: string | null;
  h1s: string[];
  scripts: string[];
  stylesheets: string[];
  images: CrawledImage[];
  links: CrawledLink[];
  forms: CrawledForm[];
  duplicateIds: string[];
  hasMixedContent: boolean;
  robotsAllowed: boolean;
  fetchError?: string;
  htmlSnippet?: string;
}

export interface CrawlMapEdge {
  from: string;
  to: string;
  text: string;
}

export interface CrawlMap {
  origin: string;
  startUrl: string;
  robotsTxtFound: boolean;
  robotsDisallowedPaths: string[];
  pagesDiscovered: number;
  pagesCrawled: number;
  pagesFailed: number;
  edges: CrawlMapEdge[];
}

export interface BrowserConsoleEntry {
  pageUrl: string;
  type: 'error' | 'warning';
  text: string;
  location?: string;
}

export interface BrowserNetworkEntry {
  pageUrl: string;
  requestUrl: string;
  method: string;
  status: number | null;
  contentType: string;
  resourceType: string;
  durationMs: number | null;
  failed: boolean;
  failureText?: string;
  isThirdParty: boolean;
  isApi: boolean;
}

export interface PagePerformanceMetrics {
  pageUrl: string;
  ttfbMs: number | null;
  domContentLoadedMs: number | null;
  loadEventMs: number | null;
  fcpMs: number | null;
  lcpMs: number | null;
  cls: number | null;
  transferSizeBytes: number | null;
  resourceCount: number | null;
}

export interface PageDomInspection {
  pageUrl: string;
  renderedTitle: string;
  metaDescription: string;
  imagesMissingAlt: Array<{ src: string }>;
  inputsMissingLabel: Array<{ name: string; type: string; id: string }>;
  buttonsMissingName: number;
  linksMissingName: number;
  duplicateIds: string[];
  brokenImageSrcs: string[];
  desktopHorizontalOverflow: boolean;
  mobileHorizontalOverflow: boolean;
  jsRendered: boolean;
}

export interface BrowserInspectionResult {
  available: boolean;
  browserVersion?: string;
  error?: string;
  pagesInspected: number;
  consoleErrors: BrowserConsoleEntry[];
  pageErrors: Array<{ pageUrl: string; message: string }>;
  networkEntries: BrowserNetworkEntry[];
  performance: PagePerformanceMetrics[];
  domInspections: PageDomInspection[];
  discoveredInternalLinks: string[];
}

export interface WebsiteEvidence {
  id: string;
  scanId: string;
  category: AnalysisCategory;
  type:
    | 'http_response'
    | 'security_header'
    | 'console_error'
    | 'page_error'
    | 'network_request'
    | 'dom_issue'
    | 'performance_metric'
    | 'mixed_content'
    | 'response_secret'
    | 'broken_link';
  pageUrl: string;
  summary: string;
  rawValue?: string;
  statusCode?: number;
  timestamp: string;
}

export interface WebsiteFinding {
  id: string;
  scanId: string;
  engine: AnalysisCategory;
  ruleId: string;
  severity: ScanSeverity;
  confidence: ScanConfidence;
  status: FindingVerificationStatus;
  title: string;
  summary: string;
  impact: string;
  pageUrl: string;
  evidenceIds: string[];
  recommendation: string;
  detectedAt: string;
}

export interface EngineSummary {
  id: AnalysisCategory;
  name: string;
  description: string;
  status: 'completed' | 'partial' | 'not_assessed' | 'failed';
  score: number | null;
  issuesCount: number;
  limitations: string[];
}

export interface AiFindingNote {
  findingId: string;
  whyItMatters: string;
  likelyImpact: string;
  citedEvidenceIds: string[];
}

export interface WebsiteAiExplanation {
  source: 'llm_api' | 'deterministic_fallback';
  configuredModel: string;
  executiveSummary: string;
  findingExplanations: AiFindingNote[];
  crossPageCorrelations: string[];
  priorityOrder: string[];
  suggestedVerification: string[];
  uncertainties: string[];
  generatedAt: string;
}

export interface WebsiteScanRecord {
  id: string;
  ownerSessionId?: string;
  targetUrl: string;
  finalUrl: string;
  hostname: string;
  repoUrl?: string;
  repoCommitSha?: string;
  repoRef?: string;
  repoFrameworks?: string[];
  repoFilesScanned?: number;
  repoError?: string;
  status: WebsiteScanStatus;
  stage: WebsiteScanStage;
  progressPercent: number;
  stageMessage: string;
  stageLog: StageLogEntry[];
  healthScore: number | null;
  pagesDiscovered: number;
  pagesCrawled: number;
  pagesInspectedInBrowser: number;
  crawlMap?: CrawlMap;
  pages: CrawledPage[];
  browser?: BrowserInspectionResult;
  engines: EngineSummary[];
  findings: WebsiteFinding[];
  evidence: WebsiteEvidence[];
  aiExplanation?: WebsiteAiExplanation;
  notAssessedChecks: string[];
  limitations: string[];
  error?: string;
  createdAt: string;
  updatedAt: string;
  completedAt?: string;
  durationMs?: number;
}
