export type Severity = 'critical' | 'high' | 'medium' | 'low' | 'info';
export type Confidence = 'high' | 'medium' | 'low';
export type FindingStatus = 'confirmed' | 'candidate';
export type CoverageState = 'checked' | 'partial' | 'not_assessed';

export type ScanStatus =
  | 'queued'
  | 'acquiring'
  | 'analyzing'
  | 'correlating'
  | 'ai_interpretation'
  | 'completed'
  | 'partial'
  | 'failed';

export interface Evidence {
  id: string;
  scanId: string;
  type: 'code_excerpt' | 'api_call' | 'route_decl' | 'sql_migration' | 'sql_query' | 'env_exposure';
  source: string;
  filePath: string;
  lineStart: number;
  lineEnd: number;
  excerpt: string;
  commitSha?: string;
  metadata?: Record<string, string | number | boolean>;
  timestamp: string;
}

export interface Finding {
  id: string;
  scanId: string;
  engine: string;
  engineVersion: string;
  ruleId: string;
  category: 'secrets' | 'api_contract' | 'database' | 'configuration' | 'correlation';
  title: string;
  description: string;
  severity: Severity;
  confidence: Confidence;
  status: FindingStatus;
  evidenceIds: string[];
  recommendation: string;
  filePath?: string;
  lineStart?: number;
  lineEnd?: number;
  correlationGroupId?: string;
  timestamp: string;
}

export interface CorrelationEdge {
  fromEvidenceId: string;
  toEvidenceId: string;
  relationship: string;
  mappingMethod: 'exact_path_method' | 'normalized_path_method' | 'handler_to_migration' | 'hypothesis';
}

export interface CorrelationGroup {
  id: string;
  scanId: string;
  title: string;
  explanation: string;
  confidence: Confidence;
  status: FindingStatus;
  findingIds: string[];
  evidenceIds: string[];
  edges: CorrelationEdge[];
}

export interface EngineResult {
  engine: string;
  version: string;
  status: 'completed' | 'partial' | 'failed' | 'not_assessed';
  durationMs: number;
  findingsCount: number;
  limitations: string[];
}

export interface CoverageDimension {
  key: 'secrets' | 'api_contract' | 'database' | 'runtime_ux';
  label: string;
  state: CoverageState;
  score: number | null;
  note: string;
}

export interface CoverageSummary {
  overallScore: number | null;
  dimensions: CoverageDimension[];
  filesScanned: number;
  totalBytes: number;
  limitations: string[];
}

export interface AiFindingExplanation {
  findingId: string;
  whyItMatters: string;
  likelyImpact: string;
  citedEvidenceIds: string[];
}

export interface AiExplanation {
  source: 'gemma4' | 'deterministic_fallback';
  model: string;
  executiveSummary: string;
  findingExplanations: AiFindingExplanation[];
  rootCauseHypotheses: string[];
  priorityOrder: string[];
  suggestedVerification: string[];
  uncertainties: string[];
  generatedAt: string;
}

export interface ScanSnapshotFile {
  path: string;
  content: string;
  sizeBytes: number;
  sha?: string;
}

export interface ScanSnapshot {
  owner: string;
  repo: string;
  repoUrl: string;
  ref: string;
  commitSha: string;
  files: ScanSnapshotFile[];
  totalBytes: number;
  skippedFiles: number;
  truncated: boolean;
  warnings: string[];
  isDemo: boolean;
}

export interface ScanRecord {
  id: string;
  repoUrl: string;
  owner: string;
  repo: string;
  ref: string;
  commitSha: string;
  status: ScanStatus;
  currentStep: string;
  isDemo: boolean;
  frameworks: string[];
  packageManagers: string[];
  engines: EngineResult[];
  findings: Finding[];
  evidence: Evidence[];
  correlationGroups: CorrelationGroup[];
  coverage?: CoverageSummary;
  aiExplanation?: AiExplanation;
  error?: string;
  createdAt: string;
  updatedAt: string;
}
