import { describe, it, expect, vi } from 'vitest';
import { generateAiExplanation, type AiEvidencePacket } from '@/lib/ai/gemma-explainer';

const samplePacket: AiEvidencePacket = {
  repoFullName: 'vibelytics-demo/pulseboard-ai',
  commitSha: '7f3a9c2e',
  findings: [
    {
      id: 'find-1',
      ruleId: 'DB-COLUMN-DRIFT',
      title: 'Missing column display_name on users',
      severity: 'critical',
      confidence: 'high',
      status: 'confirmed',
      evidenceIds: ['ev-1', 'ev-2'],
      filePath: 'src/app/api/user/profile/route.ts',
    },
  ],
  evidence: [
    {
      id: 'ev-1',
      type: 'sql_query',
      filePath: 'src/app/api/user/profile/route.ts',
      lineStart: 6,
      lineEnd: 8,
      excerpt: 'UPDATE users SET display_name = $1 WHERE id = $2',
    },
    {
      id: 'ev-2',
      type: 'sql_migration',
      filePath: 'supabase/migrations/001_init.sql',
      lineStart: 1,
      lineEnd: 5,
      excerpt: 'CREATE TABLE users (id UUID PRIMARY KEY, full_name TEXT NOT NULL)',
    },
  ],
  correlationGroups: [
    {
      id: 'corr-1',
      title: 'Cross-layer schema drift on POST /api/user/profile -> users',
      explanation: 'Handler references display_name while migration defines full_name.',
      evidenceIds: ['ev-1', 'ev-2'],
    },
  ],
};

describe('generateAiExplanation', () => {
  it('returns deterministic fallback when no API key is configured', async () => {
    const res = await generateAiExplanation(samplePacket, { apiKey: '' });

    expect(res.source).toBe('deterministic_fallback');
    expect(res.executiveSummary).toBeTruthy();
    expect(res.findingExplanations[0].findingId).toBe('find-1');
    expect(res.findingExplanations[0].citedEvidenceIds).toEqual(['ev-1', 'ev-2']);
  });

  it('accepts valid Gemma 4 JSON response citing only known evidence IDs', async () => {
    const validResponse = {
      executiveSummary: 'One critical schema drift issue links the profile API to the users migration.',
      findingExplanations: [
        {
          findingId: 'find-1',
          whyItMatters: 'Updating a nonexistent column fails at runtime.',
          likelyImpact: 'Profile saves return HTTP 500.',
          citedEvidenceIds: ['ev-1', 'ev-2'],
        },
      ],
      rootCauseHypotheses: ['Generated handler used display_name instead of full_name.'],
      priorityOrder: ['find-1'],
      suggestedVerification: ['Run profile update against a local Postgres instance.'],
      uncertainties: ['Runtime UX was not assessed.'],
    };

    const mockFetch = vi.fn(async () =>
      new Response(
        JSON.stringify({
          choices: [{ message: { content: JSON.stringify(validResponse) } }],
        }),
        { status: 200 },
      ),
    );

    const res = await generateAiExplanation(samplePacket, {
      apiKey: 'test-key',
      baseUrl: 'https://api.example.com/v1',
      model: 'gemma-4',
      fetchImpl: mockFetch as unknown as typeof fetch,
    });

    expect(res.source).toBe('gemma4');
    expect(res.model).toBe('gemma-4');
    expect(res.executiveSummary).toContain('schema drift');
  });

  it('rejects Gemma 4 output that cites unknown evidence IDs and falls back cleanly', async () => {
    const hallucinated = {
      executiveSummary: 'Hallucinated summary.',
      findingExplanations: [
        {
          findingId: 'find-1',
          whyItMatters: 'Something.',
          likelyImpact: 'Something.',
          citedEvidenceIds: ['ev-999-invented'],
        },
      ],
      rootCauseHypotheses: [],
      priorityOrder: ['find-1'],
      suggestedVerification: [],
      uncertainties: [],
    };

    const mockFetch = vi.fn(async () =>
      new Response(
        JSON.stringify({
          choices: [{ message: { content: JSON.stringify(hallucinated) } }],
        }),
        { status: 200 },
      ),
    );

    const res = await generateAiExplanation(samplePacket, {
      apiKey: 'test-key',
      baseUrl: 'https://api.example.com/v1',
      fetchImpl: mockFetch as unknown as typeof fetch,
    });

    expect(res.source).toBe('deterministic_fallback');
    expect(res.uncertainties.some((u) => u.toLowerCase().includes('fallback'))).toBe(true);
  });
});
