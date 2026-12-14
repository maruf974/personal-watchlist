export function workerConfigured(): boolean {
  return !!(process.env.GITHUB_REPO && process.env.GITHUB_TOKEN && process.env.WORKER_SECRET);
}

/** Starts the GitHub Actions job that downloads the audio and transcribes it. */
export async function dispatchTranscription(id: string, url: string): Promise<boolean> {
  try {
    const res = await fetch(`https://api.github.com/repos/${process.env.GITHUB_REPO}/dispatches`, {
      method: "POST",
      headers: {
        authorization: `Bearer ${process.env.GITHUB_TOKEN}`,
        accept: "application/vnd.github+json",
        "x-github-api-version": "2022-11-28",
        "user-agent": "personal-watchlist",
      },
      body: JSON.stringify({ event_type: "transcribe", client_payload: { id, url } }),
    });
    return res.status === 204;
  } catch {
    return false;
  }
}
