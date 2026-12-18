import {
  emptyProfile,
  newProfileItemId,
  type BasicFieldKey,
  type CareerProfile,
} from './profileTypes';
import { normalizeGithubUsername, sanitizeHttpUrl } from './profileValidation';

const API = 'https://api.github.com';
const REQUEST_TIMEOUT_MS = 15000;
const MAX_LANGUAGE_LOOKUPS = 24;

export interface GithubProfileData {
  login: string;
  name: string;
  avatarUrl: string;
  bio: string;
  website: string;
  location: string;
  htmlUrl: string;
  publicRepos: number;
}

export interface GithubRepoData {
  id: number;
  name: string;
  fullName: string;
  htmlUrl: string;
  description: string;
  /** Primary language reported in the repository listing. */
  language: string;
  /** All languages reported for this repo (filled in after selection). */
  languages: string[];
  fork: boolean;
  archived: boolean;
  stars: number;
  updatedAt: string;
}

export interface GithubLookupResult {
  profile: GithubProfileData;
  repos: GithubRepoData[];
}

export class GithubImportError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'GithubImportError';
  }
}

/** Basic fields a GitHub import can fill. Nothing is guessed beyond these. */
export const GITHUB_IMPORT_FIELDS: readonly BasicFieldKey[] = [
  'fullName',
  'githubUsername',
  'avatarUrl',
  'bio',
  'location',
  'website',
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value));
}

function str(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function numberOr(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function rateLimitError(): GithubImportError {
  return new GithubImportError(
    "GitHub's public lookup limit has been reached for now. Wait a few minutes and try again, or enter your details manually.",
  );
}

async function githubGet(url: string): Promise<Response> {
  let response: Response;
  try {
    response = await fetch(url, {
      headers: { Accept: 'application/vnd.github+json' },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch (error) {
    const name = (error as { name?: string } | null)?.name;
    if (name === 'TimeoutError' || name === 'AbortError') {
      throw new GithubImportError('GitHub took too long to respond. Check your connection and try again.');
    }
    throw new GithubImportError("We couldn't reach GitHub. Check your connection and try again.");
  }
  return response;
}

async function failureFrom(response: Response, username: string, notFound: string): Promise<GithubImportError> {
  if (response.status === 404) {
    return new GithubImportError(notFound.replace('{username}', username));
  }
  if (
    response.status === 429 ||
    (response.status === 403 && response.headers.get('x-ratelimit-remaining') === '0')
  ) {
    return rateLimitError();
  }
  return new GithubImportError(
    `GitHub couldn't complete that request right now (error ${response.status}). Please try again in a moment.`,
  );
}

function mapRepo(raw: unknown): GithubRepoData | null {
  if (!isRecord(raw)) return null;
  const name = str(raw.name);
  const fullName = str(raw.full_name);
  const htmlUrl = sanitizeHttpUrl(str(raw.html_url));
  if (!name || !fullName || !htmlUrl) return null;
  const language = str(raw.language);
  return {
    id: numberOr(raw.id, 0),
    name,
    fullName,
    htmlUrl,
    description: str(raw.description),
    language,
    languages: language ? [language] : [],
    fork: raw.fork === true,
    archived: raw.archived === true,
    stars: numberOr(raw.stargazers_count, 0),
    updatedAt: str(raw.updated_at),
  };
}

/**
 * Reads a public GitHub profile and its owned repositories. Uses GitHub's
 * public REST API without a token, so only public information is read and the
 * person never gives us GitHub credentials.
 */
export async function lookupGithubProfile(input: string): Promise<GithubLookupResult> {
  const username = normalizeGithubUsername(input);
  if (!username) {
    throw new GithubImportError('Enter a GitHub username like octocat — letters, numbers and single hyphens only.');
  }

  const userResponse = await githubGet(`${API}/users/${encodeURIComponent(username)}`);
  if (!userResponse.ok) {
    throw await failureFrom(
      userResponse,
      username,
      "We couldn't find a GitHub user called @{username}. Check the spelling and try again.",
    );
  }
  const rawUser: unknown = await userResponse.json();
  if (!isRecord(rawUser)) {
    throw new GithubImportError("GitHub sent back something we didn't understand. Please try again.");
  }

  const login = str(rawUser.login) || username;
  const profile: GithubProfileData = {
    login,
    name: str(rawUser.name),
    avatarUrl: sanitizeHttpUrl(str(rawUser.avatar_url)) ?? '',
    bio: str(rawUser.bio),
    website: sanitizeHttpUrl(str(rawUser.blog)) ?? '',
    location: str(rawUser.location),
    htmlUrl: sanitizeHttpUrl(str(rawUser.html_url)) ?? `https://github.com/${login}`,
    publicRepos: numberOr(rawUser.public_repos, 0),
  };

  const reposResponse = await githubGet(
    `${API}/users/${encodeURIComponent(login)}/repos?per_page=100&type=owner&sort=updated`,
  );
  if (!reposResponse.ok) {
    throw await failureFrom(
      reposResponse,
      login,
      "We couldn't find a GitHub user called @{username}. Check the spelling and try again.",
    );
  }
  const rawRepos: unknown = await reposResponse.json();
  if (!Array.isArray(rawRepos)) {
    throw new GithubImportError("GitHub sent back something we didn't understand. Please try again.");
  }

  const seen = new Set<string>();
  const repos: GithubRepoData[] = [];
  for (const raw of rawRepos) {
    const repo = mapRepo(raw);
    if (!repo || seen.has(repo.fullName)) continue;
    seen.add(repo.fullName);
    repos.push(repo);
  }

  return { profile, repos };
}

/**
 * Looks up the language breakdown for selected repositories (bounded, and
 * falling back to the listing's primary language when a lookup fails or is
 * skipped). A repository language is metadata about the repo — never a skill
 * level.
 */
export async function attachRepoLanguages(repos: GithubRepoData[]): Promise<{
  repos: GithubRepoData[];
  failed: number;
  skipped: number;
}> {
  const result = repos.map((repo) => ({ ...repo, languages: [...repo.languages] }));
  const queue = result.slice(0, MAX_LANGUAGE_LOOKUPS).map((_, index) => index);
  const skipped = Math.max(0, result.length - queue.length);
  let failed = 0;

  async function worker() {
    for (;;) {
      const index = queue.shift();
      if (index === undefined) return;
      const repo = result[index];
      try {
        const response = await githubGet(
          `${API}/repos/${repo.fullName
            .split('/')
            .map((part) => encodeURIComponent(part))
            .join('/')}/languages`,
        );
        if (!response.ok) {
          failed += 1;
          continue;
        }
        const raw: unknown = await response.json();
        if (isRecord(raw)) {
          const languages = Object.entries(raw)
            .filter((entry): entry is [string, number] => typeof entry[1] === 'number' && entry[1] > 0)
            .sort((a, b) => b[1] - a[1])
            .map(([name]) => name.trim())
            .filter(Boolean);
          if (languages.length) {
            repo.languages = languages;
            continue;
          }
        }
        failed += 1;
      } catch {
        failed += 1;
      }
    }
  }

  await Promise.all(Array.from({ length: Math.min(4, queue.length) }, () => worker()));
  return { repos: result, failed, skipped };
}

/** Builds the editable, not-yet-confirmed draft shown in the GitHub review step. */
export function buildGithubDraft(
  profile: GithubProfileData,
  selectedRepos: GithubRepoData[],
): CareerProfile {
  const draft = emptyProfile();
  draft.basics = {
    ...draft.basics,
    fullName: profile.name,
    githubUsername: profile.login,
    avatarUrl: profile.avatarUrl,
    bio: profile.bio,
    location: profile.location,
    website: profile.website,
  };
  draft.projects = selectedRepos.map((repo) => ({
    id: newProfileItemId(),
    name: repo.name,
    description: repo.description,
    url: repo.htmlUrl,
    languages: [...repo.languages],
    source: 'github',
    confirmed: false,
  }));
  return draft;
}
