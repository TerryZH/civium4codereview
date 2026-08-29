declare namespace Cloudflare {
  interface Env {
    DB: D1Database;
    GITHUB_APP_ID: string;
    GITHUB_INSTALLATION_ID: string;
    GITHUB_PRIVATE_KEY: string;
    GITHUB_REPOSITORY_NAME: string;
    GITHUB_REPOSITORY_OWNER: string;
  }
}
