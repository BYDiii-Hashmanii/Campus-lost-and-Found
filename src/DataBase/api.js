const root = (process.env.EXPO_PUBLIC_API_URL || '')
    .trim()
    .replace(/\/+$/, '')
    .replace(/\/api\/default$/i, '');
const api = root + '/api/default';
export async function request(path, method = 'GET', body) {
    if (!root) throw new Error('Set EXPO_PUBLIC_API_URL to your Web API address.');
    const response = await fetch(api + path, {
        method,
        headers: body
            ? { 'Content-Type': 'application/json', Accept: 'application/json' }
            : { Accept: 'application/json' },
        body: body ? JSON.stringify(body) : undefined,
    });
    if (response.status === 204) return null;
    const raw = await response.text();
    let data;
    try {
        data = JSON.parse(raw);
    } catch {
        throw new Error('The API returned an unexpected response (' + response.status + ').');
    }
    if (!response.ok) throw new Error(data.message || data.Message || 'Request failed.');
    return data;
}

export function photoUrl(path) {
    if (!path) return null;
    const url = /^https?:\/\//i.test(path) ? path : root + '/' + path.replace(/^\/+/, '');
    // IIS routes files ending in .jpg or .png to StaticFile unless the path ends in /.
    return url.replace(/(\/api\/default\/photos\/[^/?#]+\.(?:jpg|png))(?=[?#]|$)/i, '$1/');
}
