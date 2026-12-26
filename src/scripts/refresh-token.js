import { appendFileSync } from 'node:fs';
import { refreshLongLivedToken } from '../instagram.js';

if (typeof process.loadEnvFile === 'function') {
  try {
    process.loadEnvFile();
  } catch {
    // Environment variables can also be provided directly via runtime
  }
}

async function notifyDiscordFailure(message) {
  const webhookUrl = process.env.DISCORD_WEBHOOK_URL;
  if (!webhookUrl) return;

  try {
    await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: process.env.DISCORD_BOT_USERNAME || 'ORYX Social',
        content: `**[WARN] Instagram Token Auto-Refresh Failed**\n${message}\nPlease update \`INSTAGRAM_ACCESS_TOKEN\` in GitHub Secrets.`
      })
    });
  } catch (err) {
    console.warn(`[WARN] Could not send Discord failure alert: ${err.message}`);
  }
}

async function main() {
  const token = process.env.INSTAGRAM_ACCESS_TOKEN;

  if (!token) {
    console.error('[ERROR] Missing INSTAGRAM_ACCESS_TOKEN environment variable.');
    process.exit(1);
  }

  console.log('[INFO] Refreshing long-lived Instagram access token...');
  try {
    const refreshed = await refreshLongLivedToken(token);
    if (!refreshed.access_token) {
      throw new Error('Meta API response did not include a refreshed access_token.');
    }

    const days = refreshed.expires_in ? Math.round(refreshed.expires_in / 86400) : 'unknown';

    if (process.env.GITHUB_ACTIONS === 'true') {
      console.log(`::add-mask::${refreshed.access_token}`);
      if (process.env.GITHUB_OUTPUT) {
        appendFileSync(process.env.GITHUB_OUTPUT, `new_token=${refreshed.access_token}\n`, 'utf8');
      }
      console.log(`[INFO] Token refreshed successfully. Expires in ~${days} days.`);
    } else {
      console.log('[INFO] Token refreshed successfully.');
      console.log(`New Token:  ${refreshed.access_token}`);
      console.log(`Expires in: ${days} days`);
    }
  } catch (err) {
    console.error(`[ERROR] ${err.message}`);
    await notifyDiscordFailure(err.message);
    process.exit(1);
  }
}

main();
