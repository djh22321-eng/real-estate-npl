/* Bound both header and body reads. Never replay a POST on timeout. */
async function llJson(url, options, timeout = 20000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    const response = await fetch(url, { ...options, signal: controller.signal });
    const data = await response.json();
    if (!response.ok) {
      if (data && typeof data === 'object' && !Array.isArray(data)) return {...data, ok:false};
      throw new Error('HTTP ' + response.status);
    }
    return data;
  } finally {
    clearTimeout(timer);
  }
}
