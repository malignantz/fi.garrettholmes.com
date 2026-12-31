// The methodology page's sections, in order. Other pages link to these anchors (#comparison-rules
// in particular), so an id here is a promise: rename one only with a redirect in mind.
import { REPO_URL } from '../lib/site';

export interface TocEntry {
  id: string;
  title: string;
}

export const TOC: TocEntry[] = [
  { id: 'about', title: 'What this is, and what it is not' },
  { id: 'privacy', title: 'What “nothing leaves your device” means' },
  { id: 'the-rule', title: 'The rule, exactly' },
  { id: 'return-assumption', title: 'Where the return assumption comes from' },
  { id: 'data', title: 'The data' },
  { id: 'backtest', title: 'How the backtest works' },
  { id: 'checks', title: 'What we checked, and what did not hold' },
  { id: 'comparison-rules', title: 'The comparison rules' },
  { id: 'research', title: 'What the research found' },
  { id: 'social-security', title: 'Social Security' },
  { id: 'testing', title: 'How it is tested' },
  { id: 'limits', title: 'Limits' },
  { id: 'disclaimer', title: 'Disclaimer' },
  { id: 'licences', title: 'Licences and credits' },
  { id: 'changes', title: 'Versions and changes' },
  { id: 'other-tools', title: 'Other tools worth knowing' },
];

/** A file in the public repository. */
export function repoFile(path: string): string {
  return `${REPO_URL}/blob/main/${path}`;
}

/** A folder in the public repository. */
export function repoDir(path: string): string {
  return `${REPO_URL}/tree/main/${path}`;
}
