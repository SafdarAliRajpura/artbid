const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]', '0.0.0.0']);

/** Hosts listed in a mongodb:// or mongodb+srv:// URI (credentials and options removed). */
export function mongoHosts(uri = '') {
  const match = /^mongodb(?:\+srv)?:\/\/(?:[^@/]*@)?([^/?]+)/i.exec(uri.trim());
  if (!match) return [];
  return match[1].split(',').map((host) => host.replace(/:\d+$/, '').toLowerCase());
}

/** true only when every host in the URI is this machine (SRV records are never local). */
export function isLocalMongoUri(uri = '') {
  if (/^mongodb\+srv:/i.test(uri.trim())) return false;
  const hosts = mongoHosts(uri);
  return hosts.length > 0 && hosts.every((host) => LOCAL_HOSTS.has(host));
}

/** URI safe to print: password replaced. */
export const redactMongoUri = (uri = '') => uri.replace(/\/\/([^:/@]+):[^@]*@/, '//$1:****@');
