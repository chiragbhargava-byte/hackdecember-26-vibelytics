import type { ScanSnapshot } from '@/lib/types/scan';

export const DEMO_REPO_URL = 'https://github.com/vibelytics-demo/pulseboard-ai';

export function getDemoRepoSnapshot(): ScanSnapshot {
  const files = [
    {
      path: 'package.json',
      content: JSON.stringify(
        {
          name: 'pulseboard-ai',
          version: '0.1.0',
          dependencies: {
            next: '^15.1.0',
            react: '^19.0.0',
            pg: '^8.13.0',
          },
        },
        null,
        2,
      ),
    },
    {
      path: 'src/app/profile/page.tsx',
      content: `'use client';
import { useState } from 'react';

export default function ProfilePage() {
  const [displayName, setDisplayName] = useState('');

  async function handleSave() {
    // Seeded mismatch: calls /api/profile while backend route is /api/user/profile
    await fetch('/api/profile', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ display_name: displayName }),
    });
  }

  return <button onClick={handleSave}>Save</button>;
}
`,
    },
    {
      path: 'src/app/settings/page.tsx',
      content: `'use client';
export async function updateUserProfile(bio: string) {
  return fetch('/api/user/profile', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ display_name: bio }),
  });
}
`,
    },
    {
      path: 'src/app/api/user/profile/route.ts',
      content: `import { NextResponse } from 'next/server';
import { db } from '@/lib/db';

export async function POST(req: Request) {
  const body = await req.json();
  // Seeded schema drift: queries display_name, but migration defines full_name
  await db.query('UPDATE users SET display_name = $1 WHERE id = $2', [
    body.display_name,
    body.userId,
  ]);
  return NextResponse.json({ ok: true });
}
`,
    },
    {
      path: 'supabase/migrations/001_init.sql',
      content: `CREATE TABLE users (
  id UUID PRIMARY KEY,
  email TEXT NOT NULL,
  full_name TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
`,
    },
    {
      path: '.env.example',
      content: `NEXT_PUBLIC_STRIPE_SECRET_KEY=sk_test_demo_51N9xYzAbCdEfGhIjKlMnOpQrStUvWxYz
DATABASE_URL=postgres://postgres:demo_password_123@localhost:5432/pulseboard
`,
    },
    {
      path: 'src/lib/billing.ts',
      content: `// Seeded client env exposure + secret-like assignment
export const stripeClientKey = process.env.NEXT_PUBLIC_STRIPE_SECRET_KEY;
export const fallbackWebhookToken = 'whsec_demo_9876543210abcdef9876543210abcdef';
`,
    },
  ].map((file) => ({
    ...file,
    sizeBytes: Buffer.byteLength(file.content, 'utf8'),
    sha: `demo-${Buffer.from(file.path).toString('hex').slice(0, 8)}`,
  }));

  return {
    owner: 'vibelytics-demo',
    repo: 'pulseboard-ai',
    repoUrl: DEMO_REPO_URL,
    ref: 'main',
    commitSha: '7f3a9c2e1b4d8f05a6c3e2d1b9a8f7e6c5d4b3a2',
    files,
    totalBytes: files.reduce((acc, f) => acc + f.sizeBytes, 0),
    skippedFiles: 0,
    truncated: false,
    warnings: [],
    isDemo: true,
  };
}
