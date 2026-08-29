import { env } from 'cloudflare:workers';
import type { GithubPublishConfig } from './github-publish';

export function githubConfig() {
  const bindings = env as Partial<Cloudflare.Env>;
  const config: Partial<GithubPublishConfig> = {
    appId: bindings.GITHUB_APP_ID,
    installationId: bindings.GITHUB_INSTALLATION_ID,
    privateKey: bindings.GITHUB_PRIVATE_KEY,
    owner: bindings.GITHUB_REPOSITORY_OWNER,
    repository: bindings.GITHUB_REPOSITORY_NAME,
  };
  return Object.values(config).every(Boolean) ? config as GithubPublishConfig : null;
}
