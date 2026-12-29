import type { EngineResult, ScanSnapshot } from '@/lib/types/scan';

export interface DiscoveryOutput {
  frameworks: string[];
  packageManagers: string[];
  engine: EngineResult;
}

export function runDiscovery(snapshot: ScanSnapshot): DiscoveryOutput {
  const started = Date.now();
  const frameworks = new Set<string>();
  const packageManagers = new Set<string>();

  const pkgFile = snapshot.files.find((f) => f.path === 'package.json');
  if (pkgFile) {
    packageManagers.add('npm');
    try {
      const pkg = JSON.parse(pkgFile.content) as {
        dependencies?: Record<string, string>;
        devDependencies?: Record<string, string>;
      };
      const deps = { ...pkg.dependencies, ...pkg.devDependencies };
      if (deps.next) frameworks.add('Next.js');
      if (deps.react) frameworks.add('React');
      if (deps.express) frameworks.add('Express');
      if (deps.fastify) frameworks.add('Fastify');
      if (deps.pg || deps['@supabase/supabase-js']) frameworks.add('Postgres/SQL');
      if (deps.prisma || deps['drizzle-orm']) frameworks.add('ORM');
    } catch {
      // Ignore malformed package.json
    }
  }

  if (snapshot.files.some((f) => f.path.endsWith('.sql'))) {
    frameworks.add('SQL Migrations');
  }
  if (snapshot.files.some((f) => f.path.endsWith('requirements.txt') || f.path.endsWith('pyproject.toml'))) {
    packageManagers.add('python');
    frameworks.add('Python');
  }

  return {
    frameworks: Array.from(frameworks),
    packageManagers: Array.from(packageManagers),
    engine: {
      engine: 'discovery',
      version: '1.0.0',
      status: 'completed',
      durationMs: Math.max(1, Date.now() - started),
      findingsCount: 0,
      limitations: [],
    },
  };
}
